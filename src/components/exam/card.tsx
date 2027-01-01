'use client';

import type { ExamInfo } from '@/lib/content';
import { duration, examTime } from '@/lib/exam';
import { useReady } from '@/lib/progress';
import { LinkButton } from '../button';
import { ScoreCircle } from '../circle';
import { Clock } from '../icons';
import { sizeBadge } from './start';
import { useRunning } from './timer';

/** Testul de admitere, pe pagina principală. */
export function ExamCard({ info }: { info: ExamInfo }) {
  const ready = useReady(), running = useRunning(info);
  return (
    <section aria-labelledby="test" className="on-brand flex flex-col rounded-card bg-strong px-5 pt-5 pb-5.5 text-paper sm:px-6" data-await={ready ? undefined : ''}>
      <div className="flex flex-1 items-start justify-between gap-4">
        <div>
          <h2 id="test" className="text-heading font-bold">Test de admitere</h2>
          <p className="mt-2 font-medium text-on-strong">Grile din toate capitolele, contra cronometru, ca la examen.</p>
        </div>
        <ScoreCircle {...sizeBadge(info.size)} className="size-24 shrink-0 text-[2rem]" />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3.5">
        <p className="flex items-center gap-2 font-semibold sm:order-1"><Clock strokeWidth={2.5} className="text-[1.125rem] text-choice" />{!running ? duration(examTime(info.size)) : running.left ? `Mai ai ${duration(running.left)}` : 'Timpul s-a terminat'}</p>
        <LinkButton kind="sun" href="/test/" className="max-sm:w-full">{!running ? 'Fă un test' : running.left ? 'Continuă testul' : 'Vezi rezultatul'}</LinkButton>
      </div>
    </section>
  );
}
