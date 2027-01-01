// Conturile elevilor: fiecare își vede și își șterge numai datele lui. Regulile sunt probate pe un PostgreSQL adevărat, pornit în memorie.
import { beforeAll, describe, expect, it } from 'vitest';
import { openDatabase, type Database } from './open';

let db: Database, ana: string, ion: string;
const as = <T = Record<string, unknown>>(user: string | null, query: string, values: unknown[] = []) => db.as<T>(user, query, values);
const refused = (work: Promise<unknown>) => db.refused(work);
const answer = (user: string, question = 'bar-1001', what = 'B', at = '2027-01-01T10:00:00Z') => as(user, 'insert into events (question_id, at, what, correct) values ($1, $2, $3, $4) on conflict (user_id, question_id, at, what) do nothing returning user_id', [question, at, what, what === 'B']);
const exam = (user: string, change: object = {}) => { const row = { started_at: '2027-01-01T10:00:00Z', ended_at: '2027-01-01T12:00:00Z', number: 1, size: 78, correct: 61, answers: '{"bar-1001":"B"}', ...change }; return as(user, `insert into exams (${Object.keys(row).join(', ')}) values ($1, $2, $3, $4, $5, $6) returning number`, Object.values(row)); };
beforeAll(async () => {
  db = await openDatabase();
  [ana, ion] = (await db.look<{ id: string }>(`insert into auth.users (email) values ('ana@exemplu.ro'), ('ion@exemplu.ro') returning id`)).map((r) => r.id);
}, 60_000);

describe('datele unui elev', () => {
  it('le vede numai el, nici măcar administratorul', async () => {
    await answer(ana);
    await exam(ana);
    for (const table of ['events', 'exams']) {
      expect([table, (await as(ana, `select * from ${table}`)).length]).toEqual([table, 1]);
      for (const user of [ion, db.admin, db.other]) expect([table, await as(user, `select * from ${table}`)]).toEqual([table, []]);
      expect(await refused(as(null, `select * from ${table}`))).toMatch(/permission denied/);
      expect(await as(ion, `delete from ${table} returning user_id`)).toEqual([]);
    }
  });
  it('nimeni nu poate scrie în numele altcuiva, nu poate schimba un răspuns dat și nu poate falsifica data primirii', async () => {
    expect(await refused(as(ion, `insert into events (user_id, question_id, at, what) values ($1, 'bar-1001', now(), 'A')`, [ana]))).toMatch(/permission denied/);
    expect(await refused(as(ion, `insert into exams (user_id, started_at, ended_at, number, size, correct, answers) values ($1, now(), now(), 1, 78, 78, '{}')`, [ana]))).toMatch(/permission denied/);
    expect(await refused(as(ion, `insert into events (question_id, at, what, received_at) values ('bar-1001', now(), 'A', now())`))).toMatch(/permission denied/);
    expect(await refused(as(null, `insert into events (question_id, at, what) values ('bar-1001', now(), 'A')`))).toMatch(/permission denied/);
    for (const table of ['events', 'exams']) expect(await refused(as(ana, `update ${table} set correct = correct`))).toMatch(/permission denied/);
  });
  it('trimise de două ori, răspunsurile nu se dublează, iar rândurile fără sens sunt refuzate', async () => {
    expect(await answer(ion, 'bar-1002')).toEqual([{ user_id: ion }]);
    expect(await answer(ion, 'bar-1002')).toEqual([]);
    for (const [question, what, at] of [['bar-1001', 'F', 'now'], ['bar-1001', 'AB', 'now'], ["x'; drop table events", 'A', 'now'], ['', 'A', 'now'], ['bar-1001', 'A', '1969-01-01']]) expect(await refused(as(ion, 'insert into events (question_id, at, what) values ($1, $2, $3)', [question, at, what]))).toMatch(/violates check/);
    expect(await refused(as(ion, `insert into events (question_id, at, what, correct) values ('bar-1001', now(), 'reia', true)`))).toMatch(/violates check/);
    // Răspunsurile din teste și data necunoscută, din versiunile vechi ale site-ului, sunt primite.
    for (const [what, at] of [['b', '2027-01-01T11:00:00Z'], ['A', '1970-01-01T00:00:00Z']]) expect(await refused(answer(ion, 'bar-1003', what, at))).toBe('a reușit');
  });
  it('un test primit are un scor care se poate', async () => {
    for (const bad of [{ correct: 79 }, { correct: -1 }, { size: 0 }, { number: 0 }, { ended_at: '2027-01-01T09:00:00Z' }, { ended_at: '2027-01-03T09:00:00Z' }, { answers: '[]' }, { answers: JSON.stringify({ x: 'A'.repeat(20000) }) }]) expect([bad, await refused(exam(ion, bad))]).toEqual([bad, expect.stringMatching(/violates check/)]);
    expect(await refused(exam(ion))).toBe('a reușit');
    expect(await refused(exam(ion))).toMatch(/duplicate key/);
  });
  it('un elev nu ajunge la cărțile administratorului, nici la paginile lor', async () => {
    await as(db.admin, `insert into storage.objects (bucket_id, name) values ('pagini', 'd/1.jpg')`);
    expect(await as(ana, 'select name from storage.objects')).toEqual([]);
    for (const table of ['documents', 'pages', 'questions', 'shelf', 'document_progress', 'admins']) expect([table, await as(ana, `select * from ${table}`)]).toEqual([table, []]);
  });
});

describe('conturile noi', () => {
  const ask = async (provider: string | null) => (await db.auth<{ said: { error?: { http_code: number; message: string } } }>('select public.only_google($1) as said', [{ user: { email: 'x@exemplu.ro', app_metadata: provider ? { provider, providers: [provider] } : {} } }]))[0].said;
  it('se fac numai prin Google, oricum ar fi cerute', async () => {
    expect(await ask('google')).toEqual({});
    for (const other of ['email', 'phone', 'github', null]) expect([other, await ask(other)]).toEqual([other, { error: { http_code: 403, message: 'Conturile se fac numai cu Google.' } }]);
  });
  it('regula o poate chema doar serviciul de conturi', async () => {
    for (const user of [null, ana, db.admin]) expect(await refused(as(user, `select public.only_google('{}')`))).toMatch(/permission denied/);
  });
});

describe('ștergerea contului', () => {
  it('îl șterge pe al celui care cere, cu tot istoricul, și pe al nimănui altcuiva', async () => {
    expect(await refused(as(null, 'select delete_account()'))).toMatch(/permission denied/);
    expect(await refused(as(db.admin, 'select delete_account()'))).toBe('Contul de administrator nu se șterge din site.');
    await as(ana, 'select delete_account()');
    expect((await db.look<{ email: string }>('select email from auth.users order by email')).map((u) => u.email)).toEqual(['admin@exemplu.ro', 'altcineva@exemplu.ro', 'ion@exemplu.ro']);
    for (const table of ['events', 'exams']) expect([table, await db.look(`select user_id from ${table} where user_id = '${ana}'`), (await as(ion, `select * from ${table}`)).length > 0]).toEqual([table, [], true]);
  });
  it('un cont nu poate umple baza de date', async () => {
    await db.owner(`insert into events (user_id, question_id, at, what) select '${ion}', 'g-' || n, now(), 'A' from generate_series(1, 200000) n`);
    expect(await refused(answer(ion, 'bar-1050'))).toBe('Istoricul contului este plin.');
    await db.owner(`insert into exams (user_id, started_at, ended_at, number, size, correct, answers) select '${ion}', '2026-02-01Z'::timestamptz + n * interval '1 minute', '2026-02-01Z'::timestamptz + n * interval '1 minute', 1, 78, 0, '{}' from generate_series(1, 3000) n`);
    expect(await refused(exam(ion, { started_at: '2027-01-02T10:00:00Z', ended_at: '2027-01-02T10:30:00Z' }))).toBe('Istoricul contului este plin.');
  }, 60_000);
});
