// Transformă un PDF sau niște poze în pagini mici, potrivite pentru AI, direct în browser.
// Se urcă doar paginile, pe rând: fișierul întreg nu pleacă nicăieri, deci poate avea oricâți MB.
import type { PDFDocumentProxy } from 'pdfjs-dist';

/** Cât are latura lungă a paginii. Destul pentru litere mici, fără să ocupe mult loc. */
const LONG_SIDE = 1800;
const MAX_PAGES = 1000;
/** O poză cu două pagini de carte se taie la mijloc, cu puțin loc comun, ca să nu piardă litere. */
type Half = 'left' | 'right' | null;
const HALVES = { left: [0, 0.52], right: [0.48, 0.52] } as const;
type Sheet = { width: number; height: number; draw: (canvas: HTMLCanvasElement, context: CanvasRenderingContext2D, scale: number, left: number) => Promise<void> };

export type Opened = {
  /** Câte sunt mai late decât înalte: de obicei, două pagini de carte într-o singură poză. */
  wide: number;
  total: number;
  /** Paginile de urcat, în ordine. Fiecare se pregătește abia când îi vine rândul. */
  pages: (split: boolean) => (() => Promise<Blob>)[];
  close: () => void;
};
export class FileProblem extends Error {}

/**
 * Piesele pentru poze comprimate ca un fax (CCITT, JBIG2) sau JPEG 2000, cum fac copiatoarele. Fără ele, o carte scanată ar ieși albă.
 * Se descarcă doar când o pagină are nevoie de ele.
 */
const DECODERS: Record<string, URL> = {
  'jbig2.wasm': new URL('pdfjs-dist/wasm/jbig2.wasm', import.meta.url),
  'openjpeg.wasm': new URL('pdfjs-dist/wasm/openjpeg.wasm', import.meta.url),
  'qcms_bg.wasm': new URL('pdfjs-dist/wasm/qcms_bg.wasm', import.meta.url),
};
class Decoders {
  async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
    const response = DECODERS[filename] && await fetch(DECODERS[filename]);
    if (!response?.ok) throw new Error(`Lipsește ${filename}.`);
    return new Uint8Array(await response.arrayBuffer());
  }
}

async function picture(sheet: Sheet, half: Half): Promise<Blob> {
  const [from, share] = half ? HALVES[half] : [0, 1];
  const width = sheet.width * share, scale = Math.min(LONG_SIDE / Math.max(width, sheet.height), 4);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(sheet.height * scale);
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new FileProblem('Browserul nu poate pregăti pagina.');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await sheet.draw(canvas, context, scale, sheet.width * from * scale);
  return new Promise((done, fail) => {
    canvas.toBlob((blob) => { canvas.width = canvas.height = 0; if (blob) done(blob); else fail(new FileProblem('Pagina nu a putut fi pregătită.')); }, 'image/jpeg', 0.82);
  });
}

async function openPdf(file: File, closing: (() => void)[]): Promise<Sheet[]> {
  const pdf = await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerPort ??= new Worker(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url), { type: 'module' });
  const address = URL.createObjectURL(file);
  const loading = pdf.getDocument({ url: address, disableAutoFetch: true, disableStream: true, BinaryDataFactory: Decoders, useWorkerFetch: false });
  closing.push(() => { void loading.destroy(); URL.revokeObjectURL(address); });
  let source: PDFDocumentProxy;
  try { source = await loading.promise; } catch (e) {
    throw new FileProblem((e as Error).name === 'PasswordException' ? `„${file.name}” are parolă. Salvează-l fără parolă și încearcă din nou.` : `„${file.name}” nu poate fi deschis. Poate este stricat.`);
  }
  if (source.numPages > MAX_PAGES) return Array.from({ length: source.numPages }, () => ({ width: 1, height: 1, draw: async () => {} }));
  const sheets: Sheet[] = [];
  for (let n = 1; n <= source.numPages; n++) {
    const { width, height } = (await source.getPage(n)).getViewport({ scale: 1 });
    sheets.push({ width, height, async draw(canvas, canvasContext, scale, left) {
      const page = await source.getPage(n);
      await page.render({ canvas, canvasContext, viewport: page.getViewport({ scale, offsetX: -left }) }).promise;
      page.cleanup();
    } });
  }
  return sheets;
}

async function openPhoto(file: File): Promise<Sheet> {
  const load = () => createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new FileProblem(`„${file.name}” nu este o poză pe care o pot citi.`); });
  const first = await load(), { width, height } = first;
  first.close();
  return { width, height, async draw(_, context, scale, left) { const bitmap = await load(); context.drawImage(bitmap, -left, 0, width * scale, height * scale); bitmap.close(); } };
}

/** Mai multe fișiere devin un singur document, cu paginile în ordinea aleasă. */
export async function openFiles(files: File[]): Promise<Opened> {
  const sheets: Sheet[] = [], closing: (() => void)[] = [];
  const close = () => closing.forEach((c) => c());
  try {
    for (const file of files) {
      if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) sheets.push(...await openPdf(file, closing));
      else if (file.type.startsWith('image/')) sheets.push(await openPhoto(file));
      else throw new FileProblem(`„${file.name}” nu este PDF sau poză.`);
    }
    if (sheets.length > MAX_PAGES) throw new FileProblem('Un document poate avea cel mult 1.000 de pagini. Împarte-l în două.');
  } catch (e) { close(); throw e; }
  const wide = (s: Sheet) => s.width > s.height * 1.15;
  return {
    wide: sheets.filter(wide).length,
    total: sheets.length,
    pages: (split) => sheets.flatMap((s) => (split && wide(s) ? (['left', 'right'] as const) : [null]).map((half) => () => picture(s, half))),
    close,
  };
}
