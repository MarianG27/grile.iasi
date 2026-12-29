// Singurul loc care știe de unde vin grilele. Când vor fi mii, aici se schimbă citirea (de exemplu dintr-o bază de date),
// iar paginile rămân la fel. Se folosește doar pe server.
import biologie from '@content/biologie.json';
import chimie from '@content/chimie-organica.json';
import fizica from '@content/fizica.json';
import { solveHref } from './links';
import { LABELS, type Filter, type Label, type Question, type Subject } from './model';

type RawFile = {
  materie: string; adresa: string;
  capitole: { nume: string; adresa: string; grile: { id: string; demonstrativa?: boolean; enunt: string; variante: { text: string; deCe?: string }[]; corect: string; explicatie: string }[] }[];
};

/** Citește un fișier cu grile. Regulile de scriere sunt verificate de tests/content.test.ts. */
export function readSubject(file: RawFile): Question[] {
  const subject = { slug: file.adresa, name: file.materie };
  return file.capitole.flatMap((c) => c.grile.map((g) => ({
    id: g.id,
    stem: g.enunt,
    options: g.variante.map((v, i) => ({ label: LABELS[i], text: v.text, why: v.deCe ?? null })),
    correct: g.corect as Label,
    explanation: g.explicatie,
    demo: g.demonstrativa ?? false,
    subject,
    chapter: { slug: c.adresa, name: c.nume },
  })));
}

const QUESTIONS: Question[] = [biologie, chimie, fizica].flatMap(readSubject);

/** Materiile și capitolele care au grile, în ordinea din fișiere. */
export function groupSubjects(questions: Question[]): Subject[] {
  const subjects: Subject[] = [];
  for (const q of questions) {
    let subject = subjects.find((s) => s.slug === q.subject.slug);
    if (!subject) subjects.push((subject = { ...q.subject, chapters: [], total: 0 }));
    let chapter = subject.chapters.find((c) => c.slug === q.chapter.slug);
    if (!chapter) subject.chapters.push((chapter = { ...q.chapter, ids: [] }));
    chapter.ids.push(q.id);
    subject.total += 1;
  }
  return subjects;
}
const SUBJECTS = groupSubjects(QUESTIONS);

export const getSubjects = () => SUBJECTS;

function selectQuestions(questions: Question[], filter: Filter): Question[] {
  return questions.filter((q) => (!filter.subject || q.subject.slug === filter.subject) && (!filter.chapter || q.chapter.slug === filter.chapter));
}

/** O pagină din listă, plus numărul total de grile din filtru. */
export const PAGE_SIZE = 20;
export function getPage(filter: Filter, page: number, all = QUESTIONS) {
  const found = selectQuestions(all, filter);
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * PAGE_SIZE;
  return { items: found.slice(start, start + PAGE_SIZE), start, total: found.length, page: current, pages };
}

/** Un set de rezolvat. Cel mult 100 de grile odată, ca pagina să rămână ușoară. */
export const SET_LIMIT = 100;
export type QuestionSet = { questions: Question[]; offset: number; total: number; nextId: string | null };
export function getSet(filter: Filter, startId: string | null, all = QUESTIONS): QuestionSet {
  const found = selectQuestions(all, filter);
  const at = Math.max(0, found.findIndex((q) => q.id === startId));
  const offset = Math.floor(at / SET_LIMIT) * SET_LIMIT;
  return { questions: found.slice(offset, offset + SET_LIMIT), offset, total: found.length, nextId: found[offset + SET_LIMIT]?.id ?? null };
}

/** Ce urmează după un set terminat: restul grilelor din filtru, capitolul următor sau lista. */
export type NextStep = { href: string; label: string };
export function getNext(filter: Filter, set: QuestionSet, subjects = SUBJECTS): NextStep {
  if (set.nextId) return { href: solveHref(filter, set.nextId), label: 'Următoarele grile' };
  const chapters = subjects.find((s) => s.slug === filter.subject)?.chapters ?? [];
  const at = chapters.findIndex((c) => c.slug === filter.chapter);
  const chapter = at < 0 ? undefined : chapters[at + 1];
  return chapter ? { href: solveHref({ ...filter, chapter: chapter.slug }), label: 'Capitolul următor' } : { href: '/grile', label: 'Alege alte grile' };
}

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

/** Citește filtrul din adresă. O materie sau un capitol care nu există înseamnă „toate”. */
export function parseFilter(params: Params): Filter {
  const subject = SUBJECTS.find((s) => s.slug === one(params.materie));
  const chapter = subject?.chapters.find((c) => c.slug === one(params.capitol));
  return { subject: subject?.slug ?? null, chapter: chapter?.slug ?? null };
}
export const parsePage = (params: Params) => { const n = Number(one(params.pagina)); return Number.isInteger(n) && n > 0 ? n : 1; };
export const parseId = (params: Params) => one(params.grila);

/** Numele alese în filtru, pentru titluri. */
export function describe(filter: Filter) {
  const subject = SUBJECTS.find((s) => s.slug === filter.subject) ?? null;
  return { subject, chapter: subject?.chapters.find((c) => c.slug === filter.chapter) ?? null };
}
