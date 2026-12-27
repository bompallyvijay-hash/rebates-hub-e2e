import * as http from 'http';
import JSZip from 'jszip';

/**
 * Offline replica of the Rebates Hub dashboard, built from the CTE screenshots,
 * the codegen recording (26 Dec 2026) and the user stories. Used by the offline
 * self-tests and by `npm run selftest:stories` – never by real test runs.
 *
 * What it imitates:
 *  - filters: text boxes that open checkbox lists; Rebate ID buttons with Select All
 *  - 5 tabs (role=tab, aria-selected); 4 KPI tiles (role=button) that open their tab and
 *    are highlighted (aria-pressed) while it is open           – TLFSIMUP-234
 *  - "Over/under on collections" and "Paid ahead of collections" shown as Pending
 *  - "Data as of <month>" above the tabs (all tabs and drill-downs)  – TLFSIMUP-222
 *  - 17 quarters in From/To, complete months only in As-of
 *  - data calls POST /directline/r3/query; failures show an error message – TLFSIMUP-238
 *  - GET /directline/r3/scope-options/rebate filtered per user        – TLFSIMUP-1045
 *  - Export → PDF / PowerPoint downloads (real files) via /api/export – TLFSIMUP-606
 *  - canvas chart; clicking a bar opens a drill-down dialog with a table – TLFSIMUP-224
 *  - external users get "Access denied" on other pages
 */
const CLIENTS = ['CENTRAL STATES H&W FU (1008822)', 'HUNTINGTON INGALLS INDUSTRIES INC (2669485) · S-51132', 'SHARP HEALTH PLAN (2672181) · S-51699', 'ACME MANUFACTURING TRUST (3100001)'];
/** like CTE: the external test user is mapped to three clients; the internal user also sees a fourth */
export const EXTERNAL_CLIENTS = CLIENTS.slice(0, 3);
const TABS = ['Overview', 'Invoiced', 'Rebate Guarantee', 'Collected', 'Paid'];
const QUARTERS = Array.from({ length: 17 }, (_, i) => { const idx = 2026 * 4 + 2 - i; return `Q${(idx % 4) + 1} ${Math.floor(idx / 4)}`; }); // Q3 2026 … Q3 2022, newest first like CTE (as of Nov 2026)
/** like CTE: the Rebate ID list shows names, not numbers */
const REBATES: [string, string][] = [['132681', 'CENTRAL STATES HEALTH FUND //ACSF, TERM'], ['131054', 'CENTRAL STATES HEALTH FUND //ACSF'], ['107879', 'CENTRAL STATES HEALTH FUND //PA ACSF']];
const BARS = [['2026Q1', 108104829.22], ['2026Q2', 112810580.82], ['2026Q3', 112214701.79]] as const;
const money = (n: number) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function isExternal(email: string | null | undefined): boolean { return !!email && /ext/i.test(email); }

// ------------------------------------------------------------------ export files
function pdfEscape(s: string): string { return s.replace(/[\\()]/g, (c) => '\\' + c).replace(/[^\x20-\x7e]/g, '-'); }

/** A small but valid PDF, one page per entry, each page a list of text lines. */
export function makePdf(pages: string[][]): Buffer {
  const objs: string[] = [];
  const pageIds: number[] = [];
  const fontId = 3;
  let next = 4;
  const bodies: [number, string][] = [];
  for (const lines of pages) {
    const pageId = next++, contentId = next++;
    pageIds.push(pageId);
    const stream = `BT /F1 12 Tf 50 760 Td ${lines.map((l, i) => `${i ? '0 -18 Td ' : ''}(${pdfEscape(l)}) Tj`).join(' ')} ET`;
    bodies.push([pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`]);
    bodies.push([contentId, `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`]);
  }
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[2] = `<< /Type /Pages /Kids [${pageIds.map((i) => `${i} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  for (const [id, b] of bodies) objs[id] = b;
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (let i = 1; i < objs.length; i++) { offsets[i] = Buffer.byteLength(out); out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

/** A minimal .pptx (enough for text reading): one slide per entry. */
export async function makePptx(slides: string[][]): Promise<Buffer> {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>');
  slides.forEach((lines, i) => zip.file(`ppt/slides/slide${i + 1}.xml`,
    `<?xml version="1.0"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree>${lines.map((l) => `<p:sp><p:txBody><a:p><a:r><a:t>${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</a:t></a:r></a:p></p:txBody></p:sp>`).join('')}</p:spTree></p:cSld></p:sld>`));
  return zip.generateAsync({ type: 'nodebuffer' });
}

function exportPages(client: string, asOf: string, from: string, to: string): string[][] {
  const q = (s: string) => s.replace(/Q([1-4])\s*(\d{4})/, '$2Q$1');
  return [
    ['Rebates hub', `Client: ${client}`, `Data as of ${asOf}`, `Period: ${q(from)} - ${q(to)}`, 'Total invoiced $333M', 'Total rebate guarantee $332M', 'Collected rebates $225M', 'Paid rebates $332M'],
    ...TABS.map((t) => [t, `Client: ${client}`, `Data as of ${asOf}`]),
  ];
}

/** Handles the replica's API calls. Returns true when handled. */
export async function handleReplicaApi(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  const url = new URL(req.url || '/', 'http://x');
  if (url.pathname.endsWith('/directline/r3/scope-options/rebate')) {
    const user = url.searchParams.get('user');
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ masterClients: isExternal(user) ? EXTERNAL_CLIENTS : CLIENTS }));
    return true;
  }
  if (url.pathname.endsWith('/directline/r3/query')) {
    res.setHeader('content-type', 'application/json');
    res.end('{"ok":true}');
    return true;
  }
  if (url.pathname === '/api/export') {
    const p = (k: string) => url.searchParams.get(k) || '';
    const pages = exportPages(p('client'), p('asof'), p('from'), p('to'));
    if (p('format') === 'pdf') { res.setHeader('content-type', 'application/pdf'); res.end(makePdf(pages)); }
    else { res.setHeader('content-type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'); res.end(await makePptx(pages)); }
    return true;
  }
  return false;
}

const list = (id: string, items: string[]) => `<div id="${id}" class="hidden list">${items.map((v) => `<label><input type="checkbox" data-v="${v.replace(/&/g, '&amp;')}">${v.replace(/&/g, '&amp;')}</label>`).join('')}</div>`;

/** The dashboard page. `b2cOrigin` is where a signed-out user is sent. */
export function dashboardHtml(b2cOrigin: string): string {
  return `
<script>
  // Like the real app (MSAL): the page loads FIRST, then redirects to sign-in after a moment
  const q = new URLSearchParams(location.search);
  if (q.get('code')) { sessionStorage.setItem('msal.token', 'tok-' + Date.now()); sessionStorage.setItem('msal.user', q.get('user') || ''); history.replaceState(null, '', location.pathname + location.hash); }
  if (!sessionStorage.getItem('msal.token')) setTimeout(() => {
    location.href = '${b2cOrigin}/b2c/authorize?response_type=code' + (localStorage.getItem('btn') ? '&btn=' + localStorage.getItem('btn') : '');
  }, 1500);
</script>
<header>myInsights powered by myPBM <span id="feedback">Give feedback</span></header>
<div id="denied" class="hidden"><h1>Access denied</h1><p>You are not authorised to view this page.</p></div>
<div id="shell" style="display:none">
<nav><span>Rebate Hub</span><span>Hide Menu</span></nav>
<main>
<h1>Welcome, Vijaya</h1>
<p>All fields are required. Make your selections, then choose Apply.</p>
<label for="mc">Master client</label><input id="mc" readonly value="">
<div id="mcList" class="hidden list"></div>
<label for="rid">Rebate ID</label><input id="rid" readonly value="All rebate IDs (3)">
<div id="ridList" class="hidden list"><div>Options (3) <a href="#" id="selAll">Select All</a> <a href="#" id="clrAll">Clear All</a></div>
  ${REBATES.map(([id, n]) => `<label><input type="checkbox" class="rid" data-id="${id}" checked>${n}</label>`).join('')}</div>
<label for="asof">As-of month</label><input id="asof" readonly value="Aug 2026">
${list('asofList', ['Nov 2026', 'Aug 2026'])}
<label for="from">From (Quarter)</label><input id="from" readonly value="Q4 2025">
${list('fromList', QUARTERS)}
<label for="to">To (Quarter)</label><input id="to" readonly value="Q2 2026">
${list('toList', QUARTERS)}
<button id="apply">Apply</button>
<div id="err" role="alert" class="hidden"></div>
<div id="data" class="hidden">
  <h2>Rebates hub</h2> <span id="asofText"></span>
  <button id="exportBtn" aria-haspopup="menu">Export</button>
  <div id="exportMenu" class="hidden"><div class="xi" data-f="pdf">Export as PDF</div><div class="xi" data-f="ppt">Export as PPT</div></div>
  <div id="xDialog" class="hidden"><h2 id="xTitle"></h2><b>Export the following:</b><p>Note: Drill down pages will not be included in the export</p>
    <label><input type="radio" name="xs" value="current">Current tab</label><label><input type="radio" name="xs" value="all">All tabs</label>
    <button id="xClose">Close</button><button id="xGo" disabled>Export</button></div>
  <div role="tablist">${TABS.map((t, i) => `<button role="tab" data-tab="${i}" aria-selected="${i === 0}">${t}</button>`).join('')}</div>
  <div class="tile" role="button" tabindex="0" data-tab="1" aria-pressed="false"><h3>Total invoiced</h3><div id="tiv">$333M</div>
    <div><span>Rebate IDs</span><span>6</span></div><div><span>Net adjustments</span><span>-$5.22M</span></div><div><span>Average per quarter</span><span>$111M</span></div></div>
  <div class="tile" role="button" tabindex="0" data-tab="2" aria-pressed="false"><h3>Total rebate guarantee</h3><div>$332M</div>
    <div><span>Invoiced to guarantee ratio</span><span>100%</span></div><div><span>Guarantee variance</span><span>$1.00M</span></div><div><span>Guarantee collection variance</span><span>-$107M</span></div></div>
  <div class="tile" role="button" tabindex="0" data-tab="3" aria-pressed="false"><h3>Collected rebates</h3><div>$225M</div>
    <div><span>% of Invoiced</span><span>67%</span></div><div><span>% of Guaranteed</span><span>68%</span></div><div><span>Remaining rebates</span><span>$108M</span></div></div>
  <div class="tile" role="button" tabindex="0" data-tab="4" aria-pressed="false"><h3>Paid rebates</h3><div>$332M</div>
    <div><span>% Collected</span><span>147.8%</span></div><div><span>Due, not yet distributed</span><span>$746K</span></div></div>
  <div data-panel="0"><section role="region" aria-label="Invoiced, collected and guaranteed by quarter"><h3>Invoiced, collected and guaranteed by quarter</h3><canvas width="900" height="200"></canvas></section></div>
  <div data-panel="1" class="hidden">
    <section role="region" aria-label="Invoiced trend"><h3>Invoiced trend <small>| Click a bar to see year and quarter details.</small></h3>
      <canvas id="cv" width="900" height="300" style="width:900px;height:300px;border:1px solid #ccc"></canvas>
      <a href="#" onclick="vd.classList.toggle('hidden');return false">▸ View data</a>
      <table id="vd" class="hidden"><thead><tr><th>Quarter</th><th>Total invoiced</th></tr></thead><tbody>
        ${BARS.map(([q, v]) => `<tr><td>${q}</td><td>${money(v)}</td></tr>`).join('')}</tbody></table></section>
    <h3>Invoiced detail</h3>
    <table><thead><tr><th>Quarter</th><th>Original</th><th>Adjustments</th><th>Adjusted invoices</th></tr></thead>
      <tbody><tr><td>2026Q1</td><td>$110,410,617.76</td><td>($2,305,788.54)</td><td>$108,104,829.22</td></tr>
      <tr><td>Total</td><td>$338,351,319.82</td><td>($5,221,207.99)</td><td>$333,130,111.83</td></tr></tbody></table>
  </div>
  <div data-panel="2" class="hidden"><section role="region" aria-label="Guarantee vs collected by quarter"><h3>Guarantee vs collected by quarter</h3></section></div>
  <div data-panel="3" class="hidden"><section role="region" aria-label="Invoiced vs collected by quarter"><h3>Invoiced vs collected by quarter</h3></section>
    <section class="widget"><h3>Over/under on collections</h3><p>Pending</p><p class="sub">No governed definition yet – waiting for the BI team (metrics catalog).</p></section></div>
  <div data-panel="4" class="hidden"><section class="widget"><h3>Paid ahead of collections</h3><p>Pending</p><p class="sub">No governed definition yet – waiting for the BI team (metrics catalog).</p></section></div>
</div>
<div id="drill" class="hidden" role="dialog" aria-label="Drill-down"><h2 id="drillTitle"></h2><p id="drillSub"></p><h3>Invoice detail by rebate ID</h3><table id="drillTable"><thead><tr><th>Rebate ID</th><th>Original</th><th>Adjustments</th><th>Adjusted</th></tr></thead><tbody></tbody></table><button id="drillClose">Close</button></div>
</main>
</div>
<script>
  const user = sessionStorage.getItem('msal.user') || '';
  const external = /ext/i.test(user);
  if (sessionStorage.getItem('msal.token')) {
    if (external && !/rebate-dashboard/.test(location.hash)) document.getElementById('denied').classList.remove('hidden');
    else shell.style.display = 'block';
  }
  fetch('directline/r3/scope-options/rebate?user=' + encodeURIComponent(user)).then(r => r.json()).then(d => {
    mcList.innerHTML = d.masterClients.map(c => '<label><input type="checkbox" data-v="' + c.replace(/&/g,'&amp;') + '">' + c.replace(/&/g,'&amp;') + '</label>').join('');
    wireList('mc', 'mcList');
  });
  const lists = ['mcList','ridList','asofList','fromList','toList'];
  const hideAll = () => lists.forEach(id => document.getElementById(id).classList.add('hidden'));
  function wireList(i, l) {
    document.getElementById(i).onclick = (e) => { e.stopPropagation(); hideAll(); document.getElementById(l).classList.remove('hidden'); };
    document.getElementById(l).onclick = (e) => e.stopPropagation();
    document.getElementById(l).querySelectorAll('input[type=checkbox]').forEach(cb => cb.onchange = () => { document.getElementById(i).value = cb.dataset.v; });
  }
  [['rid','ridList'],['asof','asofList'],['from','fromList'],['to','toList']].forEach(([i,l]) => wireList(i, l));
  // like CTE: Select All only selects, Clear All only clears; the box shows "All rebate IDs (3)" or the count
  const boxes = [...document.querySelectorAll('.rid')];
  const selectedIds = () => boxes.filter(b => b.checked).map(b => b.dataset.id);
  const showRid = () => { const n = selectedIds().length; rid.value = n === boxes.length ? 'All rebate IDs (' + n + ')' : n ? n + ' rebate IDs' : ''; };
  selAll.onclick = (e) => { e.preventDefault(); boxes.forEach(b => b.checked = true); showRid(); };
  clrAll.onclick = (e) => { e.preventDefault(); boxes.forEach(b => b.checked = false); showRid(); };
  boxes.forEach(b => b.onchange = showRid);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { hideAll(); exportMenu.classList.add('hidden'); xDialog.classList.add('hidden'); } });
  document.addEventListener('click', hideAll);

  // tabs and tiles (TLFSIMUP-234)
  function openTab(n) {
    document.querySelectorAll('[role=tab]').forEach(t => t.setAttribute('aria-selected', String(t.dataset.tab == n)));
    document.querySelectorAll('[data-panel]').forEach(p => p.classList.toggle('hidden', p.dataset.panel != n));
    document.querySelectorAll('.tile').forEach(t => t.setAttribute('aria-pressed', String(t.dataset.tab == n)));
  }
  document.querySelectorAll('[role=tab]').forEach(t => t.onclick = () => openTab(t.dataset.tab));
  document.querySelectorAll('.tile').forEach(t => t.onclick = () => openTab(t.dataset.tab));

  // data call (TLFSIMUP-238)
  apply.onclick = async () => {
    err.classList.add('hidden');
    try {
      const r = await fetch('directline/r3/query', { method: 'POST', body: '{}' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      await new Promise(r => setTimeout(r, 300));
      asofText.textContent = 'Data as of ' + asof.value;
      tiv.textContent = asof.value === 'Aug 2026' ? '$320M' : '$333M';
      data.classList.remove('hidden');
    } catch (e) {
      data.classList.add('hidden');
      err.textContent = "We couldn't load the dashboard data. Please try again.";
      err.classList.remove('hidden');
    }
  };

  // export (TLFSIMUP-606)
  exportBtn.onclick = (e) => { e.stopPropagation(); exportMenu.classList.toggle('hidden'); };
  let xFormat = 'pdf';
  exportMenu.querySelectorAll('.xi').forEach(b => b.onclick = () => {
    exportMenu.classList.add('hidden');
    xFormat = b.dataset.f;
    xTitle.textContent = 'Export dashboard as ' + (xFormat === 'pdf' ? 'PDF' : 'PPT');
    document.querySelectorAll('input[name=xs]').forEach(r => r.checked = false);
    xGo.disabled = true;
    xDialog.classList.remove('hidden');
  });
  document.querySelectorAll('input[name=xs]').forEach(r => r.onchange = () => { xGo.disabled = false; });
  xClose.onclick = () => xDialog.classList.add('hidden');
  xGo.onclick = async () => {
    xDialog.classList.add('hidden');
    const qs = new URLSearchParams({ format: xFormat, client: mc.value.replace(/\\s*\\(.*$/, ''), asof: asof.value, from: from.value, to: to.value });
    try {
      const r = await fetch('/api/export?' + qs);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const blob = await r.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'Rebates-hub.' + (xFormat === 'pdf' ? 'pdf' : 'pptx');
      document.body.appendChild(a); a.click(); a.remove();
    } catch (e) {
      err.textContent = 'Export could not be completed. Please try again.';
      err.classList.remove('hidden');
    }
  };

  // canvas chart drawn like CTE: bars NOT in equal slots, a line across them; a click on a bar opens its drill-down (TLFSIMUP-224)
  const BARS = ${JSON.stringify(BARS)};
  const RECTS = [[0.17, 0.045], [0.47, 0.045], [0.77, 0.045]].map(([cx, w], i) => ({ x: (cx - w / 2) * 900, w: w * 900, y: 300 - 30 - BARS[i][1] / 1e6 * 1.2, h: BARS[i][1] / 1e6 * 1.2 }));
  (() => {
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 900, 300);
    ctx.strokeStyle = '#ddd'; for (let y = 40; y < 280; y += 40) { ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(880, y); ctx.stroke(); }
    ctx.fillStyle = '#1f5e6e'; RECTS.forEach(r => ctx.fillRect(r.x, r.y, r.w, r.h));
    ctx.strokeStyle = '#4fd1b5'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(150, 220); ctx.lineTo(430, 225); ctx.lineTo(700, 120); ctx.stroke();
    ctx.fillStyle = '#333'; ctx.font = '11px sans-serif'; BARS.forEach(([q], i) => ctx.fillText(q, RECTS[i].x, 290));
  })();
  cv.onclick = (e) => {
    const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) * 900 / r.width, y = (e.clientY - r.top) * 300 / r.height;
    const i = RECTS.findIndex(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (i < 0) return;
    const [q, v] = BARS[i];
    drillTitle.textContent = q + ' Invoiced';
    drillSub.textContent = '3 rebate IDs';
    const parts = [['132681', Math.round(v * 0.7 * 100) / 100], ['131054', Math.round(v * 0.25 * 100) / 100]];
    parts.push(['131320', Math.round((v - parts[0][1] - parts[1][1]) * 100) / 100]);
    const m = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    drillTable.tBodies[0].innerHTML = parts.map(([id, n]) => '<tr><td>' + id + ' · CENTRAL STATES HEALTH</td><td>' + m(n * 1.02) + '</td><td>(' + m(n * 0.02) + ')</td><td>' + m(n) + '</td></tr>').join('')
      + '<tr><td>Total</td><td>' + m(v * 1.02) + '</td><td>(' + m(v * 0.02) + ')</td><td>' + m(v) + '</td></tr>';
    drill.classList.remove('hidden');
  };
  document.getElementById('drillClose').onclick = () => drill.classList.add('hidden');
  window.__state = () => ({ rid: rid.value, selected: selectedIds() });
</script>`;
}
