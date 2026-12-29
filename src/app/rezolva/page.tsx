import type { Metadata } from 'next';
import { Player } from '@/components/player/player';
import { describe, getNext, getSet, parseFilter, parseId } from '@/lib/content';
import { solveHref } from '@/lib/links';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { subject, chapter } = describe(parseFilter(await searchParams));
  return { title: `Rezolvă: ${(chapter?.name ?? subject?.name ?? 'toate grilele').toLowerCase()}` };
}

export default async function SolvePage({ searchParams }: Props) {
  const params = await searchParams;
  const filter = parseFilter(params);
  const set = getSet(filter, parseId(params));
  // Alt filtru sau altă sută de grile înseamnă un set nou, luat de la capăt.
  return <Player key={`${solveHref(filter)} ${set.offset}`} set={set} filter={filter} next={getNext(filter, set)} />;
}
