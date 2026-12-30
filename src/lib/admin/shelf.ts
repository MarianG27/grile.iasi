'use client';

// Raftul cu grilele tale: capitolele și codurile grilelor, fără textul lor. Se ține minte în browser cât ești în cont,
// ca pagina principală să-l arate pe loc, apoi se împrospătează.
import { useSyncExternalStore } from 'react';
import { SESSION_KEY, SHELF_KEY } from '../storage-key';
import type { ShelfRow } from './api';

const NONE: ShelfRow[] = [];
let current: ShelfRow[] | null = null;
const listeners = new Set<() => void>();

function read(): ShelfRow[] {
  if (!current) {
    try {
      const rows = JSON.parse(window.localStorage.getItem(SHELF_KEY) ?? '') as ShelfRow[];
      current = Array.isArray(rows) && rows.every((r) => typeof r?.document_id === 'string' && Array.isArray(r.ids)) ? rows : NONE;
    } catch { current = NONE; }
  }
  return current;
}
function write(rows: ShelfRow[]) {
  current = rows;
  try { if (rows.length) window.localStorage.setItem(SHELF_KEY, JSON.stringify(rows)); else window.localStorage.removeItem(SHELF_KEY); } catch { /* rămâne valabil cât timp pagina este deschisă */ }
  listeners.forEach((notify) => notify());
}
function subscribe(notify: () => void) { listeners.add(notify); return () => { listeners.delete(notify); }; }

export const useShelf = () => useSyncExternalStore(subscribe, read, () => NONE);
export const clearShelf = () => write(NONE);

const signedIn = () => { try { return window.localStorage.getItem(SESSION_KEY) !== null; } catch { return false; } };
/** Citește raftul din cont. Cine nu este intrat în cont nu descarcă nimic în plus. */
export async function refreshShelf() {
  const api = signedIn() ? (await import('./api')).getAdmin() : null;
  if (api && await api.restore()) write(await api.shelf());
  else if (!signedIn()) clearShelf();
}
