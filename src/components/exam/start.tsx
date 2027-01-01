'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { startExam } from '@/lib/attempts';
import type { ExamInfo } from '@/lib/content';
import { duration, examHref, examTime } from '@/lib/exam';
import { formatNumber, questionCount } from '@/lib/model';
import { Button, LinkButton } from '../button';
import { ScoreCircle } from '../circle';
import { Check, Clock } from '../icons';
import { useArrival } from '../player/screen';
import { useRunning } from './timer';

/** Cele două cuvinte din cercul galben: „78” și „de grile”. */
export const sizeBadge = (size: number) => ({ value: formatNumber(size), label: questionCount(size).replace(/^\S+ /, '') });

/** Înainte de test: din ce este făcut și butonul care pornește ceasul. Un test deja început are întâietate. */
export function ExamStart({ info, number, arrived, onStart }: { info: ExamInfo; number: number; arrived?: boolean; onStart?: () => void }) {
  const router = useRouter(), running = useRunning(info), { heading } = useArrival(number, arrived), soon = running?.number ?? number;
  // Ceasul pornește la apăsare, deci grilele trebuie să fie deja descărcate.
  useEffect(() => { if (!onStart) router.prefetch(examHref(soon)); }, [router, onStart, soon]);
  const start = () => { startExam(number, info.size); if (onStart) onStart(); else router.push(examHref(number)); };
  const facts = [
    { Icon: Clock, text: `${duration(examTime(info.size))}, câte două minute de grilă, ca la examen` },
    { Icon: Check, text: 'Treci peste o grilă și te întorci la ea oricând' },
    { Icon: Check, text: 'Scorul și răspunsurile corecte le vezi la sfârșit' },
  ];
  return (
    <section className="on-brand grid items-center gap-6 rounded-card bg-brand px-5 py-7 text-paper sm:grid-cols-[minmax(0,1fr)_auto] sm:px-9 sm:py-9">
      <div>
        <h1 ref={heading} tabIndex={-1} className="text-display font-bold">{running ? `Testul ${running.number} ${running.left ? 'este început' : 's-a încheiat'}.` : 'Test de admitere'}</h1>
        {running ? <p className="mt-3 text-lead font-semibold text-balance">{running.left ? `Ai răspuns la ${running.given} din ${questionCount(info.size)}. Mai ai ${duration(running.left)}.` : 'Timpul s-a terminat. Vezi cum te-ai descurcat.'}</p> : (
          <>
            <p className="mt-3 text-lead font-semibold text-balance">{info.about}.</p>
            <ul className="mt-4.5 grid gap-2 font-medium">{facts.map(({ Icon, text }) => <li key={text} className="flex gap-2.5"><Icon strokeWidth={2.5} className="mt-[0.2em] shrink-0 text-[1.0625rem] text-choice" />{text}</li>)}</ul>
          </>
        )}
        <div className="mt-6 flex max-sm:*:flex-1">{running ? <LinkButton kind="sun" href={examHref(running.number)}>{running.left ? 'Continuă testul' : 'Vezi rezultatul'}</LinkButton> : <Button kind="sun" onClick={start}>Începe testul</Button>}</div>
      </div>
      <ScoreCircle {...sizeBadge(info.size)} className="size-34 text-[2.625rem] max-sm:hidden" />
    </section>
  );
}
