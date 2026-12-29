'use client';

import { useState } from 'react';
import type { Label, Option, Question } from '@/lib/model';
import { Button } from '../button';
import { Circle } from '../circle';
import { Bulb } from '../icons';
import { RichText } from '../rich-text';

const Why = ({ option, emphasis }: { option: Option; emphasis?: boolean }) => (
  <div className="card px-5.5 pt-4 pb-4.5">
    <h2 className={`font-bold tracking-[-0.02em] ${emphasis ? 'text-wrong' : 'text-ink'}`}>De ce nu {option.label}</h2>
    <p className="mt-1 text-[0.90625rem] leading-[1.55]"><RichText>{option.why ?? ''}</RichText></p>
  </div>
);

export const ExplanationPlaceholder = ({ bare }: { bare: boolean }) => (
  <div className="rounded-card border-[1.5px] border-dashed border-subject/40 bg-subject-soft/70 p-6 font-medium text-muted max-lg:hidden">
    <div className="mb-3.5"><Circle tone="icon" size="size-10 text-[1.25rem]"><Bulb /></Circle></div>
    {bare ? 'Răspunsul corect apare aici după ce verifici.' : 'Explicația apare aici după ce verifici răspunsul.'}
  </div>
);

/** Intră cu o mișcare scurtă doar imediat după verificare. La recitirea grilelor rezolvate apare direct. */
export function Explanation({ question: q, chosen, fresh, onRetry }: { question: Question; chosen: Label; fresh: boolean; onRetry: () => void }) {
  const [open, setOpen] = useState(false);
  const right = chosen === q.correct;
  const mine = q.options.find((o) => o.label === chosen && !right && o.why);
  const others = q.options.filter((o) => o.label !== q.correct && o !== mine && o.why);
  return (
    <div className={`grid gap-3 ${fresh ? 'animate-arrive' : ''}`}>
      <div data-answer className="scroll-mt-4 rounded-card bg-strong px-5.5 pt-5 pb-5.5 text-paper lg:px-6">
        <h2 className="text-heading font-bold">{right ? 'Corect.' : `Corect este ${q.correct}`}</h2>
        <p className="mt-2 text-[0.90625rem] leading-[1.6] text-on-strong"><RichText>{q.explanation || q.options.find((o) => o.label === q.correct)!.text}</RichText></p>
      </div>
      {mine && <Why option={mine} emphasis />}
      {open && others.map((o) => <Why key={o.label} option={o} />)}
      <div className="flex flex-wrap gap-x-5 px-1">
        {others.length > 0 && <Button kind="text" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Ascunde celelalte variante' : right ? 'Vezi de ce nu celelalte' : 'Vezi și celelalte variante'}</Button>}
        <Button kind="text" onClick={onRetry}>Încearcă din nou</Button>
      </div>
    </div>
  );
}
