'use client';

// Progresul, așa cum îl văd paginile. Fără cont, stă doar în browser și nu pleacă nicăieri.
// Cu cont, fiecare persoană are copia ei pe acest dispozitiv, iar sync.ts o ține la fel cu cea din cont.
import { useMemo, useSyncExternalStore } from 'react';
import { fold, keyOf, merge, readEntry, type Answer, type Entry, type State } from './log';
import type { Label } from './model';
import { readAccount } from './session';
import { STORAGE_KEY } from './storage-key';
import { browserStore } from './store';

export { scoreOf, type Answer } from './log';
/** Grila la care s-a oprit elevul, cu textul pe care îl arată prima pagină. Adresa ei se află după cod. */
export type Resume = { id: string; stem: string };
export type Progress = State & { log: Entry[]; resume: Resume | null };
/** Ce se scrie în browser. `unsent` așteaptă să ajungă în cont, iar `since` spune până unde s-a citit din el. */
export type Saved = { log: Entry[]; resume: Resume | null; unsent: Entry[]; since: string | null };

/** Citește ce era salvat. Date stricate înseamnă progres gol, nu o pagină căzută. */
export function parseSaved(text: string | null): Saved {
  try {
    const data = JSON.parse(text ?? '') as { log?: unknown; answers?: Record<string, Partial<Answer> | null>; resume?: Partial<Resume> | null; unsent?: unknown; since?: unknown } | null;
    const list = (value: unknown) => (Array.isArray(value) ? value.flatMap(readEntry) : []);
    // Versiunea veche ținea doar ultimul răspuns, fără dată. Rămâne la total, dar nu intră în graficul pe zile.
    const old = Object.entries(data?.answers ?? {}).flatMap(([id, a]) => (typeof a?.correct === 'boolean' ? readEntry([0, id, a.chosen, a.correct]).filter((e) => /^[A-E]$/.test(e[2])) : []));
    const r = data?.resume;
    return { log: merge([], [...old, ...list(data?.log)]), resume: r && typeof r.id === 'string' && typeof r.stem === 'string' ? { id: r.id, stem: r.stem } : null, unsent: list(data?.unsent), since: typeof data?.since === 'string' ? data.since : null };
  } catch { return { log: [], resume: null, unsent: [], since: null }; }
}
const store = browserStore(STORAGE_KEY, parseSaved);
const change = (part: Partial<Saved>) => store.write({ ...store.read(), ...part });

export function useProgress(): Progress {
  const { log, resume } = store.useValue(), state = useMemo(() => fold(log), [log]);
  return { ...state, log, resume };
}
/** Fals la prima desenare, adevărat după ce browserul poate citi ce a salvat. */
export const useReady = () => useSyncExternalStore(() => () => {}, () => true, () => false);

function add(ids: string[], what: (id: string) => Pick<Entry, 2 | 3>, now = Date.now()) {
  if (!ids.length) return;
  const { log, unsent } = store.read(), wanted = new Set(ids), latest = new Map<string, number>();
  for (const e of log) if (wanted.has(e[1])) latest.set(e[1], e[0]);
  // Un ceas dat înapoi nu schimbă ordinea celor făcute la aceeași grilă.
  const fresh = ids.map((id): Entry => { const { 2: kind, 3: right } = what(id); return [Math.max(now, (latest.get(id) ?? 0) + 1), id, kind, right]; });
  // Fără cont nu așteaptă nimic să plece.
  change({ log: merge(log, fresh), unsent: readAccount() ? [...unsent, ...fresh] : [] });
}
export const saveAnswer = (id: string, answer: Answer) => add([id], () => ({ 2: answer.chosen, 3: answer.correct ? 1 : 0 }));
/** Răspunsurile dintr-un test încheiat intră în statistică, cu ora la care s-a încheiat. */
export const saveExamAnswers = (given: { id: string; chosen: Label; correct: boolean }[], at: number) => { const byId = new Map(given.map((g) => [g.id, g])); add([...byId.keys()], (id) => ({ 2: byId.get(id)!.chosen.toLowerCase() as Lowercase<Label>, 3: byId.get(id)!.correct ? 1 : 0 }), at); };
/** Grilele se pot rezolva din nou. Răspunsurile de până acum rămân în statistică. */
export const startAgain = (ids: string[]) => { const { answers } = fold(store.read().log); add(ids.filter((id) => answers[id]), () => ({ 2: 'reia', 3: 0 })); };
export function rememberPlace(resume: Resume | null) { if (store.read().resume?.id !== resume?.id) change({ resume }); }

// Pentru cont.
export const unsentEntries = () => store.read().unsent;
export const readSince = () => store.read().since;
export function markSent(sent: Entry[]) { const gone = new Set(sent.map(keyOf)); change({ unsent: store.read().unsent.filter((e) => !gone.has(keyOf(e))) }); }
/** Ce s-a făcut pe alte dispozitive. */
export function receive(entries: Entry[], since: string | null) { const before = store.read(), log = merge(before.log, entries); if (log !== before.log || since !== before.since) change({ log, since }); }

/** Progresul făcut pe acest dispozitiv fără cont. */
export const visitorLog = () => store.visitor().log;
/** Îl aduce în contul deschis. După aceea nu mai rămâne separat, ca să nu ajungă și în contul altcuiva. */
export function importVisitor() {
  if (!readAccount()) return;
  const { log, unsent, resume } = store.read(), visitor = store.visitor();
  change({ log: merge(log, visitor.log), unsent: merge(unsent, visitor.log), resume: resume ?? visitor.resume });
  store.forget(null);
}
export const forgetProgress = store.forget;
