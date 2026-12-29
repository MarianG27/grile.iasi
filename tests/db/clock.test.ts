// Ceasul care ține lucrul pornit cu pagina închisă: când cheamă funcția, cu ce parolă și când tace.
import { beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type Database } from './open';

let db: Database;
const sent = () => db.look<{ url: string; body: unknown; headers: Record<string, string>; timeout_milliseconds: number }>('select * from net.sent');
/** Ceasul bate o dată. Întoarce câte cereri a trimis. */
const tick = async () => { const before = (await sent()).length; await db.owner('select private.tick()'); return (await sent()).length - before; };
const waiting = () => db.owner(`with d as (insert into documents (title, page_count) values ('Test', 1) returning id) insert into pages (document_id, number) select id, 1 from d`);
beforeEach(async () => { db = await openDatabase(); await db.owner(`select vault.create_secret('https://proba.supabase.co', 'adresa')`); }, 60_000);

describe('ceasul', () => {
  it('bate în fiecare minut și își curăță singur istoricul', async () => {
    expect(await db.look('select jobname, schedule, command from cron.job order by jobname')).toMatchObject([{ jobname: 'citeste-grilele', schedule: '* * * * *', command: 'select private.tick()' }, { jobname: 'curata-istoricul' }]);
  });
  it('tace când nu este nimic de făcut', async () => { expect(await tick()).toBe(0); });
  it('când așteaptă o pagină, cheamă funcția cu parola lui', async () => {
    await waiting();
    expect(await tick()).toBe(1);
    const [{ key }] = await db.look<{ key: string }>(`select decrypted_secret as key from vault.decrypted_secrets where name = 'ceas'`);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(await sent()).toEqual([{ url: 'https://proba.supabase.co/functions/v1/grile', body: { pas: 'lucreaza' }, headers: { 'Content-Type': 'application/json', 'x-ceas': key }, timeout_milliseconds: 140_000 }]);
  });
  it('nu bate la ușă în timpul unei pauze cerute de Groq, dar își revine singur', async () => {
    await waiting();
    await db.owner(`update worker set paused_until = now() + interval '1 hour' where kind = 'citire'`);
    expect(await tick()).toBe(0);
    await db.owner(`update worker set paused_until = now() - interval '1 second'`);
    expect(await tick()).toBe(1);
  });
  it('merge mai departe și la unire, și la răspunsuri', async () => {
    await waiting();
    await db.owner(`update pages set status = 'citita', result = '{"questions": [], "key": []}'`);
    expect(await tick()).toBe(1);
    await db.owner(`update documents set joined_at = now()`);
    expect(await tick()).toBe(0);
    await db.owner(`insert into questions (document_id, first_page, last_page, stem, options) select id, 1, 1, 'x', '{a,b,c,d,e}' from documents`);
    expect(await tick()).toBe(1);
    await db.owner(`update worker set paused_until = now() + interval '1 hour' where kind = 'raspunsuri'`);
    expect(await tick()).toBe(0);
  });
  it('fără adresa proiectului nu trimite nimic', async () => { await db.owner(`delete from vault.decrypted_secrets where name = 'adresa'`); await waiting(); expect(await tick()).toBe(0); });
});

describe('parola ceasului', () => {
  it('se schimbă de la o bază la alta și nu poate fi verificată din site', async () => {
    const read = async (d: Database) => (await d.look<{ key: string }>(`select decrypted_secret as key from vault.decrypted_secrets where name = 'ceas'`))[0].key;
    const key = await read(db);
    expect(await read(await openDatabase())).not.toBe(key);
    expect(await db.server('select is_clock($1) as ok, is_clock($2) as other', [key, 'a'.repeat(64)])).toEqual([{ ok: true, other: false }]);
    for (const user of [null, db.other, db.admin]) expect(await db.refused(db.as(user, 'select is_clock($1)', [key]))).toMatch(/permission denied/);
    for (const user of [db.other, db.admin]) expect(await db.refused(db.as(user, 'select private.tick()'))).toMatch(/permission denied/);
  }, 60_000);
});
