'use client';

import { formatNumber } from '@/lib/model';
import { scoreOf, useProgress } from '@/lib/progress';
import { Check, Cross } from './icons';
import { Circle } from './circle';

/** Progresul unui capitol: plin pentru corect, inel pentru greșit, ca să nu depindă doar de culoare. La capitolele mari rămâne cifra. */
export function ChapterMarks({ ids }: { ids: string[] }) {
  const { answers } = useProgress();
  const { solved, correct } = scoreOf(ids, answers);
  const label = solved ? `Rezolvate: ${solved} din ${ids.length}. Corecte: ${correct}.` : 'Nerezolvat.';
  if (ids.length > 5) return <span className="shrink-0 text-small text-muted tabular"><span className="sr-only">{label}</span><span aria-hidden="true">{solved ? `${formatNumber(solved)}/${formatNumber(ids.length)}` : formatNumber(ids.length)}</span></span>;
  return (
    <span className="flex shrink-0 gap-1">
      <span className="sr-only">{label}</span>
      {ids.map((id) => <span key={id} aria-hidden="true" className={`size-2.5 rounded-full ${!answers[id] ? 'bg-line' : answers[id].correct ? 'bg-brand' : 'border-[2.5px] border-wrong'}`} />)}
    </span>
  );
}

/** Starea unei grile în listă. */
export function QuestionMark({ id, number }: { id: string; number: number }) {
  const answer = useProgress().answers[id];
  return (
    <Circle tone={!answer ? 'open' : answer.correct ? 'correct' : 'wrong'} size="size-8.5 text-small">
      {!answer ? <><span className="sr-only">Nerezolvată, grila </span>{number}</> : answer.correct ? <><Check strokeWidth={3} className="text-[1.0625rem]" /><span className="sr-only">Rezolvată corect</span></> : <><Cross strokeWidth={3} className="text-[1.0625rem]" /><span className="sr-only">Răspuns greșit</span></>}
    </Circle>
  );
}
