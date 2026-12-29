// Drumul întreg al unui document, pe baza de date adevărată, cu un AI simulat.
import { beforeEach, describe, expect, it } from 'vitest';
import { GroqError, type Ask, type Request } from '../../supabase/functions/_shared/groq.ts';
import { workOnce, type Tools } from '../../supabase/functions/_shared/work.ts';
import { openDatabase, type Database } from './open';

let db: Database;
/** Ce scrie pe fiecare pagină. O eroare în listă înseamnă că AI-ul pățește asta la acea încercare. */
let pages: Record<number, (object | Error)[]>;
let solving: (object | Error)[];
/** Ce răspunde al doilea model la fiecare grilă, pe rând. */
let second: string[] | Error;
let asked: Request[];
const grila = (numar: number, change: object = {}) => ({ numar, capitol: null, intrebare: `Enunțul ${numar}`, variante: ['a', 'b', 'c', 'd', 'e'], marcat: null, taiata: false, ...change });
const raspuns = (nr: number, change: object = {}) => ({ nr, capitol: 1, raspuns: 'A', sigur: true, explicatie: 'Pentru că așa este.', deCe: { A: '', B: 'nu', C: 'nu', D: 'nu', E: 'nu' }, ...change });
const ask: Ask = async <T>(request: Request) => {
  asked.push(request);
  const image = Array.isArray(request.user) ? request.user.find((p) => p.type === 'image_url')!.image_url.url : null;
  if (request.model.endsWith('-20b')) { if (second instanceof Error) throw second; return { data: { grile: second.map((raspuns, i) => ({ nr: i + 1, raspuns })) } as T, usage: { input: 1, output: 1 } }; }
  const list = image ? pages[Number(image.split('/').at(-1))] : solving;
  const next = list.length > 1 ? list.shift()! : list[0];
  if (next instanceof Error) throw next;
  return { data: next as T, usage: { input: 1, output: 1 } };
};
const order: Record<string, string[]> = { claim_questions: ['amount'], save_page: ['page', 'content', 'finished'], page_failed: ['page', 'message', 'retry_seconds', 'busy'], read_pages: ['document'], add_questions: ['document', 'drafts'], save_answers: ['answers'], questions_failed: ['ids', 'message', 'retry_seconds', 'busy'] };
const tools: Tools = {
  ask, catalog: [{ subject: 'Biologie', chapters: ['Sângele', 'Țesuturile'] }],
  imageUrl: async (document, page) => `https://poze/${document}/${page}`,
  rpc: async <T>(name: string, args: Record<string, unknown> = {}) => {
    const names = (order[name] ?? []).filter((n) => n in args);
    const rows = await db.server<Record<string, unknown>>(`select * from ${name}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')})`, names.map((n) => args[n]));
    // Ca la Supabase: o funcție care întoarce o singură valoare dă direct valorile.
    return rows.map((r) => (Object.keys(r).length === 1 && name in r ? r[name] : r)) as T[];
  },
};
const upload = async (count: number, uploaded = count) => {
  const [{ id }] = await db.as<{ id: string }>(db.admin, `insert into documents (title, page_count) values ('Test', $1) returning id`, [count]);
  await db.as(db.admin, 'insert into pages (document_id, number) select $1, n from generate_series(1, $2::int) n', [id, uploaded]);
  return id;
};
const run = async () => { const did: string[] = []; for (let d = await workOnce(tools); d && did.length < 30; d = await workOnce(tools)) { did.push(d); if (d === 'pauza') break; } return did; };
const questions = () => db.as<Record<string, unknown>>(db.admin, 'select number, first_page, last_page, stem, options, subject, chapter, answer, answer_source, warnings, status from questions order by first_page, number');
const later = () => db.owner(`update pages set busy_until = '-infinity'; update worker set paused_until = '-infinity'`);
beforeEach(async () => { db = await openDatabase(); pages = {}; solving = [{ grile: [1, 2, 3, 4, 5].map((n) => raspuns(n)) }]; second = ['A', 'A', 'A', 'A', 'A']; asked = []; }, 60_000);

describe('un document întreg', () => {
  it('două pagini cu o grilă tăiată și barem: ajung la verificat cu tot ce trebuie', async () => {
    pages = { 1: [{ grile: [grila(1), grila(2, { variante: ['a', 'b'], taiata: true })], maiSunt: false, barem: [] }], 2: [{ grile: [grila(2, { intrebare: '', variante: ['c', 'd', 'e'], taiata: true })], maiSunt: false, barem: [{ capitol: null, raspunsuri: '1A' }] }] };
    await upload(2);
    expect(await run()).toEqual(['pagina', 'pagina', 'unire', 'raspunsuri']);
    expect(await questions()).toEqual([
      { number: 1, first_page: 1, last_page: 1, stem: 'Enunțul 1', options: ['a', 'b', 'c', 'd', 'e'], subject: 'Biologie', chapter: 'Sângele', answer: 'A', answer_source: 'document', warnings: [], status: 'de_verificat' },
      { number: 2, first_page: 1, last_page: 2, stem: 'Enunțul 2', options: ['a', 'b', 'c', 'd', 'e'], subject: 'Biologie', chapter: 'Sângele', answer: 'A', answer_source: 'ai', status: 'de_verificat', warnings: ['Grila era pe două pagini. Verifică dacă s-a unit bine.', 'Nu i-am găsit răspunsul în barem.', 'Răspuns propus de AI, nu era în document. Două modele au ajuns la el.'] },
    ]);
    expect(await run()).toEqual([]);
    // Ce arată lista de documente, și numai administratorului.
    expect(await db.as(db.admin, 'select page_count, uploaded, read, failed, unsolved, to_review, approved, published, to_publish from document_progress')).toEqual([{ page_count: 2, uploaded: 2, read: 2, failed: 0, unsolved: 0, to_review: 2, approved: 0, published: 0, to_publish: 0 }]);
    expect(await db.as(db.other, 'select * from document_progress')).toEqual([]);
    expect(await db.refused(db.as(null, 'select * from document_progress'))).toMatch(/permission denied/);
  });
  it('o pagină plină se termină din mai mulți pași, chiar dacă la mijloc vine o pauză', async () => {
    pages = { 1: [{ grile: [grila(1), grila(2)], maiSunt: true, barem: [] }, new GroqError('Pauză', 35, true), { grile: [grila(3)], maiSunt: false, barem: [] }] };
    await upload(1);
    expect(await run()).toEqual(['pagina', 'pauza']);
    await later();
    expect(await run()).toEqual(['pagina', 'unire', 'raspunsuri']);
    expect((await questions()).map((q) => q.number)).toEqual([1, 2, 3]);
  });
  it('o pauză la citire nu oprește căutarea răspunsurilor', async () => {
    pages = { 1: [{ grile: [grila(1)], maiSunt: false, barem: [] }], 2: [new GroqError('Pauză', 35, true)] };
    await upload(1);
    expect([await workOnce(tools), await workOnce(tools)]).toEqual(['pagina', 'unire']);
    const [{ id }] = await db.as<{ id: string }>(db.admin, `insert into documents (title, page_count) values ('Al doilea', 2) returning id`);
    await db.as(db.admin, 'insert into pages (document_id, number) values ($1, 2)', [id]);
    expect([await workOnce(tools), await workOnce(tools)]).toEqual(['pauza', 'raspunsuri']);
  });
  it('nu unește nimic până nu sunt urcate toate paginile', async () => {
    pages = { 1: [{ grile: [grila(1)], maiSunt: false, barem: [] }] };
    await upload(2, 1);
    expect(await run()).toEqual(['pagina']);
  });
  it('când AI-ul nu este de acord cu baremul, răspunsul din document rămâne, cu avertisment', async () => {
    pages = { 1: [{ grile: [grila(1, { marcat: 'C' })], maiSunt: false, barem: [] }] };
    await upload(1); await run();
    expect(await questions()).toMatchObject([{ answer: 'C', answer_source: 'document', warnings: ['AI-ul nu este de acord cu răspunsul din document. Verifică-l.'] }]);
  });
  it('spune când cele două modele nu sunt de acord, când nu știe capitolul sau când a sărit o grilă', async () => {
    pages = { 1: [{ grile: [grila(1), grila(2), grila(3, { variante: [] })], maiSunt: false, barem: [] }] };
    solving = [{ grile: [raspuns(1, { capitol: 0 })] }];
    second = ['D', 'B'];
    await upload(1); await run();
    expect((await questions()).map((q) => [q.answer, q.status, q.warnings])).toEqual([
      ['A', 'de_verificat', ['Atenție: un model AI zice A, altul zice D. Verifică în carte.', 'Alege capitolul.']],
      [null, 'de_verificat', ['AI-ul nu a putut răspunde la această grilă.']],
      [null, 'de_verificat', ['Are 0 variante, nu cinci.']],
    ]);
  });
});

describe('a doua părere', () => {
  it('nu se cere pentru grilele cu răspuns în document și nu blochează nimic dacă nu merge', async () => {
    pages = { 1: [{ grile: [grila(1, { marcat: 'A' }), grila(2)], maiSunt: false, barem: [] }] };
    second = new GroqError('Limita zilei', 3600, true);
    await upload(1); await run();
    expect((await questions()).map((q) => q.warnings)).toEqual([[], ['Răspuns propus de un singur AI, nu era în document.']]);
    const asking = asked.filter((r) => r.model.endsWith('-20b'));
    expect([asking.length, String(asking[0].user).includes('Enunțul 1'), String(asking[0].user).includes('Enunțul 2')]).toEqual([1, false, true]);
  });
  it('titlul din document ajunge la AI, ca să aleagă capitolul după el', async () => {
    pages = { 1: [{ grile: [grila(1, { capitol: 'Cap. 14 Sângele' }), grila(2)], maiSunt: false, barem: [] }] };
    await upload(1); await run();
    expect(String(asked.find((r) => r.model.endsWith('-120b'))!.user).match(/Titlul din document: Cap. 14 Sângele/g)).toHaveLength(2);
  });
});

describe('când ceva nu merge', () => {
  it('limita zilei: se oprește, apoi continuă de unde a rămas, fără să recitească', async () => {
    pages = { 1: [{ grile: [grila(1)], maiSunt: false, barem: [] }], 2: [new GroqError('Limita zilei', 3600, true), { grile: [grila(2)], maiSunt: false, barem: [] }] };
    await upload(2);
    expect(await run()).toEqual(['pagina', 'pauza']);
    expect(await run()).toEqual([]);
    await later();
    expect(await run()).toEqual(['pagina', 'unire', 'raspunsuri']);
    expect(asked.filter((r) => Array.isArray(r.user))).toHaveLength(3);
    expect(await questions()).toHaveLength(2);
  });
  it('o pagină care nu iese de trei ori nu blochează restul, iar la recitire se adaugă doar grilele ei', async () => {
    const stuck = new GroqError('S-a încurcat', 1);
    pages = { 1: [stuck, stuck, stuck, { grile: [grila(1)], maiSunt: false, barem: [] }], 2: [{ grile: [grila(2)], maiSunt: false, barem: [] }] };
    const id = await upload(2);
    for (let i = 0; i < 8; i++) { await run(); await later(); }
    expect((await questions()).map((q) => q.number)).toEqual([2]);
    expect(await db.as(db.admin, `select number, error from pages where status = 'eroare'`)).toEqual([{ number: 1, error: 'S-a încurcat' }]);
    await db.as(db.admin, `update pages set status = 'asteapta', attempts = 0 where document_id = $1 and number = 1`, [id]);
    await db.as(db.admin, 'update documents set joined_at = null where id = $1', [id]);
    expect(await run()).toEqual(['pagina', 'unire', 'raspunsuri']);
    expect((await questions()).map((q) => q.number)).toEqual([1, 2]);
  });
  it('dacă nu iese răspunsul, grila ajunge totuși la verificat', async () => {
    pages = { 1: [{ grile: [grila(1)], maiSunt: false, barem: [] }] };
    solving = [new GroqError('S-a încurcat', 1)];
    await upload(1); await run();
    expect(await questions()).toMatchObject([{ answer: null, status: 'de_verificat', warnings: ['S-a încurcat'] }]);
    expect(asked.filter((r) => r.model.endsWith('-120b'))).toHaveLength(3);
  });
});
