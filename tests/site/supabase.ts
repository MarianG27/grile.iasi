// Un Supabase în miniatură pentru teste: cererile paginii de administrare ajung la baza de date adevărată, pornită în memorie,
// cu toate regulile ei, și la pasul de lucru adevărat. Simulate sunt doar internetul și răspunsurile AI-ului.
import type { Route } from 'playwright-core';
import type { Ask } from '../../supabase/functions/_shared/groq.ts';
import { workOnce } from '../../supabase/functions/_shared/work.ts';
import { openDatabase, type Database } from '../db/open';

export const ADMIN = { email: 'admin@exemplu.ro', password: 'parola-de-proba' };
export const OTHER = { email: 'altcineva@exemplu.ro', password: 'alta-parola' };
const HOST = 'https://proba.supabase.co';
const encode = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (user: string) => `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}.semnatura`;
const RPC_ARGS: Record<string, string[]> = { claim_questions: ['amount'], save_page: ['page', 'content', 'finished'], page_failed: ['page', 'message', 'retry_seconds', 'busy'], read_pages: ['document'], add_questions: ['document', 'drafts'], save_answers: ['answers'], questions_failed: ['ids', 'message', 'retry_seconds', 'busy'] };
const OPERATORS: Record<string, string> = { eq: '=', neq: '<>', gt: '>' };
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
  async function rest(user: string | null, table: string, params: URLSearchParams, method: string, body: unknown, single: boolean) {
    const values: unknown[] = [];
    const add = (v: unknown) => `$${values.push(v)}`;
    const where = [...params].filter(([k]) => !['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)).map(([k, v]) => { const [, op, value] = /^(\w+)\.(.*)$/s.exec(v)!; return op === 'is' ? `${k} is null` : `${k} ${OPERATORS[op]} ${add(VALUES[value] ?? value)}`; });
    const filter = where.length ? ` where ${where.join(' and ')}` : '';
    const columns = params.get('select') ?? '*';
    const row = (Array.isArray(body) ? body[0] : body) as Record<string, unknown> | null;
    let query: string;
    if (method === 'GET') {
      const order = params.get('order')?.split(',').map((o) => { const [name, ...rest_] = o.split('.'); return `${name} ${rest_.includes('desc') ? 'desc' : 'asc'}${rest_.includes('nullslast') ? ' nulls last' : ''}`; }).join(', ');
      query = `select ${columns} from ${table}${filter}${order ? ` order by ${order}` : ''}${/* Ca la Supabase: cel mult 1.000 de rânduri odată, orice ai cere. */ ` limit ${Math.min(1000, Number(params.get('limit') ?? 1000))} offset ${Number(params.get('offset') ?? 0)}`}`;
    } else if (method === 'POST') {
      const names = Object.keys(row!);
      query = `insert into ${table} (${names.join(', ')}) values (${names.map((n) => add(row![n])).join(', ')})${params.get('on_conflict') ? ` on conflict (${params.get('on_conflict')}) do nothing` : ''} returning ${columns}`;
    } else if (method === 'PATCH') {
      const sets = Object.entries(row!).map(([k, v]) => `${k} = ${add(v)}`);
      query = `update ${table} set ${sets.join(', ')}${filter} returning ${columns}`;
    } else query = `delete from ${table}${filter} returning ${columns}`;
    const rows = await db.as(user, query, values);
    return single ? rows[0] : rows;
  }

  const handle = async (route: Route) => {
    const request = route.request(), url = new URL(request.url()), method = request.method(), path = url.pathname;
    const reply = (status: number, body?: unknown) => route.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
    if (method === 'OPTIONS') return reply(204);
    const headers = await request.allHeaders();
    const bearer = /^Bearer [^.]+\.([^.]+)\./.exec(headers.authorization ?? '')?.[1];
    const user = bearer ? JSON.parse(Buffer.from(bearer, 'base64url').toString()).sub as string : null;
    const json = () => { try { return request.postDataJSON() as Record<string, unknown>; } catch { return null; } };
    if (path === '/auth/v1/token') {
      const given = json() as { email: string; password: string };
      const id = [[ADMIN, db.admin], [OTHER, db.other]].find(([a]) => (a as typeof ADMIN).email === given.email && (a as typeof ADMIN).password === given.password)?.[1] as string | undefined;
      return id ? reply(200, { access_token: token(id), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r', user: { id, aud: 'authenticated', email: given.email } }) : reply(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    }
    if (path.startsWith('/auth/')) return reply(204);
    if (path.startsWith('/rest/v1/')) {
      try {
        const out = await rest(user, path.slice(9), url.searchParams, method, json(), /pgrst\.object/.test(headers.accept ?? ''));
        return reply(method === 'POST' ? 201 : 200, out ?? null);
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
  return { db, images, published, handle, host: `${HOST}/**` };
}
