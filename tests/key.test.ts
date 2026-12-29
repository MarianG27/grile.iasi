// Baremul citit din tabele: coloane, titluri puse greșit și a doua citire.
import { describe, expect, it } from 'vitest';
import type { Ask, Request } from '../supabase/functions/_shared/groq.ts';
import { joinPages } from '../supabase/functions/_shared/join.ts';
import { compareKeys, keyOf, readInSteps } from '../supabase/functions/_shared/read.ts';

const shown = (key: ReturnType<typeof keyOf>) => key.map((k, i) => `${k.section && k.section !== key[i - 1]?.section ? `[${k.section}] ` : ''}${k.number}${k.answer}${k.other === undefined ? '' : `?${k.other ?? '-'}`}`).join(' ');
const key = (raspunsuri: string, capitol: string | null = null) => keyOf([{ capitol, raspunsuri }]);

describe('coloanele', () => {
  it('ca în culegerea UMF: coloana care continuă capitolul 1 nu primește titlul de sub ea', () => {
    const wrong = [{ capitol: 'Cap. 1', raspunsuri: '1D 2C 3E' }, { capitol: 'Cap. 2', raspunsuri: '4E 5D' }, { capitol: null, raspunsuri: '1C 2D' }, { capitol: null, raspunsuri: '3E 4A' }, { capitol: 'Cap. 3', raspunsuri: '1C' }];
    expect(shown(keyOf(wrong))).toBe('[Cap. 1] 1D 2C 3E 4E 5D [Cap. 2] 1C 2D 3E 4A [Cap. 3] 1C');
    wrong[2].capitol = 'Cap. 2';
    expect(shown(keyOf(wrong))).toBe('[Cap. 1] 1D 2C 3E 4E 5D [Cap. 2] 1C 2D 3E 4A [Cap. 3] 1C');
  });
  it('când numerotarea continuă de la un capitol la altul, titlul rămâne la locul lui', () => {
    expect(shown(keyOf([{ capitol: 'Cap. 1', raspunsuri: '1D 2C' }, { capitol: 'Cap. 2', raspunsuri: '3E 4A' }, { capitol: 'Cap. 3', raspunsuri: '5B' }]))).toBe('[Cap. 1] 1D 2C [Cap. 2] 3E 4A [Cap. 3] 5B');
  });
});

describe('diacriticele pierdute', () => {
  const lost = { numar: 1, intrebare: 'Alegeti afirmatia CORECTA:', variante: ['rinichiul drept sta mai jos decat cel stang', 'vezica urinara filtreaza sangele', 'uretra', 'ureterul', 'nefronul'], marcat: null, taiata: false, capitol: null };
  const page = async (texte: string[]) => { const asked: string[] = []; const { page: read } = await readInSteps()('poza', (async (request: Request) => { asked.push(typeof request.user === 'string' ? request.user : 'poza'); return { data: 'barem' in (request.schema as { properties: object }).properties ? { grile: true, barem: false } : typeof request.user === 'string' ? { texte } : { grile: [lost], maiSunt: false }, usage: { input: 1, output: 1 } }; }) as Ask); return { q: read.questions[0], asked }; };
  it('se pun la loc, dar un cuvânt schimbat pe drum nu trece', async () => {
    const { q, asked } = await page(['alegeți afirmația CORECTĂ:', '2. Rinichiul drept stă mai jos decât cel stâng', 'vezica urinară curăță sângele', 'uretra', 'ureterul', 'nefronul']);
    expect([q.stem, q.options]).toEqual(['Alegeți afirmația CORECTĂ:', ['rinichiul drept stă mai jos decât cel stâng', 'vezica urinara filtreaza sangele', 'uretra', 'ureterul', 'nefronul']]);
    expect(asked.at(-1)).toContain('1. Alegeti afirmatia CORECTA:');
  });
  it('dacă AI-ul nu le poate pune, textul rămâne cum a fost citit', async () => { expect((await page([])).q.stem).toBe(lost.intrebare); });
});

describe('grile pe o pagină cu barem', () => {
  const g = (numar: number, intrebare: string, variante = ['plămâni', 'ficat', 'splină', 'rinichi', 'inimă']) => ({ numar, intrebare, variante, marcat: null, taiata: false, capitol: null });
  const page = (first: object[], second: object[]) => readInSteps(async () => [{ imageUrl: 'mare' }])('poza', (async (request: Request) => {
    const wants = (request.schema as { properties: Record<string, object> }).properties, big = JSON.stringify(request.user).includes('mare');
    return { data: 'barem' in wants ? { grile: true, barem: true } : 'coloane' in wants ? { coloane: [{ capitol: null, raspunsuri: '1A 2B' }] } : { grile: big ? second : first, maiSunt: false }, usage: { input: 1, output: 1 } };
  }) as Ask);
  it('rămân doar cele care ies la fel de două ori', async () => {
    const real = g(1, 'Schimbul de gaze are loc în:'), invented = g(2, 'Alegeți afirmația corectă despre nervi:', ['axonul', 'dendrita', 'sinapsa', 'mielina', 'corpul celular']);
    expect((await page([real, invented], [g(1, 'Schimbul de gaze are loc in:'), g(2, 'Care hormon scade glicemia?', ['insulina', 'glucagon', 'cortizol', 'tiroxina', 'adrenalina'])])).page.questions.map((q) => q.stem)).toEqual(['Schimbul de gaze are loc în:']);
  });
});

describe('a doua citire', () => {
  it('o literă rămâne sigură doar dacă a ieșit la fel de două ori', () => {
    expect(shown(compareKeys(key('1A 2B 3C 4D'), key('1A 2E 4D')))).toBe('1A 2B?E 3C?- 4D');
    // Aceleași numere, la capitole diferite: se compară fiecare cu bucata ei.
    expect(shown(compareKeys(keyOf([{ capitol: 'Cap. 1', raspunsuri: '1A 2B' }, { capitol: 'Cap. 2', raspunsuri: '1C 2D' }]), keyOf([{ capitol: 'Cap. 1', raspunsuri: '1A 2B' }, { capitol: 'Cap. 2', raspunsuri: '1C 2A' }])))).toBe('[Cap. 1] 1A 2B [Cap. 2] 1C 2D?A');
    expect(shown(compareKeys(key('1A'), []))).toBe('1A?-');
  });
  it('merge la următoarea sursă dacă prima nu poate, iar grila ajunge la verificat cu avertisment', async () => {
    const asked: string[] = [];
    const ask: Ask = async <T>(request: Request) => {
      const url = (request.user as { image_url?: { url: string } }[]).find((p) => p.image_url)!.image_url!.url;
      asked.push(url);
      if (url === 'groq') throw new Error('limita zilei');
      return { data: ('barem' in (request.schema as { properties: object }).properties ? { grile: false, barem: true } : { coloane: [{ capitol: null, raspunsuri: url === 'mare' ? '1A 2C' : '1A 2B' }] }) as T, usage: { input: 1, output: 1 } };
    };
    const { page } = await readInSteps(async () => [{ imageUrl: 'groq' }, { imageUrl: 'mare' }])('poza', ask);
    expect([asked, shown(page.key)]).toEqual([['poza', 'poza', 'groq', 'mare'], '1A 2B?C']);
    // Când prima citire se blochează, pagina nu se pierde: rămân celelalte două.
    const stuck: Ask = async <T>(request: Request) => { const url = (request.user as { image_url?: { url: string } }[]).find((p) => p.image_url)!.image_url!.url; if (url === 'poza' && !('barem' in (request.schema as { properties: object }).properties)) throw new Error('s-a încurcat'); return ask<T>(request); };
    expect(shown((await readInSteps(async () => [{ imageUrl: 'mare' }, { imageUrl: 'alta' }])('poza', stuck)).page.key)).toBe('1A 2C?B');
    await expect(readInSteps(async () => [{ imageUrl: 'groq' }])('poza', stuck)).rejects.toThrow('limita zilei');
    const question = (number: number) => ({ number, section: null, stem: 'x', options: ['a', 'b', 'c', 'd', 'e'], marked: null, cut: false });
    expect(joinPages([{ number: 1, questions: [question(1), question(2)], key: [] }, { number: 2, ...page }]).map((d) => [d.given, d.warnings])).toEqual([['A', []], ['B', ['Litera din barem se vede greu: B sau C. Verifică în carte.']]]);
  });
});
