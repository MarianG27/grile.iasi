'use client';

import { EXAM_SIZE, examTime } from './exam';
import { LABELS, type Label, type Question } from './model';
import { saveExamAnswers } from './progress';
import { readAccount } from './session';
import { EXAMS_KEY } from './storage-key';
import { browserStore } from './store';

// Testele de admitere ale elevului. Un test încheiat rămâne în istoric și intră în statistică, dar nu schimbă progresul de pe capitole.

/** `end` lipsește cât timp testul este în desfășurare. `correct` se numără la sfârșit. Ora de început îl deosebește de celelalte. */
export type Attempt = { number: number; size: number; start: number; end: number | null; correct: number; answers: Record<string, Label> };
/** Ce se scrie în browser. `unsent` sunt testele încheiate care așteaptă să ajungă în cont, după ora lor de început. */
type Saved = { attempts: Attempt[]; unsent: number[]; since: string | null };

const whole = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;
function readAttempt(a: Partial<Attempt> | null): Attempt[] {
  const size = a?.size ?? EXAM_SIZE;
  if (!a || !whole(a.number) || !whole(size) || !whole(a.start) || !(a.end === null || whole(a.end)) || !whole(a.correct) || typeof a.answers !== 'object' || !a.answers || !Object.values(a.answers).every((l) => LABELS.includes(l))) return [];
  return [{ number: a.number, size, start: a.start, end: a.end, correct: a.correct, answers: a.answers }];
}
const byStart = (list: Attempt[]) => [...new Map(list.map((a) => [a.start, a])).values()].sort((a, b) => a.start - b.start);

export function parseExams(text: string | null): Saved {
  try {
    const data = JSON.parse(text ?? '') as Partial<Saved>;
    // Prima versiune ținea câte un singur test sub fiecare număr.
    const old = Object.entries(data as Record<string, Partial<Attempt> | null>).flatMap(([n, a]) => (/^\d+$/.test(n) ? readAttempt(a && { ...a, number: Number(n) }) : []));
    return { attempts: byStart([...old, ...(Array.isArray(data.attempts) ? data.attempts.flatMap(readAttempt) : [])]), unsent: Array.isArray(data.unsent) ? data.unsent.filter(whole) : [], since: typeof data.since === 'string' ? data.since : null };
  } catch { return { attempts: [], unsent: [], since: null }; }
}
const store = browserStore(EXAMS_KEY, parseExams);
const change = (part: Partial<Saved>) => store.write({ ...store.read(), ...part });
/** Toate testele, de la cel mai vechi. */
export const useAttempts = () => store.useValue().attempts;

/** Ultima încercare la un test, încheiată sau nu. */
export const latestOf = (attempts: Attempt[], number: number) => attempts.findLast((a) => a.number === number);
const running = (number: number) => store.read().attempts.find((a) => a.number === number && a.end === null);
const replace = (next: Attempt) => store.read().attempts.map((a) => (a.start === next.start ? next : a));

export function startExam(number: number, size: number) { change({ attempts: byStart([...store.read().attempts.filter((a) => a !== running(number)), { number, size, start: Date.now(), end: null, correct: 0, answers: {} }]) }); }
/** Renunță la testul început. Cele încheiate nu se ating. */
export const dropExam = (number: number) => change({ attempts: store.read().attempts.filter((a) => a !== running(number)) });
export function answerExam(number: number, id: string, label: Label) {
  const attempt = running(number);
  if (attempt) change({ attempts: replace({ ...attempt, answers: { ...attempt.answers, [id]: label } }) });
}
/** Încheie testul. Dacă timpul a trecut cât pagina era închisă, sfârșitul este cel de drept. */
export function finishExam(number: number, questions: Question[]) {
  const attempt = running(number);
  if (!attempt) return;
  const given = questions.flatMap((q) => { const chosen = attempt.answers[q.id]; return chosen ? [{ id: q.id, chosen, correct: chosen === q.correct }] : []; }), end = Math.min(Date.now(), attempt.start + examTime(questions.length));
  change({ attempts: replace({ ...attempt, end, correct: given.filter((g) => g.correct).length }), unsent: readAccount() ? [...store.read().unsent, attempt.start] : [] });
  saveExamAnswers(given, end);
}

/** Testul de dat acum: cel început, primul nedat sau, dacă le-ai dat pe toate, cel dat cel mai demult. */
export function nextExam(attempts: Attempt[], total: number): number {
  const numbers = Array.from({ length: total }, (_, i) => i + 1), latest = new Map(numbers.map((n) => [n, latestOf(attempts, n)]));
  return numbers.find((n) => latest.get(n)?.end === null) ?? numbers.find((n) => !latest.get(n)) ?? numbers.reduce((a, b) => (latest.get(b)!.start < latest.get(a)!.start ? b : a));
}

// Pentru cont.
export const unsentExams = () => { const { attempts, unsent } = store.read(); return attempts.filter((a) => a.end !== null && unsent.includes(a.start)); };
export const readExamsSince = () => store.read().since;
export const markExamsSent = (sent: Attempt[]) => change({ unsent: store.read().unsent.filter((start) => !sent.some((a) => a.start === start)) });
export function receiveExams(attempts: Attempt[], since: string | null) { if (attempts.length || since !== store.read().since) change({ attempts: byStart([...attempts, ...store.read().attempts]), since }); }
/** Testele încheiate pe acest dispozitiv fără cont. */
export const visitorExams = () => store.visitor().attempts.filter((a) => a.end !== null);
export function importVisitorExams() {
  if (!readAccount()) return;
  const mine = store.read(), visitor = store.visitor().attempts;
  change({ attempts: byStart([...mine.attempts, ...visitor]), unsent: [...new Set([...mine.unsent, ...visitor.filter((a) => a.end !== null).map((a) => a.start)])] });
  store.forget(null);
}
export const forgetExams = store.forget;
