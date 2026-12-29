// Coada de lucru a AI-ului: ordinea, rezervările, pauzele și reîncercările.
import { beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type Database } from './open';

let db: Database;
const server = <T = Record<string, unknown>>(query: string, values: unknown[] = []) => db.server<T>(query, values);
const claim = async () => (await server<{ id: string; number: number }>('select * from claim_page()'))[0] ?? null;
const later = (seconds: number) => db.owner(`update pages set busy_until = busy_until - make_interval(secs => ${seconds}); update worker set paused_until = paused_until - make_interval(secs => ${seconds}); update questions set busy_until = busy_until - make_interval(secs => ${seconds})`);
const failed = (id: string, seconds: number | null, busy: boolean) => server('select page_failed($1, $2, $3, $4)', [id, 'mesaj', seconds, busy]);
const document = async (pages: number, created = 'now()') => {
  const [{ id }] = await server<{ id: string }>(`insert into documents (title, page_count, created_at) values ('Test', $1, ${created}) returning id`, [pages]);
  await server('insert into pages (document_id, number) select $1, n from generate_series(1, $2::int) n', [id, pages]);
  return id;
};
beforeEach(async () => { db = await openDatabase(); }, 60_000);

describe('paginile', () => {
  it('se citesc în ordine, fiecare o singură dată, chiar dacă cer două ferestre odată', async () => {
    await document(3);
    expect([(await claim())?.number, (await claim())?.number, (await claim())?.number, await claim()]).toEqual([1, 2, 3, null]);
  });
  it('o pagină uitată la mijloc se eliberează singură', async () => {
    await document(1);
    await claim();
    expect(await claim()).toBeNull();
    await later(200);
    expect((await claim())?.number).toBe(1);
  });
  it('primul document încărcat se termină primul', async () => {
    await document(1);
    const old = await document(1, `now() - interval '1 day'`);
    expect(await claim()).toMatchObject({ document_id: old });
  });
  it('o pauză cerută de Groq oprește tot și nu se numără ca încercare', async () => {
    await document(2);
    const page = (await claim())!;
    await failed(page.id, 3600, true);
    expect(await claim()).toBeNull();
    expect(await db.as(db.admin, 'select kind, note, paused_until > now() as stops from worker where kind <> \'calculator\' order by kind')).toEqual([{ kind: 'citire', note: 'mesaj', stops: true }, { kind: 'raspunsuri', note: null, stops: false }]);
    await later(3700);
    expect(await claim()).toMatchObject({ number: 1, attempts: 0, status: 'asteapta' });
  });
  it('când AI-ul se încurcă, reîncearcă de trei ori, apoi lasă pagina cu mesaj și trece mai departe', async () => {
    await document(2);
    for (let i = 1; i <= 3; i++) { const page = (await claim())!; expect(page.number).toBe(1); await failed(page.id, 1, false); await later(5); }
    expect((await claim())?.number).toBe(2);
    expect(await server('select number, status, attempts, error from pages where number = 1')).toEqual([{ number: 1, status: 'eroare', attempts: 3, error: 'mesaj' }]);
  });
  it('o problemă fără rezolvare nu se mai reîncearcă', async () => {
    await document(1);
    await failed((await claim())!.id, null, false);
    expect(await server('select status from pages')).toEqual([{ status: 'eroare' }]);
  });
});

describe('grilele fără răspuns', () => {
  it('se iau câte cinci, dintr-un singur document', async () => {
    const first = await document(1, `now() - interval '1 day'`), second = await document(1);
    for (const [id, n] of [[first, 7], [second, 2]] as const) await server(`insert into questions (document_id, first_page, last_page, number, stem, options) select $1, 1, 1, i, 'x', '{a,b}' from generate_series(1, $2::int) i`, [id, n]);
    const take = async () => (await server<{ document_id: string; number: number }>('select * from claim_questions()')).sort((a, b) => a.number - b.number).map((q) => [q.document_id === first ? 'primul' : 'al doilea', q.number]);
    expect(await take()).toEqual([1, 2, 3, 4, 5].map((n) => ['primul', n]));
    expect(await take()).toEqual([['primul', 6], ['primul', 7]]);
    expect(await take()).toEqual([['al doilea', 1], ['al doilea', 2]]);
    expect(await take()).toEqual([]);
  });
});

it('coada nu poate fi apelată din site, nici de administrator', async () => {
  for (const call of ['select * from claim_page()', 'select * from claim_questions()', `select page_failed(gen_random_uuid(), 'x', 1, true)`]) {
    for (const user of [null, db.other, db.admin]) expect(await db.refused(db.as(user, call))).toMatch(/permission denied/);
  }
  expect(await db.refused(db.as(db.admin, 'update worker set paused_until = now()'))).toMatch(/permission denied/);
  expect(await db.as(db.other, 'select * from worker')).toEqual([]);
});
