'use client';

import { useSyncExternalStore } from 'react';

/** O valoare ținută în browser, sub un nume. Ce o folosește se schimbă odată cu ea, și în celelalte file deschise pe site. */
export function browserStore<T extends object>(key: string, parse: (text: string | null) => T) {
  const empty = parse(null);
  let current: T | null = null;
  const listeners = new Set<() => void>();
  const read = (): T => {
    if (!current) { try { current = parse(window.localStorage.getItem(key)); } catch { current = empty; } }
    return current;
  };
  const write = (next: T) => {
    current = next;
    // Dacă browserul nu permite salvarea, valoarea rămâne bună cât timp pagina este deschisă.
    try { window.localStorage.setItem(key, JSON.stringify(next)); } catch { /* fără salvare */ }
    listeners.forEach((notify) => notify());
  };
  const subscribe = (notify: () => void) => {
    const onStorage = (e: StorageEvent) => { if (e.key === key || e.key === null) { current = null; notify(); } };
    listeners.add(notify);
    window.addEventListener('storage', onStorage);
    return () => { listeners.delete(notify); window.removeEventListener('storage', onStorage); };
  };
  return { read, write, useValue: () => useSyncExternalStore(subscribe, read, () => empty) };
}
