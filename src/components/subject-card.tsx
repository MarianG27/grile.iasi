import { useId } from 'react';
import Link from 'next/link';
import { listHref, solveHref } from '@/lib/links';
import { count, questionCount, type Subject } from '@/lib/model';
import { Circle } from './circle';
import { ChevronRight, SubjectIcon } from './icons';
import { ChapterMarks } from './marks';

const SHOWN = 6;

export function SubjectCard({ subject: s }: { subject: Subject }) {
  const title = useId(), amount = useId(), list = s.href ?? listHref({ subject: s.slug, chapter: null });
  return (
    <section data-subject={s.slug} className="card flex flex-col px-5 pt-4.5 pb-2.5 md:max-lg:px-4" aria-labelledby={s.href ? `${title} ${amount}` : title}>
      <div className="mb-2.5 flex items-center gap-3">
        <Circle tone="subject" size="size-10 text-[1.25rem]"><SubjectIcon slug={s.slug} /></Circle>
        <div>
          <h2 id={title} className="text-heading font-bold text-subject-ink md:max-lg:text-[1.0625rem]"><Link href={list} className="rounded-sm underline-offset-4 hover:underline">{s.name}</Link></h2>
          <p id={amount} className="text-small text-muted">{questionCount(s.total)}{s.href && ' din contul tău'}</p>
        </div>
      </div>
      <ul className="flex-1">
        {s.chapters.slice(0, SHOWN).map((c) => (
          <li key={c.slug} className="border-t-[1.5px] border-soft">
            <Link href={c.href ?? solveHref({ subject: s.slug, chapter: c.slug })} className="press group flex min-h-10 items-center justify-between gap-3 rounded-control py-2 font-[550] hover:text-subject-ink pointer-coarse:min-h-11">{c.name}<ChapterMarks ids={c.ids} /></Link>
          </li>
        ))}
        {s.chapters.length > SHOWN && (
          <li className="border-t-[1.5px] border-soft"><Link href={list} className="flex min-h-10 items-center justify-between py-2 font-semibold text-subject-ink underline-offset-4 hover:underline">Toate cele {count(s.chapters.length, 'capitol', 'capitole')}<ChevronRight className="text-[1.125rem]" /></Link></li>
        )}
      </ul>
    </section>
  );
}
