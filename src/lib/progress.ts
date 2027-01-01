'use client';

import { useSyncExternalStore } from 'react';
import type { Label, Score } from './model';
import { STORAGE_KEY } from './storage-key';
import { browserStore } from './store';

// Progresul elevului, păstrat doar în browserul lui. Nu există cont și nimic nu pleacă de pe calculator.

export type Answer = { chosen: Label; correct: boolean };
/** Grila la care s-a oprit elevul, cu textul pe care îl arată prima pagină. Adresa ei se află după cod. */
export type Resume = { id: string; stem: string };
export type Progress = { answers: Record<string, Answer>; resume: Resume | null };

/** Citește ce era salvat. Date stricate sau vechi înseamnă progres gol, nu o pagină căzută. */
export function parseProgress(text: string | null): Progress {
  try {
    const data = JSON.parse(text ?? '') as Partial<Progress> | null;
    const answers = Object.fromEntries(Object.entries(data?.answers ?? {}).filter(([, a]) => typeof a?.chosen === 'string' && typeof a.correct === 'boolean'));
    const r = data?.resume;
    return { answers, resume: r && typeof r.id === 'string' && typeof r.stem === 'string' ? { id: r.id, stem: r.stem } : null };
  } catch { return { answers: {}, resume: null }; }
}
const { read, write, useValue } = browserStore(STORAGE_KEY, parseProgress);
export const useProgress = useValue;
/** Fals la prima desenare, adevărat după ce browserul poate citi ce a salvat. */
export const useReady = () => useSyncExternalStore(() => () => {}, () => true, () => false);

export const saveAnswer = (id: string, answer: Answer) => write({ ...read(), answers: { ...read().answers, [id]: answer } });
export function rememberPlace(resume: Resume | null) { if (read().resume?.id !== resume?.id) write({ ...read(), resume }); }
export function forgetAnswers(ids: Iterable<string>) {
  const gone = new Set(ids);
  write({ ...read(), answers: Object.fromEntries(Object.entries(read().answers).filter(([id]) => !gone.has(id))) });
}

export function scoreOf(ids: string[], answers: Progress['answers']): Score {
  const given = ids.flatMap((id) => answers[id] ?? []);
  const correct = given.filter((a) => a.correct).length;
  return { solved: given.length, correct, wrong: given.length - correct };
}
