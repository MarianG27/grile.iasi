'use client';

import { useState } from 'react';
import type { Label, Question } from '@/lib/model';
import { Button } from '../button';
import { Circle } from '../circle';
import { Bulb, Check, Copy } from '../icons';
import { RichText } from '../rich-text';
import { questionText } from './question-text';

export const AnswerPlaceholder = () => (
  <div className="rounded-card border-[1.5px] border-dashed border-subject/40 bg-subject-soft/70 p-6 font-medium text-muted max-lg:hidden">
    <div className="mb-3.5"><Circle tone="icon" size="size-10 text-[1.25rem]"><Bulb /></Circle></div>
    Răspunsul corect apare aici după ce verifici.
  </div>
);

const HINTS = { gata: 'O lipești în ChatGPT sau în alt AI, ca să-ți explice de ce.', copiata: 'Acum lipește-o în ChatGPT sau în alt AI.', oprita: 'Browserul nu a permis copierea. Încearcă din nou.' };
/** Grila cu răspunsul tău și cel corect ajunge în clipboard, împreună cu rugămintea de a fi explicată. */
function CopyQuestion({ question, chosen }: { question: Question; chosen: Label | null }) {
  const [state, setState] = useState<keyof typeof HINTS>('gata');
  const copy = async () => { try { await navigator.clipboard.writeText(questionText(question, chosen)); setState('copiata'); } catch { setState('oprita'); } };
  return (
    <div className="card grid gap-2.5 px-4 pt-4 pb-3.5 text-center">
      <Button kind="plain" onClick={copy}>{state === 'copiata' ? <Check strokeWidth={2.5} className="text-[1.125rem]" /> : <Copy className="text-[1.125rem]" />}{state === 'copiata' ? 'Grila este copiată' : 'Copiază grila'}</Button>
      <p className="text-small text-muted" aria-live="polite">{HINTS[state]}</p>
    </div>
  );
}

/** Intră cu o mișcare scurtă doar imediat după verificare. La recitirea grilelor rezolvate apare direct. Una dintr-un test încheiat nu se mai reia. */
export function AnswerPanel({ question: q, chosen, fresh = false, onRetry }: { question: Question; chosen: Label | null; fresh?: boolean; onRetry?: () => void }) {
  return (
    <div className={`grid scroll-mt-4 gap-3 ${fresh ? 'animate-arrive' : ''}`}>
      <div data-answer className="rounded-card bg-strong px-5.5 pt-5 pb-5.5 text-paper lg:px-6">
        <h2 className="text-heading font-bold">{chosen === q.correct ? 'Corect.' : `Corect este ${q.correct}`}</h2>
        <p className="mt-2 text-[0.90625rem] leading-[1.6] text-on-strong"><RichText>{q.options.find((o) => o.label === q.correct)!.text}</RichText></p>
      </div>
      <CopyQuestion question={q} chosen={chosen} />
      {onRetry && <div className="px-1"><Button kind="text" onClick={onRetry}>Încearcă din nou</Button></div>}
    </div>
  );
}
