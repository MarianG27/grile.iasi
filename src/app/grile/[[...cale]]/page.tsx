import type { Metadata } from 'next';
import Link from 'next/link';
import { LinkButton } from '@/components/button';
import { Filters } from '@/components/filters';
import { QuestionMark } from '@/components/marks';
import { RowContent, rowStyle } from '@/components/question-row';
import { describe, getPage, getPaths, getSubjects, PAGE_SIZE, parsePath } from '@/lib/content';
import { listHref, solveHref } from '@/lib/links';
import { questionCount, SET_LIMIT } from '@/lib/model';

type Props = { params: Promise<{ cale?: string[] }> };

export const dynamicParams = false;
export const generateStaticParams = () => getPaths(PAGE_SIZE);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { subject, chapter } = describe(parsePath((await params).cale).filter);
  return { title: chapter?.name ?? subject?.name ?? 'Toate grilele' };
}

export default async function ListPage({ params }: Props) {
  const { filter, page } = parsePath((await params).cale);
  const { subject, chapter } = describe(filter);
  const { items, start, total, pages } = getPage(filter, page);
  const amount = total > SET_LIMIT ? `primele ${SET_LIMIT}` : total === 1 ? 'grila' : `cele ${questionCount(total)}`;
  return (
    <div data-subject={filter.subject ?? ''} className="grid gap-4 pt-1.5">
      <div className="flex items-center justify-between gap-x-6">
        <div><h1 className="text-title font-bold">{chapter?.name ?? subject?.name ?? 'Toate grilele'}</h1><p className="sr-only">{questionCount(total)}</p></div>
        <LinkButton href={solveHref(filter)}><span>Rezolvă<span className="max-sm:sr-only"> {amount}</span></span></LinkButton>
      </div>
      <Filters subjects={getSubjects()} filter={filter} />
      <ol className="grid gap-2" start={start + 1}>
        {items.map((q, i) => (
          <li key={q.id} data-subject={q.subject.slug}>
            {/* Rândurile duc la același set. Încărcat în avans pentru fiecare, ar consuma degeaba datele de pe telefon. */}
            <Link href={solveHref(filter, start + i, q.id)} prefetch={false} className={rowStyle}>
              <RowContent mark={<QuestionMark id={q.id} number={start + i + 1} />} stem={q.stem} subject={subject ? null : q.subject.name} note={chapter ? null : subject ? q.chapter.name : q.chapter.name.toLowerCase()} />
            </Link>
          </li>
        ))}
      </ol>
      {pages > 1 && (
        <nav aria-label="Pagini" className="flex flex-wrap items-center justify-between gap-x-4 text-small text-muted">
          <span className="tabular">{start + 1}–{start + items.length} din {questionCount(total)}</span>
          <span className="flex gap-5">
            {page > 1 && <LinkButton kind="text" href={listHref(filter, page - 1)}>Pagina anterioară</LinkButton>}
            {page < pages && <LinkButton kind="text" href={listHref(filter, page + 1)}>Pagina următoare</LinkButton>}
          </span>
        </nav>
      )}
    </div>
  );
}
