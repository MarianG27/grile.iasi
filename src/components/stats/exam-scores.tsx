'use client';

import type { Attempt } from '@/lib/attempts';
import { duration } from '@/lib/exam';
import { count } from '@/lib/model';
import { percent } from '@/lib/stats';
import { LinkButton } from '../button';
import { ScoreCircle } from '../circle';
import { Bars } from './bars';

const SHOWN = 8;
const date = (at: number, month: 'long' | 'short') => new Date(at).toLocaleDateString('ro-RO', { day: 'numeric', month });

/** Scorurile testelor de admitere, în ordinea în care au fost date. Cel mai bun este galben. */
export function ExamScores({ exams }: { exams: Attempt[] }) {
  const last = exams.slice(-SHOWN), best = Math.max(...exams.map((a) => a.correct / a.size)), mean = percent(exams.reduce((n, a) => n + a.correct / a.size, 0), exams.length);
  return (
    <section aria-labelledby="scoruri" className="card flex flex-col px-5 pt-5 pb-4.5 sm:px-6">
      <div className="flex min-h-10 items-center justify-between gap-3"><h2 id="scoruri" className="text-heading font-bold">Testele tale</h2>{exams.length > 0 && <LinkButton kind="text" href="/test/">Alt test</LinkButton>}</div>
      {!exams.length ? (
        <div className="grid flex-1 place-content-center justify-items-center gap-4 py-6 text-center"><ScoreCircle value="78" label="de grile" className="size-22 text-[1.75rem]" /><p className="max-w-64 font-medium text-muted">Scorul fiecărui test de admitere apare aici, ca să vezi cum crește.</p><LinkButton href="/test/">Fă un test</LinkButton></div>
      ) : (
        <Bars label="Scorurile testelor" summary={`${count(exams.length, 'test', 'teste')}, în medie ${mean}% corecte.`}
          bars={last.map((a) => ({ key: a.start, about: `Testul ${a.number}, ${date(a.end!, 'long')}: ${a.correct} din ${a.size}, în ${duration(a.end! - a.start)}`, top: a.correct, parts: [{ part: (a.correct / a.size) * 0.86, color: a.correct / a.size === best ? 'bg-choice-line' : 'bg-brand' }], foot: last.length <= 5 ? date(a.end!, 'short').replace('.', '') : new Date(a.end!).getDate() }))} />
      )}
    </section>
  );
}
