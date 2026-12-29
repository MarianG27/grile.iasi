import { Fragment } from 'react';

const UNITS = '%|°C|K|J|kJ|N|W|V|A|mA|Ω|Pa|cm|mm|nm|km|m|kg|mg|g|mL|L|mol|moli|s|min|h|Hz';
const NUMBER_UNIT = new RegExp(`(\\d) (?=(?:${UNITS})(?![\\p{L}\\d]))`, 'gu');

/** Ține numărul lângă unitatea lui de măsură, ca „9,2 g” să nu se rupă pe două rânduri. */
export const typeset = (text: string) => text.replace(NUMBER_UNIT, '$1\u00a0');

type Piece = { kind: 'text' | 'sub' | 'sup'; text: string };
/** Scrierea simplă din fișierele cu grile: H~2~O pentru indice, Cu^2+^ pentru exponent. */
export function parseRich(text: string): Piece[] {
  return typeset(text).split(/(~[^~\s]+~|\^[^^\s]+\^)/).filter(Boolean).map((part) =>
    /^~.+~$/.test(part) ? { kind: 'sub', text: part.slice(1, -1) } : /^\^.+\^$/.test(part) ? { kind: 'sup', text: part.slice(1, -1) } : { kind: 'text', text: part });
}

export const RichText = ({ children }: { children: string }) => parseRich(children).map((p, i) => (p.kind === 'text' ? <Fragment key={i}>{p.text}</Fragment> : p.kind === 'sub' ? <sub key={i}>{p.text}</sub> : <sup key={i}>{p.text}</sup>));
/** Un enunț lung, scurtat la un cuvânt întreg. Indicii și exponenții nu conțin spații, deci rămân întregi. */
export const shorten = (text: string, max = 140) => (text.length <= max ? text : `${text.slice(0, text.lastIndexOf(' ', max)).replace(/[\s,;:(]+$/, '')}…`);
/** Același text fără semne de formatare, pentru titluri de pagină și etichete. */
export const plainText = (text: string) => parseRich(text).map((p) => p.text).join('');
