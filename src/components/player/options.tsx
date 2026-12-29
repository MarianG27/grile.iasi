import type { Label, Question } from '@/lib/model';
import { Circle, type Tone } from '../circle';
import { Check, Cross } from '../icons';
import { RichText } from '../rich-text';

type State = 'idle' | 'chosen' | 'correct' | 'wrong' | 'other';
const looks: Record<State, { row: string; circle: Tone }> = {
  idle: { row: 'border-line hover:border-subject-ink', circle: 'idle' },
  chosen: { row: 'border-choice-line bg-choice', circle: 'picked' },
  correct: { row: 'border-strong bg-strong text-paper', circle: 'right' },
  wrong: { row: 'border-wrong-line bg-wrong-soft', circle: 'wrong' },
  other: { row: 'border-line text-muted', circle: 'idle' },
};

/** Variantele sunt butoane radio adevărate: merg cu tastatura și cu un cititor de ecran. */
export function Options({ question: q, chosen, verified, onChoose }: { question: Question; chosen: Label | null; verified: boolean; onChoose: (label: Label) => void }) {
  return (
    <fieldset disabled={verified} className="mt-4.5 grid gap-2 lg:mt-5">
      <legend className="sr-only">Variantele de răspuns</legend>
      {q.options.map((o) => {
        const state: State = !verified ? (o.label === chosen ? 'chosen' : 'idle') : o.label === q.correct ? 'correct' : o.label === chosen ? 'wrong' : 'other';
        return (
          <label key={o.label} className={`relative flex min-h-12.5 items-center gap-3 rounded-[13px] border-[1.5px] py-2 pr-3.5 pl-2.5 leading-[1.4] font-medium transition-colors duration-150 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-ink ${looks[state].row}`}>
            <input type="radio" name={q.id} value={o.label} checked={o.label === chosen} onChange={() => onChoose(o.label)} className="absolute inset-0 cursor-[inherit] opacity-0" />
            <Circle tone={looks[state].circle}>{state === 'correct' ? <Check strokeWidth={3} className="text-[1rem]" /> : state === 'wrong' ? <Cross strokeWidth={3} className="text-[1rem]" /> : o.label}</Circle>
            <span className="min-w-0 flex-1 wrap-break-word"><RichText>{o.text}</RichText></span>
            {(state === 'correct' || state === 'wrong') && <span className={`shrink-0 text-small font-[650] max-sm:sr-only ${state === 'wrong' ? 'text-wrong' : ''}`}>{state === 'correct' ? (chosen === q.correct ? 'alegerea ta, corect' : 'corect') : 'alegerea ta'}</span>}
          </label>
        );
      })}
    </fieldset>
  );
}
