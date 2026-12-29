import { describe, expect, it } from 'vitest';
import { joinPages } from '../supabase/functions/_shared/join.ts';
import type { KeyEntry, Letter, ReadQuestion } from '../supabase/functions/_shared/read.ts';

const five = ['a', 'b', 'c', 'd', 'e'];
const q = (number: number | null, change: Partial<ReadQuestion> = {}): ReadQuestion => ({ number, section: null, stem: `Enunțul ${number}`, options: five, marked: null, cut: false, ...change });
const page = (number: number, questions: ReadQuestion[], key: KeyEntry[] = []) => ({ number, questions, key });
const key = (letters: string, section: string | null = null, from = 1): KeyEntry[] => [...letters].map((answer, i) => ({ number: from + i, section: i ? null : section, answer: answer as Letter }));
const answers = (pages: ReturnType<typeof page>[]) => joinPages(pages).map((d) => d.given ?? '-').join('');

describe('grilele tăiate între pagini', () => {
  it('se unesc: enunțul pe o pagină, variantele pe următoarea', () => {
    const [first, joined, after] = joinPages([page(2, [q(null, { stem: '', options: five, cut: true, marked: 'B' }), q(9)]), page(1, [q(7), q(8, { options: [], cut: true })])]);
    expect(first).toMatchObject({ number: 7, firstPage: 1, lastPage: 1, warnings: [] });
    expect(joined).toMatchObject({ number: 8, stem: 'Enunțul 8', options: five, given: 'B', firstPage: 1, lastPage: 2, warnings: [expect.stringContaining('două pagini')] });
    expect(after).toMatchObject({ number: 9, firstPage: 2 });
  });
  it('se unesc și când variantele sunt împărțite, iar litera marcată se numără de la început', () => {
    const [joined, ...rest] = joinPages([page(1, [q(1, { options: ['a', 'b', 'c'], cut: true })]), page(2, [q(null, { stem: '', options: ['d', 'e'], cut: true, marked: 'A' })])]);
    expect([joined.options, joined.given, rest]).toEqual([five, 'D', []]);
  });
  it('nu se unesc grile întregi sau pagini care nu sunt una după alta', () => {
    expect(joinPages([page(1, [q(1)]), page(2, [q(2)])]).map((d) => [d.firstPage, d.lastPage, d.warnings.length])).toEqual([[1, 1, 0], [2, 2, 0]]);
    const apart = joinPages([page(1, [q(1, { options: ['a', 'b'], cut: true })]), page(3, [q(null, { stem: '', options: ['c'], cut: true })])]);
    expect(apart.map((d) => d.options.length)).toEqual([2, 1]);
    expect(apart[0].warnings).toEqual(['Are 2 variante, nu cinci.']);
    expect(apart[1].warnings).toEqual(['Lipsește enunțul.', 'Are o singură variantă, nu cinci.']);
  });
});

describe('baremul', () => {
  it('un test cu baremul pe ultima pagină', () => {
    expect(answers([page(1, [q(1), q(2)]), page(2, [q(3)]), page(3, [], key('CAE'))])).toBe('CAE');
  });
  it('numerotare de la capăt la fiecare capitol, barem la sfârșit cu titluri, în altă ordine', () => {
    const pages = [page(1, [q(1, { section: 'I. Celula' }), q(2)]), page(2, [q(1, { section: 'II. Sângele' }), q(2)]), page(3, [], [...key('DE', 'Sângele'), ...key('AB', 'CELULA')])];
    expect(answers(pages)).toBe('ABDE');
  });
  it('fără titluri, dar cu la fel de multe bucăți, merge după ordine', () => {
    expect(answers([page(1, [q(1), q(2)]), page(2, [q(1), q(2)]), page(3, [], [...key('AB'), ...key('CD')])])).toBe('ABCD');
  });
  it('un singur șir de răspunsuri la sfârșit, deși grilele sunt din mai multe capitole', () => {
    const questions = [q(1, { section: 'Cap. 1 Sângele' }), q(2), q(3, { section: 'Cap. 2 Sistemul nervos' }), q(4, { section: 'Cap. 3 Sistemul urinar' })];
    for (const title of [null, 'Răspunsuri:', 'RĂSPUNSURI CORECTE', 'Barem de corectare']) expect(answers([page(1, questions, key('BEAB', title))])).toBe('BEAB');
    const [first, , third] = joinPages([page(1, questions, key('BE'))]);
    expect([first.warnings, third.given, third.warnings]).toEqual([[], null, ['Nu i-am găsit răspunsul în barem.']]);
  });
  it('ca în culegerea UMF: capitole numerotate de la capăt, iar baremul lor continuă pe pagina următoare fără titlu', () => {
    const chapter = (name: string, count: number) => Array.from({ length: count }, (_, i) => q(i + 1, { section: i ? null : name }));
    const pages = [page(1, chapter('Cap. 1 Țesuturile', 3)), page(2, chapter('Cap. 2 Oasele', 4)), page(3, [], [...key('ABC', 'Cap. 1 Țesuturile'), ...key('DE', 'Cap. 2 Oasele')]), page(4, [], key('AB', null, 3))];
    expect(answers(pages)).toBe('ABCDEAB');
    // Și când pagina spune doar „Răspunsuri”: după ordinea capitolelor.
    expect(answers([pages[0], pages[1], page(3, [], [...key('ABC', 'Răspunsuri'), ...key('DE')]), pages[3]])).toBe('ABCDEAB');
  });
  it('un test cu număr rămâne titlu: „Testul 2” nu se încurcă cu „Testul 1”', () => {
    const pages = [page(1, [q(1, { section: 'Testul 2' }), q(2)]), page(2, [], [...key('AB', 'Răspunsuri Testul 1'), ...key('CD', 'Răspunsuri Testul 2')])];
    expect(answers(pages)).toBe('CD');
  });
  it('când nu este limpede ce barem se potrivește, nu ghicește', () => {
    const drafts = joinPages([page(1, [q(1), q(2)]), page(2, [q(1), q(2)]), page(3, [], key('AB'))]);
    expect(drafts.map((d) => d.given)).toEqual([null, null, null, null]);
    expect(drafts[0].warnings).toEqual(['Nu i-am găsit răspunsul în barem.']);
  });
  it('un răspuns lipsă rămâne gol, iar o nepotrivire cu varianta marcată se semnalează', () => {
    const drafts = joinPages([page(1, [q(1), q(2, { marked: 'C' }), q(3)]), page(2, [], [...key('A'), { number: 2, section: null, answer: 'D' }])]);
    expect(drafts.map((d) => [d.given, d.warnings.length])).toEqual([['A', 0], ['D', 1], [null, 1]]);
  });
  it('fără barem, rămâne doar ce este marcat pe pagină, fără avertismente', () => {
    expect(joinPages([page(1, [q(1, { marked: 'E' }), q(2)])]).map((d) => [d.given, d.warnings])).toEqual([['E', []], [null, []]]);
  });
});
