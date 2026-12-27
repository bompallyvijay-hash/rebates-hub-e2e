import * as fs from 'fs';
import { test } from '../../src/fixtures/test-fixtures';
import { externalClients, mentions, clientName } from '../../src/utils/external-clients';
import { requireLocators } from '../../src/pages/BasePage';
import { loadUiExpectations } from '../../src/utils/ui-expectations';
import { loadScenarios } from '../../src/engine/scenarios';
import { openAndSelect, storyScenario, testUsers } from '../../src/engine/story-context';
import { isPdf, isZip, pdfPages, pptxSlides } from '../../src/utils/export-files';
import { envOptional } from '../../src/utils/env';
import { Scenario } from '../../src/engine/scenarios';
import { ValidationRecorder } from '../../src/engine/validation-recorder';

/**
 * TLFSIMUP-606 – Export the dashboard to PDF and PowerPoint.
 * AC8 (export tracking) is checked with the Adobe tagging tests in phase 2.
 */
const ui = loadUiExpectations();
const S = 'TLFSIMUP-606';
const KIND = { pdf: 'PDF', ppt: 'PowerPoint' } as const;

/** "Q1 2026" → also accept "2026Q1" / "Q1-2026" in the file */
const quarterForms = (q?: string) => {
  const m = q?.match(/Q([1-4])\D*(\d{4})/i);
  return m ? [`Q${m[1]} ${m[2]}`, `${m[2]}Q${m[1]}`, `Q${m[1]}-${m[2]}`, `Q${m[1]}/${m[2]}`] : [];
};
const has = (text: string, ...any: string[]) => any.some((a) => a && text.toLowerCase().includes(a.toLowerCase()));

function checkContext(checks: ValidationRecorder, text: string, sc: Scenario, name: string): void {
  const f = sc.filters;
  const client = (f.masterClient || '').replace(/\s*\(.*$/, '');
  checks.assert(has(text, client), { kind: 'functional', area: 'Export', label: `${name} names the client`, expected: client, actual: has(text, client) ? 'found' : 'not found' });
  if (f.asOfMonth) {
    const [mon, yr] = f.asOfMonth.split(/\s+/);
    const ok = has(text, f.asOfMonth, `${mon}${yr}`) || new RegExp(`${mon}\\w*\\.?\\s+${yr}`, 'i').test(text);
    checks.assert(ok, { kind: 'functional', area: 'Export', label: `${name} shows the as-of month`, expected: f.asOfMonth, actual: ok ? 'found' : 'not found' });
  }
  for (const q of [f.fromQuarter, f.toQuarter].filter(Boolean) as string[]) {
    const ok = has(text, ...quarterForms(q));
    checks.assert(ok, { kind: 'functional', area: 'Export', label: `${name} shows the period (${q})`, expected: q, actual: ok ? 'found' : 'not found' });
  }
}

async function exportText(hub: import('../../src/pages/RebateHubPage').RebateHubPage, kind: 'pdf' | 'ppt'): Promise<{ pages: string[]; buf: Buffer }> {
  const { download } = await hub.export(kind);
  const buf = fs.readFileSync((await download.path())!);
  return { buf, pages: kind === 'ppt' ? await pptxSlides(buf).catch(() => []) : await pdfPages(buf).catch(() => []) };
}

for (const user of testUsers()) {
  const scenario = storyScenario(user);
  test.describe(`${S} · Export to PDF and PowerPoint – ${user} user @story-${S} @${user}`, () => {
      test.use({ role: user });
    test.skip(!scenario, `No ${user} scenario runs in this environment (config/scenarios.yaml)`);

    test(`Export offers PDF and PowerPoint (AC1) @story-${S}`, async ({ hub, steps, checks, page }) => {
      requireLocators('shell.dashboardReady', 'exportMenu.button');
      await openAndSelect(hub, steps, scenario!);
      await steps.run('Click Export – PDF and PowerPoint are offered', async () => {
        await hub.openExportMenu();
        for (const k of ['pdf', 'ppt'] as const) {
          const shown = await hub.exportOption(k).isVisible().catch(() => false);
          checks.assert(shown, { kind: 'functional', area: 'Export', label: `${KIND[k]} option offered`, expected: 'offered', actual: shown ? 'offered' : 'not found' });
        }
        await page.keyboard.press('Escape');
      }, { criteria: [`${S} AC1`] });
    });

    for (const kind of ['pdf', 'ppt'] as const) {
      const name = KIND[kind];
      test(`${name} export downloads with the selected client, period and KPIs (AC2–AC5) @story-${S}`, async ({ hub, steps, checks }) => {
        requireLocators('shell.dashboardReady', 'exportMenu.button');
        await openAndSelect(hub, steps, scenario!);
        let pages: string[] = [];
        await steps.run(`Export to ${name} and download the file`, async () => {
          const r = await exportText(hub, kind);
          pages = r.pages;
          const valid = kind === 'pdf' ? isPdf(r.buf) : isZip(r.buf);
          checks.assert(valid, { kind: 'functional', area: 'Export', label: `A valid ${name} file was downloaded`, expected: kind === 'pdf' ? 'PDF' : 'PPTX', actual: valid ? `${Math.round(r.buf.length / 1024)} KB` : 'not a valid file' });
          checks.assert(pages.length > 0, { kind: 'functional', area: 'Export', label: `${name} has ${kind === 'pdf' ? 'pages' : 'slides'}`, expected: '≥ 1', actual: pages.length });
        }, { criteria: [`${S} AC1`, `${S} ${kind === 'pdf' ? 'AC4' : 'AC5'}`] });

        const text = pages.join(' \n ');
        await steps.run(`The ${name} names the client, the as-of month and the period selected`, async () => {
          if (!text.trim()) { checks.record({ kind: 'functional', area: 'Export', label: `${name} context`, status: 'not-run', note: `The ${name} has no readable text (images only) – check by eye` }); return; }
          checkContext(checks, text, scenario!, name);
        }, { criteria: [`${S} AC2`, `${S} AC3`], continueOnFailure: true });

        await steps.run(`The ${name} includes the four KPI tiles`, async () => {
          if (!text.trim()) { checks.record({ kind: 'functional', area: 'Export', label: `${name} KPIs`, status: 'not-run', note: 'No readable text' }); return; }
          for (const title of Object.values(ui.cards)) checks.assert(has(text, title), { kind: 'functional', area: 'Export', label: `${name} includes "${title}"`, expected: 'included', actual: has(text, title) ? 'included' : 'missing' });
        }, { criteria: [`${S} AC3`], continueOnFailure: true });
      });
    }

    test(`A failed export shows a clear message and keeps the selections (AC7) @story-${S}`, async ({ hub, steps, checks, page }) => {
      requireLocators('shell.dashboardReady', 'exportMenu.button');
      await openAndSelect(hub, steps, scenario!);
      const before = { mc: await hub.filterText('masterClient'), from: await hub.filterText('fromQuarter'), to: await hub.filterText('toQuarter'), asOf: await hub.filterText('asOfMonth') };
      let blocked = 0;
      await steps.run('Make the export request fail, then export to PDF', async () => {
        await page.route('**/*', (route) => {
          const r = route.request();
          if (['fetch', 'xhr'].includes(r.resourceType()) && /export|download|\.pdf|\.pptx?|render|print/i.test(r.url())) { blocked++; return route.abort('failed'); }
          return route.fallback();
        });
        await hub.openExportMenu();
        await hub.exportOption('pdf').click();
        await page.waitForTimeout(5000);
      }, { criteria: [`${S} AC7`] });
      await steps.run('A clear error message is shown', async () => {
        if (!blocked) { checks.record({ kind: 'functional', area: 'Export', label: 'Export failure message', status: 'not-run', note: 'The export is made in the browser (no server call to fail) – the failure cannot be simulated this way' }); return; }
        const msg = hub.errorMessage();
        const shown = await msg.waitFor({ state: 'visible', timeout: 30_000 }).then(() => true).catch(() => false);
        checks.assert(shown, { kind: 'functional', area: 'Export', label: 'Error message shown after a failed export', expected: 'a clear message', actual: shown ? (await msg.innerText()).slice(0, 120) : 'no message' });
      }, { criteria: [`${S} AC7`], continueOnFailure: true });
      await steps.run('The selections and the dashboard are unchanged', async () => {
        await page.unroute('**/*');
        await page.keyboard.press('Escape');
        const after = { mc: await hub.filterText('masterClient'), from: await hub.filterText('fromQuarter'), to: await hub.filterText('toQuarter'), asOf: await hub.filterText('asOfMonth') };
        for (const k of Object.keys(before) as (keyof typeof before)[]) {
          checks.assert(before[k] === after[k], { kind: 'functional', area: 'Export', label: `Filter "${k}" kept after the failed export`, expected: before[k], actual: after[k] });
        }
        const tile = await hub.tile('totalInvoiced').isVisible().catch(() => false);
        checks.assert(tile, { kind: 'functional', area: 'Export', label: 'Dashboard still shown', expected: 'visible', actual: tile ? 'visible' : 'gone' });
      }, { criteria: [`${S} AC7`] });
    });
  });
}

test.describe(`${S} · External user export contains only the selected client – external user @story-${S}`, () => {
  const scenario = storyScenario('external');
  test.use({ role: 'external' });
  test.skip(!testUsers().includes('external'), 'External user not selected for this run (TEST_USERS)');
  test.skip(!scenario, 'No external scenario runs in this environment (config/scenarios.yaml)');

  test(`An external user's export shows only the selected client (AC6) @story-${S}`, async ({ hub, steps, checks }) => {
    requireLocators('shell.dashboardReady', 'exportMenu.button');
    await openAndSelect(hub, steps, scenario!);
    // the export covers the client selected on screen; it must not include any other client –
    // neither another client mapped to the user nor one that isn't mapped at all
    const selected = clientName(scenario!.filters.masterClient || '');
    const others = [...new Set([...externalClients(), ...loadScenarios().map((s) => s.filters.masterClient || '')].map(clientName))]
      .filter((c) => c && !mentions(c, selected) && !mentions(selected, c));
    for (const kind of ['pdf', 'ppt'] as const) {
      await steps.run(`Export to ${KIND[kind]} – it names ${selected} and no other client`, async () => {
        const { pages } = await exportText(hub, kind);
        const text = pages.join(' ');
        if (!text.trim()) { checks.record({ kind: 'security', area: 'Export', label: `${KIND[kind]} client scope`, status: 'not-run', note: 'No readable text in the file' }); return; }
        checks.assert(mentions(text, selected), { kind: 'security', area: 'Export', label: `${KIND[kind]} names the selected client`, expected: selected, actual: mentions(text, selected) ? 'found' : 'not found' });
        for (const o of others) checks.assert(!mentions(text, o), { kind: 'security', area: 'Export', label: `${KIND[kind]} does not contain ${o}`, expected: 'absent', actual: mentions(text, o) ? 'PRESENT' : 'absent' });
      }, { criteria: [`${S} AC6`], continueOnFailure: true });
    }
  });
});
