'use client';

import { Suspense, useEffect, useId, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { answerExam, dropExam, finishExam, latestOf, useAttempts, type Attempt } from '@/lib/attempts';
import type { ExamInfo } from '@/lib/content';
import { examTime } from '@/lib/exam';
import { questionCount, type Question } from '@/lib/model';
import { useReady } from '@/lib/progress';
import { Button } from '../button';
import { QuestionScreen, useArrival } from '../player/screen';
import { Sheet } from '../sheet';
import { ExamResult } from './result';
import { ExamStart } from './start';
import { Timer } from './timer';

type Props = { info: ExamInfo; number: number; questions: Question[] };
/** Un test, de la pornirea ceasului până la greșeli. Ce grilă se recitește (?grila=…) se află abia în browser. */
export const Exam = (props: Props) => <Suspense fallback={<ExamView {...props} asked={null} />}><AskedExam {...props} /></Suspense>;
const AskedExam = (props: Props) => <ExamView {...props} asked={useSearchParams().get('grila')} />;

function ExamView({ info, number, questions, asked }: Props & { asked: string | null }) {
  const ready = useReady(), latest = latestOf(useAttempts(), number);
  // Fals la deschiderea paginii, când cursorul rămâne unde este. Adevărat după prima trecere de la un ecran al testului la altul.
  const [arrived, setArrived] = useState(false);
  // Dat din nou, testul pleacă iar de la început. Încercarea de dinainte rămâne în istoric.
  const [again, setAgain] = useState(false), attempt = again ? undefined : latest;
  const pass = (act: () => void) => () => { setArrived(true); act(); };
  return (
    <div data-await={ready ? undefined : ''}>
      {!attempt ? <ExamStart info={info} number={number} arrived={arrived} onStart={pass(() => setAgain(false))} />
        : attempt.end === null ? <Running number={number} questions={questions} attempt={attempt} arrived={arrived} onEnd={pass(() => finishExam(number, questions))} />
        : <ExamResult number={number} questions={questions} attempt={attempt} asked={asked} arrived={arrived} onRestart={pass(() => setAgain(true))} />}
    </div>
  );
}

/** În timpul testului: grila, foaia cu alegerile și ceasul. Nimic nu spune încă ce este corect. */
function Running({ number, questions, attempt: { answers, start }, arrived, onEnd }: { number: number; questions: Question[]; attempt: Attempt; arrived: boolean; onEnd: () => void }) {
  const router = useRouter();
  const [index, setIndex] = useState(() => Math.max(0, questions.findIndex((q) => !answers[q.id])));
  const [asking, setAsking] = useState(false);
  const { heading, move } = useArrival(index, arrived);
  const question = questions[index], last = questions.length - 1, given = questions.filter((q) => answers[q.id]).length;
  const go = (to: number) => { move(); setIndex(to); };
  return (
    <>
      <QuestionScreen
        question={question} index={index} last={last} number={index + 1} chosen={answers[question.id] ?? null} verified={false} onChoose={(label) => answerExam(number, question.id, label)}
        action={index < last ? 'Următoarea' : 'Termină testul'} onAction={() => { if (index < last) go(index + 1); else setAsking(true); }} onGo={go} heading={heading} enter="trece mai departe"
        top={
          <div className="flex items-center justify-between gap-x-4 pb-3.5 max-lg:sticky max-lg:top-0 max-lg:z-10 max-lg:-mx-4 max-lg:bg-paper max-lg:px-4 max-lg:py-2 sm:max-lg:-mx-6 sm:max-lg:px-6 lg:pb-4">
            <p className="tabular"><span className="font-[650] text-subject-ink">Testul {number}</span><span className="text-[0.875rem] text-muted"> / {index + 1} din {questions.length}</span></p>
            <Timer end={start + examTime(questions.length)} onEnd={onEnd} />
          </div>
        }
        asideLabel="Foaia de răspuns"
        aside={
          <div className="grid gap-4 card p-4 max-[22.5rem]:px-2.5 xl:p-5">
            <p className="text-small font-semibold text-muted"><span className="tabular text-ink">{given}</span> din {questionCount(questions.length)} cu răspuns</p>
            <Sheet label="Grilele din test" bubbles={questions.map((q, i) => ({ id: q.id, tone: answers[q.id] ? 'choice' : 'open', mark: i + 1, state: answers[q.id] ? `ai ales ${answers[q.id]}` : 'fără răspuns', current: i === index }))} onOpen={go} />
            <Button kind="plain" onClick={() => setAsking(true)}>Termină testul</Button>
          </div>
        }
        status="" source={false}
      />
      {asking && <FinishDialog given={given} total={questions.length} onClose={() => setAsking(false)} onFinish={() => { if (given) onEnd(); else { dropExam(number); router.push('/test/'); } }} />}
    </>
  );
}

/** Ultima întrebare dinainte de rezultat. Un test fără niciun răspuns nu are rezultat: se renunță la el. */
function FinishDialog({ given, total, onClose, onFinish }: { given: number; total: number; onClose: () => void; onFinish: () => void }) {
  const box = useRef<HTMLDialogElement>(null), title = useId();
  // Cursorul ajunge pe titlu, nu pe buton: un Enter apăsat din obișnuință nu termină testul.
  useEffect(() => { box.current?.showModal(); document.getElementById(title)?.focus(); }, [title]);
  return (
    <dialog ref={box} onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current.close(); }} aria-labelledby={title} className="m-auto w-[min(26rem,calc(100vw-2rem))] animate-arrive rounded-card bg-paper text-ink backdrop:bg-ink/50">
      <div className="grid gap-5 p-6">
        <div>
          <h2 id={title} tabIndex={-1} className="text-heading font-bold">{given ? 'Termini testul?' : 'Renunți la test?'}</h2>
          <p className="mt-2 text-muted">{given === total ? `Ai răspuns la toate cele ${questionCount(total)}.` : given ? `Ai răspuns la ${given} din ${questionCount(total)}. Cele fără răspuns nu aduc puncte.` : 'Nu ai răspuns încă la nicio grilă.'}</p>
        </div>
        <div className="flex flex-wrap gap-2.5 *:flex-1"><Button onClick={onFinish}>{given ? 'Termină testul' : 'Renunță'}</Button><Button kind="plain" onClick={() => box.current?.close()}>Înapoi la grile</Button></div>
      </div>
    </dialog>
  );
}
