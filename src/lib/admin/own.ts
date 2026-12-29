// Grilele din cont, în forma celor de pe site, ca să se rezolve pe același ecran.
import { CATALOG, slugOf } from '../../../supabase/functions/_shared/catalog.ts';
import { LABELS, type Question } from '../model';
import type { AdminQuestion } from './api';

/**
 * Se rezolvă grilele aprobate și cele citite din carte cu răspunsul din barem, fără nimic de lămurit. Restul așteaptă să le verifici:
 * un răspuns propus de AI nu trebuie învățat înainte să-l vadă cineva.
 */
export const canSolve = (q: AdminQuestion) => q.answer !== null && q.options.length > 1 && (q.status === 'aprobata' || (q.status === 'de_verificat' && q.answer_source === 'document' && !q.warnings.length));

export const toQuestion = (q: AdminQuestion): Question => ({
  id: q.id,
  stem: q.stem,
  options: q.options.map((text, i) => ({ label: LABELS[i], text, why: q.why[LABELS[i]] || null })),
  correct: q.answer!,
  explanation: q.explanation,
  demo: false,
  source: null,
  subject: { slug: CATALOG.find((s) => s.name === q.subject)?.slug ?? '', name: q.subject ?? 'Grile' },
  chapter: q.chapter ? { slug: slugOf(q.chapter), name: q.chapter } : { slug: 'fara-capitol', name: 'Fără capitol' },
});

export type OwnChapter = { slug: string; name: string; subject: string; questions: Question[] };
/** Capitolele care au grile de rezolvat, în ordinea din carte. */
export function chaptersOf(all: AdminQuestion[]): OwnChapter[] {
  const chapters = new Map<string, OwnChapter>();
  for (const q of all.filter(canSolve).map(toQuestion)) {
    const chapter = chapters.get(q.chapter.slug) ?? { ...q.chapter, subject: q.subject.slug, questions: [] };
    chapter.questions.push(q);
    chapters.set(q.chapter.slug, chapter);
  }
  return [...chapters.values()];
}
