import type { Metadata } from 'next';
import { Player } from '@/components/player/player';
import { describe, getNext, getSet, getSetPaths, parsePath } from '@/lib/content';
import { solveHref } from '@/lib/links';

type Props = { params: Promise<{ cale: string[] }> };

export const dynamicParams = false;
export const generateStaticParams = () => getSetPaths();

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Rezolvă: ${describe(parsePath((await params).cale).filter).chapter!.name.toLowerCase()}` };
}

export default async function SolvePage({ params }: Props) {
  const { filter, page } = parsePath((await params).cale);
  const set = getSet(filter, page);
  // Alt capitol sau altă sută de grile înseamnă un set nou, luat de la capăt.
  return <Player key={solveHref(filter, set.offset)} set={set} filter={filter} next={getNext(filter, set)} />;
}
