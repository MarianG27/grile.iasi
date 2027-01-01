// Grilele din cont, în forma celor de pe site: apar pe pagina principală și se rezolvă pe același ecran.
import { CATALOG, slugOf } from '../../../supabase/functions/_shared/catalog.ts';
import { LABELS, type Chapter, type Question, type Subject } from '../model';
import type { AdminQuestion, ShelfRow } from './api';

const subjectOf = (name: string | null) => ({ slug: CATALOG.find((s) => s.name === name)?.slug ?? '', name: name ?? 'Grile' });
const chapterOf = (name: string | null) => (name ? { slug: slugOf(name), name } : { slug: 'fara-capitol', name: 'Fără capitol' });

export const toQuestion = (q: AdminQuestion): Question => ({
  id: q.id,
  stem: q.stem,
  figure: q.figure,
  options: q.options.map((text, i) => ({ label: LABELS[i], text })),
  correct: q.answer!,
  demo: false,
  source: null,
  subject: subjectOf(q.subject),
  chapter: chapterOf(q.chapter),
});

/** Ecranul unei cărți sau al unui capitol din ea, în pagina contului. */
export const bookHash = (document: string) => `#rezolva/${document}`;

/** `asked` este numele din cont, cu care se cer grilele capitolului. */
export type OwnChapter = Chapter & { subject: string; asked: string | null };
/** Capitolele unei cărți, în ordinea din ea. */
export const chaptersOf = (shelf: ShelfRow[], document: string): OwnChapter[] =>
  shelf.filter((r) => r.document_id === document).map((r) => ({ ...chapterOf(r.chapter), ids: r.ids, subject: subjectOf(r.subject).slug, asked: r.chapter }));

/** Materiile de pe pagina principală: grilele tale stau lângă cele publice de la aceeași materie și iau locul celor demonstrative. */
export function withOwn(subjects: Subject[], shelf: ShelfRow[]): Subject[] {
  const books = new Map<string, Subject>();
  for (const r of shelf) {
    const key = `${r.document_id} ${r.subject}`, href = `/admin/${bookHash(r.document_id)}`, chapter = chapterOf(r.chapter);
    const book = books.get(key) ?? { ...subjectOf(r.subject), href, chapters: [], total: 0, demo: false };
    book.chapters.push({ ...chapter, ids: r.ids, href: `${href}/${chapter.slug}` });
    book.total += r.ids.length;
    books.set(key, book);
  }
  const own = [...books.values()];
  return [...subjects.flatMap((s) => { const mine = own.filter((b) => b.slug === s.slug); return mine.length && s.demo ? mine : [s, ...mine]; }), ...own.filter((b) => !subjects.some((s) => s.slug === b.slug))];
}
