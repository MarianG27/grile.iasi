'use client';

import { useState, type KeyboardEvent, type ReactNode } from 'react';

export type Bar = { key: string | number; /** Tot ce arată bara, spus în cuvinte. */ about: string; /** Bucățile ei, de jos în sus, ca parte din înălțimea întreagă. */ parts: { part: number; color: string }[]; top?: ReactNode; foot?: ReactNode };
/**
 * Un rând de bare. Cu mouse-ul, cu degetul sau cu săgețile, rândul de deasupra spune ce arată fiecare.
 * Tab se oprește o singură dată, apoi săgețile trec de la o bară la alta.
 */
export function Bars({ label, bars, summary, dense = false }: { label: string; bars: Bar[]; summary: string; dense?: boolean }) {
  const [chosen, setChosen] = useState<number | null>(null), gap = dense ? 'gap-px sm:gap-0.5' : 'gap-2 sm:gap-3';
  const onKey = (e: KeyboardEvent, i: number) => {
    const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
    if (to === null || !bars[to]) return;
    e.preventDefault();
    setChosen(to);
    (e.currentTarget.parentElement!.parentElement!.children[to].firstElementChild as HTMLElement).focus();
  };
  return (
    <>
      <p className="mt-1.5 min-h-10 text-small text-muted sm:min-h-5" aria-live="polite">{chosen !== null && bars[chosen] ? bars[chosen].about : summary}</p>
      <ol aria-label={label} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setChosen(null); }} className={`mt-4 flex h-44 shrink-0 items-stretch ${gap}`}>
        {bars.map((b, i) => (
          <li key={b.key} className="min-w-0 flex-1">
            <button type="button" aria-label={b.about} tabIndex={i === (chosen ?? bars.length - 1) ? 0 : -1} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setChosen(i); }} onClick={() => setChosen(i)} onFocus={() => setChosen(i)} onKeyDown={(e) => onKey(e, i)}
              className={`flex size-full flex-col items-center justify-end gap-0.5 rounded-[6px] ${chosen === i ? 'bg-soft' : ''}`}>
              {b.top && <span className="pb-0.5 text-small leading-none font-bold text-ink tabular">{b.top}</span>}
              {b.parts.some((p) => p.part > 0) ? b.parts.filter((p) => p.part > 0).toReversed().map((p, k) => <span key={p.color} className={`w-full max-w-9 ${p.color} ${k ? '' : 'rounded-t-[4px]'}`} style={{ height: `${p.part * 100}%` }} />) : <span className="h-0.75 w-full max-w-9 rounded-full bg-line" />}
            </button>
          </li>
        ))}
      </ol>
      <ol aria-hidden="true" className={`mt-1.5 flex text-center text-[0.6875rem] font-medium text-muted ${gap}`}>{bars.map((b) => <li key={b.key} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">{b.foot}</li>)}</ol>
    </>
  );
}
