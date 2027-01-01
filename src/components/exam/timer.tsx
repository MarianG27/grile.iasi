'use client';

import { useEffect, useEffectEvent, useSyncExternalStore } from 'react';
import { useAttempts } from '@/lib/attempts';
import type { ExamInfo } from '@/lib/content';
import { clock, examTime } from '@/lib/exam';
import { Clock } from '../icons';

const everySecond = (notify: () => void) => {
  const timer = setInterval(notify, 250);
  // O filă din fundal primește rar secunde. Când revii la ea, ceasul se potrivește pe loc.
  document.addEventListener('visibilitychange', notify);
  return () => { clearInterval(timer); document.removeEventListener('visibilitychange', notify); };
};
/** Cât a mai rămas până la o oră, din secundă în secundă. */
const useLeft = (end: number) => useSyncExternalStore(everySecond, () => Math.max(0, Math.ceil((end - Date.now()) / 1000) * 1000), () => 0);

/** Testul început, dacă există unul: numărul lui, câte răspunsuri are și cât timp a mai rămas. */
export function useRunning(info: ExamInfo) {
  const attempts = useAttempts(), number = Object.keys(attempts).find((n) => attempts[n].end === null && Number(n) <= info.total);
  const left = useLeft(number ? attempts[number].start + examTime(info.size) : 0);
  return number ? { number, left, given: Object.keys(attempts[number].answers).length } : null;
}

const SOON = 5 * 60_000;
/** Cât a mai rămas din test. În ultimele cinci minute se înroșește, iar cititorul de ecran este anunțat o dată. */
export function Timer({ end, onEnd }: { end: number; onEnd: () => void }) {
  const left = useLeft(end), over = left === 0, soon = left <= SOON;
  const ring = useEffectEvent(onEnd);
  useEffect(() => { if (over) ring(); }, [over]);
  return (
    <>
      <p role="timer" aria-label="Timp rămas" className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-lead leading-none font-bold tabular ${soon ? 'bg-wrong-soft text-wrong' : 'bg-soft text-ink'}`}><Clock strokeWidth={2.5} className={`text-[1.125rem] ${soon ? '' : 'text-brand'}`} />{clock(left)}</p>
      <span className="sr-only" role="status">{soon && !over ? 'Mai ai cinci minute.' : ''}</span>
    </>
  );
}
