'use client';

// Ține progresul de pe acest dispozitiv la fel cu cel din cont. Răspunsurile se salvează întâi aici, deci merge și fără internet:
// ce nu a plecat așteaptă și pleacă singur mai târziu.
import { useSyncExternalStore } from 'react';
import { clearShelf } from './admin/shelf';
import { forgetExams, importVisitorExams, markExamsSent, readExamsSince, receiveExams, unsentExams } from './attempts';
import { count } from './model';
import { forgetProgress, importVisitor, markSent, readSince, receive, unsentEntries } from './progress';
import { readAccount } from './session';

export type SyncState = { working: boolean; problem: string };
let state: SyncState = { working: false, problem: '' };
const listeners = new Set<() => void>();
const show = (next: SyncState) => { state = next; listeners.forEach((notify) => notify()); };
const NOTHING = state;
export const useSync = () => useSyncExternalStore((notify) => { listeners.add(notify); return () => { listeners.delete(notify); }; }, () => state, () => NOTHING);

/** Când s-a citit ultima dată din cont, și din al cui. */
let read = { account: '', at: 0 };
let queue: Promise<void> = Promise.resolve();
export const waiting = () => unsentEntries().length + unsentExams().length;

async function run(account: string, pull: boolean) {
  const api = (await import('./cloud')).getStudent();
  // Cât așteptăm un răspuns, omul poate ieși din cont. Atunci nu mai scriem nimic.
  const stillHere = () => readAccount()?.id === account;
  if (!api || !stillHere()) return;
  const entries = unsentEntries(), exams = unsentExams();
  if (entries.length) { await api.push(entries); if (!stillHere()) return; markSent(entries); }
  if (exams.length) { await api.pushExams(exams); if (!stillHere()) return; markExamsSent(exams); }
  if (!pull) return;
  const [news, tests] = await Promise.all([api.pull(readSince()), api.pullExams(readExamsSince())]);
  if (!stillHere()) return;
  receive(news.entries, news.since);
  receiveExams(tests.attempts, tests.since);
  read = { account, at: Date.now() };
}
/** Cererile se fac pe rând. Din cont citim cel mult o dată pe minut, dacă nu se cere altfel. */
export function syncNow(pull?: boolean): Promise<void> {
  const account = readAccount()?.id;
  if (!account) return Promise.resolve();
  const next = queue.then(async () => {
    show({ working: true, problem: '' });
    try { await run(account, pull ?? (read.account !== account || Date.now() - read.at > 60_000)); show({ working: false, problem: '' }); } catch (e) { show({ working: false, problem: (e as Error).message }); throw e; }
  });
  queue = next.catch(() => { /* cine a cerut primește eroarea; rândul merge mai departe */ });
  return next;
}

/** Aduce în cont ce s-a făcut pe acest dispozitiv înainte de intrarea în el. */
export function bringVisitor() { importVisitor(); importVisitorExams(); }
/** Șterge de pe acest dispozitiv ce ține de un cont sau, cu null, ce s-a făcut fără cont. */
export function forgetDevice(user: string | null) { forgetProgress(user); forgetExams(user); if (user) clearShelf(); }
/** Iese din cont pe acest dispozitiv. Întâi pleacă ce așteaptă. Dacă nu poate pleca, spune asta în loc să-l piardă; cu `anyway`, iese oricum. */
export async function leave(anyway = false) {
  const user = readAccount()?.id;
  if (user) await syncNow(false).catch(() => {});
  const left = user ? waiting() : 0;
  if (left && !anyway) throw new Error(`${count(left, 'răspuns nu a ajuns', 'răspunsuri nu au ajuns')} încă în cont. Verifică internetul și încearcă din nou.`);
  await (await import('./cloud')).getStudent()?.signOut();
  if (user) forgetDevice(user); else clearShelf();
}
