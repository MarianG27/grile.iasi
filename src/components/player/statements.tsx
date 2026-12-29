import type { Statement } from '@/lib/stem';
import { RichText } from '../rich-text';

/** Afirmațiile din enunț, fiecare pe rândul ei. Cele scurte (nume de mușchi, de oase) stau una lângă alta. */
export function Statements({ items }: { items: Statement[] }) {
  const short = items.every((s) => s.text.length <= 26);
  return (
    <ol className={`mt-3 ${short ? 'flex flex-wrap gap-x-5 gap-y-1.5' : 'grid gap-1.5'}`}>
      {items.map((s) => (
        <li key={s.mark} className="flex gap-2 leading-snug font-medium">
          <span className="min-w-5 font-bold text-subject-ink">{s.mark}</span>
          <span className="min-w-0"><RichText>{s.text}</RichText></span>
        </li>
      ))}
    </ol>
  );
}
