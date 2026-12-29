import Link from 'next/link';
import { ALL, listHref } from '@/lib/links';
import type { Filter, Subject } from '@/lib/model';
import { SubjectIcon } from './icons';
import { PillRow } from './pill-row';

const pill = 'press flex shrink-0 items-center gap-2 rounded-full border-[1.5px] border-line bg-paper font-semibold whitespace-nowrap hover:border-subject-ink';

/** Filtrele sunt linkuri: merg și cu Înapoi, și deschise în altă filă. */
export function Filters({ subjects, filter }: { subjects: Subject[]; filter: Filter }) {
  const subject = subjects.find((s) => s.slug === filter.subject);
  const main = `${pill} h-9.5 px-4 text-[0.875rem] aria-[current=true]:border-subject-fill aria-[current=true]:bg-subject-fill aria-[current=true]:text-on-subject aria-[current=true]:[&_svg]:text-on-subject pointer-coarse:h-11`;
  const minor = `${pill} h-8 px-3.25 text-small text-muted aria-[current=true]:border-subject-ink aria-[current=true]:bg-subject-soft aria-[current=true]:text-subject-ink pointer-coarse:h-10`;
  return (
    <div className="grid gap-2.5">
      <PillRow label="Materia" current={filter.subject}>
        <li data-subject=""><Link href={listHref(ALL)} aria-current={!subject || undefined} className={main}>Toate</Link></li>
        {subjects.map((s) => <li key={s.slug} data-subject={s.slug}><Link href={listHref({ subject: s.slug, chapter: null })} aria-current={s === subject || undefined} className={main}><SubjectIcon slug={s.slug} className="text-[1.0625rem] text-subject" />{s.name}</Link></li>)}
      </PillRow>
      {subject && (
        <PillRow label="Capitolul" current={filter.chapter}>
          <li><Link href={listHref({ subject: subject.slug, chapter: null })} aria-current={!filter.chapter || undefined} className={minor}>Toate capitolele</Link></li>
          {subject.chapters.map((c) => <li key={c.slug}><Link href={listHref({ subject: subject.slug, chapter: c.slug })} aria-current={c.slug === filter.chapter || undefined} className={minor}>{c.name}</Link></li>)}
        </PillRow>
      )}
    </div>
  );
}
