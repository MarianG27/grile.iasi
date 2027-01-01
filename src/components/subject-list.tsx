'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { withOwn } from '@/lib/admin/own';
import { refreshShelf, useShelf } from '@/lib/admin/shelf';
import { listHref } from '@/lib/links';
import { count, formatNumber, questionCount, type Subject } from '@/lib/model';
import { scoreOf, useProgress, useReady } from '@/lib/progress';
import { Circle } from './circle';
import { ChevronRight, SubjectIcon } from './icons';

/** Materiile de pe pagina principală, fiecare cu drumul spre capitolele ei. Cine este intrat în cont își vede aici și grilele lui. */
export function SubjectList({ subjects }: { subjects: Subject[] }) {
  const ready = useReady(), shelf = useShelf(), { answers } = useProgress();
  useEffect(() => { refreshShelf().catch(() => { /* fără internet rămâne raftul de data trecută */ }); }, []);
  return (
    <section aria-labelledby="pe-capitole" className="card px-5 pt-5 pb-2 sm:px-6" data-await={ready ? undefined : ''}>
      <h2 id="pe-capitole" className="text-heading font-bold">Grile pe capitole</h2>
      <ul className="mt-1.5">
        {withOwn(subjects, shelf).map((s) => {
          const { solved } = scoreOf(s.chapters.flatMap((c) => c.ids), answers);
          return (
            <li key={s.href ?? s.slug} data-subject={s.slug} className="border-t-[1.5px] border-soft first:border-0">
              <Link href={s.href ?? listHref({ subject: s.slug, chapter: null })} className="press flex items-center gap-3.5 rounded-control py-3">
                <Circle tone="subject" size="size-11 text-[1.375rem]"><SubjectIcon slug={s.slug} /></Circle>
                <span className="min-w-0 flex-1">
                  <span className="block text-lead leading-snug font-bold tracking-[-0.015em] text-subject-ink">{s.name}</span>
                  <span className="block text-small text-muted">{solved ? `${formatNumber(solved)} din ${questionCount(s.total)} rezolvate` : `${count(s.chapters.length, 'capitol', 'capitole')}, ${questionCount(s.total)}`}{s.href && ' din contul tău'}</span>
                </span>
                <ChevronRight className="shrink-0 text-[1.25rem] text-subject" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
