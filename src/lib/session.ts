'use client';

// Cine este intrat în cont în acest browser. Se citește din sesiunea salvată, ca vizitatorii să nu descarce biblioteca Supabase degeaba.
// Este doar pentru ce arată pagina. Accesul la date îl hotărăsc regulile din baza de date.
import { useSyncExternalStore } from 'react';
import { GOOGLE_ID } from './config';
import { SESSION_KEY } from './storage-key';

/** Numele și poza vin de la Google. Poza lipsește la un cont făcut cu parolă, ca al administratorului. */
export type Account = { id: string; email: string; name: string; photo: string | null };
let current: { text: string | null; account: Account | null } | null = null;
const listeners = new Set<() => void>();

export function parseAccount(text: string | null): Account | null {
  try {
    const { user } = JSON.parse(text ?? '') as { user?: { id?: unknown; email?: unknown; user_metadata?: Record<string, unknown> } };
    if (typeof user?.id !== 'string') return null;
    const email = String(user.email ?? ''), about = user.user_metadata ?? {}, photo = about.avatar_url ?? about.picture;
    return { id: user.id, email, name: String(about.full_name ?? about.name ?? '').trim() || email.split('@')[0] || 'Elev', photo: typeof photo === 'string' && photo.startsWith('https://') ? photo : null };
  } catch { return null; }
}
export function readAccount(): Account | null {
  // Cât timp conturile elevilor nu sunt pornite, progresul administratorului rămâne pe dispozitiv, ca al oricui.
  if (!GOOGLE_ID) return null;
  let text: string | null = null;
  try { text = window.localStorage.getItem(SESSION_KEY); } catch { /* fără acces la salvare nu există sesiune */ }
  if (current?.text === text) return current.account;
  let account = parseAccount(text);
  // Reînnoirea sesiunii schimbă textul, nu și persoana.
  if (JSON.stringify(account) === JSON.stringify(current?.account ?? null)) account = current?.account ?? null;
  current = { text, account };
  return account;
}
/** Se cheamă după intrarea în cont sau ieșirea din el. Celelalte file află singure. */
export function accountChanged() { listeners.forEach((notify) => notify()); }
export function onAccount(notify: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === SESSION_KEY || e.key === null) notify(); };
  listeners.add(notify);
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(notify); window.removeEventListener('storage', onStorage); };
}
export const useAccount = () => useSyncExternalStore(onAccount, readAccount, () => null);
