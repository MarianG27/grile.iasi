// Singurul loc care știe de unde vin grilele. Când vor fi mii, aici se schimbă citirea (de exemplu dintr-o bază de date),
// iar paginile rămân la fel. Se folosește doar când se pregătesc paginile, nu în browser.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import biologie from '@content/biologie.json';
import chimie from '@content/chimie-organica.json';
import fizica from '@content/fizica.json';
import { buildExams } from './exam';
import { listHref, solveHref } from './links';
import { count, LABELS, questionCount, SET_LIMIT, type Filter, type Label, type Question, type Subject } from './model';

type RawFile = {
  materie: string; adresa: string; sursa?: string;
  capitole: { nume: string; adresa: string; grile: { id: string; demonstrativa?: boolean; enunt: string; desen?: string; variante: { text: string }[]; corect: string; loc?: string }[] }[];
};

const ORDER = ['biologie', 'chimie-organica', 'fizica'];

/** Citește un fișier cu grile. Regulile de scriere sunt verificate de tests/content.test.ts. */
export function readSubject(file: RawFile): Question[] {
  const subject = { slug: file.adresa, name: file.materie };
  return file.capitole.flatMap((c) => c.grile.map((g) => ({
    id: g.id,
    stem: g.enunt,
    figure: g.desen ?? null,
    options: g.variante.map((v, i) => ({ label: LABELS[i], text: v.text })),
    correct: g.corect as Label,
    demo: g.demonstrativa ?? false,
    source: file.sursa ? `${file.sursa}${g.loc ? `, ${g.loc}` : ''}` : null,
    subject,
    chapter: { slug: c.adresa, name: c.nume },
  })));
}

/** Toate fișierele dintr-un folder, în ordinea numelor. */
const readFolder = (folder: string): RawFile[] =>
  existsSync(folder) ? readdirSync(folder).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(path.join(folder, f), 'utf8')) as RawFile) : [];

/** Grilele scrise pentru site după manualul de biologie, câte un fișier de capitol. Testele le lasă deoparte cu DOAR_PROBA, ca să lucreze mereu pe aceleași zece grile. */
export const readManual = (folder = path.join(process.cwd(), 'content/manual')) => (process.env.DOAR_PROBA ? [] : readFolder(folder));

/**
 * Grilele din culegeri cu drepturi rezervate, puse de tine în content-local/. Folderul rămâne doar pe calculator: Git îl ignoră, iar
 * site-ul de pe internet se construiește pe GitHub, unde el nu există. Testele și orice altă construcție „doar publică” îl sar.
 */
export const readLocal = (folder = path.join(process.cwd(), 'content-local')) => (process.env.DOAR_PUBLIC ? [] : readFolder(folder));
const LOCAL = readLocal();
/** Cărțile din care sunt luate grilele locale, pentru subsolul paginii. */
export const getSources = () => LOCAL.flatMap((f) => f.sursa ?? []);

/** Cele demonstrative țin locul unei materii numai până când are grile adevărate. */
export function hideDemos(questions: Question[]): Question[] {
  const ready = new Set(questions.filter((q) => !q.demo).map((q) => q.subject.slug));
  return questions.filter((q) => !q.demo || !ready.has(q.subject.slug));
}

// Întâi culegerile și manualul, ca să rămână ordinea capitolelor din carte.
const QUESTIONS = hideDemos([...LOCAL, ...readManual(), biologie, chimie, fizica].flatMap(readSubject)).sort((a, b) => ORDER.indexOf(a.subject.slug) - ORDER.indexOf(b.subject.slug));

/** Materiile și capitolele care au grile, în ordinea din fișiere. */
export function groupSubjects(questions: Question[]): Subject[] {
  const subjects: Subject[] = [];
  for (const q of questions) {
    let subject = subjects.find((s) => s.slug === q.subject.slug);
    if (!subject) subjects.push((subject = { ...q.subject, chapters: [], total: 0, demo: true }));
    let chapter = subject.chapters.find((c) => c.slug === q.chapter.slug);
    if (!chapter) subject.chapters.push((chapter = { ...q.chapter, ids: [] }));
    chapter.ids.push(q.id);
    subject.total += 1;
    subject.demo &&= q.demo;
  }
  return subjects;
}
const SUBJECTS = groupSubjects(QUESTIONS);

export const getSubjects = () => SUBJECTS;

function selectQuestions(questions: Question[], filter: Filter): Question[] {
  return questions.filter((q) => (!filter.subject || q.subject.slug === filter.subject) && (!filter.chapter || q.chapter.slug === filter.chapter));
}

/** Un set de rezolvat: grilele unui capitol, cel mult o sută odată. */
export type QuestionSet = { questions: Question[]; offset: number; total: number };
export function getSet(filter: Filter, page = 1, all = QUESTIONS): QuestionSet {
  const found = selectQuestions(all, filter);
  const offset = (page - 1) * SET_LIMIT;
  return { questions: found.slice(offset, offset + SET_LIMIT), offset, total: found.length };
}

/** Ce urmează după un set terminat: restul grilelor din capitol, capitolul următor sau alegerea altuia. */
export type NextStep = { href: string; label: string };
export function getNext(filter: Filter, set: QuestionSet, subjects = SUBJECTS): NextStep {
  const after = set.offset + set.questions.length;
  if (after < set.total) return { href: solveHref(filter, after), label: 'Următoarele grile' };
  const chapters = subjects.find((s) => s.slug === filter.subject)?.chapters ?? [];
  const chapter = chapters[chapters.findIndex((c) => c.slug === filter.chapter) + 1];
  return chapter ? { href: solveHref({ ...filter, chapter: chapter.slug }), label: 'Capitolul următor' } : { href: listHref({ ...filter, chapter: null }), label: 'Alege alt capitol' };
}

/** Testele de admitere. Intră materiile cu grile adevărate; cele demonstrative, numai dacă nu există altele. */
const EXAMS = buildExams(QUESTIONS.some((q) => !q.demo) ? QUESTIONS.filter((q) => !q.demo) : QUESTIONS);
export const getExams = () => EXAMS;
/** Ce trebuie să știe ecranele despre teste fără să aibă grilele: câte sunt, câte grile are fiecare și din ce. */
export type ExamInfo = { total: number; size: number; about: string };
export function getExamInfo(): ExamInfo {
  const subjects = groupSubjects(EXAMS[0]), size = EXAMS[0].length;
  const names = new Intl.ListFormat('ro').format(subjects.map((s) => s.name.toLowerCase())), chapters = subjects.reduce((n, s) => n + s.chapters.length, 0);
  return { total: EXAMS.length, size, about: `${questionCount(size)} de ${names}, din toate cele ${count(chapters, 'capitol', 'capitole')}` };
}

/** Paginile de ales capitolul, apoi câte una pentru fiecare capitol. */
export const getListPaths = (subjects = SUBJECTS): { cale: string[] }[] => [{ cale: [] }, ...subjects.flatMap((s) => [{ cale: [s.slug] }, ...s.chapters.map((c) => ({ cale: [s.slug, c.slug] }))])];
/** Paginile de rezolvat: fiecare capitol, împărțit în seturi. */
export const getSetPaths = (subjects = SUBJECTS): { cale: string[] }[] =>
  subjects.flatMap((s) => s.chapters.flatMap((c) => Array.from({ length: Math.ceil(c.ids.length / SET_LIMIT) }, (_, i) => ({ cale: [s.slug, c.slug, ...(i ? [String(i + 1)] : [])] }))));
/** Citește filtrul și pagina dintr-o adresă pregătită mai sus. Un număr la sfârșit este pagina. */
export function parsePath(cale: string[] = []): { filter: Filter; page: number } {
  const numbered = /^\d+$/.test(cale.at(-1) ?? '');
  const [subject = null, chapter = null] = numbered ? cale.slice(0, -1) : cale;
  return { filter: { subject, chapter }, page: numbered ? Number(cale.at(-1)) : 1 };
}

/** Numele alese în filtru, pentru titluri. */
export function describe(filter: Filter) {
  const subject = SUBJECTS.find((s) => s.slug === filter.subject) ?? null;
  return { subject, chapter: subject?.chapters.find((c) => c.slug === filter.chapter) ?? null };
}
