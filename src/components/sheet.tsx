import type { ReactNode } from 'react';
import Link from 'next/link';
import type { Answer } from '@/lib/progress';
import { Circle, type Tone } from './circle';
import { Check, Cross } from './icons';

/** Cum arată o grilă după răspunsul ei: semnul, culoarea și cuvintele pentru cititorul de ecran. */
export const bubbleOf = (answer: Answer | undefined, number: number): { tone: Tone; mark: ReactNode; state: string } =>
  !answer ? { tone: 'open', mark: number, state: 'nerezolvată' }
    : answer.correct ? { tone: 'correct', mark: <Check strokeWidth={3} className="text-[1.15em]" />, state: 'rezolvată corect' }
    : { tone: 'wrong', mark: <Cross strokeWidth={3} className="text-[1.15em]" />, state: 'răspuns greșit' };

export type Bubble = { id: string; tone: Tone; mark: ReactNode; state: string; current?: boolean };
/** Foaia de răspuns: câte un cerc pentru fiecare grilă, pe rânduri de zece sau de douăzeci. */
export function Sheet({ label, bubbles, wide = false, hrefOf, onOpen }: { label: string; bubbles: Bubble[]; wide?: boolean; hrefOf?: (index: number) => string; onOpen?: (index: number) => void }) {
  return (
    <ol data-sheet aria-label={label} className={`grid grid-cols-10 justify-items-center gap-x-1 gap-y-1.5 max-[22.5rem]:gap-x-0.5 ${wide ? 'sm:grid-cols-20 lg:gap-y-3' : ''}`}>
      {bubbles.map(({ id, tone, mark, state, current }, i) => {
        const name = `Grila ${i + 1}, ${state}`, look = `press block w-full max-w-10 rounded-full ${current ? '*:ring-2 *:ring-ink *:ring-offset-1 *:ring-offset-paper' : 'hover:*:ring-[1.5px] hover:*:ring-subject-ink'}`;
        const circle = <Circle tone={tone} size={`aspect-square w-full text-[0.75rem] ${wide ? 'lg:text-small' : ''}`}>{mark}</Circle>;
        return (
          <li key={id} className="grid w-full justify-items-center">
            {hrefOf ? <Link href={hrefOf(i)} prefetch={false} aria-label={name} className={look}>{circle}</Link>
              : <button type="button" onClick={() => onOpen?.(i)} aria-label={name} aria-current={current ? 'step' : undefined} className={look}>{circle}</button>}
          </li>
        );
      })}
    </ol>
  );
}

/** Ce înseamnă culorile de pe foaie și câte sunt din fiecare. Ce lipsește nu se mai scrie. */
export const Legend = ({ items }: { items: { tone: Tone; mark?: ReactNode; count: number; text: string }[] }) => (
  <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-small font-semibold text-muted">
    {items.filter((i) => i.count > 0).map((i) => <li key={i.text} className="flex items-center gap-2"><Circle tone={i.tone} size="size-5 text-[0.75rem]">{i.mark}</Circle><span><span className="tabular text-ink">{i.count}</span> {i.text}</span></li>)}
  </ul>
);
