'use client';

import { count, questionCount, type Chapter } from '@/lib/model';
import { scoreOf, useProgress } from '@/lib/progress';
import { TextLink } from './button';
import { Circle } from './circle';
import { Check } from './icons';

/** Numărul capitolului, într-un inel care se umple pe măsură ce îl rezolvi. */
function Ring({ part, number }: { part: number; number: number }) {
  if (part === 1) return <Circle tone="correct" size="size-11"><Check strokeWidth={3} className="text-[1.25rem]" /></Circle>;
  return (
    <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-subject-soft text-[0.9375rem] font-bold text-subject-ink tabular" aria-hidden="true">
      {part > 0 && <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90 fill-none stroke-subject" strokeWidth={4} strokeLinecap="round"><circle cx={22} cy={22} r={20} pathLength={100} strokeDasharray={`${Math.max(1, part * 100)} 100`} /></svg>}
      {number}
    </span>
  );
}

/** Capitolele unei materii sau ale unei cărți din cont. Fiecare duce la grilele lui. */
export function ChapterGrid({ chapters }: { chapters: (Chapter & { href: string; subject: string })[] }) {
  const { answers } = useProgress();
  return (
    <ol aria-label="Capitole" className="grid gap-2 sm:grid-cols-2 sm:gap-2.5 lg:grid-cols-3">
      {chapters.map((c, i) => {
        const { solved, correct } = scoreOf(c.ids, answers), total = c.ids.length;
        return (
          <li key={c.slug} data-subject={c.subject}>
            <TextLink href={c.href} className="press flex h-full items-center gap-3.5 rounded-[16px] border-[1.5px] border-line py-2 pr-4 pl-2.5 hover:border-subject-ink sm:py-3 sm:pl-3">
              <Ring part={total ? solved / total : 0} number={i + 1} />
              <span className="min-w-0">
                <span className="block leading-snug font-semibold tracking-[-0.01em] text-pretty">{c.name}</span>
                <span className="mt-0.5 block text-small text-muted">{!solved ? questionCount(total) : solved < total ? `${solved} din ${questionCount(total)}` : `Terminat, ${count(correct, 'corectă', 'corecte')}`}</span>
              </span>
            </TextLink>
          </li>
        );
      })}
    </ol>
  );
}
