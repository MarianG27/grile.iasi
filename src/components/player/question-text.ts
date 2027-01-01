// Grila ca text simplu, gata de lipit într-un AI: enunțul, variantele, ce ai răspuns, ce era corect și rugămintea de a o explica.
import type { Label, Question } from '@/lib/model';
import { splitStem } from '@/lib/stem';
import { parseRich, type Piece } from '../rich-text';

const RAISED: Record<string, string> = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '–': '⁻', '−': '⁻', n: 'ⁿ' };
/** În text simplu nu există litere ridicate sau fracții: 10^-3^ devine 10⁻³, iar {U~1~|R + r} devine U1/(R + r). */
const write = (pieces: Piece[]): string => pieces.map((p) => {
  if (p.kind === 'frac') return [p.top, p.bottom].map((side) => { const text = write(side); return /[\s+−·*/-]/.test(text) ? `(${text})` : text; }).join('/');
  if (p.kind !== 'sup') return p.text;
  return [...p.text].every((c) => c in RAISED) ? [...p.text].map((c) => RAISED[c]).join('') : `^(${p.text})`;
}).join('');
const text = (rich: string) => write(parseRich(rich)).replaceAll('\u00a0', ' ');

export function questionText(q: Question, chosen: Label | null): string {
  const { lead, lists, note } = splitStem(q.stem);
  return [
    `Grilă de ${q.subject.name.toLowerCase()}, capitolul „${q.chapter.name}”:`, '',
    text(lead), ...lists.flat().map((s) => `${s.mark} ${text(s.text)}`), ...(note ? [text(note)] : []), ...(q.figure ? ['(Grila are și un desen. Dacă ai nevoie de el, cere-mi-l.)'] : []), '',
    ...q.options.map((o) => `${o.label}. ${text(o.text)}`), '',
    `Răspunsul meu: ${chosen ?? 'niciunul'}`, `Răspunsul corect: ${q.correct}`, '',
    `Explică grila: de ce este corect ${q.correct} și de ce nu sunt corecte celelalte variante.`,
  ].join('\n');
}
