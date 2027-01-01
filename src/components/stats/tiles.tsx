import type { ReactNode } from 'react';
import type { Attempt } from '@/lib/attempts';
import type { Entry, State } from '@/lib/log';
import { count, formatNumber } from '@/lib/model';
import { byDay, percent, type Streak } from '@/lib/stats';
import { LinkButton } from '../button';
import { Circle } from '../circle';
import { Check } from '../icons';

const Tile = ({ name, children }: { name: string; children: ReactNode }) => <section aria-label={name} className="card flex flex-col px-4 pt-4 pb-4.5 sm:px-5"><h2 className="text-small font-semibold text-muted">{name}</h2>{children}</section>;
const Big = ({ children }: { children: ReactNode }) => <p className="mt-1.5 text-[2.125rem] leading-none font-bold tracking-[-0.035em] tabular">{children}</p>;
const Note = ({ children }: { children: ReactNode }) => <p className="mt-2 text-small text-muted">{children}</p>;

/** Un cerc care se umple cât arată numărul din mijloc. */
function Donut({ value }: { value: number }) {
  return (
    <span className="relative mt-2 grid size-22 place-items-center">
      <svg viewBox="0 0 88 88" aria-hidden="true" className="absolute inset-0 -rotate-90 fill-none" strokeWidth={9} strokeLinecap="round"><circle cx={44} cy={44} r={39} className="stroke-soft" />{value > 0 && <circle cx={44} cy={44} r={39} pathLength={100} strokeDasharray={`${value} 100`} className="stroke-brand" />}</svg>
      <span className="text-[1.375rem] leading-none font-bold tracking-tight tabular">{value}%</span>
    </span>
  );
}

/** Cele patru cifre de sus: cât ai lucrat, cât de bine, cât de des și cum merg testele. */
export function Tiles({ state, log, streak, solved, total, exams }: { state: State; log: Entry[]; streak: Streak; solved: number; total: number; exams: Attempt[] }) {
  const week = byDay(log, 7), best = exams.reduce<Attempt | null>((a, b) => (a && a.correct / a.size >= b.correct / b.size ? a : b), null);
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      <Tile name="Grile rezolvate">
        <Big>{formatNumber(solved)}</Big>
        <Note>din {formatNumber(total)} pe site</Note>
        <span aria-hidden="true" className="mt-auto block pt-4"><span className="block h-2 overflow-hidden rounded-full bg-soft"><span className="block h-full rounded-full bg-brand" style={{ width: `${solved ? Math.max(3, (solved / total) * 100) : 0}%` }} /></span></span>
      </Tile>
      <Tile name="Răspunsuri corecte">
        <div className="flex flex-wrap items-center gap-x-4"><Donut value={percent(state.right, state.tries)} /><p className="mt-2 text-small text-muted">{state.tries ? <><span className="font-semibold text-ink">{formatNumber(state.right)}</span> din {formatNumber(state.tries)}</> : 'după primul răspuns'}</p></div>
      </Tile>
      <Tile name="Zile la rând">
        <Big>{streak.days}</Big>
        <Note>{streak.best > streak.days ? `recordul tău: ${count(streak.best, 'zi', 'zile')}` : streak.days > 1 ? 'este recordul tău' : streak.days ? 'revino și mâine' : 'ajunge o grilă pe zi'}</Note>
        <ol aria-label="Ultimele șapte zile" className="mt-auto grid grid-cols-7 gap-1 pt-4 sm:gap-1.5">
          {week.map((d, i) => { const active = d.right + d.wrong > 0; return <li key={d.date.getTime()} className="grid w-full justify-items-center gap-1 text-[0.6875rem] font-semibold text-muted"><Circle tone={active ? 'correct' : 'idle'} size={`aspect-square w-full max-w-6 text-[0.75rem] ${i === 6 && !active ? 'ring-[1.5px] ring-line' : ''}`}>{active ? <Check strokeWidth={3.5} /> : null}</Circle><span aria-hidden="true">{d.date.toLocaleDateString('ro-RO', { weekday: 'narrow' })}</span><span className="sr-only">{d.date.toLocaleDateString('ro-RO', { weekday: 'long' })}: {active ? 'ai lucrat' : 'fără grile'}</span></li>; })}
        </ol>
      </Tile>
      <Tile name="Teste de admitere">
        {best ? <>
          <Big>{best.correct}<span className="text-[1.125rem] tracking-tight text-muted">/{best.size}</span></Big>
          <Note>cel mai bun din {count(exams.length, 'test', 'teste')}</Note>
          <span aria-hidden="true" className="mt-auto block pt-4"><span className="block h-2 overflow-hidden rounded-full bg-soft"><span className="block h-full rounded-full bg-choice-line" style={{ width: `${(best.correct / best.size) * 100}%` }} /></span></span>
        </> : <><p className="mt-2 mb-3.5 font-medium text-pretty">Încă niciunul. Vezi cum stai la 78 de grile cu ceas.</p><div className="mt-auto"><LinkButton kind="plain" href="/test/" className="w-full max-sm:px-3">Fă un test</LinkButton></div></>}
      </Tile>
    </div>
  );
}
