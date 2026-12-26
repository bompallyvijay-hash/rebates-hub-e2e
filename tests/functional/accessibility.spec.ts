import AxeBuilder from '@axe-core/playwright';
import { test } from '../../src/fixtures/test-fixtures';
import { requireLocators } from '../../src/pages/BasePage';
import { TabName } from '../../src/pages/RebateHubPage';

/** WCAG 2.1 AA scan of every tab (out of scope for the Dec-15 pilot – run with --grep @a11y). */
test.describe('Accessibility @a11y', () => {
  for (const tab of ['overview', 'invoiced', 'rebateGuarantee', 'collected', 'paid'] as TabName[]) {
    test(`No serious WCAG 2.1 AA issues on the ${tab} tab`, async ({ hub, page, checks }) => {
      requireLocators('shell.dashboardReady');
      await hub.open();
      await hub.selectTab(tab);
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const serious = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      for (const v of serious) {
        checks.record({ kind: 'accessibility', area: 'Accessibility', label: `${tab}: ${v.help}`, status: 'failed', note: `${v.id} – ${v.nodes.length} element(s)` });
      }
      checks.assert(serious.length === 0, { kind: 'accessibility', area: 'Accessibility', label: `${tab} tab – serious/critical issues`, expected: 0, actual: serious.length });
    });
  }
});
