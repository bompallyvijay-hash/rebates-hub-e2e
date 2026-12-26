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
        <label for="signInName">Email Address</label><input id="signInName" type="email">
        <div id="pwdBlock" class="hidden"><label for="password">Password</label><input id="password" type="password">
          <label><input type="checkbox"> Show password</label></div>
        <label><input type="checkbox" id="rememberMe"> Remember me</label>
        <button id="next">Sign In</button>
        <script>
          next.onclick = async () => {
            if (pwdBlock.classList.contains('hidden')) { pwdBlock.classList.remove('hidden'); return; }
            const r = await fetch('/b2c/check', { method: 'POST', body: JSON.stringify({ email: signInName.value, password: password.value }) });
            if (r.ok) location.href = '/b2c/confirmed';
            else { pageErr.textContent = 'Your password is incorrect.'; pageErr.style.display = 'block'; }
          };
        </script>`));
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
        <button id="send">Get Code</button>
        <button id="verify" class="hidden">Verify Code</button>
        <button id="resend" class="hidden">Get New Code</button>
        <button id="continue" class="hidden">Continue</button>
        <button id="cancel">Cancel</button>
        <script>
          const show = (...els) => els.forEach(e => e.classList.remove('hidden'));
          const hide = (...els) => els.forEach(e => e.classList.add('hidden'));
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
        // Like MSAL: the token lives in sessionStorage; no token → go to the B2C sign-in page
        const q = new URLSearchParams(location.search);
        if (q.get('code')) { sessionStorage.setItem('msal.token', 'tok-' + Date.now()); history.replaceState(null, '', location.pathname + location.hash); }
        if (!sessionStorage.getItem('msal.token')) location.href = '${'${B2C}'}/b2c/authorize?response_type=code';
      </script>
      <header>myInsights powered by myPBM <span>Give feedback</span></header>
      <nav><span>Rebate Hub</span><span>Hide Menu</span></nav>
      <h1>Welcome, Vijaya</h1>
      <p>All fields are required. Make your selections, then choose Apply.</p>
      <label>Master client</label>
      <button id="mc" aria-haspopup="listbox">Select</button>
      <ul role="listbox" id="mcList" class="hidden"><li role="option">CENTRAL STATES H&amp;W FU</li><li role="option">SHARP HEALTH PLAN</li></ul>
      <label>Rebate ID</label>
      <button id="rid" aria-haspopup="listbox">Select</button>
      <ul role="listbox" id="ridList" class="hidden"><li role="option">All rebate IDs (6)</li><li role="option">131054 · CENTRAL STATES HEALTH</li></ul>
      <label>As-of month</label><select id="asof"><option>Oct 2026</option><option>Nov 2026</option></select>
      <label>From (Quarter)</label><select id="from"><option>Q4 2025</option><option>Q1 2026</option></select>
      <label>To (Quarter)</label><select id="to"><option>Q2 2026</option><option>Q3 2026</option></select>
      <button id="apply">Apply</button>
      <div id="data" class="hidden">
        <h2>Rebates hub</h2> <span>Data as of Nov 2026</span> <button>Export</button>
        <div role="tablist"><span>Overview</span><span>Invoiced</span><span>Rebate Guarantee</span><span>Collected</span><span>Paid</span></div>
        <section><h3>Total invoiced</h3><div>$333M</div>
          <div><span>Rebate IDs</span><span>6</span></div><div><span>Net adjustments</span><span>-$5.22M</span></div><div><span>Average per quarter</span><span>$111M</span></div></section>
        <section><h3>Total rebate guarantee</h3><div>$332M</div>
          <div><span>Invoiced to guarantee ratio</span><span>100%</span></div><div><span>Guarantee variance</span><span>$1.00M</span></div><div><span>Guarantee collection variance</span><span>-$107M</span></div></section>
        <section><h3>Collected rebates</h3><div>$225M</div>
          <div><span>% of Invoiced</span><span>67%</span></div><div><span>% of Guaranteed</span><span>68%</span></div><div><span>Remaining rebates</span><span>$108M</span></div></section>
        <section><h3>Paid rebates</h3><div>$332M</div>
          <div><span>% Collected</span><span>147.8%</span></div><div><span>Due, not yet distributed</span><span>$746K</span></div></section>
        <section><h3>Invoiced trend <small>| Click a bar to see year and quarter details.</small></h3><svg width="10" height="10"></svg>
          <a href="#" onclick="vd.classList.toggle('hidden');return false">▸ View data</a>
          <table id="vd" class="hidden"><thead><tr><th>Quarter</th><th>Total invoiced</th></tr></thead><tbody><tr><td>2026Q1</td><td>$108,104,829.22</td></tr></tbody></table></section>
        <h3>Invoiced detail</h3>
        <table><thead><tr><th>Quarter</th><th>Original</th><th>Adjustments</th><th>Adjusted invoices</th></tr></thead>
          <tbody><tr><td>2026Q1</td><td>$110,410,617.76</td><td>($2,305,788.54)</td><td>$108,104,829.22</td></tr>
          <tr><td>Total</td><td>$338,351,319.82</td><td>($5,221,207.99)</td><td>$333,130,111.83</td></tr></tbody></table>
      </div>
      <script>
        const pickFrom = (btn, list) => { btn.onclick = () => list.classList.toggle('hidden');
          list.querySelectorAll('li').forEach(li => li.onclick = () => { btn.textContent = li.textContent; list.classList.add('hidden'); }); };
        pickFrom(mc, mcList); pickFrom(rid, ridList);
        apply.onclick = () => setTimeout(() => data.classList.remove('hidden'), 300);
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
