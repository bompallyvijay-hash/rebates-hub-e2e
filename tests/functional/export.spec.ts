import * as fs from 'fs';
import * as crypto from 'crypto';
import JSZip from 'jszip';
import { test } from '../../src/fixtures/test-fixtures';
import { requireLocators } from '../../src/pages/BasePage';
import { scenariosForCurrentEnv } from '../../src/engine/scenarios';

const scenario = scenariosForCurrentEnv('internal')[0];

async function pptText(file: string): Promise<{ slides: number; text: string }> {
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  const slides = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
  let text = '';
  for (const s of slides) text += (await zip.file(s)!.async('string')).replace(/<[^>]+>/g, ' ') + '\n';
  return { slides: slides.length, text: text.replace(/\s+/g, ' ') };
}

test.describe('Export @functional', () => {
  test.skip(!scenario, 'No internal scenario configured for this environment');

  test('Export to PDF downloads a valid file', async ({ hub, checks, page }, testInfo) => {
    requireLocators('shell.dashboardReady', 'exportMenu.pdf');
    await hub.open();
    await hub.applyFilters(scenario.filters);
    const { download, seconds } = await hub.export('pdf');
    const file = testInfo.outputPath(download.suggestedFilename());
    await download.saveAs(file);
    const head = fs.readFileSync(file).subarray(0, 5).toString();
    checks.assert(head === '%PDF-', { kind: 'functional', area: 'Export', label: 'PDF file is a valid PDF', actualDisplay: download.suggestedFilename() });
    checks.assert(fs.statSync(file).size > 10_000, { kind: 'functional', area: 'Export', label: 'PDF is not empty', actualDisplay: `${fs.statSync(file).size} bytes` });
    checks.record({ kind: 'performance', area: 'Export', label: 'PDF export time', actual: seconds, format: 'seconds', status: 'info' });
    await testInfo.attach('export.pdf', { path: file, contentType: 'application/pdf' });
    void page;
  });

  test('Export to PowerPoint contains the dashboard values shown on screen', async ({ hub, checks }, testInfo) => {
    requireLocators('shell.dashboardReady', 'exportMenu.ppt', 'cards.totalInvoiced.value', 'cards.collectedRebates.value');
    await hub.open();
    await hub.applyFilters(scenario.filters);
    const onScreen = [await hub.readText('cards.totalInvoiced.value'), await hub.readText('cards.collectedRebates.value')];
    const { download } = await hub.export('ppt');
    const file = testInfo.outputPath(download.suggestedFilename());
    await download.saveAs(file);
    const { slides, text } = await pptText(file);
    checks.assert(slides > 0, { kind: 'functional', area: 'Export', label: 'PowerPoint has slides', actualDisplay: `${slides} slides` });
    for (const v of onScreen) {
      checks.assert(text.includes(v), { kind: 'functional', area: 'Export', label: `PowerPoint shows ${v} (same as screen)`, expected: v });
    }
  });

  test('Export follows the selected quarters', async ({ hub, checks }, testInfo) => {
    requireLocators('shell.dashboardReady', 'exportMenu.pdf', 'filters.fromQuarter.option');
    await hub.open();
    await hub.applyFilters(scenario.filters);
    const a = await hub.export('pdf');
    const fa = testInfo.outputPath('a.pdf'); await a.download.saveAs(fa);
    await hub.applyFilters({ fromQuarter: scenario.filters.toQuarter });
    const b = await hub.export('pdf');
    const fb = testInfo.outputPath('b.pdf'); await b.download.saveAs(fb);
    const hash = (f: string) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
    checks.assert(hash(fa) !== hash(fb), { kind: 'functional', area: 'Export', label: 'Changing the quarter changes the exported file' });
  });
});
