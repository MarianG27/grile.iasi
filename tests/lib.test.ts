import { describe, expect, it } from 'vitest';
import { questionText } from '@/components/player/question-text';
import { parseRich, plainText, shorten, typeset } from '@/components/rich-text';
import { chaptersOf, withOwn } from '@/lib/admin/own';
import { getNext, getPage, getPaths, getSet, getSubjects, groupSubjects, PAGE_SIZE, parsePath } from '@/lib/content';
import { ALL, listHref, solveHref } from '@/lib/links';
import { count, fraction, LABELS, questionCount, redoLabel, resultText, SET_LIMIT, stepWindow, type Question } from '@/lib/model';
import { parseProgress, scoreOf } from '@/lib/progress';
import { splitStem } from '@/lib/stem';

/** Două mii de grile inventate de test, în 40 de capitole. Nu ajung niciodată pe site. */
const many: Question[] = Array.from({ length: 2000 }, (_, i) => ({
  id: `tst-${String(i + 1).padStart(4, '0')}`, stem: `Grila ${i + 1}?`, figure: null, demo: false, source: null, correct: LABELS[i % 5],
  options: LABELS.map((label) => ({ label, text: label })),
  subject: { slug: `m${i % 3}`, name: `Materia ${i % 3}` }, chapter: { slug: `c${i % 40}`, name: `Capitolul ${i % 40}` },
}));

describe('textele', () => {
  it('scrie corect indicii și exponenții', () => {
    expect(parseRich('CO~2~ și Cu^2+^')).toEqual([{ kind: 'text', text: 'CO' }, { kind: 'sub', text: '2' }, { kind: 'text', text: ' și Cu' }, { kind: 'sup', text: '2+' }]);
    expect(plainText('H~2~O')).toBe('H2O');
    expect(parseRich('fără semne')).toEqual([{ kind: 'text', text: 'fără semne' }]);
  });
  it('scrie fracțiile una sub alta, iar într-o etichetă, în cuvinte', () => {
    expect(parseRich('I = {E~1~|R + r}')).toEqual([{ kind: 'text', text: 'I = ' }, { kind: 'frac', top: [{ kind: 'text', text: 'E' }, { kind: 'sub', text: '1' }], bottom: [{ kind: 'text', text: 'R + r' }] }]);
    expect(plainText('I = {E~1~|R + r}')).toBe('I = E1 supra R + r');
    for (const plain of ['mulțimea {1, 2}', '|x| și {y}']) expect(plainText(plain)).toBe(plain);
  });
  it('scurtează un enunț lung la un cuvânt întreg, fără să strice formulele', () => {
    expect(shorten('scurt')).toBe('scurt');
    expect(shorten('Se dau, în ordine: H~2~O și CO~2~', 28)).toBe('Se dau, în ordine: H~2~O și…');
    expect(shorten('Se dau, în ordine: H~2~O', 21)).toBe('Se dau, în ordine…');
    expect(shorten('a '.repeat(200)).length).toBeLessThanOrEqual(141);
    expect(shorten('Curentul este I = {E~1~ + E~2~|R + r} în circuit', 30)).toBe('Curentul este I…');
  });
  it('pune fiecare afirmație din enunț pe rândul ei', () => {
    expect(splitStem('Alegeți afirmațiile CORECTE: 1. prima; 2. 70-75% din a doua; 3. a treia')).toEqual({ lead: 'Alegeți afirmațiile CORECTE:', lists: [[{ mark: '1.', text: 'prima' }, { mark: '2.', text: '70-75% din a doua' }, { mark: '3.', text: 'a treia' }]], note: '' });
    expect(splitStem('Asociați: 1. x 2. y 3. z a. m b. n c. o').lists.map((list) => list.map((s) => s.mark + s.text))).toEqual([['1.x', '2.y', '3.z'], ['a.m', 'b.n', 'c.o']]);
    for (const whole of ['Un corp are 1. masă și 2. viteză.', 'Cât este 2,5 + 1?', '1. una 2. două 3. trei']) expect(splitStem(whole)).toEqual({ lead: whole, lists: [], note: '' });
    expect(splitStem('Indicele de refracție este:\nunde: c – viteza luminii.')).toEqual({ lead: 'Indicele de refracție este:', lists: [], note: 'unde: c – viteza luminii.' });
  });
  it('ține numărul lângă unitatea de măsură', () => {
    expect(typeset('9,2 g de etanol, 12 V, 30 cm')).toBe('9,2\u00a0g de etanol, 12\u00a0V, 30\u00a0cm');
    expect(typeset('5 grame și 3 kilometri')).toBe('5 grame și 3 kilometri');
  });
  it('folosește pluralul din română', () => {
    expect([0, 1, 2, 19, 20, 21, 100, 101, 119, 120, 2000].map(questionCount)).toEqual(['0 grile', '1 grilă', '2 grile', '19 grile', '20 de grile', '21 de grile', '100 de grile', '101 grile', '119 grile', '120 de grile', '2.000 de grile']);
    expect(count(1, 'capitol', 'capitole')).toBe('1 capitol');
    expect([fraction(8, 10), fraction(99, 99), fraction(24, 100), fraction(1234, 2000)]).toEqual(['8/10', '99/99', '24', '1.234']);
  });
  it('spune rezultatul cu acordul potrivit', () => {
    expect(resultText({ solved: 10, correct: 8, wrong: 2 }, 10)).toEqual({ title: 'Ai terminat setul.', text: '8 corecte, 2 greșite. Greșelile merită reluate cât timp le ții minte.' });
    expect(resultText({ solved: 2, correct: 1, wrong: 1 }, 2).text).toBe('1 corectă, 1 greșită. Greșeala merită reluată cât timp o ții minte.');
    expect(resultText({ solved: 1, correct: 1, wrong: 0 }, 1)).toEqual({ title: 'Răspuns corect.', text: 'Ai rezolvat singura grilă de aici.' });
    expect(resultText({ solved: 20, correct: 20, wrong: 0 }, 20)).toEqual({ title: 'Toate corecte.', text: 'Ai răspuns bine la toate cele 20 de grile.' });
    expect(resultText({ solved: 3, correct: 1, wrong: 2 }, 4)).toEqual({ title: 'Mai ai 1 grilă.', text: 'Până acum: 1 corectă, 2 greșite.' });
    expect(resultText({ solved: 0, correct: 0, wrong: 0 }, 4).text).toBe('Nu ai răspuns încă la nicio grilă.');
    expect([1, 2].map(redoLabel)).toEqual(['Reia greșeala', 'Reia greșelile']);
  });
});

describe('adresele', () => {
  const chapter = { subject: 'biologie', chapter: 'sistemul-nervos' };
  const subject = { subject: 'fizica', chapter: null };
  /** Bucățile din adresă, așa cum le primește pagina. */
  const cale = (href: string) => new URL(href, 'http://x').pathname.split('/').slice(2, -1);
  it('se scriu și se citesc la fel', () => {
    expect([listHref(ALL), listHref(ALL, 3), listHref(subject, 2), listHref(chapter)]).toEqual(['/grile/', '/grile/3/', '/grile/fizica/2/', '/grile/biologie/sistemul-nervos/']);
    expect([solveHref(ALL), solveHref(chapter, 99, 'bio-100'), solveHref(chapter, 100, 'bio-101')]).toEqual(['/rezolva/', '/rezolva/biologie/sistemul-nervos/?grila=bio-100', '/rezolva/biologie/sistemul-nervos/2/?grila=bio-101']);
    expect(parsePath()).toEqual({ filter: ALL, page: 1 });
    expect(parsePath(cale(listHref(ALL, 3)))).toEqual({ filter: ALL, page: 3 });
    expect(parsePath(cale(listHref(subject, 2)))).toEqual({ filter: subject, page: 2 });
    expect(parsePath(cale(solveHref(chapter, 100, 'bio-101')))).toEqual({ filter: chapter, page: 2 });
  });
  it('fiecare grilă din fiecare listă duce la o pagină pregătită, care o conține', () => {
    const lists = getPaths(PAGE_SIZE, many);
    const sets = new Map(getPaths(SET_LIMIT, many).map(({ cale: parts }) => { const { filter, page } = parsePath(parts); return [parts.join('/'), new Set(getSet(filter, page, many).questions.map((q) => q.id))]; }));
    expect(new Set(lists.map((l) => l.cale.join('/'))).size).toBe(lists.length);
    let links = 0;
    for (const { cale: parts } of lists) {
      const { filter, page } = parsePath(parts);
      const { items, start } = getPage(filter, page, many);
      expect(items.length).toBeGreaterThan(0);
      for (const [i, q] of items.entries()) { links += 1; if (!sets.get(cale(solveHref(filter, start + i, q.id)).join('/'))?.has(q.id)) throw new Error(`${q.id} nu este în pagina ei`); }
    }
    // Toate grilele, apoi pe materii, apoi pe capitole.
    expect(links).toBe(3 * many.length);
  });
});

describe('cu mii de grile', () => {
  const filter = { subject: 'm1', chapter: null };
  it('lista se împarte pe pagini, fără să piardă sau să repete grile', () => {
    const pages = Array.from({ length: getPage(ALL, 1, many).pages }, (_, i) => getPage(ALL, i + 1, many));
    expect(pages).toHaveLength(2000 / PAGE_SIZE);
    expect(new Set(pages.flatMap((p) => p.items.map((q) => q.id))).size).toBe(2000);
  });
  it('un set are cel mult 100 de grile și continuă cu următoarele', () => {
    const seen: string[] = [];
    for (let page = 1; page < 100; page++) {
      const set = getSet(filter, page, many);
      expect(set.questions.length).toBeLessThanOrEqual(SET_LIMIT);
      expect(set.offset).toBe(seen.length);
      seen.push(...set.questions.map((q) => q.id));
      const next = getNext(filter, set, groupSubjects(many));
      if (seen.length === set.total) { expect(next).toEqual({ href: '/grile/', label: 'Alege alte grile' }); break; }
      expect(next).toEqual({ href: `/rezolva/m1/${page + 1}/`, label: 'Următoarele grile' });
    }
    expect(seen).toEqual(many.filter((q) => q.subject.slug === 'm1').map((q) => q.id));
  });
  it('gruparea pe materii și capitole le numără pe toate', () => {
    const subjects = groupSubjects(many);
    expect(subjects.reduce((sum, s) => sum + s.total, 0)).toBe(2000);
    expect(subjects.flatMap((s) => s.chapters.flatMap((c) => c.ids))).toHaveLength(2000);
  });
  it('pașii se arată câte zece', () => {
    expect([[0, 10], [9, 10], [10, 100], [57, 100], [99, 100], [3, 4], [12, 13]].map(([i, n]) => Object.values(stepWindow(i, n)))).toEqual([[0, 10], [0, 10], [10, 20], [50, 60], [90, 100], [0, 4], [10, 13]]);
  });
});

describe('ce urmează după un set', () => {
  const after = (filter: Parameters<typeof getNext>[0]) => getNext(filter, getSet(filter));
  it('duce la capitolul următor, iar la ultimul capitol, în listă', () => {
    const [biologie] = getSubjects();
    expect(after({ subject: biologie.slug, chapter: biologie.chapters[0].slug })).toEqual({ href: solveHref({ subject: biologie.slug, chapter: biologie.chapters[1].slug }), label: 'Capitolul următor' });
    expect(after({ subject: biologie.slug, chapter: biologie.chapters.at(-1)!.slug }).href).toBe('/grile/');
    expect(after({ subject: biologie.slug, chapter: null }).href).toBe('/grile/');
    expect(after(ALL)).toEqual({ href: '/grile/', label: 'Alege alte grile' });
  });
});

describe('progresul salvat', () => {
  const resume = { id: 'bio-004', href: '/rezolva/?grila=bio-004', where: 'Ai rămas la Biologie, grila 4', stem: 'Glucoza' };
  it('se citește înapoi', () => {
    const saved = { answers: { 'bio-001': { chosen: 'B', correct: true } }, resume };
    expect(parseProgress(JSON.stringify(saved))).toEqual(saved);
    const own = { answers: {}, resume: { ...resume, href: '/admin/#rezolva/carte/sangele' } };
    expect(parseProgress(JSON.stringify(own))).toEqual(own);
  });
  it('datele stricate înseamnă progres gol, nu o eroare', () => {
    for (const text of [null, '', 'null', '5', '[]', '{', '{"answers":null}', '{"answers":{"x":null}}', '{"answers":{"x":{"chosen":1}}}', '{"resume":5}', '{"resume":{"id":1}}']) expect(parseProgress(text)).toEqual({ answers: {}, resume: null });
  });
  it('nu urmează un link salvat către alt site', () => {
    expect(parseProgress(JSON.stringify({ answers: {}, resume: { ...resume, href: 'https://alt-site.example' } })).resume).toBeNull();
    expect(parseProgress(JSON.stringify({ answers: {}, resume: { ...resume, href: 'javascript:alert(1)' } })).resume).toBeNull();
    expect(parseProgress(JSON.stringify({ answers: {}, resume: { ...resume, href: '//alt-site.example/rezolva/' } })).resume).toBeNull();
  });
  it('numără doar grilele cerute', () => {
    expect(scoreOf(['a', 'b', 'c'], { a: { chosen: 'A', correct: true }, b: { chosen: 'A', correct: false }, z: { chosen: 'A', correct: true } })).toEqual({ solved: 2, correct: 1, wrong: 1 });
  });
});

describe('grilele din cont', () => {
  const row = (document_id: string, subject: string | null, chapter: string | null, ids: string[]) => ({ document_id, title: `Cartea ${document_id}`, subject, chapter, ids });
  const shelf = [row('a', 'Biologie', 'Sângele', ['1', '2']), row('a', 'Biologie', null, ['3']), row('b', 'Fizică', 'Termodinamică', ['4']), row('c', 'Biologie', 'Sângele', ['5'])];
  it('stau după cele publice de la aceeași materie', () => {
    const open = groupSubjects(many.slice(0, 40)), slugs = open.map((s) => s.slug), mine = withOwn(open, shelf);
    expect(open.some((s) => s.demo)).toBe(false);
    expect(mine.filter((s) => !s.href)).toEqual(open);
    expect(mine.map((s) => s.slug)).toEqual(slugs.flatMap((slug) => [slug, ...shelf.filter((r, i) => r.subject && open.find((s) => s.slug === slug)!.name === r.subject && shelf.findIndex((x) => x.document_id === r.document_id) === i).map(() => slug)]).concat(mine.slice(open.length).filter((s) => !slugs.includes(s.slug)).map((s) => s.slug)));
  });
  it('iau locul celor demonstrative de la aceeași materie, iar restul rămâne', () => {
    const shown = withOwn(getSubjects(), shelf);
    expect(shown.map((s) => [s.slug, s.total, s.href ?? null])).toEqual([['biologie', 3, '/admin/#rezolva/a'], ['biologie', 1, '/admin/#rezolva/c'], ['chimie-organica', 3, null], ['fizica', 1, '/admin/#rezolva/b']]);
    expect(shown[0].chapters).toEqual([{ slug: 'sangele', name: 'Sângele', ids: ['1', '2'], href: '/admin/#rezolva/a/sangele' }, { slug: 'fara-capitol', name: 'Fără capitol', ids: ['3'], href: '/admin/#rezolva/a/fara-capitol' }]);
    expect(withOwn(getSubjects(), [])).toEqual(getSubjects());
    expect(withOwn([], [row('d', null, null, ['6'])]).map((s) => s.name)).toEqual(['Grile']);
  });
  it('capitolele unei cărți păstrează numele din cont, cu care se cer grilele', () => {
    expect(chaptersOf(shelf, 'a').map((c) => [c.slug, c.subject, c.asked])).toEqual([['sangele', 'biologie', 'Sângele'], ['fara-capitol', 'biologie', null]]);
  });
});

describe('grila copiată', () => {
  const q: Question = { ...many[0], subject: { slug: 'fizica', name: 'Fizică' }, chapter: { slug: 'curent-continuu', name: 'Curent continuu' }, correct: 'B', stem: 'Alegeți relațiile corecte: 1. I = {U|R}; 2. ρ = 10^-3^ Ω; 3. S = 2 cm^2^', options: ['{E~1~|R + r}', 'R~1~I^2^', 'x^a^', '5 V', 'niciuna'].map((text, i) => ({ label: LABELS[i], text })) };
  it('are enunțul, variantele, ambele răspunsuri și rugămintea de a o explica', () => {
    expect(questionText(q, 'D')).toBe(['Grilă de fizică, capitolul „Curent continuu”:', '', 'Alegeți relațiile corecte:', '1. I = U/R', '2. ρ = 10⁻³ Ω', '3. S = 2 cm²', '', 'A. E1/(R + r)', 'B. R1I²', 'C. x^(a)', 'D. 5 V', 'E. niciuna', '', 'Răspunsul meu: D', 'Răspunsul corect: B', '', 'Explică grila: de ce este corect B și de ce nu sunt corecte celelalte variante.'].join('\n'));
  });
  it('spune când grila are și un desen, pe care textul nu îl poate arăta, și păstrează lămurirea', () => {
    expect(questionText({ ...q, stem: 'Indicele este:\nunde: c – viteza luminii.', figure: 'data:image/png;base64,AA==' }, 'B')).toContain('\nIndicele este:\nunde: c – viteza luminii.\n(Grila are și un desen. Dacă ai nevoie de el, cere-mi-l.)\n\nA. ');
  });
});
