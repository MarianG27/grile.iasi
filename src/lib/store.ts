'use client';

import { useSyncExternalStore } from 'react';
import { onAccount, readAccount } from './session';

/**
 * O valoare ținută în browser, sub un nume. Ce o folosește se schimbă odată cu ea, și în celelalte file deschise pe site.
 * Fiecare cont are copia lui pe dispozitiv, separat de ce s-a făcut fără cont.
 */
export function browserStore<T extends object>(name: string, parse: (text: string | null) => T) {
  const empty = parse(null);
  let current: { key: string; value: T } | null = null;
  const listeners = new Set<() => void>();
  const keyFor = (user: string | null) => (user ? `${name}:${user}` : name);
  const keyNow = () => keyFor(readAccount()?.id ?? null);
  const load = (key: string) => { try { return parse(window.localStorage.getItem(key)); } catch { return empty; } };
  const read = (): T => {
    const key = keyNow();
    if (current?.key !== key) current = { key, value: load(key) };
    return current.value;
  };
  const tell = () => listeners.forEach((notify) => notify());
  const write = (value: T) => {
    const key = keyNow();
    current = { key, value };
    // Dacă browserul nu permite salvarea, valoarea rămâne bună cât timp pagina este deschisă.
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* fără salvare */ }
    tell();
  };
  const subscribe = (notify: () => void) => {
    const onStorage = (e: StorageEvent) => { if (e.key === null || e.key === current?.key) { current = null; notify(); } };
    listeners.add(notify);
    window.addEventListener('storage', onStorage);
    const stop = onAccount(notify);
    return () => { listeners.delete(notify); window.removeEventListener('storage', onStorage); stop(); };
  };
  return {
    read, write,
    useValue: () => useSyncExternalStore(subscribe, read, () => empty),
    /** Ce s-a făcut pe acest dispozitiv fără cont. */
    visitor: () => load(name),
    /** Șterge copia de pe acest dispozitiv, a unui cont sau, cu null, cea de fără cont. */
    forget: (user: string | null) => { try { window.localStorage.removeItem(keyFor(user)); } catch { /* nu era nimic salvat */ } current = null; tell(); },
  };
}
