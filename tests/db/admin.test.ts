// Regulile din baza de date a administrării, probate pe un PostgreSQL adevărat, pornit în memorie.
import { beforeAll, describe, expect, it } from 'vitest';
import { openDatabase, type Database } from './open';

let db: Database;
let admin: string;
let other: string;
const as = <T = Record<string, unknown>>(user: string | null, query: string, values: unknown[] = []) => db.as<T>(user, query, values);
const refused = (work: Promise<unknown>) => db.refused(work);
const why = { B: 'Nu este.', C: 'Nu este.', D: 'Nu este.', E: 'Nu este.' };
const addDocument = async (rights: string) => (await as<{ id: string }>(admin, `insert into documents (title, rights, page_count) values ('Test', $1, 3) returning id`, [rights]))[0].id;
const addQuestion = async (document: string, change: Record<string, unknown> = {}) => {
  const q = { stem: 'Nefronul este în:', options: ['rinichi', 'ficat', 'plămân', 'splină', 'pancreas'], subject: 'biologie', chapter: 'sistemul-urinar', answer: 'A', explanation: 'Fiecare rinichi are aproximativ un milion de nefroni, care filtrează sângele.', why, ...change };
  return (await as<{ id: string }>(admin, `insert into questions (document_id, first_page, last_page, stem, options, subject, chapter, answer, explanation, why, status) values ($1, 1, 1, $2, $3, $4, $5, $6, $7, $8, 'de_verificat') returning id`, [document, q.stem, q.options, q.subject, q.chapter, q.answer, q.explanation, q.why]))[0].id;
};
const approve = (id: string) => as(admin, `update questions set status = 'aprobata' where id = $1`, [id]);

beforeAll(async () => { db = await openDatabase(); ({ admin, other } = db); }, 60_000);

describe('cine are acces', () => {
  it('vizitatorii și conturile obișnuite nu văd și nu schimbă nimic', async () => {
    const document = await addDocument('propriu');
    await addQuestion(document);
    for (const table of ['documents', 'pages', 'questions', 'admins']) {
      expect(await refused(as(null, `select * from ${table}`))).toMatch(/permission denied/);
      expect([table, await as(other, `select * from ${table}`)]).toEqual([table, []]);
    }
    expect(await refused(as(other, `insert into documents (title, page_count) values ('x', 1)`))).toMatch(/row-level security/);
    expect(await as(other, `update questions set stem = 'schimbat' returning id`)).toEqual([]);
    expect(await as(other, `delete from documents returning id`)).toEqual([]);
    expect((await as(admin, 'select id from questions')).length).toBeGreaterThan(0);
  });
  it('primul cont făcut în panoul Supabase este administrator; după ce își șterge contul, următorul îi ia locul', async () => {
    const fresh = await openDatabase(), who = async () => (await fresh.look<{ email: string }>('select email from admins join auth.users on id = user_id')).map((r) => r.email);
    expect(await who()).toEqual(['admin@exemplu.ro']);
    await fresh.owner(`insert into documents (title, page_count) values ('Rămâne', 1); delete from auth.users where email = 'admin@exemplu.ro'`);
    expect(await who()).toEqual([]);
    await fresh.owner(`insert into auth.users (email) values ('nou@exemplu.ro'), ('dupa@exemplu.ro')`);
    expect([await who(), await fresh.look('select title from documents')]).toEqual([['nou@exemplu.ro'], [{ title: 'Rămâne' }]]);
  }, 60_000);
  it('nimeni nu se poate face singur administrator', async () => {
    for (const user of [other, admin]) expect(await refused(as(user, 'insert into admins values ($1)', [other]))).toMatch(/permission denied/);
    expect(await as(admin, 'select user_id from admins')).toEqual([{ user_id: admin }]);
  });
  it('pozele paginilor sunt private', async () => {
    await as(admin, `insert into storage.objects (bucket_id, name) values ('pagini', 'd/1.jpg')`);
    expect(await as(null, 'select * from storage.objects')).toEqual([]);
    expect(await as(other, 'select * from storage.objects')).toEqual([]);
    expect(await refused(as(other, `insert into storage.objects (bucket_id, name) values ('pagini', 'x.jpg')`))).toMatch(/row-level security/);
    expect(await as(admin, 'select name from storage.objects')).toEqual([{ name: 'd/1.jpg' }]);
    expect((await db.owner('select public from storage.buckets'))[0].rows).toEqual([{ public: false }]);
  });
});

describe('aprobarea', () => {
  it('cere o grilă întreagă și spune ce lipsește', async () => {
    const document = await addDocument('propriu');
    const cases: [Record<string, unknown>, RegExp][] = [
      [{ answer: null }, /răspuns corect/], [{ options: ['a', 'b', 'c', 'd'] }, /cinci variante/], [{ options: ['a', 'b', ' ', 'd', 'e'] }, /goală/],
      [{ chapter: null }, /capitolul/], [{ explanation: 'Pentru că da.' }, /explicația/], [{ why: { ...why, D: ' ' } }, /De ce nu/],
    ];
    for (const [change, message] of cases) expect(await refused(approve(await addQuestion(document, change)))).toMatch(message);
    expect(await refused(approve(await addQuestion(document)))).toBe('a reușit');
    // Varianta corectă nu are nevoie de „De ce nu”, oricare ar fi ea.
    expect(await refused(approve(await addQuestion(document, { answer: 'E', why: { A: 'Nu.', B: 'Nu.', C: 'Nu.', D: 'Nu.' } })))).toBe('a reușit');
  });
});

describe('o carte doar pentru mine', () => {
  it('grilele ei se aprobă fără explicație, dar tot cu răspuns și capitol; dacă devine publicabilă, se întorc la verificat', async () => {
    const own = await addDocument('privat'), bare = await addQuestion(own, { explanation: '', why: {} }), whole = await addQuestion(own), open = await addQuestion(own, { explanation: '', why: {}, chapter: null });
    await approve(bare); await approve(whole);
    expect(await refused(approve(open))).toBe('Alege materia și capitolul.');
    await as(admin, `update documents set rights = 'acord' where id = $1`, [own]);
    const now = async (id: string) => (await as<{ status: string; warnings: string[] }>(admin, 'select status, warnings from questions where id = $1', [id]))[0];
    expect([await now(bare), (await now(whole)).status]).toEqual([{ status: 'de_verificat', warnings: ['Pentru site îi trebuie explicație și „De ce nu” la fiecare variantă greșită.'] }, 'aprobata']);
    expect(await refused(approve(bare))).toMatch(/Lipsește explicația/);
  });
});

describe('publicarea', () => {
  const publish = (codes: Record<string, string>) => db.server('select mark_published($1)', [codes]);
  const waiting = async (document: string) => (await as<{ to_publish: number; published: number }>(admin, 'select to_publish, published from document_progress where id = $1', [document]))[0];
  it('grilele din cărți cu drepturi rezervate nu se pot publica, orice ar face pagina', async () => {
    const [document] = await as<{ id: string; rights: string }>(admin, `insert into documents (title, page_count) values ('Culegere', 1) returning id, rights`);
    expect(document.rights).toBe('privat');
    const id = await addQuestion(document.id);
    await approve(id);
    expect(await waiting(document.id)).toEqual({ to_publish: 0, published: 0 });
    expect((await db.server<{ id: string }>('select id from publishable()')).map((q) => q.id)).not.toContain(id);
    expect(await refused(publish({ [id]: 'bio-900' }))).toMatch(/doar pentru tine/);
    expect(await refused(as(admin, `update questions set public_id = 'bio-900', on_site = true where id = $1`, [id]))).toMatch(/doar pentru tine/);
  });
  it('se publică numai grile aprobate, iar documentul nu mai poate deveni privat', async () => {
    const document = await addDocument('acord');
    const [first, second] = [await addQuestion(document), await addQuestion(document)];
    expect(await refused(publish({ [first]: 'bio-901' }))).toMatch(/doar grile aprobate/);
    await approve(first); await approve(second);
    expect(await waiting(document)).toEqual({ to_publish: 2, published: 0 });
    await publish({ [first]: 'bio-901', [second]: 'bio-902' });
    expect(await waiting(document)).toEqual({ to_publish: 0, published: 2 });
    expect(await refused(as(admin, `update documents set rights = 'privat' where id = $1`, [document]))).toMatch(/Retrage întâi/);
    expect(await refused(as(admin, `update questions set public_id = 'bio-901' where id = $1`, [second]))).toMatch(/unique/);
  });
  it('o corectură sau o retragere așteaptă următoarea publicare, iar codul rămâne al grilei', async () => {
    const document = await addDocument('propriu');
    const [kept, gone] = [await addQuestion(document), await addQuestion(document)];
    await approve(kept); await approve(gone);
    await publish({ [kept]: 'bio-911', [gone]: 'bio-912' });
    await as(admin, `update questions set stem = 'Corectat:' where id = $1`, [kept]);
    await as(admin, `update questions set status = 'respinsa' where id = $1`, [gone]);
    expect(await waiting(document)).toEqual({ to_publish: 2, published: 2 });
    const ready = (await db.server<{ id: string }>('select id from publishable()')).map((q) => q.id);
    expect([ready.includes(kept), ready.includes(gone)]).toEqual([true, false]);
    await publish({ [kept]: 'bio-911' });
    expect(await waiting(document)).toEqual({ to_publish: 0, published: 1 });
    expect((await db.server<{ used_codes: string }>('select * from used_codes()')).map((r) => r.used_codes)).toEqual(expect.arrayContaining(['bio-911', 'bio-912']));
  });
  it('nici administratorul nu poate chema direct publicarea din site', async () => {
    for (const call of ['select * from publishable()', 'select * from used_codes()', `select mark_published('{}')`]) expect(await refused(as(admin, call))).toMatch(/permission denied/);
  });
});

it('ștergerea unui document îi șterge paginile și grilele', async () => {
  const document = await addDocument('propriu');
  await as(admin, 'insert into pages (document_id, number) values ($1, 1)', [document]);
  await addQuestion(document);
  await as(admin, 'delete from documents where id = $1', [document]);
  expect(await as(admin, 'select id from pages where document_id = $1 union all select id from questions where document_id = $1', [document])).toEqual([]);
});
