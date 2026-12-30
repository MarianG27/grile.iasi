// Din grilele aprobate face fișierele din content/, pe care le citește site-ul. Nu schimbă nimic din ce nu îi privește.
import { CATALOG, slugOf } from './catalog.ts';
import { LETTERS, type Letter } from './read.ts';

type ContentQuestion = { id: string; demonstrativa?: boolean; enunt: string; desen?: string; variante: { text: string; deCe?: string }[]; corect: string; explicatie: string };
export type ContentFile = { materie: string; adresa: string; capitole: { nume: string; adresa: string; grile: ContentQuestion[] }[] };
export type Approved = { id: string; public_id: string | null; subject: string; chapter: string; stem: string; options: string[]; answer: Letter; explanation: string; why: Partial<Record<Letter, string>>; figure?: string | null };

/**
 * `files` sunt fișierele de acum, după adresa materiei. `approved` sunt toate grilele care trebuie să fie pe site din administrare.
 * `everUsed` sunt codurile folosite vreodată: progresul elevilor este legat de ele, deci nu se dau altei grile.
 */
export function buildContent(files: Record<string, ContentFile>, approved: Approved[], everUsed: string[]): { files: Record<string, ContentFile>; codes: Record<string, string> } {
  const next = structuredClone(files), codes: Record<string, string> = {};
  const fromAdmin = new Set(everUsed);
  const highest = (code: string) => Math.max(0, ...[...everUsed, ...Object.values(files).flatMap((f) => f.capitole.flatMap((c) => c.grile.map((g) => g.id)))].filter((id) => id.startsWith(`${code}-`)).map((id) => Number(id.slice(4))));
  for (const info of CATALOG) {
    const file = (next[info.slug] ??= { materie: info.name, adresa: info.slug, capitole: [] });
    // Cele puse altădată din administrare se scot și se pun la loc, cu tot cu corecturi. Cele scrise direct în fișier rămân neatinse.
    const place = new Map(file.capitole.flatMap((c) => c.grile.map((g, i) => [g.id, { chapter: c.adresa, i }] as const)));
    for (const c of file.capitole) c.grile = c.grile.filter((g) => !fromAdmin.has(g.id));
    let number = highest(info.code);
    const mine = approved.filter((q) => q.subject === info.name).map((q) => ({ ...q, code: (codes[q.id] = q.public_id ?? `${info.code}-${String(++number).padStart(3, '0')}`) }));
    for (const q of mine.sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }))) {
      if (!info.chapters.includes(q.chapter)) throw new Error(`Capitolul „${q.chapter}” nu există la ${info.name}.`);
      const slug = slugOf(q.chapter);
      let chapter = file.capitole.find((c) => c.adresa === slug);
      if (!chapter) {
        chapter = { nume: q.chapter, adresa: slug, grile: [] };
        const order = (address: string) => { const i = info.chapters.findIndex((c) => slugOf(c) === address); return i < 0 ? Infinity : i; };
        const before = file.capitole.findIndex((c) => order(c.adresa) > order(slug));
        file.capitole.splice(before < 0 ? file.capitole.length : before, 0, chapter);
      }
      const written: ContentQuestion = {
        id: q.code, enunt: q.stem, ...(q.figure && { desen: q.figure }),
        variante: q.options.map((text, i) => (LETTERS[i] === q.answer ? { text } : { text, deCe: q.why[LETTERS[i]] ?? '' })),
        corect: q.answer, explicatie: q.explanation,
      };
      const old = place.get(q.code);
      if (old?.chapter === slug) chapter.grile.splice(Math.min(old.i, chapter.grile.length), 0, written); else chapter.grile.push(written);
    }
    file.capitole = file.capitole.filter((c) => c.grile.length);
  }
  return { files: next, codes };
}

/** Scris la fel ca de mână: câte o variantă pe rând, ca o modificare să se vadă ușor. */
export const formatContent = (file: ContentFile) => `${JSON.stringify(file, null, 2).replace(/\{\n\s+"text": (.*?)(?:,\n\s+"deCe": (.*?))?\n\s+\}/g, (_, text: string, why?: string) => (why === undefined ? `{ "text": ${text} }` : `{ "text": ${text}, "deCe": ${why} }`))}\n`;
