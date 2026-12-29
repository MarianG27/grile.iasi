import type { Ref } from 'react';
import type { NextStep } from '@/lib/content';
import { fraction, redoLabel, resultText, type Question } from '@/lib/model';
import { scoreOf, type Answer } from '@/lib/progress';
import { Button, LinkButton } from '../button';
import { Circle, ScoreCircle } from '../circle';
import { Cross } from '../icons';
import { RowContent, rowStyle } from '../question-row';

type Props = { questions: Question[]; answers: Record<string, Answer>; next: NextStep; heading: Ref<HTMLHeadingElement>; onOpen: (index: number) => void; onRestart: (ids: string[]) => void };

export function Result({ questions, answers, next, heading, onOpen, onRestart }: Props) {
  const ids = questions.map((q) => q.id);
  const score = scoreOf(ids, answers);
  const { title, text } = resultText(score, ids.length);
  const firstOpen = questions.findIndex((q) => !answers[q.id]);
  const missed = questions.flatMap((q, i) => (answers[q.id] && !answers[q.id].correct ? [{ q, i }] : []));
  return (
    <div className="grid gap-4">
      <section className="on-brand grid items-center gap-6 rounded-card bg-brand px-5 py-7 text-paper sm:grid-cols-[minmax(0,1fr)_auto] sm:px-9 sm:py-9">
        <div>
          <h1 ref={heading} tabIndex={-1} className="text-display font-bold">{title}</h1>
          <p className="mt-3 text-lead font-semibold text-balance">{text}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {firstOpen >= 0 ? <Button kind="sun" onClick={() => onOpen(firstOpen)}>Continuă</Button>
              : missed.length ? <><Button kind="sun" onClick={() => onRestart(missed.map((m) => m.q.id))}>{redoLabel(missed.length)}</Button><LinkButton kind="outline" href={next.href}>{next.label}</LinkButton></>
              : <><LinkButton kind="sun" href={next.href}>{next.label}</LinkButton><Button kind="outline" onClick={() => onRestart(ids)}>Ia-le de la capăt</Button></>}
          </div>
        </div>
        <ScoreCircle value={fraction(score.correct, ids.length)} label={ids.length > 99 ? `din ${ids.length}` : 'corecte'} className="size-34 animate-pop text-[2.125rem] max-sm:-order-1 max-sm:size-26 max-sm:text-[1.625rem]" />
      </section>
      {missed.length > 0 && (
        <section aria-labelledby="gresite">
          <h2 id="gresite" className="mt-2 mb-3 text-heading font-bold">De revăzut</h2>
          <ul className="grid gap-2">
            {missed.map(({ q, i }) => (
              <li key={q.id} data-subject={q.subject.slug}>
                <button type="button" onClick={() => onOpen(i)} className={rowStyle}>
                  <RowContent mark={<Circle tone="wrong" size="size-8.5"><Cross strokeWidth={3} className="text-[1.0625rem]" /></Circle>} stem={q.stem} note={`Corect: ${q.correct}, ${q.options.find((o) => o.label === q.correct)!.text}`} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
