'use client';

import { Suspense, useEffect, useEffectEvent, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { NextStep, QuestionSet } from '@/lib/content';
import { askFor, listHref } from '@/lib/links';
import type { Filter, Label } from '@/lib/model';
import { forgetAnswers, rememberPlace, saveAnswer, useProgress, useReady, type Resume } from '@/lib/progress';
import { TextLink } from '../button';
import { SubjectIcon } from '../icons';
import { plainText } from '../rich-text';
import { AnswerPanel, AnswerPlaceholder } from './answer';
import { Result } from './result';
import { QuestionScreen, useArrival } from './screen';
import { Steps } from './steps';

type Step = number | 'result';
const NUDGE = 'Alege întâi o variantă.';

/** `home` este cartea din cont din care vin grilele, ca #rezolva/…. Ele nu au adresă proprie. */
type Props = { set: QuestionSet; filter: Filter; next: NextStep; home?: string };

/** Paginile sunt pregătite dinainte, iar grila cerută (?grila=…) se află abia în browser. Până atunci pagina are setul de la început. */
export const Player = (props: Props) => <Suspense fallback={<PlayerView {...props} asked={null} />}><AskedPlayer {...props} /></Suspense>;
// Adresa se citește mereu din browser: așa butonul Înapoi deschide grila la care ai rămas.
const AskedPlayer = (props: Props) => <PlayerView {...props} asked={useSearchParams().get('grila')} />;

/** Grilele din cont: aceeași grilă și același progres, fără nimic în adresă. */
export const OwnPlayer = (props: Props & { home: string }) => <PlayerView {...props} asked={null} />;

function PlayerView({ set, next, home, asked }: Props & { asked: string | null }) {
  const { questions, offset, total } = set;
  const ready = useReady();
  const { answers } = useProgress();
  const [picked, setPicked] = useState<Step | null>(() => { const i = questions.findIndex((q) => q.id === asked); return i < 0 ? null : i; });
  const [drafts, setDrafts] = useState<Record<string, Label>>({});
  const [nudge, setNudge] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);

  /** Următoarea grilă fără răspuns de după o poziție, apoi de la început. -1 când nu mai este niciuna. */
  const unanswered = (from: number) => {
    const free = questions.flatMap((q, i) => (i === from || answers[q.id] ? [] : [i]));
    return free.find((i) => i > from) ?? free[0] ?? -1;
  };
  // Fără o grilă cerută în adresă, începem cu prima fără răspuns. Dacă nu mai este niciuna, arătăm rezultatul.
  const start = unanswered(-1);
  const step: Step = picked ?? (start < 0 ? 'result' : start);
  const index = step === 'result' ? questions.length : step;
  const question = step === 'result' ? null : questions[step];
  const answer = question ? answers[question.id] : undefined;
  const chosen = question ? (answer?.chosen ?? drafts[question.id] ?? null) : null;
  const target = unanswered(index);
  const { heading, move } = useArrival(step);

  /** Dintr-o grilă din cont ținem minte doar capitolul. Enunțul ei nu se scrie în browser. */
  const place = (i: number): Resume => ({ id: questions[i].id, stem: home ? questions[i].chapter.name : questions[i].stem });
  const go = (to: Step) => {
    move();
    setNudge(false);
    setFresh(null);
    setPicked(to);
    if (!home) window.history.replaceState(null, '', to === 'result' ? window.location.pathname : askFor(questions[to].id));
  };
  const choose = (label: Label) => {
    if (!question || answer) return;
    setNudge(false);
    // Fixăm grila curentă. Altfel, după răspuns, am sări singuri la următoarea nerezolvată.
    setPicked(index);
    setDrafts((d) => ({ ...d, [question.id]: label }));
  };
  const primary = () => {
    if (!question) return;
    if (answer) { go(target < 0 ? 'result' : target); return; }
    if (!chosen) { setNudge(true); return; }
    setPicked(index);
    setFresh(question.id);
    saveAnswer(question.id, { chosen, correct: chosen === question.correct });
    rememberPlace(target < 0 ? null : place(target));
  };
  const restart = (ids: string[]) => {
    forgetAnswers(ids);
    setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([id]) => !ids.includes(id))));
    go(questions.findIndex((q) => ids.includes(q.id)));
  };

  // Grila deschisă și încă nerezolvată este locul în care elevul se întoarce data viitoare.
  const remember = useEffectEvent(() => { if (question && !answer) rememberPlace(place(index)); });
  useEffect(() => { if (ready) remember(); }, [ready, index]);

  const crumb = 'rounded-sm underline-offset-4 hover:underline pointer-coarse:py-2.5';
  return (
    <div data-await={ready ? undefined : ''}>
      {!question ? <Result questions={questions} answers={answers} next={next} heading={heading} onOpen={go} onRestart={restart} /> : (
        <QuestionScreen
          question={question} index={index} last={questions.length - 1} number={offset + index + 1} chosen={chosen} verified={Boolean(answer)} onChoose={choose}
          action={!answer ? 'Verifică' : target < 0 ? 'Vezi rezultatul' : target === index + 1 ? 'Următoarea' : 'Continuă'} onAction={primary} nudge={nudge ? NUDGE : null} onGo={go} fresh={fresh === question.id} heading={heading} enter="verifică"
          top={
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-3.5 lg:pb-4">
              <p className="flex min-w-0 flex-wrap items-center gap-x-2.5">
                <span>
                  <TextLink href={home ?? listHref({ subject: question.subject.slug, chapter: null })} className={`${crumb} font-[650] text-subject-ink`}><SubjectIcon slug={question.subject.slug} className="mr-1.5 inline-block align-[-0.15em] text-[1.125rem] text-subject" />{question.subject.name}</TextLink>
                  <span className="text-[0.875rem] text-muted"> / {home ? question.chapter.name : <TextLink href={listHref({ subject: question.subject.slug, chapter: question.chapter.slug })} className={crumb}>{question.chapter.name}</TextLink>}</span>
                </span>
                {question.demo && <span className="rounded-full bg-soft px-2.5 py-0.5 text-[0.75rem] font-semibold text-muted">Demonstrativă</span>}
              </p>
              <Steps questions={questions} answers={answers} index={index} offset={offset} total={total} onSelect={go} />
            </div>
          }
          asideLabel="Răspunsul corect"
          aside={answer ? <AnswerPanel key={question.id} question={question} chosen={answer.chosen} fresh={fresh === question.id} onRetry={() => restart([question.id])} /> : <AnswerPlaceholder />}
          status={nudge ? NUDGE : answer ? `${answer.correct ? 'Corect.' : 'Greșit.'} Răspunsul corect este ${question.correct}: ${plainText(question.options.find((o) => o.label === question.correct)!.text)}.` : ''}
        />
      )}
    </div>
  );
}
