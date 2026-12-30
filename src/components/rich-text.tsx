import { Fragment } from 'react';

const UNITS = '%|°C|K|J|kJ|N|W|V|A|mA|Ω|Pa|cm|mm|nm|km|m|kg|mg|g|mL|L|mol|moli|s|min|h|Hz';
const NUMBER_UNIT = new RegExp(`(\\d) (?=(?:${UNITS})(?![\\p{L}\\d]))`, 'gu');

/** Ține numărul lângă unitatea lui de măsură, ca „9,2 g” să nu se rupă pe două rânduri. */
export const typeset = (text: string) => text.replace(NUMBER_UNIT, '$1\u00a0');

type Simple = { kind: 'text' | 'sub' | 'sup'; text: string };
export type Piece = Simple | { kind: 'frac'; top: Simple[]; bottom: Simple[] };
const simple = (text: string): Simple[] => text.split(/(~[^~\s]+~|\^[^^\s]+\^)/).filter(Boolean).map((part) =>
  /^~.+~$/.test(part) ? { kind: 'sub', text: part.slice(1, -1) } : /^\^.+\^$/.test(part) ? { kind: 'sup', text: part.slice(1, -1) } : { kind: 'text', text: part });
/** Scrierea simplă din fișierele cu grile: H~2~O pentru indice, Cu^2+^ pentru exponent, {U|R} pentru o fracție. */
export const parseRich = (text: string): Piece[] => typeset(text).split(/(\{[^{}|]+\|[^{}|]+\})/).filter(Boolean).flatMap((part): Piece[] => {
  const [, top, bottom] = /^\{([^|]+)\|([^|]+)\}$/.exec(part) ?? [];
  return top ? [{ kind: 'frac', top: simple(top), bottom: simple(bottom) }] : simple(part);
});

const draw = (pieces: Piece[]) => pieces.map((p, i) => (
  p.kind === 'frac' ? <span key={i} className="frac"><span>{draw(p.top)}</span><span className="sr-only"> supra </span><span>{draw(p.bottom)}</span></span>
    : p.kind === 'text' ? <Fragment key={i}>{p.text}</Fragment> : p.kind === 'sub' ? <sub key={i}>{p.text}</sub> : <sup key={i}>{p.text}</sup>
));
export const RichText = ({ children }: { children: string }) => draw(parseRich(children));

/** Un enunț lung, scurtat la un cuvânt întreg. Indicii și exponenții nu conțin spații, iar o fracție se taie cu totul. */
export function shorten(text: string, max = 140) {
  if (text.length <= max) return text;
  const cut = text.slice(0, text.lastIndexOf(' ', max)), open = cut.lastIndexOf('{');
  return `${(open > cut.lastIndexOf('}') ? cut.slice(0, open) : cut).replace(/[\s,;:(=]+$/, '')}…`;
}
const flat = (pieces: Piece[]): string => pieces.map((p) => (p.kind === 'frac' ? `${flat(p.top)} supra ${flat(p.bottom)}` : p.text)).join('');
/** Același text fără semne de formatare, pentru titluri de pagină și etichete. */
export const plainText = (text: string) => flat(parseRich(text));
