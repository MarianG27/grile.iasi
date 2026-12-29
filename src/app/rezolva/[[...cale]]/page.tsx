import type { Metadata } from 'next';
import { Player } from '@/components/player/player';
import { describe, getNext, getPaths, getSet, parsePath } from '@/lib/content';
import { solveHref } from '@/lib/links';
import { SET_LIMIT } from '@/lib/model';

type Props = { params: Promise<{ cale?: string[] }> };

export const dynamicParams = false;
export const generateStaticParams = () => getPaths(SET_LIMIT);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { subject, chapter } = describe(parsePath((await params).cale).filter);
  return { title: `Rezolvă: ${(chapter?.name ?? subject?.name ?? 'toate grilele').toLowerCase()}` };
}

export default async function SolvePage({ params }: Props) {
  const { filter, page } = parsePath((await params).cale);
  const set = getSet(filter, page);
  // Alt filtru sau altă sută de grile înseamnă un set nou, luat de la capăt.
  return <Player key={solveHref(filter, set.offset)} set={set} filter={filter} next={getNext(filter, set)} />;
}
