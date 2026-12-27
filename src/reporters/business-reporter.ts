import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';
import ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';
import { ATTACHMENT_NAME, ValidationCheck } from '../engine/validation-recorder';
import { BusinessStep, STEPS_ATTACHMENT } from '../engine/step-runner';
import { Story, loadStories } from '../engine/stories';
import { formatValue } from '../utils/value-parser';
import { ENVIRONMENTS } from '../../config/environments';

/**
 * Business report: one self-contained HTML page (open it in any browser, attach it
 * to an email, print to PDF) plus an Excel workbook with every value checked.
 *
 *   reports/business/index.html
 *   reports/business/Rebates-Hub-Test-Results.xlsx
 *   reports/business/results.json
 */
type Status = 'passed' | 'failed' | 'skipped' | 'flaky';

interface TestRow {
  id: string;
  title: string;
  suite: string;
  category: string;
  project: string;
  status: Status;
  durationMs: number;
  error?: string;
  skipReason?: string;
  checks: ValidationCheck[];
  screenshots: string[];
  /** plain-English steps (StepRunner) */
  steps: BusinessStep[];
  /** step index → screenshot path */
  stepShots: Record<number, string>;
  /** user stories this test belongs to (from @story-… tags) */
  stories: string[];
  /** acceptance criteria named in the title, e.g. "(AC1, AC3)" */
  titleCriteria: string[];
}

type CritStatus = 'passed' | 'failed' | 'not-run' | 'manual' | 'later';
interface CritRow { story: Story; id: string; text: string; status: CritStatus; tests: string[]; note?: string }

/** "(AC2–AC5)" / "(AC1, AC3)" in a test title → ["AC2","AC3","AC4","AC5"] */
function criteriaInTitle(title: string): string[] {
  const m = title.match(/\((AC\d+(?:\s*[–-]\s*AC\d+)?(?:\s*,\s*AC\d+(?:\s*[–-]\s*AC\d+)?)*)\)/);
  if (!m) return [];
  return m[1].split(/\s*,\s*/).flatMap((part) => {
    const r = part.match(/AC(\d+)\s*[–-]\s*AC(\d+)/);
    if (!r) return [part.trim()];
    const out: string[] = [];
    for (let i = Number(r[1]); i <= Number(r[2]); i++) out.push(`AC${i}`);
    return out;
  });
}

const CATEGORY_BY_TAG: [RegExp, string][] = [
  [/@data/, 'Data accuracy'],
  [/@story-/, 'User stories'],
  [/@security/, 'Security'],
  [/@perf/, 'Performance'],
  [/@a11y/, 'Accessibility'],
  [/@functional/, 'Functionality'],
  [/@unit/, 'Framework self-test'],
];
const CATEGORY_ORDER = ['Sign-in', 'Data accuracy', 'User stories', 'Functionality', 'Security', 'Performance', 'Accessibility', 'Framework self-test', 'Other'];

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const strip = (s: string) => s.replace(/\s*@[\w-]+/g, '').trim();
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);

function fmtDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}
function diffText(c: ValidationCheck): string {
  if (c.status === 'passed' && typeof c.difference === 'number' && Math.abs(c.difference) > 0.005) return 'within display rounding';
  return show(c.difference, c.format);
}
function show(v: unknown, format?: string): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'number') return formatValue(v, format);
  return String(v);
}

export default class BusinessReporter implements Reporter {
  private rows = new Map<string, TestRow>();
  private start = new Date();
  private outDir: string;
  private config!: FullConfig;

  constructor(options: { outputDir?: string } = {}) {
    this.outDir = path.resolve(options.outputDir || 'reports/business');
  }

  onBegin(config: FullConfig, _suite: Suite): void {
    this.config = config;
    this.start = new Date();
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const full = test.titlePath().filter(Boolean);
    const project = test.parent.project()?.name || '';
    const tagText = [...full, ...(test.tags || [])].join(' ');
    let category = CATEGORY_BY_TAG.find(([re]) => re.test(tagText))?.[1] || 'Other';
    if (project === 'setup') category = 'Sign-in';
    if (project === 'unit') category = 'Framework self-test';

    const checks: ValidationCheck[] = [];
    const screenshots: string[] = [];
    const steps: BusinessStep[] = [];
    const stepShotBodies: Record<number, Buffer> = {};
    for (const a of result.attachments) {
      if (a.name === ATTACHMENT_NAME && a.body) checks.push(...(JSON.parse(a.body.toString()) as ValidationCheck[]));
      else if (a.name === STEPS_ATTACHMENT && a.body) steps.push(...(JSON.parse(a.body.toString()) as BusinessStep[]));
      else if (/^step-\d+$/.test(a.name) && a.body) stepShotBodies[Number(a.name.slice(5))] = a.body;
      else if (a.contentType.startsWith('image/') && a.path && fs.existsSync(a.path)) screenshots.push(a.path);
    }
    const stories = [...new Set((tagText.match(/@story-[\w-]+/g) || []).map((t) => t.slice(7)))];
    const prev = this.rows.get(test.id);
    let status: Status = result.status === 'passed' ? 'passed' : result.status === 'skipped' ? 'skipped' : 'failed';
    if (status === 'passed' && prev?.status === 'failed') status = 'flaky';

    const skip = test.annotations.find((a) => a.type === 'skip')?.description || (result.status === 'skipped' ? 'Skipped' : undefined);
    this.rows.set(test.id, {
      id: test.id,
      title: strip(test.title) + (/@external\b/.test(tagText) ? ' · external user' : /@internal\b/.test(tagText) ? ' · internal user' : ''),
      suite: strip(full.slice(2, -1).join(' › ')) || path.basename(test.location.file),
      category,
      project,
      status,
      durationMs: result.duration,
      error: result.errors.map((e) => (e.message || '').replace(/\u001b\[[0-9;]*m/g, '')).join('\n').slice(0, 2500) || undefined,
      skipReason: status === 'skipped' ? skip : undefined,
      checks: status === 'skipped' ? [] : checks,
      screenshots,
      steps,
      stepShots: this.saveStepShots(test.id, stepShotBodies),
      stories,
      titleCriteria: criteriaInTitle(test.title),
    });
  }

  private saveStepShots(id: string, bodies: Record<number, Buffer>): Record<number, string> {
    const out: Record<number, string> = {};
    if (!Object.keys(bodies).length) return out;
    fs.mkdirSync(path.join(this.outDir, 'assets'), { recursive: true });
    for (const [i, body] of Object.entries(bodies)) {
      const name = `${id.slice(0, 12)}-step${i}.png`;
      fs.writeFileSync(path.join(this.outDir, 'assets', name), body);
      out[Number(i)] = `assets/${name}`;
    }
    return out;
  }

  /** Status of every acceptance criterion in config/stories.yaml, from the steps, checks and titles of the tests. */
  private coverage(rows: TestRow[]): CritRow[] {
    const out: CritRow[] = [];
    const rank: Record<string, number> = { failed: 3, passed: 2, 'not-run': 1 };
    for (const story of loadStories()) {
      for (const [id, c] of Object.entries(story.criteria)) {
        const ref = `${story.id} ${id}`;
        if (c.automation !== 'automated') { out.push({ story, id, text: c.text, status: c.automation, tests: [], note: c.note }); continue; }
        let status: CritStatus = 'not-run';
        const tests = new Set<string>();
        const bump = (st: string, title: string) => { tests.add(title); if ((rank[st] || 0) > (rank[status] || 0)) status = st as CritStatus; };
        for (const r of rows) {
          const inSteps = r.steps.filter((st) => st.criteria.includes(ref));
          for (const st of inSteps) bump(st.status === 'failed' ? 'failed' : st.status === 'passed' ? 'passed' : 'not-run', r.title);
          for (const ch of r.checks.filter((x) => x.criteria?.includes(ref))) bump(ch.status === 'failed' ? 'failed' : ch.status === 'passed' ? 'passed' : 'not-run', r.title);
          // a test that was skipped or failed before its steps: use the criteria in its title / story tag
          if (!inSteps.length && r.stories.includes(story.id) && (r.titleCriteria.includes(id) || (!r.titleCriteria.length && !r.steps.length))) {
            bump(r.status === 'failed' ? 'failed' : r.status === 'skipped' ? 'not-run' : r.status === 'passed' || r.status === 'flaky' ? 'passed' : 'not-run', r.title);
          }
        }
        out.push({ story, id, text: c.text, status, tests: [...tests], note: c.note });
      }
    }
    return out;
  }

  async onEnd(result: FullResult): Promise<void> {
    fs.mkdirSync(path.join(this.outDir, 'assets'), { recursive: true });
    const rows = [...this.rows.values()].filter((r) => r.project !== 'unit' || process.env.REPORT_INCLUDE_UNIT === 'true');
    // copy screenshots next to the report so the folder can be zipped and shared
    for (const r of rows) {
      r.screenshots = r.screenshots.map((p, i) => {
        const name = `${r.id.slice(0, 12)}-${i}${path.extname(p)}`;
        fs.copyFileSync(p, path.join(this.outDir, 'assets', name));
        return `assets/${name}`;
      });
    }
    const envName = (process.env.TEST_ENV || 'qa1') as keyof typeof ENVIRONMENTS;
    const meta = {
      env: `${ENVIRONMENTS[envName]?.label || envName}${process.env.REPORT_TITLE_SUFFIX ? ` ${process.env.REPORT_TITLE_SUFFIX}` : ''}`,
      url: process.env.BASE_URL || ENVIRONMENTS[envName]?.baseUrl || '',
      started: this.start,
      finished: new Date(),
      overall: result.status,
      browsers: [...new Set(rows.map((r) => r.project).filter((p) => p && p !== 'setup' && p !== 'unit'))].join(', ') || '—',
    };
    const coverage = this.coverage(rows);
    fs.writeFileSync(path.join(this.outDir, 'results.json'), JSON.stringify({ meta, coverage: coverage.map((c) => ({ ...c, story: c.story.id })), tests: rows }, null, 2));
    fs.writeFileSync(path.join(this.outDir, 'index.html'), this.html(rows, meta, coverage));
    await this.excel(rows, meta, coverage);
    // eslint-disable-next-line no-console
    console.log(`\n  Business report: ${path.join(this.outDir, 'index.html')}\n  Excel results:   ${path.join(this.outDir, 'Rebates-Hub-Test-Results.xlsx')}\n`);
  }

  // ======================================================================= HTML
  private html(rows: TestRow[], meta: { env: string; url: string; started: Date; finished: Date; browsers: string }, coverage: CritRow[]): string {
    const count = (s: Status) => rows.filter((r) => r.status === s).length;
    const passed = count('passed') + count('flaky'), failed = count('failed'), skipped = count('skipped');
    const executed = passed + failed;
    const allChecks = rows.flatMap((r) => r.checks.map((c) => ({ ...c, test: r })));
    const dataChecks = allChecks.filter((c) => c.kind === 'data');
    const dataRun = dataChecks.filter((c) => c.status === 'passed' || c.status === 'failed');
    const dataPassed = dataRun.filter((c) => c.status === 'passed').length;
    const issues = allChecks.filter((c) => c.status === 'failed');
    const failedSteps = rows.flatMap((r) => r.steps.filter((st) => st.status === 'failed' && !st.failedChecks).map((st) => ({ r, st })));
    const failedTestsWithoutChecks = rows.filter((r) => r.status === 'failed' && !r.checks.some((c) => c.status === 'failed') && !r.steps.some((st) => st.status === 'failed'));
    const openIssues = issues.length + failedSteps.length + failedTestsWithoutChecks.length;
    const automated = coverage.filter((c) => c.status === 'passed' || c.status === 'failed' || c.status === 'not-run');
    const critPassed = coverage.filter((c) => c.status === 'passed').length;
    const verdict = failed === 0 && executed > 0 ? ['Ready', 'ok', 'All executed tests passed'] :
      executed === 0 ? ['Not run', 'muted', 'No tests were executed'] : ['Attention needed', 'bad', `${openIssues} issue(s) to review`];

    const cats = CATEGORY_ORDER.map((c) => {
      const t = rows.filter((r) => r.category === c);
      return { c, total: t.length, p: t.filter((r) => r.status === 'passed' || r.status === 'flaky').length, f: t.filter((r) => r.status === 'failed').length, s: t.filter((r) => r.status === 'skipped').length };
    }).filter((x) => x.total);

    const scen = new Map<string, { name: string; p: number; f: number; n: number }>();
    for (const c of dataChecks) {
      const k = c.scenarioName || 'Other';
      const s = scen.get(k) || { name: k, p: 0, f: 0, n: 0 };
      if (c.status === 'passed') s.p++; else if (c.status === 'failed') s.f++; else s.n++;
      scen.set(k, s);
    }
    const sourceChecks = allChecks.filter((c) => c.kind === 'source');
    const perf = allChecks.filter((c) => c.kind === 'performance');

    const donut = this.donut([[passed, '#1f8a70', 'Passed'], [failed, '#c0392b', 'Failed'], [skipped, '#9aa5b1', 'Not run / not configured']]);
    const bars = cats.map((x) => {
      const w = (n: number) => (x.total ? (n / x.total) * 100 : 0);
      return `<div class="barrow"><div class="barlabel">${esc(x.c)}</div><div class="bar">
        <span style="width:${w(x.p)}%" class="seg ok" title="${x.p} passed"></span><span style="width:${w(x.f)}%" class="seg bad" title="${x.f} failed"></span><span style="width:${w(x.s)}%" class="seg muted" title="${x.s} not run"></span>
        </div><div class="barnum">${x.p}/${x.total - x.s}${x.s ? ` <small>(+${x.s} not run)</small>` : ''}</div></div>`;
    }).join('');

    const scenRows = [...scen.values()].map((s) => {
      const run = s.p + s.f, a = pct(s.p, run);
      return `<tr><td>${esc(s.name)}</td><td class="num">${s.p}</td><td class="num">${s.f}</td><td class="num">${s.n}</td>
        <td><div class="acc"><span style="width:${a}%" class="${s.f ? 'warnfill' : 'okfill'}"></span></div></td><td class="num"><b>${run ? a + '%' : '—'}</b></td></tr>`;
    }).join('') || `<tr><td colspan="6" class="muted">No data-validation scenarios ran in this environment.</td></tr>`;

    const issueRows = [
      ...issues.map((c) => `<tr><td><span class="chip bad">${esc(c.test.category)}</span></td><td><b>${esc(c.label)}</b>${c.rowLabel ? `<div class="sub">${esc(c.rowLabel)}</div>` : ''}<div class="sub">${esc(c.scenarioName || c.test.suite)}</div></td>
        <td class="num">${esc(show(c.expected, c.format))}</td><td class="num">${esc(c.actualDisplay ?? show(c.actual, c.format))}</td><td class="num">${esc(show(c.difference, c.format))}</td>
        <td class="sub">${esc(c.note || '')}${c.uiSource ? `<div>Where: ${esc(c.uiSource)}</div>` : ''}${c.formula ? `<div class="formula">${esc(c.formula)}</div>` : ''}</td></tr>`),
      ...failedSteps.map(({ r, st }) => `<tr><td><span class="chip bad">${esc(r.category)}</span></td><td><b>${esc(st.title)}</b><div class="sub">${esc(r.title)}</div>${st.criteria.length ? `<div class="sub">${st.criteria.map((c) => `<span class="crit">${esc(c)}</span>`).join(' ')}</div>` : ''}</td><td colspan="3"></td><td class="sub">${esc(st.note || 'Step failed')}${r.stepShots[st.index] ? `<div><a href="${esc(r.stepShots[st.index])}" target="_blank">screenshot</a></div>` : ''}</td></tr>`),
      ...failedTestsWithoutChecks.map((r) => `<tr><td><span class="chip bad">${esc(r.category)}</span></td><td><b>${esc(r.title)}</b><div class="sub">${esc(r.suite)}</div></td><td colspan="3"></td><td class="sub"><pre>${esc((r.error || '').split('\n').slice(0, 6).join('\n'))}</pre></td></tr>`),
    ].join('') || `<tr><td colspan="6" class="okline">No issues – every executed check matched.</td></tr>`;

    const details = cats.map((x) => {
      const tests = rows.filter((r) => r.category === x.c);
      return `<section class="card area" data-area="${esc(x.c)}"><h3>${esc(x.c)} <span class="count">${x.p} passed · ${x.f} failed · ${x.s} not run</span></h3>
        ${tests.map((t) => this.testBlock(t)).join('')}</section>`;
    }).join('');

    const perfBlock = perf.length ? `<section class="card"><h2>Performance</h2><table><thead><tr><th>Measure</th><th class="num">Result</th><th class="num">SLA</th><th>Status</th></tr></thead><tbody>
      ${perf.map((c) => `<tr><td>${esc(c.label)}</td><td class="num">${esc(show(c.actual, 'seconds'))}</td><td class="num">${typeof c.expected === 'number' ? `≤ ${c.expected} s` : '—'}</td><td>${this.chip(c.status)}</td></tr>`).join('')}
      </tbody></table></section>` : '';

    const srcPassed = sourceChecks.filter((c) => c.status === 'passed').length;
    const srcFailed = sourceChecks.filter((c) => c.status === 'failed').length;

    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rebates Hub – Test Results – ${esc(meta.env)}</title><style>${CSS}</style></head><body>
<header><div class="wrap"><div><div class="eyebrow">myInsights · Rebates Hub (Rebate Executive Dashboard)</div><h1>Test Results – ${esc(meta.env)}</h1>
<div class="meta">${esc(meta.started.toLocaleString())} · Duration ${fmtDuration(meta.finished.getTime() - meta.started.getTime())} · Browser ${esc(meta.browsers)} · ${esc(meta.url)}</div></div>
<div class="verdict ${verdict[1]}"><div class="v1">${esc(verdict[0])}</div><div class="v2">${esc(verdict[2])}</div></div></div></header>
<main class="wrap">
<section class="kpis">
  ${this.kpi('Tests passed', `${passed}<small>/${executed}</small>`, `${pct(passed, executed)}% of executed tests`, failed ? 'bad' : 'ok')}
  ${this.kpi('Dashboard values verified', `${dataPassed}<small>/${dataRun.length}</small>`, 'compared with the Rx Navigator source', dataRun.length && dataPassed < dataRun.length ? 'bad' : 'ok')}
  ${this.kpi('Data accuracy', dataRun.length ? `${pct(dataPassed, dataRun.length)}%` : '—', 'values matching to the displayed precision', dataRun.length && dataPassed < dataRun.length ? 'warn' : 'ok')}
  ${this.kpi('Open issues', String(openIssues), 'failed checks to review', openIssues ? 'bad' : 'ok')}
  ${this.kpi('Story criteria met', `${critPassed}<small>/${automated.length}</small>`, `${coverage.length - automated.length} manual or planned later`, automated.length && critPassed < automated.length ? (coverage.some((c) => c.status === 'failed') ? 'bad' : 'warn') : 'ok')}
</section>
<section class="grid2">
  <div class="card"><h2>Overall</h2><div class="donutwrap">${donut}</div></div>
  <div class="card"><h2>Results by area</h2>${bars || '<p class="muted">No tests.</p>'}
  <p class="legend"><span class="dot ok"></span>Passed <span class="dot bad"></span>Failed <span class="dot muted"></span>Not run</p></div>
</section>
${this.coverageSection(coverage)}
<section class="card"><h2>Data accuracy by scenario</h2><table><thead><tr><th>Scenario</th><th class="num">Matched</th><th class="num">Mismatched</th><th class="num">Not run</th><th style="width:28%">Accuracy</th><th class="num"></th></tr></thead><tbody>${scenRows}</tbody></table>
${sourceChecks.length ? `<p class="sub">Source file integrity: ${srcPassed} row check(s) passed, ${srcFailed} failed (Orig + Adjustment = Adjusted, Guarantee + Credit = Total, Amount due − Paid = Undistributed …).</p>` : ''}</section>
<section class="card"><h2>Issues to review <span class="count">${openIssues}</span></h2><table class="issues"><thead><tr><th>Area</th><th>What was checked</th><th class="num">Expected (source)</th><th class="num">Dashboard</th><th class="num">Difference</th><th>Details</th></tr></thead><tbody>${issueRows}</tbody></table></section>
${perfBlock}
<section class="toolbar"><h2>All results</h2><div><input id="q" placeholder="Search tests and values…"><button data-f="all" class="on">All</button><button data-f="failed">Failed</button><button data-f="passed">Passed</button><button data-f="skipped">Not run</button><button id="expand">Expand all</button></div></section>
${details}
<footer>Generated by the Rebates Hub automation framework · formulas: config/formulas.yaml · scenarios: config/scenarios.yaml · ${esc(new Date().toLocaleString())}</footer>
</main><script>${JS}</script></body></html>`;
  }

  private kpi(label: string, value: string, sub: string, tone: string): string {
    return `<div class="kpi ${tone}"><div class="kl">${esc(label)}</div><div class="kv">${value}</div><div class="ks">${esc(sub)}</div></div>`;
  }

  private chip(s: string): string {
    const map: Record<string, [string, string]> = {
      passed: ['ok', 'Passed'], failed: ['bad', 'Failed'], skipped: ['muted', 'Not run'], flaky: ['warn', 'Passed on retry'],
      'not-run': ['muted', 'Not run'], info: ['info', 'Info'],
    };
    const [cls, txt] = map[s] || ['muted', s];
    return `<span class="chip ${cls}">${txt}</span>`;
  }

  private coverageSection(coverage: CritRow[]): string {
    if (!coverage.length) return '';
    const map: Record<CritStatus, [string, string]> = { passed: ['ok', 'Met'], failed: ['bad', 'Not met'], 'not-run': ['muted', 'Not run'], manual: ['info', 'Manual'], later: ['muted', 'Later phase'] };
    const stories = [...new Map(coverage.map((c) => [c.story.id, c.story])).values()];
    const blocks = stories.map((st) => {
      const rowsOf = coverage.filter((c) => c.story.id === st.id);
      const n = (s: CritStatus) => rowsOf.filter((c) => c.status === s).length;
      const head = `${n('passed')} met · ${n('failed')} not met · ${n('not-run')} not run · ${n('manual') + n('later')} manual/later`;
      return `<details class="story" ${n('failed') ? 'open' : ''}><summary><span class="sid">${st.jira ? `<a href="${esc(st.jira)}" target="_blank">${esc(st.id)}</a>` : esc(st.id)}</span><span class="stt">${esc(st.title)}</span><span class="ts">${head}</span></summary>
        <table class="crit"><thead><tr><th style="width:70px">Criterion</th><th>What must be true</th><th style="width:110px">Result</th><th style="width:34%">Checked by</th></tr></thead><tbody>
        ${rowsOf.map((c) => `<tr class="cs-${c.status}"><td><b>${esc(c.id)}</b></td><td>${esc(c.text)}${c.note ? `<div class="sub">${esc(c.note)}</div>` : ''}</td><td><span class="chip ${map[c.status][0]}">${map[c.status][1]}</span></td><td class="sub">${c.tests.map((t) => esc(t)).join('<br>') || '—'}</td></tr>`).join('')}
        </tbody></table></details>`;
    }).join('');
    return `<section class="card"><h2>User story coverage <span class="count">acceptance criteria from config/stories.yaml</span></h2>${blocks}</section>`;
  }

  private stepsList(t: TestRow): string {
    if (!t.steps.length) return '';
    const icon: Record<string, string> = { passed: '✓', failed: '✗', 'not-run': '–', manual: '✋', info: 'i' };
    return `<ol class="steps">${t.steps.map((st) => {
      const mine = t.checks.filter((c) => c.step === st.index);
      const run = mine.filter((c) => c.status === 'passed' || c.status === 'failed');
      const ok = run.filter((c) => c.status === 'passed').length;
      const shot = t.stepShots[st.index];
      return `<li class="step s-${st.status}"><span class="si">${icon[st.status] || '·'}</span><div class="sb">
        <div class="stitle">${esc(st.title)}${st.criteria.map((c) => ` <span class="crit">${esc(c)}</span>`).join('')}${run.length ? ` <span class="tc">${ok}/${run.length} checks</span>` : ''}<span class="td">${st.durationMs ? fmtDuration(st.durationMs) : ''}</span></div>
        ${st.note ? `<div class="sub">${esc(st.note)}</div>` : ''}
        ${shot ? `<a href="${esc(shot)}" target="_blank"><img class="sshot" src="${esc(shot)}" loading="lazy"></a>` : ''}
        ${mine.length ? `<details ${st.status === 'failed' ? 'open' : ''}><summary class="sub">${mine.length} value(s) checked</summary>${this.checksTable(mine)}</details>` : ''}
      </div></li>`;
    }).join('')}</ol>`;
  }

  private checksTable(list: ValidationCheck[]): string {
    return `<table class="checks"><thead><tr><th>Check</th><th>Quarter / ID</th><th class="num">Expected</th><th class="num">Dashboard</th><th class="num">Diff.</th><th>Result</th></tr></thead><tbody>
      ${list.map((c) => `<tr class="st-${c.status}"><td>${esc(c.label)}${c.uiSource ? `<div class="sub">${esc(c.uiSource)}</div>` : ''}${c.formula ? `<details><summary>formula</summary><div class="formula">${esc(c.formula)}</div>${c.ref ? `<div class="sub">Ref: ${esc(c.ref)}</div>` : ''}</details>` : ''}${c.note ? `<div class="sub">${esc(c.note)}</div>` : ''}</td>
      <td>${esc(c.rowLabel || '')}</td><td class="num">${esc(show(c.expected, c.format))}</td><td class="num">${esc(c.actualDisplay ?? show(c.actual, c.format))}</td><td class="num">${esc(diffText(c))}</td><td>${this.chip(c.status)}</td></tr>`).join('')}
      </tbody></table>`;
  }

  private testBlock(t: TestRow): string {
    const run = t.checks.filter((c) => c.status === 'passed' || c.status === 'failed');
    const ok = run.filter((c) => c.status === 'passed').length;
    const loose = t.checks.filter((c) => c.step === undefined);
    const stepsHtml = this.stepsList(t);
    const checksTable = loose.length ? this.checksTable(loose) : '';

    const shots = t.screenshots.length ? `<div class="shots">${t.screenshots.map((s) => `<a href="${esc(s)}" target="_blank"><img src="${esc(s)}" loading="lazy"></a>`).join('')}</div>` : '';
    const err = t.error && !t.checks.some((c) => c.status === 'failed') && !t.steps.some((st) => st.status === 'failed') ? `<pre class="err">${esc(t.error)}</pre>` : '';
    return `<details class="test st-${t.status}" data-status="${t.status === 'flaky' ? 'passed' : t.status}">
      <summary>${this.chip(t.status)}<span class="tt">${esc(t.title)}</span><span class="ts">${esc(t.suite)}</span>
      ${run.length ? `<span class="tc">${ok}/${run.length} checks</span>` : ''}<span class="td">${fmtDuration(t.durationMs)}</span></summary>
      <div class="body">${t.skipReason ? `<p class="sub">${esc(t.skipReason)}</p>` : ''}${stepsHtml}${checksTable}${err}${shots}</div></details>`;
  }

  private donut(parts: [number, string, string][]): string {
    const total = parts.reduce((s, p) => s + p[0], 0) || 1;
    const r = 70, c = 2 * Math.PI * r;
    let off = 0;
    const arcs = parts.map(([n, color]) => {
      const len = (n / total) * c;
      const a = `<circle r="${r}" cx="90" cy="90" fill="none" stroke="${color}" stroke-width="26" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-off}" transform="rotate(-90 90 90)"/>`;
      off += len;
      return a;
    }).join('');
    const executed = parts[0][0] + parts[1][0];
    const legend = parts.map(([n, color, label]) => `<div><span class="dot" style="background:${color}"></span>${esc(label)} <b>${n}</b></div>`).join('');
    return `<svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-label="Test status"><circle r="${r}" cx="90" cy="90" fill="none" stroke="#eef1f4" stroke-width="26"/>${arcs}
      <text x="90" y="86" text-anchor="middle" class="dn">${pct(parts[0][0], executed)}%</text><text x="90" y="108" text-anchor="middle" class="dl">pass rate</text></svg><div class="dlegend">${legend}</div>`;
  }

  // ====================================================================== Excel
  private async excel(rows: TestRow[], meta: { env: string; started: Date }, coverage: CritRow[]): Promise<void> {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Rebates Hub automation';
    const head = (ws: ExcelJS.Worksheet) => {
      ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2545' } };
      ws.views = [{ state: 'frozen', ySplit: 1 }];
      ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
    };
    const fill = (cell: ExcelJS.Cell, status: string) => {
      const c = status === 'passed' || status === 'flaky' ? 'FFD9F2E6' : status === 'failed' ? 'FFF9D6D5' : 'FFEDEFF2';
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c } };
    };

    const s = wb.addWorksheet('Summary');
    s.columns = [{ width: 34 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }];
    s.addRow([`Rebates Hub – Test Results – ${meta.env}`]).font = { bold: true, size: 16 };
    s.addRow([`Run started ${meta.started.toLocaleString()}`]);
    s.addRow([]);
    s.addRow(['Area', 'Total', 'Passed', 'Failed', 'Not run']).font = { bold: true };
    for (const c of CATEGORY_ORDER) {
      const t = rows.filter((r) => r.category === c);
      if (!t.length) continue;
      s.addRow([c, t.length, t.filter((r) => r.status === 'passed' || r.status === 'flaky').length, t.filter((r) => r.status === 'failed').length, t.filter((r) => r.status === 'skipped').length]);
    }

    const cv = wb.addWorksheet('User stories');
    cv.columns = [
      { header: 'Story', key: 'story', width: 18 }, { header: 'Story title', key: 'title', width: 40 }, { header: 'Criterion', key: 'id', width: 11 },
      { header: 'What must be true', key: 'text', width: 70 }, { header: 'Result', key: 'st', width: 12 }, { header: 'Checked by', key: 'tests', width: 60 }, { header: 'Note', key: 'note', width: 50 },
    ];
    const label: Record<CritStatus, string> = { passed: 'Met', failed: 'Not met', 'not-run': 'Not run', manual: 'Manual', later: 'Later phase' };
    for (const c of coverage) {
      const row = cv.addRow({ story: c.story.id, title: c.story.title, id: c.id, text: c.text, st: label[c.status], tests: c.tests.join('\n'), note: c.note || '' });
      fill(row.getCell('st'), c.status === 'passed' ? 'passed' : c.status === 'failed' ? 'failed' : 'skipped');
    }
    head(cv);

    const sp = wb.addWorksheet('Steps');
    sp.columns = [
      { header: 'Test', key: 't', width: 60 }, { header: '#', key: 'n', width: 5 }, { header: 'Step', key: 's', width: 70 }, { header: 'Criteria', key: 'c', width: 28 },
      { header: 'Result', key: 'st', width: 11 }, { header: 'Checks passed', key: 'cp', width: 14 }, { header: 'Note', key: 'note', width: 70 },
    ];
    for (const r of rows) for (const st of r.steps) {
      const mine = r.checks.filter((c) => c.step === st.index && (c.status === 'passed' || c.status === 'failed'));
      const row = sp.addRow({ t: r.title, n: st.index + 1, s: st.title, c: st.criteria.join(', '), st: st.status, cp: mine.length ? `${mine.filter((c) => c.status === 'passed').length}/${mine.length}` : '', note: st.note || '' });
      fill(row.getCell('st'), st.status === 'not-run' || st.status === 'manual' || st.status === 'info' ? 'skipped' : st.status);
    }
    head(sp);

    const d = wb.addWorksheet('Value checks');
    d.columns = [
      { header: 'Area', key: 'area', width: 16 }, { header: 'Type', key: 'kind', width: 12 }, { header: 'Scenario', key: 'sc', width: 36 },
      { header: 'Check', key: 'label', width: 34 }, { header: 'Quarter / ID', key: 'row', width: 18 }, { header: 'Expected (source)', key: 'exp', width: 20 },
      { header: 'Dashboard shows', key: 'act', width: 20 }, { header: 'Difference', key: 'diff', width: 14 }, { header: 'Result', key: 'st', width: 11 },
      { header: 'Where on dashboard', key: 'ui', width: 44 }, { header: 'Formula with values', key: 'f', width: 70 }, { header: 'Reference', key: 'ref', width: 24 }, { header: 'Note', key: 'note', width: 40 },
    ];
    for (const r of rows) for (const c of r.checks) {
      const row = d.addRow({
        area: c.area, kind: c.kind, sc: c.scenarioName || r.suite, label: c.label, row: c.rowLabel || '',
        exp: typeof c.expected === 'number' ? c.expected : c.expected ?? '', act: c.actualDisplay ?? (c.actual ?? ''),
        diff: c.status === 'passed' && typeof c.difference === 'number' && Math.abs(c.difference) > 0.005 ? 'within display rounding' : c.difference ?? '', st: c.status, ui: c.uiSource || '', f: c.formula || '', ref: c.ref || '', note: c.note || '',
      });
      const numFmt = c.format === 'percent' ? '0.00%' : c.format === 'count' ? '0' : c.format === 'seconds' ? '0.00 "s"' : '#,##0.00;[Red]-#,##0.00';
      row.getCell('exp').numFmt = numFmt; row.getCell('diff').numFmt = numFmt;
      fill(row.getCell('st'), c.status);
    }
    head(d);

    const t = wb.addWorksheet('Tests');
    t.columns = [
      { header: 'Area', key: 'cat', width: 18 }, { header: 'Group', key: 'suite', width: 44 }, { header: 'Test', key: 'title', width: 60 },
      { header: 'Browser', key: 'proj', width: 10 }, { header: 'Result', key: 'st', width: 12 }, { header: 'Checks passed', key: 'cp', width: 14 },
      { header: 'Duration (s)', key: 'dur', width: 12 }, { header: 'Reason / error', key: 'err', width: 80 },
    ];
    for (const r of rows) {
      const run = r.checks.filter((c) => c.status === 'passed' || c.status === 'failed');
      const row = t.addRow({
        cat: r.category, suite: r.suite, title: r.title, proj: r.project, st: r.status,
        cp: run.length ? `${run.filter((c) => c.status === 'passed').length}/${run.length}` : '',
        dur: Math.round(r.durationMs / 100) / 10, err: r.skipReason || (r.error || '').split('\n')[0],
      });
      fill(row.getCell('st'), r.status);
    }
    head(t);
    await wb.xlsx.writeFile(path.join(this.outDir, 'Rebates-Hub-Test-Results.xlsx'));
  }
}

const CSS = `
:root{--navy:#0b2545;--ink:#1d2733;--sub:#5b6776;--line:#e3e8ee;--bg:#f5f7fa;--ok:#1f8a70;--bad:#c0392b;--warn:#b7791f;--muted:#9aa5b1;--info:#2f6fb5}
*{box-sizing:border-box}body{margin:0;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:var(--ink);background:var(--bg)}
.wrap{max-width:1280px;margin:0 auto;padding:0 24px}
header{background:linear-gradient(120deg,#0b2545,#13406b);color:#fff;padding:28px 0 64px}
header .wrap{display:flex;justify-content:space-between;align-items:center;gap:24px}
.eyebrow{opacity:.75;font-size:12px;letter-spacing:.06em;text-transform:uppercase}h1{margin:4px 0 6px;font-size:28px;font-weight:650}
.meta{opacity:.8;font-size:13px}
.verdict{border-radius:14px;padding:14px 22px;text-align:right;min-width:230px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.25)}
.verdict .v1{font-size:22px;font-weight:700}.verdict .v2{font-size:13px;opacity:.85}
.verdict.ok{box-shadow:inset 6px 0 0 #39c79a}.verdict.bad{box-shadow:inset 6px 0 0 #ff6b5b}.verdict.muted{box-shadow:inset 6px 0 0 #c7cfd8}
main{padding:22px 24px 40px}
.kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:14px;margin:-40px 0 18px}
.kpi{background:#fff;border-radius:12px;padding:16px 18px;box-shadow:0 1px 3px rgba(16,24,40,.08);border-top:4px solid var(--muted)}
.kpi.ok{border-top-color:var(--ok)}.kpi.bad{border-top-color:var(--bad)}.kpi.warn{border-top-color:var(--warn)}
.kl{color:var(--sub);font-size:12px;text-transform:uppercase;letter-spacing:.04em}.kv{font-size:30px;font-weight:700;margin:4px 0}.kv small{font-size:16px;color:var(--sub);font-weight:500}.ks{font-size:12px;color:var(--sub)}
.card{background:#fff;border-radius:12px;padding:18px 20px;box-shadow:0 1px 3px rgba(16,24,40,.08);margin-bottom:18px}
h2{font-size:17px;margin:0 0 14px}h3{font-size:16px;margin:0 0 12px}.count{color:var(--sub);font-weight:500;font-size:13px;margin-left:6px}
.grid2{display:grid;grid-template-columns:360px 1fr;gap:18px}
.donutwrap{display:flex;align-items:center;gap:22px}.dn{font-size:28px;font-weight:700;fill:var(--ink)}.dl{font-size:11px;fill:var(--sub)}
.dlegend div{margin:6px 0;font-size:13px}.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:7px;vertical-align:middle}
.dot.ok{background:var(--ok)}.dot.bad{background:var(--bad)}.dot.muted{background:var(--muted)}
.barrow{display:grid;grid-template-columns:170px 1fr 120px;gap:12px;align-items:center;margin:10px 0}
.barlabel{font-weight:600}.bar{height:16px;background:#eef1f4;border-radius:8px;overflow:hidden;display:flex}
.seg{height:100%}.seg.ok{background:var(--ok)}.seg.bad{background:var(--bad)}.seg.muted{background:#c9d1da}.barnum{color:var(--sub);font-size:13px}
.legend{color:var(--sub);font-size:12px;margin:14px 0 0}.legend .dot{margin-left:12px}
table{width:100%;border-collapse:collapse}th{text-align:left;font-size:12px;color:var(--sub);font-weight:600;border-bottom:1px solid var(--line);padding:8px 10px;text-transform:uppercase;letter-spacing:.03em}
td{border-bottom:1px solid var(--line);padding:9px 10px;vertical-align:top}.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.acc{height:10px;background:#eef1f4;border-radius:6px;overflow:hidden}.acc span{display:block;height:100%}.okfill{background:var(--ok)}.warnfill{background:var(--warn)}
.sub{color:var(--sub);font-size:12px;margin-top:2px}.muted{color:var(--muted)}.okline{color:var(--ok);font-weight:600}
.formula{font-family:ui-monospace,Consolas,monospace;font-size:11.5px;color:#334;background:#f3f6f9;border-radius:6px;padding:6px 8px;margin-top:4px;white-space:pre-wrap;word-break:break-word}
.chip{display:inline-block;padding:2px 9px;border-radius:999px;font-size:11.5px;font-weight:600;white-space:nowrap}
.chip.ok{background:#dcf3ea;color:#11624f}.chip.bad{background:#fbe0de;color:#9b2a1f}.chip.warn{background:#fbefd8;color:#8a5a12}.chip.muted{background:#edf0f3;color:#5b6776}.chip.info{background:#e1ecf8;color:#24558b}
.toolbar{display:flex;justify-content:space-between;align-items:center;margin:26px 0 10px}.toolbar h2{margin:0}
.toolbar input{padding:7px 10px;border:1px solid var(--line);border-radius:8px;width:240px;margin-right:6px}
.toolbar button{border:1px solid var(--line);background:#fff;border-radius:8px;padding:6px 11px;margin-left:4px;cursor:pointer;font-size:13px}.toolbar button.on{background:var(--navy);color:#fff;border-color:var(--navy)}
details.test{border:1px solid var(--line);border-radius:10px;margin:8px 0;background:#fff}
details.test>summary{list-style:none;cursor:pointer;padding:10px 14px;display:flex;gap:12px;align-items:center}
details.test>summary::-webkit-details-marker{display:none}
.tt{font-weight:600}.ts{color:var(--sub);font-size:12px;flex:1}.tc{font-size:12px;color:var(--sub)}.td{font-size:12px;color:var(--muted);min-width:44px;text-align:right}
details.test .body{padding:4px 14px 14px}details.st-failed{border-left:4px solid var(--bad)}details.st-passed{border-left:4px solid var(--ok)}details.st-skipped{border-left:4px solid #c9d1da}details.st-flaky{border-left:4px solid var(--warn)}
.checks td{font-size:13px}.checks tr.st-failed td{background:#fff6f5}
.checks details summary{font-size:11px;color:var(--info);cursor:pointer}
.shots{display:flex;gap:10px;flex-wrap:wrap;margin-top:10px}.shots img{height:120px;border:1px solid var(--line);border-radius:6px}
pre{white-space:pre-wrap;font-size:12px}pre.err{background:#fff6f5;border:1px solid #f3c9c5;border-radius:8px;padding:10px;color:#7a2219}
.steps{list-style:none;margin:6px 0 10px;padding:0;counter-reset:st}
.step{display:flex;gap:10px;padding:8px 0;border-bottom:1px dashed var(--line)}.step:last-child{border-bottom:0}
.si{flex:0 0 24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;background:#edf0f3;color:#5b6776}
.s-passed .si{background:#dcf3ea;color:#11624f}.s-failed .si{background:#fbe0de;color:#9b2a1f}.s-manual .si{background:#e1ecf8;color:#24558b}.s-info .si{background:#e1ecf8;color:#24558b}
.sb{flex:1;min-width:0}.stitle{font-weight:600;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.stitle .td{margin-left:auto}
.crit{display:inline-block;font-size:10.5px;font-weight:600;color:#24558b;background:#e9f1fb;border-radius:5px;padding:1px 6px}
.sshot{height:110px;border:1px solid var(--line);border-radius:6px;margin-top:6px}
details.story{border:1px solid var(--line);border-radius:10px;margin:8px 0}details.story>summary{cursor:pointer;padding:10px 14px;display:flex;gap:12px;align-items:center;list-style:none}
details.story>summary::-webkit-details-marker{display:none}.sid{font-weight:700;white-space:nowrap}.sid a{color:var(--navy)}.stt{font-weight:600}
table.crit{margin:0 0 6px}table.crit td{font-size:13px}tr.cs-failed td{background:#fff6f5}
footer{color:var(--muted);font-size:12px;text-align:center;margin-top:30px}
@media(max-width:980px){.kpis{grid-template-columns:repeat(2,1fr)}.grid2{grid-template-columns:1fr}}
@media print{header{background:#0b2545!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.toolbar{display:none}details.test{break-inside:avoid}details.test[open]{}body{background:#fff}}
`;

const JS = `
const q=document.getElementById('q');let filter='all';
function apply(){const s=(q.value||'').toLowerCase();document.querySelectorAll('details.test').forEach(d=>{const okF=filter==='all'||d.dataset.status===filter;const okS=!s||d.textContent.toLowerCase().includes(s);d.style.display=okF&&okS?'':'none'});
document.querySelectorAll('section.area').forEach(a=>{a.style.display=[...a.querySelectorAll('details.test')].some(d=>d.style.display!=='none')?'':'none'})}
document.querySelectorAll('.toolbar button[data-f]').forEach(b=>b.onclick=()=>{document.querySelectorAll('.toolbar button[data-f]').forEach(x=>x.classList.remove('on'));b.classList.add('on');filter=b.dataset.f;apply()});
q.oninput=apply;let open=false;document.getElementById('expand').onclick=e=>{open=!open;document.querySelectorAll('details.test').forEach(d=>{if(d.style.display!=='none')d.open=open});e.target.textContent=open?'Collapse all':'Expand all'};
window.onbeforeprint=()=>document.querySelectorAll('details.test.st-failed,details.story').forEach(d=>d.open=true);
`;
