// Jurnalul elevului: tot ce a răspuns, în ordine. Din el se calculează și progresul pe capitole, și statistica.
// Reluarea unei grile adaugă un rând, nu șterge nimic, deci istoricul rămâne întreg.
import { LABELS, type Label, type Score } from './model';

type InExam = Lowercase<Label>;
/** Litera aleasă sau o reluare. Literele mici sunt răspunsuri dintr-un test de admitere: intră în statistică, nu și în progresul pe capitole. */
export type What = Label | InExam | 'reia';
/** Când (milisecunde; 0 înseamnă o dată necunoscută, din versiunile vechi), grila, ce s-a întâmplat și dacă răspunsul a fost corect. */
export type Entry = [at: number, id: string, what: What, right: 0 | 1];
export type Answer = { chosen: Label; correct: boolean };
export type State = {
  /** Progresul pe capitole. O grilă reluată lipsește de aici până răspunzi din nou. */
  answers: Record<string, Answer>;
  /** Ultimul răspuns dat vreodată la fiecare grilă, cu data lui. */
  last: Record<string, Answer & { at: number }>;
  /** Toate răspunsurile date, și cele repetate. */
  tries: number;
  right: number;
};

const KNOWN = new Set<string>([...LABELS, ...LABELS.map((l) => l.toLowerCase()), 'reia']);
export const isAnswer = (e: Entry) => e[2].length === 1;
export const keyOf = ([at, id, what]: Entry) => `${at} ${id} ${what}`;
/** Aceeași ordine pe orice dispozitiv, chiar și la rânduri din aceeași clipă. */
const order = (a: Entry, b: Entry) => a[0] - b[0] || (keyOf(a) < keyOf(b) ? -1 : 1);

/** Unește două jurnale, fără rânduri repetate. */
export function merge(a: Entry[], b: Entry[]): Entry[] {
  const all = new Map(a.map((e) => [keyOf(e), e]));
  for (const e of b) all.set(keyOf(e), e);
  return all.size === a.length ? a : [...all.values()].sort(order);
}

export function fold(log: Entry[]): State {
  const state: State = { answers: {}, last: {}, tries: 0, right: 0 };
  for (const [at, id, what, right] of log) {
    if (what === 'reia') { delete state.answers[id]; continue; }
    const answer = { chosen: what.toUpperCase() as Label, correct: right === 1 };
    if (answer.chosen === what) state.answers[id] = answer;
    state.last[id] = { ...answer, at };
    state.tries += 1;
    state.right += right;
  }
  return state;
}

export function scoreOf(ids: string[], answers: Record<string, Answer>): Score {
  const given = ids.flatMap((id) => answers[id] ?? []);
  const correct = given.filter((a) => a.correct).length;
  return { solved: given.length, correct, wrong: given.length - correct };
}

/** Citește un rând salvat. Ce nu are forma așteptată se sare. */
export function readEntry(e: unknown): Entry[] {
  if (!Array.isArray(e)) return [];
  const [at, id, what, right] = e as unknown[];
  return typeof at === 'number' && Number.isFinite(at) && at >= 0 && typeof id === 'string' && id && typeof what === 'string' && KNOWN.has(what) ? [[at, id, what as What, right ? 1 : 0]] : [];
}
