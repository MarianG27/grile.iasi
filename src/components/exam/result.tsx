'use client';

import { useRef } from 'react';
import Link from 'next/link';
import type { Attempt } from '@/lib/attempts';
import { duration, examTime } from '@/lib/exam';
import { askFor, listHref } from '@/lib/links';
import { fraction, type Question } from '@/lib/model';
import type { Answer } from '@/lib/progress';
import { Button, LinkButton } from '../button';
import { ScoreCircle } from '../circle';
import { Check, ChevronLeft, ChevronRight, Cross } from '../icons';
import { AnswerPanel } from '../player/answer';
import { QuestionScreen, useArrival } from '../player/screen';
import { Steps } from '../player/steps';
import { plainText } from '../rich-text';
import { bubbleOf, Legend, Sheet } from '../sheet';

type Props = { number: number; questions: Question[]; attempt: Attempt; asked: string | null; arrived: boolean; onRestart: () => void };

/** După test: scorul, foaia corectată și capitolele de repetat. O grilă de pe foaie se deschide cu răspunsul ei corect. */
export function ExamResult({ number, questions, attempt, asked, arrived, onRestart }: Props) {
  const index = questions.findIndex((q) => q.id === asked), opened = useRef(false);
  const { heading, move } = useArrival(index, arrived);
  const answers: Record<string, Answer> = Object.fromEntries(questions.flatMap((q) => { const chosen = attempt.answers[q.id]; return chosen ? [[q.id, { chosen, correct: chosen === q.correct }]] : []; }));
  const correct = questions.filter((q) => answers[q.id]?.correct).length, empty = questions.filter((q) => !answers[q.id]).length, wrong = questions.length - correct - empty;
  const missed = questions.flatMap((q, i) => (answers[q.id]?.correct ? [] : [i]));

  // De pe foaie, grila se adaugă în istoric: butonul Înapoi al telefonului revine la rezultat.
  const open = (i: number) => { move(); opened.current = true; window.history.pushState(null, '', askFor(questions[i].id)); };
  const go = (i: number) => { move(); window.history.replaceState(null, '', askFor(questions[i].id)); };
  const close = () => { move(); if (opened.current) { opened.current = false; window.history.back(); } else window.history.replaceState(null, '', window.location.pathname); };

  if (index >= 0) {
    const question = questions[index], answer = answers[question.id], next = missed.find((i) => i > index);
    return (
      <QuestionScreen
        question={question} index={index} last={questions.length - 1} number={index + 1} chosen={answer?.chosen ?? null} verified onChoose={() => {}}
        action={next === undefined ? 'Înapoi la rezultat' : 'Următoarea greșeală'} onAction={() => { if (next === undefined) close(); else go(next); }} onGo={go} heading={heading} enter="trece mai departe"
        top={
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-3.5 lg:pb-4">
            <Button kind="text" onClick={close}><ChevronLeft className="text-[1.125rem]" />Rezultatul testului {number}</Button>
            <Steps questions={questions} answers={answers} index={index} offset={0} total={questions.length} onSelect={go} />
          </div>
        }
        asideLabel="Răspunsul corect"
        aside={<AnswerPanel key={question.id} question={question} chosen={answer?.chosen ?? null} />}
        status={`${answer ? (answer.correct ? 'Ai răspuns corect.' : 'Ai răspuns greșit.') : 'Nu ai răspuns.'} Răspunsul corect este ${question.correct}: ${plainText(question.options.find((o) => o.label === question.correct)!.text)}.`}
      />
    );
  }

  const chapters = new Map<string, { question: Question; wrong: number; total: number }>();
  for (const q of questions) { const c = chapters.get(q.chapter.slug) ?? { question: q, wrong: 0, total: 0 }; chapters.set(q.chapter.slug, { ...c, total: c.total + 1, wrong: c.wrong + (answers[q.id] && !answers[q.id].correct ? 1 : 0) }); }
  const weak = [...chapters.values()].filter((c) => c.wrong > 0).sort((a, b) => b.wrong / b.total - a.wrong / a.total || b.wrong - a.wrong).slice(0, 4);
  const time = attempt.end! - attempt.start;
  return (
    <div className="grid gap-4">
      <section className="on-brand grid items-center gap-6 rounded-card bg-brand px-5 py-7 text-paper sm:grid-cols-[minmax(0,1fr)_auto] sm:px-9 sm:py-9">
        <div>
          <h1 ref={heading} tabIndex={-1} className="text-display font-bold">{time >= examTime(questions.length) ? 'Timpul s-a terminat.' : correct === questions.length ? 'Toate corecte.' : 'Ai terminat testul.'}</h1>
          <p className="mt-3 text-lead font-semibold text-balance">Testul {number}: {correct} din {questions.length} corecte, în {duration(time)}.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {missed.length > 0 && <Button kind="sun" onClick={() => open(missed[0])}>Vezi greșelile</Button>}
            <LinkButton kind={missed.length ? 'outline' : 'sun'} href="/test/">Alt test</LinkButton>
          </div>
        </div>
        <ScoreCircle value={fraction(correct, questions.length)} label="corecte" className="size-34 animate-pop text-[2rem] max-sm:-order-1 max-sm:size-26 max-sm:text-[1.5625rem]" />
      </section>
      <div className={`grid items-start gap-4 ${weak.length ? 'lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_352px]' : ''}`}>
        <section aria-labelledby="foaia" className="card grid gap-4 px-4 pt-5 pb-5 max-[22.5rem]:px-2.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
            <h2 id="foaia" className="text-heading font-bold">Foaia ta</h2>
            <Legend items={[{ tone: 'correct', mark: <Check strokeWidth={3.5} />, count: correct, text: correct === 1 ? 'corectă' : 'corecte' }, { tone: 'wrong', mark: <Cross strokeWidth={3.5} />, count: wrong, text: wrong === 1 ? 'greșită' : 'greșite' }, { tone: 'open', count: empty, text: 'fără răspuns' }]} />
          </div>
          <Sheet wide label="Grilele din test" bubbles={questions.map((q, i) => ({ id: q.id, ...bubbleOf(answers[q.id], i + 1), ...(answers[q.id] ? {} : { state: 'fără răspuns' }) }))} onOpen={open} />
          <div><Button kind="text" onClick={onRestart}>Dă din nou acest test</Button></div>
        </section>
        {weak.length > 0 && (
          <section aria-labelledby="repetat" className="card px-5 pt-5 pb-2">
            <h2 id="repetat" className="text-heading font-bold">De repetat</h2>
            <ul className="mt-1.5">
              {weak.map(({ question: q, wrong: n, total }) => (
                <li key={q.chapter.slug} data-subject={q.subject.slug} className="border-t-[1.5px] border-soft first:border-0">
                  <Link href={listHref({ subject: q.subject.slug, chapter: q.chapter.slug })} className="press flex min-h-11 items-center justify-between gap-3 rounded-control py-2.5">
                    <span><span className="block leading-snug font-semibold">{q.chapter.name}</span><span className="block text-small text-muted">{n} {n === 1 ? 'greșită' : 'greșite'} din {total}</span></span>
                    <ChevronRight className="shrink-0 text-[1.125rem] text-subject" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
