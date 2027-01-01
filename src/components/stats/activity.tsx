'use client';

import { useMemo, useState } from 'react';
import type { Entry } from '@/lib/log';
import { count, formatNumber } from '@/lib/model';
import { byDay, percent, type Day } from '@/lib/stats';
import { Bars } from './bars';

const SPANS = [7, 30] as const;
const sum = (d: Day) => d.right + d.wrong;
const grile = (n: number) => count(n, 'grilă', 'grile');
const describe = (d: Day) => `${d.date.toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' })}: ${sum(d) ? `${grile(sum(d))}, ${formatNumber(d.right)} ${d.right === 1 ? 'corectă' : 'corecte'}` : 'nicio grilă'}`;

/** Câte grile s-au rezolvat în fiecare zi, corect și greșit. */
export function Activity({ log }: { log: Entry[] }) {
  const [span, setSpan] = useState<(typeof SPANS)[number]>(7), days = useMemo(() => byDay(log, span), [log, span]);
  const total = days.reduce((n, d) => n + sum(d), 0), right = days.reduce((n, d) => n + d.right, 0), top = Math.max(10, ...days.map(sum)) * 1.04;
  return (
    <section aria-labelledby="activitate" className="card flex flex-col px-5 pt-5 pb-4.5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="activitate" className="text-heading font-bold">Activitatea ta</h2>
        <div role="group" aria-label="Perioada" className="flex gap-1 rounded-full bg-soft p-1">
          {SPANS.map((s) => <button key={s} type="button" aria-pressed={s === span} onClick={() => setSpan(s)} className="press h-8 rounded-full px-3.5 text-small font-semibold text-muted aria-pressed:bg-paper aria-pressed:text-ink aria-pressed:shadow-[0_1px_3px_rgb(0_0_0/0.14)] pointer-coarse:h-10">{count(s, 'zi', 'zile')}</button>)}
        </div>
      </div>
      <Bars key={span} label="Grile pe zile" dense={span === 30} summary={total ? `${grile(total)} în ${count(span, 'zi', 'zile')}, ${percent(right, total)}% corecte.` : `Nicio grilă în ultimele ${count(span, 'zi', 'zile')}.`}
        bars={days.map((d, i) => ({
          key: d.date.getTime(), about: describe(d), parts: [{ part: d.right / top, color: 'bg-brand' }, { part: d.wrong / top, color: 'bg-wrong-bar' }],
          foot: span === 7 ? (i === 6 ? 'azi' : d.date.toLocaleDateString('ro-RO', { weekday: 'short' }).replace('.', '')) : (days.length - 1 - i) % 5 === 0 ? <span className="inline-block -translate-x-1/4">{d.date.getDate()}</span> : '',
        }))} />
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.75rem] font-medium text-muted"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-brand" />corecte</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-wrong-bar" />greșite</span></p>
    </section>
  );
}
