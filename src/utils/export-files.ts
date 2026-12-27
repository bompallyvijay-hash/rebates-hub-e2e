import JSZip from 'jszip';

/** Text of each slide of a .pptx, in slide order. */
export async function pptxSlides(buf: Buffer): Promise<string[]> {
  const zip = await JSZip.loadAsync(buf);
  const files = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
    .sort((a, b) => Number(a.match(/(\d+)\.xml$/)![1]) - Number(b.match(/(\d+)\.xml$/)![1]));
  const out: string[] = [];
  for (const f of files) {
    const xml = await zip.files[f].async('string');
    out.push((xml.match(/<a:t>([^<]*)<\/a:t>/g) || []).map((t) => t.replace(/<\/?a:t>/g, '')).join(' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim());
  }
  return out;
}

/** Text of each page of a PDF (empty strings when the PDF holds only images). Uses Mozilla pdf.js. */
export async function pdfPages(buf: Buffer): Promise<string[]> {
  const pdfjs = loadPdfJs() as {
    getDocument(src: { data: Uint8Array; isEvalSupported?: boolean; disableFontFace?: boolean; useSystemFonts?: boolean; verbosity?: number }): { promise: Promise<PdfDoc> };
  };
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    pages.push(tc.items.map((it) => ('str' in it ? it.str : '')).join(' ').replace(/\s+/g, ' ').trim());
  }
  await doc.destroy();
  return pages;
}
/** pdf.js warns that the optional "canvas" add-on is missing – it is not needed for reading text */
function loadPdfJs(): unknown {
  const warn = console.warn, log = console.log;
  const quiet = (orig: typeof console.log) => (...a: unknown[]) => { if (!/canvas|Require stack/i.test(a.map(String).join(' '))) orig(...a); };
  console.warn = quiet(warn); console.log = quiet(log);
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('pdfjs-dist/legacy/build/pdf.js');
  } finally { console.warn = warn; console.log = log; }
}
interface PdfDoc { numPages: number; getPage(n: number): Promise<{ getTextContent(): Promise<{ items: ({ str: string } | object)[] }> }>; destroy(): Promise<void> }

export const isPdf = (buf: Buffer) => buf.subarray(0, 5).toString() === '%PDF-';
export const isZip = (buf: Buffer) => buf[0] === 0x50 && buf[1] === 0x4b;

/**
 * The page/slide that is ABOUT a phrase (e.g. a tab name): first one whose heading –
 * its first `headChars` characters – contains the phrase as a whole word; if none,
 * the first one that contains it anywhere. -1 if missing.
 * (A summary page saying "Total invoiced" must not count as the "Invoiced" section.)
 */
export function firstPageOf(pages: string[], phrase: string, headChars = 60): number {
  const re = new RegExp(`(^|[^a-z])${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i');
  const head = pages.findIndex((t) => re.test(t.slice(0, headChars)));
  return head >= 0 ? head : pages.findIndex((t) => re.test(t));
}
