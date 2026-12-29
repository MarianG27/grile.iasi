// Verifică legătura cu AI-ul fără internet: răspunsurile lui Groq sunt scrise aici.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { groq, GroqError, type Ask, type Request } from '../supabase/functions/_shared/groq.ts';
import { readInSteps, readPage } from '../supabase/functions/_shared/read.ts';
import { solveQuestions } from '../supabase/functions/_shared/solve.ts';

const KEY = 'cheie-de-proba';
const answer = (status: number, body: unknown, headers: Record<string, string> = {}) => vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers }));
const reply = (content: string, finish = 'stop') => answer(200, { choices: [{ message: { content }, finish_reason: finish }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
const request: Request = { model: 'm', system: 's', user: 'u', schema: { type: 'object' }, effort: 'none', maxTokens: 100 };
const problem = async (fetcher: ReturnType<typeof answer>) => {
  vi.stubGlobal('fetch', fetcher);
  const error = await groq(KEY)(request).then(() => null, (e: unknown) => e);
  expect(error).toBeInstanceOf(GroqError);
  expect((error as GroqError).message).not.toContain(KEY);
  return error as GroqError;
};
/** Un AI care răspunde mereu la fel și ține minte ce a fost întrebat. */
const fake = (data: unknown) => { const asked: Request[] = []; const ask: Ask = async <T>(r: Request) => { asked.push(r); return { data: data as T, usage: { input: 1, output: 1 } }; }; return { ask, asked }; };
afterEach(() => { vi.unstubAllGlobals(); });

const grila = (g: object) => ({ numar: null, capitol: null, intrebare: 'E?', variante: ['unu', 'doi'], marcat: null, taiata: false, ...g });
describe('cererea către Groq', () => {
  it('trimite cheia doar în antet și cere un răspuns cu formă strictă', async () => {
    const fetcher = reply('{"a":1}');
    vi.stubGlobal('fetch', fetcher);
    expect(await groq(KEY)(request)).toEqual({ data: { a: 1 }, usage: { input: 10, output: 5 } });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${KEY}`);
    expect(String(init.body)).not.toContain(KEY);
    expect(JSON.parse(String(init.body))).toMatchObject({ model: 'm', reasoning_effort: 'none', max_completion_tokens: 100, response_format: { type: 'json_schema', json_schema: { strict: true } } });
  });
  it('spune pe înțeles ce s-a întâmplat și când merită reîncercat', async () => {
    expect(await problem(answer(401, {}))).toMatchObject({ message: expect.stringContaining('Cheia Groq'), retryIn: null });
    expect(await problem(answer(413, {}))).toMatchObject({ retryIn: null });
    expect(await problem(answer(400, { error: { code: 'json_validate_failed', message: 'Generated JSON does not match' } }))).toMatchObject({ retryIn: 1, busy: false });
    expect(await problem(answer(400, { error: { message: "Parsing failed. See 'failed_generation' for more details." } }))).toMatchObject({ retryIn: 1, busy: false });
    expect(await problem(answer(400, { error: { message: 'unknown field' } }))).toMatchObject({ retryIn: null, detail: 'unknown field' });
    expect(await problem(answer(429, { error: { message: 'Rate limit reached on tokens per minute (TPM)' } }, { 'retry-after': '7.2' }))).toMatchObject({ retryIn: 8, busy: true });
    expect(await problem(answer(429, { error: { message: 'Rate limit reached on tokens per day (TPD)' } }, { 'retry-after': '5400' }))).toMatchObject({ message: expect.stringContaining('ziua de azi'), retryIn: 5400, busy: true });
    expect(await problem(answer(503, 'oprit'))).toMatchObject({ retryIn: 30, busy: true });
    // Când se încurcă AI-ul, reîncercarea este imediată și se numără.
    expect(await problem(reply('{"a":', 'length'))).toMatchObject({ retryIn: 1, busy: false });
    expect(await problem(reply('nu este json'))).toMatchObject({ retryIn: 1, busy: false });
    expect(await problem(vi.fn(async () => { throw new TypeError('fetch failed'); }))).toMatchObject({ message: expect.stringContaining('internetul') });
  });
});

describe('citirea unei pagini', () => {
  const read = async (...grile: object[]) => (await readPage('poza', fake({ grile, maiSunt: false, barem: [] }).ask)).page.questions;
  it('trimite poza și curăță numerele, literele, spațiile și diacriticele vechi', async () => {
    const { ask, asked } = fake({ grile: [grila({ numar: 12, intrebare: '12.  Ţesutul  muscular\n este:', variante: ['A. striat', 'B) neted', 'c. moţ'], marcat: 'B' })], maiSunt: false, barem: [{ capitol: ' Testul  1 ', raspunsuri: '3C, 4. a; 15) E 16F' }] });
    const { page, more } = await readPage('https://exemplu/poza.jpg', ask);
    expect([more, asked[0].maxTokens]).toEqual([false, 1000]);
    expect(asked[0].user).toContainEqual({ type: 'image_url', image_url: { url: 'https://exemplu/poza.jpg' } });
    expect(page.questions).toEqual([{ number: 12, section: null, stem: 'Țesutul muscular este:', options: ['striat', 'neted', 'moț'], marked: 'B', cut: false }]);
    expect(page.key).toEqual([[3, 'C'], [4, 'A'], [15, 'E']].map(([number, answer]) => ({ number, section: 'Testul 1', answer })));
  });
  it('nu strică un text care doar seamănă cu o numerotare', async () => {
    const [a, b] = await read(grila({ numar: 2, intrebare: '2.4 g de NaOH conțin:', variante: ['0,06 mol', 'C. elegans', 'alta'] }), grila({ intrebare: '12. fără număr citit' }));
    expect([a.stem, a.options]).toEqual(['2.4 g de NaOH conțin:', ['0,06 mol', 'C. elegans', 'alta']]);
    expect(b.stem).toBe('12. fără număr citit');
  });
  it('o pagină plină se citește pe bucăți: continuă după ultima grilă și nu repetă nimic', async () => {
    const part = (n: number, maiSunt: boolean) => ({ grile: [n, n + 1].map((i) => grila({ numar: i, intrebare: `Enunțul ${i}` })), maiSunt, barem: n === 1 ? [{ capitol: null, raspunsuri: '1A' }] : [] });
    const first = await readPage('poza', fake(part(1, true)).ask);
    const { ask, asked } = fake(part(2, false));
    const second = await readPage('poza', ask, first.page);
    expect(JSON.stringify(asked[0].user)).toContain('după grila „Enunțul 2”');
    expect([first.more, second.more, second.page.questions.map((q) => q.number), second.page.key.length]).toEqual([true, false, [1, 2, 3], 1]);
    // Recitită cu alte semne sau fără număr, tot aceeași grilă este.
    const again = { grile: [grila({ numar: 3, intrebare: 'Altfel scris' }), grila({ intrebare: 'Enuntul  2.' })], maiSunt: true, barem: [] };
    expect((await readPage('poza', fake(again).ask, second.page)).page.questions).toHaveLength(3);
    // După o grilă tăiată la marginea de jos nu mai poate urma nimic pe pagină.
    expect((await readPage('poza', fake({ grile: [grila({ numar: 1 }), grila({ numar: 2, taiata: true })], maiSunt: true, barem: [] }).ask)).more).toBe(false);
    // Dacă AI-ul zice că mai sunt, dar nu aduce nimic nou, ne oprim.
    expect((await readPage('poza', fake(part(2, true)).ask, second.page)).more).toBe(false);
  });
  it('când răspunsul nu a încăput, cere mai puține grile', async () => {
    const texts = await Promise.all([0, 1, 2, 5].map(async (attempts) => { const { ask, asked } = fake({ grile: [], maiSunt: false, barem: [] }); await readPage('poza', ask, undefined, attempts); return JSON.stringify(asked[0].user); }));
    expect(texts.map((t) => /primele 4|primele 2|prima grilă/.exec(t)?.[0])).toEqual(['primele 4', 'primele 2', 'prima grilă', 'prima grilă']);
  });
  it('păstrează grilele tăiate și sare peste cele goale', async () => {
    expect(await read(grila({ taiata: true, intrebare: '' }), grila({ intrebare: ' ', variante: ['', ' '] }))).toEqual([{ number: null, section: null, stem: '', options: ['unu', 'doi'], marked: null, cut: true }]);
  });
});

describe('citirea în pași, pe calculator', () => {
  const steps = (...answers: object[]) => { const asked: Request[] = []; return { asked, ask: (async <T>(request: Request) => { asked.push(request); return { data: answers[asked.length - 1] as T, usage: { input: 10, output: 1 } }; }) as Ask }; };
  it('pe o copertă sau o pagină goală nu mai întreabă nimic, deci nu are ce inventa', async () => {
    const { ask, asked } = steps({ grile: false, barem: false });
    expect(await readInSteps()('poza', ask)).toEqual({ page: { questions: [], key: [] }, more: false, usage: { input: 10, output: 1 } });
    expect(asked).toHaveLength(1);
  });
  it('un barem pe coloane: o coloană fără titlu rămâne fără titlu, iar grilele nu se mai cer', async () => {
    const { ask, asked } = steps({ grile: false, barem: true }, { coloane: [{ capitol: null, raspunsuri: '7C 8E' }, { capitol: 'Cap. 4 Ţesuturile', raspunsuri: '1C 2D' }] });
    const { page } = await readInSteps()('poza', ask);
    expect(page).toEqual({ questions: [], key: [{ number: 7, section: null, answer: 'C' }, { number: 8, section: null, answer: 'E' }, { number: 1, section: 'Cap. 4 Țesuturile', answer: 'C' }, { number: 2, section: 'Cap. 4 Țesuturile', answer: 'D' }] });
    expect(asked).toHaveLength(2);
  });
  it('grilele se cer toate odată, iar dacă s-a încurcat, câte puține', async () => {
    const once = steps({ grile: true, barem: false }, { grile: [grila({ numar: 1 }), grila({ numar: 2, intrebare: 'Alta' })], maiSunt: true });
    expect((await readInSteps()('poza', once.ask)).page.questions).toHaveLength(2);
    expect([once.asked.length, JSON.stringify(once.asked[1].user)]).toEqual([2, expect.stringContaining('Transcrie toate grilele')]);
    const again = steps({ grile: true, barem: false }, { grile: [grila({ numar: 1 })], maiSunt: true }, { grile: [grila({ numar: 2, intrebare: 'Alta' })], maiSunt: false });
    expect((await readInSteps()('poza', again.ask, undefined, 1)).page.questions.map((q) => q.number)).toEqual([1, 2]);
    expect(again.asked.slice(1).map((r) => /primele 4|următoarele 4/.exec(JSON.stringify(r.user))?.[0])).toEqual(['primele 4', 'următoarele 4']);
  });
});

describe('răspunsul și capitolul', () => {
  const catalog = [{ subject: 'Biologie', chapters: ['Sângele', 'Sistemul urinar'] }];
  const why = { A: '', B: 'nu filtrează', C: 'Este glandă.', D: '', E: '' };
  const out = (g: object) => ({ grile: [{ nr: 1, capitol: 2, raspuns: 'A', sigur: true, explicatie: 'Filtrează sângele', deCe: why, ...g }] });
  const solve = async (g: object, given: 'A' | 'B' | null = null) => (await solveQuestions([{ stem: 'Nefronul este în:', options: ['rinichi', 'ficat', 'pancreas'], given }], catalog, fake(out(g)).ask)).solved[0];
  it('propune răspunsul și scrie explicații întregi', async () => {
    expect(await solve({})).toEqual({ subject: 'Biologie', chapter: 'Sistemul urinar', answer: 'A', sure: true, explanation: 'Filtrează sângele.', why: { B: 'nu filtrează.', C: 'Este glandă.' } });
  });
  it('baremul din document câștigă mereu, iar o nepotrivire cere atenție', async () => {
    expect(await solve({}, 'A')).toMatchObject({ answer: 'A', sure: true });
    expect(await solve({}, 'B')).toEqual({ subject: 'Biologie', chapter: 'Sistemul urinar', answer: 'B', sure: false, explanation: '', why: {} });
  });
  it('nu inventează: capitol necunoscut, variantă care nu există sau grilă sărită', async () => {
    for (const capitol of [0, 3, -1]) expect(await solve({ capitol })).toMatchObject({ subject: null, chapter: null });
    expect(await solve({ raspuns: 'E' })).toBeNull();
    expect(await solve({ nr: 7 })).toBeNull();
  });
  it('AI-ul poate alege doar capitole din listă', async () => {
    const { ask, asked } = fake(out({}));
    await solveQuestions([{ stem: 'x', options: ['a', 'b'], given: 'B' }], catalog, ask);
    expect(asked[0].user).toContain('Capitole:\n1. Biologie: Sângele\n2. Biologie: Sistemul urinar\n\nGrila 1: x');
    expect(asked[0].user).toContain('Barem: B');
    await solveQuestions([{ stem: 'x', options: ['a', 'b'], given: null, section: 'Cap. 14 Sângele' }], catalog, ask);
    expect(asked[1].user).toContain('Titlul din document: Cap. 14 Sângele');
    expect(asked[1].user).not.toContain('Barem:');
  });
});
