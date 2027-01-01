'use client';

import { examTime } from './exam';
import { LABELS, type Label, type Question } from './model';
import { EXAMS_KEY } from './storage-key';
import { browserStore } from './store';

// Testele elevului, păstrate doar în browserul lui. Nu schimbă progresul de pe capitole.

/** `end` lipsește cât timp testul este în desfășurare. `correct` se numără la sfârșit. */
export type Attempt = { start: number; end: number | null; correct: number; answers: Record<string, Label> };
/** Numărul testului și ultima lui încercare. */
export type Attempts = Record<string, Attempt>;

export function parseAttempts(text: string | null): Attempts {
  try {
    const good = (a: Partial<Attempt> | null): a is Attempt => Number.isFinite(a?.start) && (a!.end === null || Number.isFinite(a!.end)) && Number.isInteger(a!.correct) && Object.values(a!.answers!).every((l) => LABELS.includes(l));
    return Object.fromEntries(Object.entries(JSON.parse(text ?? '') as Attempts).filter(([n, a]) => { try { return /^\d+$/.test(n) && good(a); } catch { return false; } }));
  } catch { return {}; }
}
const { read, write, useValue } = browserStore(EXAMS_KEY, parseAttempts);
export const useAttempts = useValue;

export const startExam = (n: number) => write({ ...read(), [n]: { start: Date.now(), end: null, correct: 0, answers: {} } });
export const forgetExam = (n: number) => write(Object.fromEntries(Object.entries(read()).filter(([key]) => key !== String(n))));
export function answerExam(n: number, id: string, label: Label) {
  const attempt = read()[n];
  if (attempt && attempt.end === null) write({ ...read(), [n]: { ...attempt, answers: { ...attempt.answers, [id]: label } } });
}
/** Încheie testul. Dacă timpul a trecut cât pagina era închisă, sfârșitul este cel de drept. */
export function finishExam(n: number, questions: Question[]) {
  const attempt = read()[n];
  if (!attempt || attempt.end !== null) return;
  write({ ...read(), [n]: { ...attempt, end: Math.min(Date.now(), attempt.start + examTime(questions.length)), correct: questions.filter((q) => attempt.answers[q.id] === q.correct).length } });
}

/** Testul de dat acum: cel început, primul nedat sau, dacă le-ai dat pe toate, cel terminat cel mai demult. */
export function nextExam(attempts: Attempts, total: number): number {
  const numbers = Array.from({ length: total }, (_, i) => i + 1);
  return numbers.find((n) => attempts[n]?.end === null) ?? numbers.find((n) => !attempts[n]) ?? numbers.reduce((a, b) => (attempts[b].end! < attempts[a].end! ? b : a));
}
