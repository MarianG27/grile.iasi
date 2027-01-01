import type { Metadata } from 'next';
import { LinkButton } from '@/components/button';
import { ChapterGrid } from '@/components/chapter-grid';
import { ChapterSheet } from '@/components/chapter-sheet';
import { ChevronLeft } from '@/components/icons';
import { SubjectTabs } from '@/components/subject-tabs';
import { describe, getListPaths, getSubjects, parsePath } from '@/lib/content';
import { listHref } from '@/lib/links';
import { questionCount } from '@/lib/model';

type Props = { params: Promise<{ cale?: string[] }> };

export const dynamicParams = false;
export const generateStaticParams = () => getListPaths();

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { subject, chapter } = describe(parsePath((await params).cale).filter);
  return { title: chapter?.name ?? (subject ? `${subject.name} pe capitole` : 'Alege capitolul') };
}

/** Întâi capitolele unei materii, apoi, după ce alegi unul, toate grilele lui. Fără o materie în adresă, începem cu prima. */
export default async function ChaptersPage({ params }: Props) {
  const { filter } = parsePath((await params).cale), subjects = getSubjects();
  const { subject, chapter } = describe(filter), shown = subject ?? subjects[0];
  if (!chapter) return (
    <div data-subject={shown.slug} className="grid gap-5 pt-1.5">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4"><h1 className="text-title font-bold">Alege capitolul</h1><SubjectTabs subjects={subjects} current={shown.slug} /></div>
      <ChapterGrid chapters={shown.chapters.map((c) => ({ ...c, subject: shown.slug, href: listHref({ subject: shown.slug, chapter: c.slug }) }))} />
    </div>
  );
  return (
    <div data-subject={shown.slug} className="grid gap-5">
      <div>
        <LinkButton kind="text" href={listHref({ subject: shown.slug, chapter: null })}><ChevronLeft className="text-[1.125rem]" />Toate capitolele</LinkButton>
        <h1 className="mt-1 text-title font-bold">{chapter.name}</h1>
        <p className="mt-1 text-muted">{shown.name}, capitolul {shown.chapters.indexOf(chapter) + 1}: {questionCount(chapter.ids.length)}</p>
      </div>
      <ChapterSheet chapter={chapter} filter={filter} />
    </div>
  );
}
