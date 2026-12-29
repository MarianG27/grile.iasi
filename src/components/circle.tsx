import type { ReactNode } from 'react';

const tones = {
  idle: 'bg-soft text-muted',
  /** O grilă nerezolvată, în culoarea materiei ei. */
  open: 'bg-subject-soft text-subject-ink',
  choice: 'bg-choice text-ink ring-[1.5px] ring-choice-line',
  picked: 'bg-paper text-ink',
  correct: 'bg-brand text-paper',
  right: 'bg-paper text-strong',
  wrong: 'bg-wrong text-paper',
  subject: 'bg-subject text-paper',
  icon: 'bg-paper text-subject',
};
export type Tone = keyof typeof tones;

/** Cercul este semnul site-ului: bula de pe foaia de examen. Ține litere, numere, stări și iconițe. */
export const Circle = ({ tone = 'idle', size = 'size-7.5 text-[0.8125rem]', children }: { tone?: Tone; size?: string; children: ReactNode }) => (
  <span className={`grid shrink-0 place-items-center rounded-full font-bold tabular ${size} ${tones[tone]}`}>{children}</span>
);

/** Cercul galben cu scorul: un număr mare și ce înseamnă el. */
export const ScoreCircle = ({ value, label, className }: { value: string; label: string; className: string }) => (
  <p className={`grid place-content-center rounded-full bg-choice text-center leading-none font-bold tracking-[-0.045em] text-ink tabular ${className}`}>{value}<span className="mt-1.5 text-[0.75rem] font-semibold tracking-normal">{label}</span></p>
);
