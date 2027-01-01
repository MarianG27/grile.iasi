// Un Supabase în miniatură pentru teste: cererile paginilor ajung la baza de date adevărată, pornită în memorie,
// cu toate regulile ei, și la pasul de lucru adevărat. Simulate sunt doar internetul, butonul Google și răspunsurile AI-ului.
import { createHash } from 'node:crypto';
import type { Page, Route } from 'playwright-core';
import type { Ask } from '../../supabase/functions/_shared/groq.ts';
import { workOnce } from '../../supabase/functions/_shared/work.ts';
import { openDatabase, type Database } from '../db/open';
import { connectGoogle, type Person } from './google';

export const ADMIN = { email: 'admin@exemplu.ro', password: 'parola-de-proba' };
export const OTHER = { email: 'altcineva@exemplu.ro', password: 'alta-parola' };
const HOST = 'https://proba.supabase.co';
const encode = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (user: string) => `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}.semnatura`;
const RPC_ARGS: Record<string, string[]> = { claim_questions: ['amount'], save_page: ['page', 'content', 'finished'], page_failed: ['page', 'message', 'retry_seconds', 'busy'], read_pages: ['document'], add_questions: ['document', 'drafts'], save_answers: ['answers'], questions_failed: ['ids', 'message', 'retry_seconds', 'busy'] };
const OPERATORS: Record<string, string> = { eq: '=', neq: '<>', gt: '>', gte: '>=' };
const VALUES: Record<string, unknown> = { true: true, false: false };

/** Poza dintr-un formular trimis de browser. */
function unpack(raw: Buffer): Buffer {
  const header = raw.indexOf('image/jpeg');
  return header < 0 ? raw : raw.subarray(raw.indexOf('\r\n\r\n', header) + 4, raw.lastIndexOf('\r\n--'));
}

export async function fakeSupabase(ask: Ask) {
  const db: Database = await openDatabase();
  const images = new Map<string, Buffer>();
  const published: string[][] = [];
  const rpc = async <T>(name: string, args: Record<string, unknown> = {}) => {
    const names = (RPC_ARGS[name] ?? []).filter((n) => n in args);
    const rows = await db.server<Record<string, unknown>>(`select * from ${name}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')})`, names.map((n) => args[n]));
    return rows.map((r) => (Object.keys(r).length === 1 && name in r ? r[name] : r)) as T[];
  };

  /** Traduce cererile simple ale paginii în SQL, cu drepturile celui care întreabă. */
  async function rest(user: string | null, table: string, params: URLSearchParams, method: string, body: unknown, prefer: string) {
    if (table.startsWith('rpc/')) { const args = Object.entries((body ?? {}) as object); const [row] = await db.as<{ out: unknown }>(user, `select ${table.slice(4)}(${args.map(([k], i) => `${k} => $${i + 1}`).join(', ')}) as out`, args.map(([, v]) => v)); return row.out; }
    const values: unknown[] = [];
    const add = (v: unknown) => `$${values.push(v)}`;
    const where = [...params].filter(([k]) => !['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)).map(([k, v]) => { const [, op, value] = /^(\w+)\.(.*)$/s.exec(v)!; return op === 'is' ? `${k} is null` : `${k} ${OPERATORS[op]} ${add(VALUES[value] ?? value)}`; });
    const filter = where.length ? ` where ${where.join(' and ')}` : '';
    const columns = params.get('select') ?? '*';
    const rows = (Array.isArray(body) ? body : [body]) as Record<string, unknown>[];
    let query: string;
    if (method === 'GET') {
      const order = params.get('order')?.split(',').map((o) => { const [name, ...rest_] = o.split('.'); return `${name} ${rest_.includes('desc') ? 'desc' : 'asc'}${rest_.includes('nullslast') ? ' nulls last' : ''}`; }).join(', ');
      query = `select ${columns} from ${table}${filter}${order ? ` order by ${order}` : ''}${/* Ca la Supabase: cel mult 1.000 de rânduri odată, orice ai cere. */ ` limit ${Math.min(1000, Number(params.get('limit') ?? 1000))} offset ${Number(params.get('offset') ?? 0)}`}`;
    } else if (method === 'POST') {
      const names = Object.keys(rows[0]), conflict = params.get('on_conflict');
      query = `insert into ${table} (${names.join(', ')}) values ${rows.map((r) => `(${names.map((n) => add(r[n])).join(', ')})`).join(', ')}${conflict ? ` on conflict (${conflict}) do nothing` : ''}${/* Fără drept de citire pe un rând, nici Supabase nu îl trimite înapoi. */ prefer.includes('return=representation') ? ` returning ${columns}` : ''}`;
    } else if (method === 'PATCH') {
      const sets = Object.entries(rows[0]).map(([k, v]) => `${k} = ${add(v)}`);
      query = `update ${table} set ${sets.join(', ')}${filter} returning ${columns}`;
    } else query = `delete from ${table}${filter} returning ${columns}`;
    return db.as(user, query, values);
  }

  /** Cine apasă butonul Google. Testul îl schimbă după nevoie. */
  const google = { person: { email: 'ana@exemplu.ro', name: 'Ana Pop' } as Person };
  const session = (id: string, email: string, about: object = {}) => ({ access_token: token(id), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r', user: { id, aud: 'authenticated', email, user_metadata: about } });
  const failure = (code: string) => ({ code, error_code: code, msg: 'mesaj în engleză' });
  async function auth(path: string, grant: string | null, body: Record<string, string> | null): Promise<[number, unknown?]> {
    if (path === 'token' && grant === 'password') {
      const id = body?.email === ADMIN.email && body.password === ADMIN.password ? db.admin : body?.email === OTHER.email && body.password === OTHER.password ? db.other : null;
      return id ? [200, session(id, body!.email)] : [400, failure('invalid_credentials')];
    }
    if (path === 'token' && grant === 'id_token') {
      const { email, name, picture, nonce } = JSON.parse(Buffer.from(body!.id_token.split('.')[1], 'base64').toString()) as NonNullable<Person> & { nonce: string };
      // Ca la Supabase: dovada este bună numai cu același cuvânt, iar regula pentru conturile noi se întreabă întâi.
      if (body!.provider !== 'google' || createHash('sha256').update(body!.nonce).digest('hex') !== nonce) return [400, failure('bad_jwt')];
      const find = async () => (await db.look<{ id: string }>(`select id from auth.users where email = '${email}'`))[0]?.id;
      if (!await find()) {
        const [{ said }] = await db.auth<{ said: { error?: object } }>('select public.only_google($1) as said', [{ user: { email, app_metadata: { provider: 'google' } } }]);
        if (said.error) return [403, failure('hook_rejected')];
        await db.owner(`insert into auth.users (email) values ('${email}')`);
      }
      return [200, session((await find())!, email, { full_name: name, ...(picture && { avatar_url: picture }) })];
    }
    return [204];
  }

  const handle = async (route: Route) => {
    const request = route.request(), url = new URL(request.url()), method = request.method(), path = url.pathname;
    const reply = (status: number, body?: unknown) => route.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
    if (method === 'OPTIONS') return reply(204);
    const headers = await request.allHeaders();
    const bearer = /^Bearer [^.]+\.([^.]+)\./.exec(headers.authorization ?? '')?.[1];
    const user = bearer ? JSON.parse(Buffer.from(bearer, 'base64url').toString()).sub as string : null;
    const json = () => { try { return request.postDataJSON() as Record<string, unknown>; } catch { return null; } };
    if (path.startsWith('/auth/v1/')) return reply(...await auth(path.slice(9), url.searchParams.get('grant_type'), json() as Record<string, string> | null));
    if (path.startsWith('/rest/v1/')) {
      try {
        const rows = await rest(user, path.slice(9), url.searchParams, method, json(), headers.prefer ?? ''), single = /pgrst\.object/.test(headers.accept ?? '');
        return reply(method === 'POST' ? 201 : 200, (single ? (rows as unknown[])[0] : rows) ?? null);
      } catch (e) { const error = e as Error & { code?: string }; return reply(error.code === '42501' ? 403 : 400, { code: error.code, message: error.message, details: null, hint: null }); }
    }
    if (path === '/functions/v1/grile') {
      if (user !== db.admin) return reply(403, {});
      if (json()?.pas === 'publica') {
        const ready = await rpc<{ id: string }>('publishable');
        await db.server('select mark_published($1)', [Object.fromEntries(ready.map((q, i) => [q.id, `bio-${String(i + 5).padStart(3, '0')}`]))]);
        published.push(ready.map((q) => q.id));
        return reply(200, { count: ready.length });
      }
      const { CATALOG } = await import('../../supabase/functions/_shared/catalog.ts');
      return reply(200, { did: await workOnce({ rpc, ask, imageUrl: async (document, page) => `${HOST}/poza/${document}/${page}`, catalog: CATALOG.map((s) => ({ subject: s.name, chapters: s.chapters })) }) });
    }
    const file = /^\/storage\/v1\/object\/(?:sign\/)?pagini\/(.+)$/.exec(path)?.[1];
    if (user !== db.admin && !url.searchParams.has('token')) return reply(403, { message: 'nu' });
    if (file && path.includes('/sign/')) {
      if (method === 'POST') return reply(200, { signedURL: `/object/sign/pagini/${file}?token=t` });
      return images.has(file) ? route.fulfill({ status: 200, contentType: 'image/jpeg', body: images.get(file)! }) : reply(404, {});
    }
    if (file) { images.set(file, unpack(request.postDataBuffer()!)); return reply(200, { Key: file, Id: file }); }
    if (method === 'DELETE') { for (const p of (json()?.prefixes ?? []) as string[]) images.delete(p); return reply(200, []); }
    return reply(404, { message: `Neprevăzut: ${method} ${path}` });
  };
  /** Leagă o pagină de server și de Google. */
  const connect = async (page: Page) => { await page.route(`${HOST}/**`, handle); await connectGoogle(page, () => google.person); };
  return { db, images, published, google, connect, handle, host: `${HOST}/**` };
}
