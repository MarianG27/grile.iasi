'use client';

import { useSyncExternalStore } from 'react';
import type { Label, Score } from './model';
import { STORAGE_KEY } from './storage-key';

// Progresul elevului, păstrat doar în browserul lui. Nu există cont și nimic nu pleacă de pe calculator.

export type Answer = { chosen: Label; correct: boolean };
/** Grila la care s-a oprit elevul, cu tot ce trebuie ca prima pagină să o poată arăta. */
export type Resume = { id: string; href: string; where: string; stem: string };
export type Progress = { answers: Record<string, Answer>; resume: Resume | null };

const EMPTY: Progress = { answers: {}, resume: null };
let current: Progress | null = null;
const listeners = new Set<() => void>();

/** Citește ce era salvat. Date stricate sau vechi înseamnă progres gol, nu o pagină căzută. */
export function parseProgress(text: string | null): Progress {
  try {
    const data = JSON.parse(text ?? '') as Partial<Progress> | null;
    const answers = Object.fromEntries(Object.entries(data?.answers ?? {}).filter(([, a]) => typeof a?.chosen === 'string' && typeof a.correct === 'boolean'));
    const r = data?.resume;
    return { answers, resume: r && [r.id, r.href, r.where, r.stem].every((v) => typeof v === 'string') && /^\/(admin\/#)?rezolva\//.test(r.href) ? r : null };
  } catch { return EMPTY; }
}
function read(): Progress {
  if (!current) { try { current = parseProgress(window.localStorage.getItem(STORAGE_KEY)); } catch { current = EMPTY; } }
  return current;
}
function write(next: Progress) {
  current = next;
  // Dacă browserul nu permite salvarea, progresul rămâne valabil cât timp pagina este deschisă.
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* fără salvare */ }
  listeners.forEach((notify) => notify());
}
function subscribe(notify: () => void) {
  // O altă filă deschisă pe site primește și ea schimbările.
  const onStorage = (e: StorageEvent) => { if (e.key === STORAGE_KEY || e.key === null) { current = null; notify(); } };
  listeners.add(notify);
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(notify); window.removeEventListener('storage', onStorage); };
}

export const useProgress = () => useSyncExternalStore(subscribe, read, () => EMPTY);
/** Fals la prima desenare, adevărat după ce browserul poate citi progresul. */
export const useReady = () => useSyncExternalStore(() => () => {}, () => true, () => false);

export const saveAnswer = (id: string, answer: Answer) => write({ ...read(), answers: { ...read().answers, [id]: answer } });
export function rememberPlace(resume: Resume | null) {
  const before = read().resume;
  if (before?.id === resume?.id && before?.href === resume?.href) return;
  write({ ...read(), resume });
}
export function forgetAnswers(ids: Iterable<string>) {
  const gone = new Set(ids);
  write({ ...read(), answers: Object.fromEntries(Object.entries(read().answers).filter(([id]) => !gone.has(id))) });
}

export function scoreOf(ids: string[], answers: Progress['answers']): Score {
  const given = ids.flatMap((id) => answers[id] ?? []);
  const correct = given.filter((a) => a.correct).length;
  return { solved: given.length, correct, wrong: given.length - correct };
}
