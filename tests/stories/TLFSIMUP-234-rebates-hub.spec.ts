import { test } from '../../src/fixtures/test-fixtures';
import { requireLocators } from '../../src/pages/BasePage';
import { TabName } from '../../src/pages/RebateHubPage';
import { loadUiExpectations } from '../../src/utils/ui-expectations';
import { openAndSelect, storyScenario, testUsers } from '../../src/engine/story-context';
import { firstPageOf, pdfPages, pptxSlides } from '../../src/utils/export-files';
import * as fs from 'fs';

/**
 * TLFSIMUP-234 – Rebates hub: a tabbed dashboard with four KPI tiles above every tab.
 * AC2 (configuration only), AC6 (no empty data at CTE) and AC7 (Studio) are listed
 * in config/stories.yaml as manual / later.
 */
const ui = loadUiExpectations();
const S = 'TLFSIMUP-234';
const TAB_KEYS: TabName[] = ['overview', 'invoiced', 'rebateGuarantee', 'collected', 'paid'];

for (const user of testUsers()) {
  const scenario = storyScenario(user);
  test.describe(`${S} · Rebates hub – tabs and KPI tiles – ${user} user @story-${S} @${user}`, () => {
    test.use({ role: user });
    test.skip(!scenario, `No ${user} scenario runs in this environment (config/scenarios.yaml)`);

    test(`Opening the dashboard shows the five tabs with Overview open and the KPI tiles above every tab (AC1) @story-${S}`, async ({ hub, steps, checks }) => {
      requireLocators('shell.dashboardReady', 'cards.totalInvoiced.root');
      await openAndSelect(hub, steps, scenario!);

      await steps.run(`The tabs are ${ui.tabs.join(', ')} – in that order`, async () => {
        const { names } = await hub.tabs();
        checks.assert(names.join(' | ') === ui.tabs.join(' | '), {
          kind: 'functional', area: 'Tabs', label: 'Tab names and order', expected: ui.tabs.join(' › '), actual: names.join(' › ') || 'no tabs found',
        });
      }, { criteria: [`${S} AC1`], continueOnFailure: true });

      await steps.run(`${ui.defaultTab} is the tab open by default`, async () => {
        const { selected } = await hub.tabs();
        checks.assert(selected === ui.defaultTab, { kind: 'functional', area: 'Tabs', label: 'Default tab', expected: ui.defaultTab, actual: selected ?? 'none selected' });
      }, { criteria: [`${S} AC1`], continueOnFailure: true });

      await steps.run('The four KPI tiles are shown above every tab', async () => {
        for (const tab of TAB_KEYS) {
          await hub.selectTab(tab);
          for (const [key, title] of Object.entries(ui.cards)) {
            const shown = await hub.tile(key).isVisible().catch(() => false);
            checks.assert(shown, { kind: 'functional', area: 'KPI tiles', label: `"${title}" tile visible`, rowLabel: `${tab} tab`, expected: 'visible', actual: shown ? 'visible' : 'not visible' });
          }
        }
      }, { criteria: [`${S} AC1`], continueOnFailure: true });
    });

    test(`Clicking a KPI tile opens its tab and highlights the tile (AC3) @story-${S}`, async ({ hub, steps, checks }) => {
      requireLocators('shell.dashboardReady', 'cards.totalInvoiced.root');
      await openAndSelect(hub, steps, scenario!);
      const tabLabel = (k: TabName) => ui.tabs[TAB_KEYS.indexOf(k)] ?? k;

      for (const [key, opens] of Object.entries(ui.tileOpensTab)) {
        const title = ui.cards[key];
        await steps.run(`Click the "${title}" tile → the ${tabLabel(opens)} tab opens and the tile is highlighted`, async () => {
          await hub.tile(key).click();
          hub.forgetTab();
          await hub.waitForIdle();
          const { selected } = await hub.tabs();
          checks.assert(selected === tabLabel(opens), { kind: 'functional', area: 'KPI tiles', label: `"${title}" opens its tab`, expected: tabLabel(opens), actual: selected ?? 'none' });
          const lit = await hub.isTileHighlighted(key);
          checks.assert(lit, { kind: 'functional', area: 'KPI tiles', label: `"${title}" tile highlighted`, expected: 'highlighted', actual: lit ? 'highlighted' : 'not highlighted',
            note: lit ? undefined : 'Looked for aria-pressed / aria-selected / aria-current or an "active/selected" class on the tile' });
          for (const other of Object.keys(ui.tileOpensTab).filter((k) => k !== key)) {
            const otherLit = await hub.isTileHighlighted(other);
            checks.assert(!otherLit, { kind: 'functional', area: 'KPI tiles', label: `"${ui.cards[other]}" tile not highlighted`, expected: 'not highlighted', actual: otherLit ? 'highlighted' : 'not highlighted' });
          }
        }, { criteria: [`${S} AC3`], continueOnFailure: true });
      }
    });

    test(`Metrics without a governed definition show as Pending with a reason (AC5) @story-${S}`, async ({ hub, steps, checks, page }) => {
      requireLocators('shell.dashboardReady');
      await openAndSelect(hub, steps, scenario!);
      for (const metric of ui.pendingMetrics) {
        await steps.run(`"${metric}" shows "${ui.pendingText}" with a reason`, async () => {
          let found = false;
          for (const tab of TAB_KEYS) {
            await hub.selectTab(tab);
            const label = page.getByText(metric, { exact: false }).locator('visible=true').first();
            if (!(await label.isVisible().catch(() => false))) continue;
            found = true;
            const box = label.locator('xpath=ancestor::*[self::section or @role="region" or @role="button" or contains(@class,"card") or contains(@class,"widget") or contains(@class,"tile")][1]');
            const text = ((await box.count()) ? await box.innerText() : await label.locator('xpath=..').innerText()).replace(/\s+/g, ' ').trim();
            const pending = text.toLowerCase().includes(ui.pendingText.toLowerCase());
            const reason = text.replace(new RegExp(metric.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'), 'i'), '').replace(new RegExp(ui.pendingText, 'i'), '').trim();
            checks.assert(pending, { kind: 'functional', area: 'Pending metrics', label: `"${metric}" shows ${ui.pendingText}`, rowLabel: `${tab} tab`, expected: ui.pendingText, actual: text.slice(0, 120) });
            checks.assert(reason.length >= 10, { kind: 'functional', area: 'Pending metrics', label: `"${metric}" explains why it is pending`, rowLabel: `${tab} tab`, expected: 'a reason', actual: reason.slice(0, 120) || 'no reason shown' });
            break;
          }
          if (!found) checks.record({ kind: 'functional', area: 'Pending metrics', label: `"${metric}" is on the dashboard`, expected: `shown as ${ui.pendingText}`, actual: 'not found on any tab', status: 'failed',
            note: 'The story says this metric is shown as Pending until the BI team provides a governed definition' });
        }, { criteria: [`${S} AC5`], continueOnFailure: true });
      }
    });

    for (const kind of ['ppt', 'pdf'] as const) {
      const name = kind === 'ppt' ? 'PowerPoint' : 'PDF';
      test(`A ${name} export includes every tab, in order (AC8) @story-${S}`, async ({ hub, steps, checks }) => {
        requireLocators('shell.dashboardReady', 'exportMenu.button');
        await openAndSelect(hub, steps, scenario!);
        let pages: string[] = [];
        await steps.run(`Export the dashboard to ${name}`, async () => {
          const { download } = await hub.export(kind);
          const buf = fs.readFileSync((await download.path())!);
          pages = kind === 'ppt' ? await pptxSlides(buf) : await pdfPages(buf);
        });
        await steps.run(`The ${name} has a section for each tab – ${ui.tabs.join(', ')} – in that order`, async () => {
          if (!pages.some((p) => p.length)) {
            checks.record({ kind: 'functional', area: 'Export', label: `${name} tab sections`, status: 'not-run', note: `The ${name} has no readable text (images only) – check the tab order by eye` });
            return;
          }
          const at = ui.tabs.map((t) => firstPageOf(pages, t));
          ui.tabs.forEach((t, i) => checks.assert(at[i] >= 0, { kind: 'functional', area: 'Export', label: `${name} includes the ${t} tab`, expected: 'included', actual: at[i] >= 0 ? `page/slide ${at[i] + 1}` : 'missing' }));
          const found = at.filter((x) => x >= 0);
          checks.assert(found.every((x, i) => i === 0 || x >= found[i - 1]), { kind: 'functional', area: 'Export', label: `${name} tabs in screen order`, expected: ui.tabs.join(' › '), actual: ui.tabs.map((t, i) => `${t}@${at[i] + 1}`).join(' › ') });
        }, { criteria: [`${S} AC8`] });
      });
    }
  });
}
