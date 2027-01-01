'use client';

import { useState } from 'react';
import Link from 'next/link';
import { listHref } from '@/lib/links';
import type { Answer } from '@/lib/log';
import { questionCount, type Chapter, type Subject } from '@/lib/model';
import { scoreOf } from '@/lib/progress';
import { percent } from '@/lib/stats';
import { ChevronRight, SubjectIcon } from '../icons';

type Known = Chapter & { number: number; subject: Subject; solved: number; good: number };
const color = (good: number) => (good >= 80 ? 'stroke-brand' : good >= 50 ? 'stroke-choice-line' : 'stroke-wrong');
const about = (c: Known) => `${c.name}: ${c.solved ? `${c.solved} din ${questionCount(c.ids.length)} rezolvate, ${c.good}% corecte` : 'neînceput'}`;
/** Sub câteva grile, procentul nu spune încă nimic. */
const ENOUGH = 5;

/** Un capitol: cât de plin este inelul, atât de bine merge. Procentul stă scris dedesubt, deci nu depinde de culoare. */
const Ring = ({ c }: { c: Known }) => (
  <>
    <span className="relative grid size-12 place-items-center">
      <svg viewBox="0 0 48 48" aria-hidden="true" className="absolute inset-0 -rotate-90 fill-none" strokeWidth={4.5} strokeLinecap="round"><circle cx={24} cy={24} r={21} className="stroke-soft" />{c.solved > 0 && c.good > 0 && <circle cx={24} cy={24} r={21} pathLength={100} strokeDasharray={`${c.good} 100`} className={color(c.good)} />}</svg>
      <span className={`text-[0.9375rem] font-bold tabular ${c.solved ? '' : 'text-muted'}`}>{c.number}</span>
    </span>
    <span className="sr-only">. {about(c)}</span>
    <span aria-hidden="true" className={`text-[0.75rem] leading-none font-semibold tabular ${c.solved ? 'text-ink' : 'text-muted'}`}>{c.solved ? `${c.good}%` : '–'}</span>
  </>
);

/** Toate capitolele dintr-o privire, apoi cele la care merită să te întorci. */
export function ChapterMap({ subjects, last }: { subjects: Subject[]; last: Record<string, Answer> }) {
  const [chosen, setChosen] = useState<Known | null>(null);
  const known = subjects.map((s) => ({ subject: s, chapters: s.chapters.map((c, i): Known => { const { solved, correct } = scoreOf(c.ids, last); return { ...c, number: i + 1, subject: s, solved, good: percent(correct, solved) }; }) }));
  // Prima materie apare mereu. Celelalte, numai după ce s-a lucrat la ele.
  const shown = known.filter((k, i) => i === 0 || k.chapters.some((c) => c.solved)), all = shown.flatMap((k) => k.chapters);
  const weak = all.filter((c) => c.solved >= ENOUGH && c.good < 80).sort((a, b) => a.good - b.good || b.solved - a.solved).slice(0, 4);
  const hrefOf = (c: Known) => c.href ?? listHref({ subject: c.subject.slug, chapter: c.slug });
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
      <section aria-labelledby="harta" className="card px-5 pt-5 pb-5 sm:px-6">
        <h2 id="harta" className="text-heading font-bold">Harta capitolelor</h2>
        <p className="mt-1.5 min-h-10 text-small text-muted sm:min-h-5" aria-live="polite">{chosen ? about(chosen) : 'Cât de bine merge fiecare. Apasă pe un capitol ca să-l deschizi.'}</p>
        {shown.map(({ subject: s, chapters }) => (
          <div key={s.href ?? s.slug} data-subject={s.slug} className="mt-4">
            {shown.length > 1 && <h3 className="mb-2.5 flex items-center gap-2 font-bold text-subject-ink"><SubjectIcon slug={s.slug} className="text-[1.125rem] text-subject" />{s.name}</h3>}
            <ol aria-label={`Capitolele de ${s.name.toLowerCase()}`} className="grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-x-1 gap-y-3 lg:grid-cols-12 lg:gap-x-0" onPointerLeave={() => setChosen(null)}>
              {chapters.map((c) => <li key={c.slug} className="grid justify-items-center"><Link href={hrefOf(c)} prefetch={false} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setChosen(c); }} onFocus={() => setChosen(c)} onBlur={() => setChosen(null)} className="press grid justify-items-center gap-1.5 rounded-control px-0.5 py-1 hover:bg-soft"><Ring c={c} /></Link></li>)}
            </ol>
          </div>
        ))}
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[0.75rem] font-medium text-muted">{[['bg-brand', 'peste 80% corecte'], ['bg-choice-line', 'între 50% și 80%'], ['bg-wrong', 'sub 50%']].map(([tone, text]) => <span key={tone} className="flex items-center gap-1.5"><span className={`size-2.5 rounded-full ${tone}`} />{text}</span>)}</p>
      </section>
      <section aria-labelledby="de-repetat" className="card px-5 pt-5 pb-2.5 sm:px-6">
        <h2 id="de-repetat" className="text-heading font-bold">De repetat</h2>
        {!weak.length ? <p className="mt-1.5 pb-3 text-muted">Niciun capitol sub 80%. Aici apar cele la care greșești mai des.</p> : (
          <ul className="mt-1.5">
            {weak.map((c) => (
              <li key={`${c.subject.href ?? c.subject.slug} ${c.slug}`} data-subject={c.subject.slug} className="border-t-[1.5px] border-soft first:border-0">
                <Link href={hrefOf(c)} prefetch={false} className="press flex items-center gap-3 rounded-control py-3">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3"><span className="leading-snug font-semibold">{c.name}</span><span className="shrink-0 font-bold tabular">{c.good}%</span></span>
                    <span aria-hidden="true" className="mt-2 block h-1.5 overflow-hidden rounded-full bg-soft"><span className={`block h-full rounded-full ${c.good >= 50 ? 'bg-choice-line' : 'bg-wrong'}`} style={{ width: `${Math.max(2, c.good)}%` }} /></span>
                  </span>
                  <ChevronRight className="shrink-0 text-[1.125rem] text-subject" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
