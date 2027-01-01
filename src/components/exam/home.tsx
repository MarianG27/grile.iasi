'use client';

import Link from 'next/link';
import { nextExam, useAttempts } from '@/lib/attempts';
import type { ExamInfo } from '@/lib/content';
import { duration, examHref } from '@/lib/exam';
import { useReady } from '@/lib/progress';
import { Circle } from '../circle';
import { ChevronRight } from '../icons';
import { rowStyle } from '../question-row';
import { ExamStart } from './start';

/** Pagina testului de admitere: începi unul nou, îl continui pe cel început sau revezi ce ai dat. */
export function ExamHome({ info }: { info: ExamInfo }) {
  const ready = useReady(), attempts = useAttempts();
  const done = Object.entries(attempts).filter(([n, a]) => a.end !== null && Number(n) <= info.total).sort(([, a], [, b]) => b.end! - a.end!);
  return (
    <div className="grid gap-4" data-await={ready ? undefined : ''}>
      <ExamStart info={info} number={nextExam(attempts, info.total)} />
      {done.length > 0 && (
        <section aria-labelledby="date">
          <h2 id="date" className="mt-2 mb-3 text-heading font-bold">Testele tale</h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {done.map(([n, a]) => (
              <li key={n} data-subject="">
                <Link href={examHref(n)} prefetch={false} className={rowStyle}>
                  <Circle tone="choice" size="size-12 text-small tracking-tight"><span>{a.correct}/{info.size}<span className="sr-only"> corecte</span></span></Circle>
                  <span className="min-w-0 flex-1"><span className="block leading-snug font-semibold">Testul {n}</span><span className="mt-0.5 block text-small text-muted">{new Date(a.end!).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' })}, în {duration(a.end! - a.start)}</span></span>
                  <ChevronRight className="shrink-0 text-[1.125rem] text-subject" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
