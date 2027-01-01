import Link from 'next/link';
import { listHref } from '@/lib/links';
import type { Subject } from '@/lib/model';
import { SubjectIcon } from './icons';
import { PillRow } from './pill-row';

/** Materiile sunt linkuri: merg și cu Înapoi, și deschise în altă filă. */
export const SubjectTabs = ({ subjects, current }: { subjects: Subject[]; current: string }) => (
  <PillRow label="Materia" current={current}>
    {subjects.map((s) => (
      <li key={s.slug} data-subject={s.slug}>
        <Link href={listHref({ subject: s.slug, chapter: null })} aria-current={s.slug === current || undefined} className="press flex h-9.5 shrink-0 items-center gap-2 rounded-full border-[1.5px] border-line bg-paper px-4 text-[0.875rem] font-semibold whitespace-nowrap hover:border-subject-ink aria-[current=true]:border-subject-fill aria-[current=true]:bg-subject-fill aria-[current=true]:text-on-subject aria-[current=true]:[&_svg]:text-on-subject pointer-coarse:h-11 max-sm:px-3.5"><SubjectIcon slug={s.slug} className="text-[1.0625rem] text-subject max-sm:hidden" />{s.name}</Link>
      </li>
    ))}
  </PillRow>
);
