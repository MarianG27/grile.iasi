'use client';

import { useRouter } from 'next/navigation';
import { solveHref } from '@/lib/links';
import { redoLabel, type Chapter, type Filter } from '@/lib/model';
import { forgetAnswers, scoreOf, useProgress, useReady } from '@/lib/progress';
import { Button, LinkButton } from './button';
import { Check, Cross } from './icons';
import { bubbleOf, Legend, Sheet } from './sheet';

/** Toate grilele unui capitol, pe o singură foaie: care sunt rezolvate, cum, și de unde continui. */
export function ChapterSheet({ chapter, filter }: { chapter: Chapter; filter: Filter }) {
  const ready = useReady(), router = useRouter();
  const { answers } = useProgress();
  const { ids } = chapter, { solved, correct, wrong } = scoreOf(ids, answers);
  const open = ids.findIndex((id) => !answers[id]), missed = ids.filter((id) => answers[id] && !answers[id].correct);
  const hrefOf = (i: number) => solveHref(filter, i, ids[i]);
  const redo = () => { forgetAnswers(missed); router.push(hrefOf(ids.indexOf(missed[0]))); };
  return (
    <div className="grid gap-5 lg:card lg:px-7 lg:pt-6 lg:pb-7" data-await={ready ? undefined : ''}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        {!solved ? <p className="font-medium text-muted">Începi cu prima sau alegi tu un număr.</p> : <Legend items={[{ tone: 'correct', mark: <Check strokeWidth={3.5} />, count: correct, text: correct === 1 ? 'corectă' : 'corecte' }, { tone: 'wrong', mark: <Cross strokeWidth={3.5} />, count: wrong, text: wrong === 1 ? 'greșită' : 'greșite' }, { tone: 'open', count: ids.length - solved, text: ids.length - solved === 1 ? 'nerezolvată' : 'nerezolvate' }]} />}
        <div className="flex flex-wrap gap-2.5 max-sm:w-full max-sm:*:flex-1">
          {wrong > 0 && <Button kind="plain" onClick={redo}>{redoLabel(wrong)}</Button>}
          <LinkButton href={solveHref(filter, Math.max(0, open))}>{open < 0 ? 'Vezi rezultatul' : solved ? 'Continuă' : 'Începe'}</LinkButton>
        </div>
      </div>
      <Sheet wide label="Grilele capitolului" bubbles={ids.map((id, i) => ({ id, ...bubbleOf(answers[id], i + 1) }))} hrefOf={hrefOf} />
    </div>
  );
}
