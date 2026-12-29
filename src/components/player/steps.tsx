import { questionCount, stepWindow, type Question } from '@/lib/model';
import type { Answer } from '@/lib/progress';
import { Circle, type Tone } from '../circle';
import { Check, Cross } from '../icons';

/** Progresul: câte un cerc pentru fiecare grilă. La seturi lungi se văd zece odată, cele din jurul grilei curente. */
export function Steps({ questions, answers, index, offset, total, onSelect }: { questions: Question[]; answers: Record<string, Answer>; index: number; offset: number; total: number; onSelect: (i: number) => void }) {
  const { from, to } = stepWindow(index, questions.length);
  return (
    <nav aria-label="Grilele din set" className="flex items-center gap-x-4 gap-y-1.5 max-lg:w-full max-lg:flex-col max-lg:items-stretch">
      <p className={`shrink-0 text-small text-muted tabular ${total > to - from ? '' : 'sr-only'}`}>{offset + index + 1} din {questionCount(total)}</p>
      {/* Pe telefon, zece cercuri se strâng cât să încapă, iar două sau trei rămân unul lângă altul. */}
      <ol className="flex gap-1.5 max-lg:gap-0">
        {questions.slice(from, to).map(({ id, subject }, k) => {
          const i = from + k;
          const answer = answers[id];
          const current = i === index;
          const tone: Tone = answer ? (answer.correct ? 'correct' : 'wrong') : current ? 'choice' : 'open';
          return (
            <li key={id} data-subject={subject.slug} className="max-lg:min-w-0 max-lg:flex-[0_1_2.375rem] max-[22.5rem]:flex-[0_1_2rem]">
              <button type="button" onClick={() => onSelect(i)} aria-current={current ? 'step' : undefined} aria-label={`Grila ${offset + i + 1}, ${answer ? (answer.correct ? 'rezolvată corect' : 'răspuns greșit') : 'nerezolvată'}`}
                className={`press grid place-items-center rounded-full pointer-coarse:min-h-10 ${current && answer ? '*:ring-2 *:ring-ink *:ring-offset-2 *:ring-offset-paper' : ''}`}>
                <Circle tone={tone} size={`size-7.5 max-[22.5rem]:size-6.5 ${offset + to > 999 ? 'text-[0.6875rem] tracking-tight' : 'text-[0.8125rem] max-[22.5rem]:text-[0.75rem]'}`}>{answer ? answer.correct ? <Check strokeWidth={3} className="text-[0.9375rem]" /> : <Cross strokeWidth={3} className="text-[0.9375rem]" /> : offset + i + 1}</Circle>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
