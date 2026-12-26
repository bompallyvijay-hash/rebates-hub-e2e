import * as http from 'http';
import { AddressInfo } from 'net';

/**
 * Offline replica of the myPBM sign-in (Azure AD B2C) screens and a minimal
 * Rebates Hub page, used only by tests/unit/login-flow.spec.ts.
 * Text, labels and button names copy the real CTE screens; values copy the
 * CTE Central States Q1–Q3 2026 screenshots.
 *
 * Two servers on different origins, like the real thing:
 *   app  – http://127.0.0.1:<port>/tuf-client-reporting-ui/#/rebate-dashboard
 *   b2c  – http://localhost:<port>/b2c/...
 */
export interface MockMyPbm {
  appOrigin: string;
  b2cOrigin: string;
  /** last code "emailed" by Get Code / Get New Code */
  lastCode(): string | null;
  codesSent(): number;
  close(): Promise<void>;
}

const page = (title: string, body: string) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<style>.hidden{display:none}.error{color:#c00}body{font-family:sans-serif;color:#333333}</style></head><body>${body}</body></html>`;

export async function startMockMyPbm(opts: { password: string; email: string }): Promise<MockMyPbm> {
  let code: string | null = null;
  let sent = 0;
  let appOrigin = '';
  let b2cOrigin = '';

  const b2c = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://x');
    if (url.pathname === '/b2c/authorize') {
      res.setHeader('content-type', 'text/html');
      res.end(page('Sign in', `
        <h1>myPBM</h1><h2>Sign In</h2>
        <div class="error pageLevel" aria-hidden="true" style="display:none" id="pageErr"></div>
        <form id="f">
        <!-- same element as the real CTE page (26 Dec 2026) -->
        <input id="signin-email" class="inputText" type="email" placeholder="" aria-label="Email Address" autocomplete="email">
        <div id="pwdBlock" class="hidden"><label for="signin-password">Password</label><input id="signin-password" type="password">
          <label><input type="checkbox"> Show password</label></div>
        <label><input type="checkbox" id="rememberMe"> Remember me</label>
        ${url.searchParams.get('btn') === 'icon'
          ? '<button id="go" aria-label="→" style="width:40px">→</button>'
          : '<button id="signin-submit" style="text-transform:capitalize">Sign in</button>'}
        </form>
        <script>
          const pwdBlock = document.getElementById('pwdBlock');
          f.onsubmit = async (e) => {
            e.preventDefault();
            if (pwdBlock.classList.contains('hidden')) { pwdBlock.classList.remove('hidden'); return; }
            const r = await fetch('/b2c/check', { method: 'POST', body: JSON.stringify({ email: document.getElementById('signin-email').value, password: document.getElementById('signin-password').value }) });
            if (r.ok) location.href = '/b2c/confirmed';
            else { pageErr.textContent = 'Your password is incorrect.'; pageErr.style.display = 'block'; }
          };
        </script>`));
      return;
    }
    if (url.pathname === '/b2c/unknown') {
      res.setHeader('content-type', 'text/html');
      res.end(page('Something new', '<h2>Choose an account</h2><button id="pick">Next step</button><label for="x">Account number</label><input id="x">'));
      return;
    }
    if (url.pathname === '/b2c/check' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const b = JSON.parse(body);
        res.statusCode = b.email === opts.email && b.password === opts.password ? 200 : 401;
        res.end();
      });
      return;
    }
    if (url.pathname === '/b2c/sendcode') {
      code = String(100000 + Math.floor(Math.random() * 899999));
      sent++;
      res.end('ok');
      return;
    }
    if (url.pathname === '/b2c/verify') {
      res.statusCode = url.searchParams.get('code') === code ? 200 : 400;
      res.end();
      return;
    }
    if (url.pathname === '/b2c/confirmed') {
      res.setHeader('content-type', 'text/html');
      res.end(page('Verification', `
        <h2>Verification Required</h2>
        <p id="info">Please enter your email address to receive a verification code.</p>
        <label for="email">Email Address</label><input id="email" value="${opts.email}" readonly>
        <div class="verificationErrorText error" style="display:none" id="codeErr"></div>
        <div id="codeBlock" class="hidden"><label for="emailVerificationCode">Verification Code</label><input id="emailVerificationCode"></div>
        <button id="emailVerificationControl_but_send_code">Send verification code</button>
        <button id="emailVerificationControl_but_verify_code" class="hidden">Verify code</button>
        <button id="emailVerificationControl_but_send_new_code" class="hidden">Send new code</button>
        <button id="continue" class="hidden">Continue</button>
        <button id="cancel">Cancel</button>
        <script>
          const show = (...els) => els.forEach(e => e.classList.remove('hidden'));
          const hide = (...els) => els.forEach(e => e.classList.add('hidden'));
          const send = document.getElementById('emailVerificationControl_but_send_code');
          const verify = document.getElementById('emailVerificationControl_but_verify_code');
          const resend = document.getElementById('emailVerificationControl_but_send_new_code');
          send.onclick = async () => { await fetch('/b2c/sendcode'); hide(send);
            info.textContent = 'A verification code was sent to your email address. Please enter the code to continue.';
            show(codeBlock, verify, resend); };
          resend.onclick = async () => { await fetch('/b2c/sendcode'); };
          verify.onclick = async () => {
            const r = await fetch('/b2c/verify?code=' + emailVerificationCode.value);
            if (!r.ok) { codeErr.textContent = 'The verification code you have entered does not match our records.'; codeErr.style.display = 'block'; return; }
            codeErr.style.display = 'none';
            info.textContent = 'Email address verified. You can now continue.';
            hide(codeBlock, verify, resend); show(continueBtn);
          };
          const continueBtn = document.getElementById('continue');
          continueBtn.onclick = () => { location.href = '${'${APP}'}' + '/tuf-client-reporting-ui/?code=signed-in#/rebate-dashboard'; };
        </script>`).replace('${APP}', appOrigin));
      return;
    }
    res.statusCode = 404;
    res.end();
  });

  const app = http.createServer((req, res) => {
    res.setHeader('content-type', 'text/html');
    res.end(page('myInsights', `
      <script>
        // Like the real app (MSAL): the page loads FIRST, then redirects to sign-in after a moment
        const q = new URLSearchParams(location.search);
        if (q.get('code')) { sessionStorage.setItem('msal.token', 'tok-' + Date.now()); history.replaceState(null, '', location.pathname + location.hash); }
        if (!sessionStorage.getItem('msal.token')) setTimeout(() => {
          location.href = '${'${B2C}'}/b2c/authorize?response_type=code' + (localStorage.getItem('btn') ? '&btn=' + localStorage.getItem('btn') : '');
        }, 1500);
      </script>
      <header>myInsights powered by myPBM <span>Give feedback</span></header>
      <div id="shell" style="display:none">
      <nav><span>Rebate Hub</span><span>Hide Menu</span></nav>
      <main>
      <h1>Welcome, Vijaya</h1>
      <p>All fields are required. Make your selections, then choose Apply.</p>
      <!-- filters as recorded on CTE: a text box that opens a list of checkboxes -->
      <label for="mc">Master client</label><input id="mc" readonly value="">
      <div id="mcList" class="hidden list"><label><input type="checkbox" data-v="CENTRAL STATES H&amp;W FU (1008822)">CENTRAL STATES H&amp;W FU (1008822)</label><label><input type="checkbox" data-v="SHARP HEALTH PLAN (2672181)">SHARP HEALTH PLAN (2672181)</label></div>
      <label for="rid">Rebate ID</label><input id="rid" readonly value="All rebate IDs (6)">
      <div id="ridList" class="hidden list"><button id="selAll">Select All</button><button class="rid">00120940</button><button class="rid">131054</button></div>
      <label for="asof">As-of month</label><input id="asof" readonly value="Oct 2026">
      <div id="asofList" class="hidden list"><label><input type="checkbox" data-v="Oct 2026">Oct 2026</label><label><input type="checkbox" data-v="Nov 2026">Nov 2026</label></div>
      <label for="from">From (Quarter)</label><input id="from" readonly value="Q4 2025">
      <div id="fromList" class="hidden list"><label><input type="checkbox" data-v="Q4 2025">Q4 2025</label><label><input type="checkbox" data-v="Q1 2026">Q1 2026</label></div>
      <label for="to">To (Quarter)</label><input id="to" readonly value="Q2 2026">
      <div id="toList" class="hidden list"><label><input type="checkbox" data-v="Q2 2026">Q2 2026</label><label><input type="checkbox" data-v="Q3 2026">Q3 2026</label></div>
      <button id="apply">Apply</button>
      <div id="data" class="hidden">
        <h2>Rebates hub</h2> <span>Data as of Nov 2026</span> <button>Export</button>
        <div role="tablist"><button role="tab">Overview</button><button role="tab">Invoiced</button><button role="tab">Rebate Guarantee</button><button role="tab">Collected</button><button role="tab">Paid</button></div>
        <div role="button" tabindex="0"><h3>Total invoiced</h3><div>$333M</div>
          <div><span>Rebate IDs</span><span>6</span></div><div><span>Net adjustments</span><span>-$5.22M</span></div><div><span>Average per quarter</span><span>$111M</span></div></div>
        <div role="button" tabindex="0"><h3>Total rebate guarantee</h3><div>$332M</div>
          <div><span>Invoiced to guarantee ratio</span><span>100%</span></div><div><span>Guarantee variance</span><span>$1.00M</span></div><div><span>Guarantee collection variance</span><span>-$107M</span></div></div>
        <div role="button" tabindex="0"><h3>Collected rebates</h3><div>$225M</div>
          <div><span>% of Invoiced</span><span>67%</span></div><div><span>% of Guaranteed</span><span>68%</span></div><div><span>Remaining rebates</span><span>$108M</span></div></div>
        <div role="button" tabindex="0"><h3>Paid rebates</h3><div>$332M</div>
          <div><span>% Collected</span><span>147.8%</span></div><div><span>Due, not yet distributed</span><span>$746K</span></div></div>
        <section role="region" aria-label="Invoiced trend"><h3>Invoiced trend <small>| Click a bar to see year and quarter details.</small></h3>
          <canvas id="cv" width="900" height="300" style="width:900px;height:300px;border:1px solid #ccc"></canvas>
          <a href="#" onclick="vd.classList.toggle('hidden');return false">▸ View data</a>
          <table id="vd" class="hidden"><thead><tr><th>Quarter</th><th>Total invoiced</th></tr></thead><tbody>
            <tr><td>2026Q1</td><td>$108,104,829.22</td></tr><tr><td>2026Q2</td><td>$112,810,580.82</td></tr><tr><td>2026Q3</td><td>$112,214,701.79</td></tr></tbody></table></section>
        <h3>Invoiced detail</h3>
        <table><thead><tr><th>Quarter</th><th>Original</th><th>Adjustments</th><th>Adjusted invoices</th></tr></thead>
          <tbody><tr><td>2026Q1</td><td>$110,410,617.76</td><td>($2,305,788.54)</td><td>$108,104,829.22</td></tr>
          <tr><td>Total</td><td>$338,351,319.82</td><td>($5,221,207.99)</td><td>$333,130,111.83</td></tr></tbody></table>
      </div>
      <div id="drill" class="hidden" role="dialog"><h2 id="drillTitle"></h2><button id="drillClose">Close</button></div>
      </main>
      </div>
      <script>
        if (sessionStorage.getItem('msal.token')) shell.style.display = 'block';
        const lists = ['mcList','ridList','asofList','fromList','toList'];
        const hideAll = () => lists.forEach(id => document.getElementById(id).classList.add('hidden'));
        [['mc','mcList'],['rid','ridList'],['asof','asofList'],['from','fromList'],['to','toList']].forEach(([i,l]) => {
          document.getElementById(i).onclick = (e) => { e.stopPropagation(); hideAll(); document.getElementById(l).classList.remove('hidden'); };
          document.getElementById(l).onclick = (e) => e.stopPropagation();
          document.getElementById(l).querySelectorAll('input[type=checkbox]').forEach(cb => cb.onchange = () => { document.getElementById(i).value = cb.dataset.v; });
        });
        // Select All toggles: all → none → all
        let selected = new Set(['00120940','131054']);
        const showRid = () => rid.value = selected.size === 2 ? 'All rebate IDs (6)' : selected.size ? [...selected].join(', ') : 'Select rebate IDs';
        selAll.onclick = () => { selected = selected.size === 2 ? new Set() : new Set(['00120940','131054']); showRid(); };
        document.querySelectorAll('.rid').forEach(b => b.onclick = () => { selected.has(b.textContent) ? selected.delete(b.textContent) : selected.add(b.textContent); showRid(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideAll(); });
        document.addEventListener('click', hideAll);
        apply.onclick = () => setTimeout(() => data.classList.remove('hidden'), 300);
        // canvas chart: 3 equal slots; a click opens the quarter's drill-down
        cv.onclick = (e) => {
          const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left - r.width * 0.08) / (r.width * 0.86);
          if (x < 0 || x >= 1) return;
          drillTitle.textContent = ['2026Q1','2026Q2','2026Q3'][Math.floor(x * 3)] + ' Invoiced'; drill.classList.remove('hidden');
        };
        document.getElementById("drillClose").onclick = () => drill.classList.add("hidden");
        window.__state = () => ({ rid: rid.value, selected: [...selected] });
      </script>`).replace('${B2C}', b2cOrigin));
  });

  const listen = (srv: http.Server) => new Promise<number>((r) => srv.listen(0, '127.0.0.1', () => r((srv.address() as AddressInfo).port)));
  appOrigin = `http://127.0.0.1:${await listen(app)}`;
  b2cOrigin = `http://localhost:${await listen(b2c)}`;   // different origin, like b2clogin.com

  return {
    appOrigin,
    b2cOrigin,
    lastCode: () => code,
    codesSent: () => sent,
    close: async () => { await new Promise((r) => app.close(r)); await new Promise((r) => b2c.close(r)); },
  };
}
