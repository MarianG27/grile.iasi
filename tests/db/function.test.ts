// Funcția de pe server, așa cum rulează la Supabase: cu biblioteca adevărată care verifică conturile și cu regulile adevărate din bază.
// Simulate sunt doar internetul și AI-ul.
import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { queue } from '../../scripts/cititor.ts';
import { workOnce } from '../../supabase/functions/_shared/work.ts';
import { openDatabase, type Database } from './open';

const URL_PROJECT = 'https://proba.supabase.co', SITE = 'https://mariang27.github.io';
let db: Database, server: { fetch: (request: Request) => Promise<Response> }, call: (init?: { user?: string; clock?: string; computer?: string; body?: object; pas?: string; key?: KeyObject; method?: string }) => Promise<Response>, privateKey: KeyObject, groqCalls: string[];
const env: Record<string, string> = {};
const base64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const session = (user: string, key: KeyObject) => {
  const body = `${base64({ alg: 'ES256', typ: 'JWT', kid: 'proba' })}.${base64({ sub: user, role: 'authenticated', aud: 'authenticated', iss: `${URL_PROJECT}/auth/v1`, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 })}`;
  return `${body}.${sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
};
const password = async (name: string) => (await db.look<{ key: string }>(`select decrypted_secret as key from vault.decrypted_secrets where name = '${name}'`))[0].key;
const clockKey = () => password('ceas'), computerKey = () => password('calculator');
const ANSWERS = { grile: [{ nr: 1, capitol: 1, raspuns: 'A', sigur: true, explicatie: 'Așa este.', deCe: { A: '', B: 'nu', C: 'nu', D: 'nu', E: 'nu' } }] };
const PAGE = { grile: [{ numar: 1, capitol: 'Cap. 14 Sângele', intrebare: 'Enunț', variante: ['a', 'b', 'c', 'd', 'e'], marcat: null, taiata: false }], maiSunt: false, barem: [] };
const pages = () => db.look<{ status: string }>('select status from pages order by number');

/** Internetul: cererile către proiect ajung la baza din memorie, cu drepturile celui care întreabă. */
async function internet(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init), url = new URL(request.url);
  if (url.host === 'api.groq.com') {
    const body = await request.json() as { model: string };
    groqCalls.push(body.model);
    return Response.json({ choices: [{ message: { content: JSON.stringify(body.model.startsWith('qwen') ? PAGE : ANSWERS) }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
  }
  // Calculatorul: AI-ul lui și drumul prin funcția de pe server.
  if (url.host === '127.0.0.1:11434') {
    const { model, format, messages } = await request.json() as { model: string; format: { properties: Record<string, { type: string }> }; messages: { images?: string[] }[] };
    groqCalls.push(model);
    // Trei pași: ce este pe pagină, grilele, apoi răspunsurile.
    const said = !messages[1].images ? ANSWERS : format.properties.barem ? { grile: true, barem: false } : { grile: PAGE.grile, maiSunt: false };
    return Response.json({ message: { content: JSON.stringify(said) }, done_reason: 'stop' });
  }
  if (url.pathname === '/functions/v1/grile') return server.fetch(request);
  if (url.pathname === '/storage/v1/object/sign/poza') return new Response(Buffer.from('poza'));
  expect(url.origin).toBe(URL_PROJECT);
  const bearer = /^Bearer [^.]+\.([^.]+)\./.exec(request.headers.get('authorization') ?? '')?.[1];
  const user = bearer ? JSON.parse(Buffer.from(bearer, 'base64url').toString()).sub as string : null;
  try {
    if (url.pathname === '/rest/v1/admins') return Response.json(await db.as(user, 'select user_id from admins'));
    if (url.pathname.startsWith('/storage/v1/object/sign/')) { expect(request.headers.get('apikey')).toBe(env.SUPABASE_SECRET_KEY); return Response.json({ signedURL: '/object/sign/poza?token=t' }); }
    const name = /^\/rest\/v1\/rpc\/(\w+)$/.exec(url.pathname)![1], args = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    // Funcțiile interne merg doar cu cheia de server.
    expect(request.headers.get('apikey')).toBe(env.SUPABASE_SECRET_KEY);
    const names = Object.keys(args), [{ proretset: many }] = await db.look<{ proretset: boolean }>(`select proretset from pg_proc where proname = '${name}'`);
    const rows = (await db.server<Record<string, unknown>>(`select * from ${name}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')})`, names.map((n) => args[n]))).map((r) => (Object.keys(r).length === 1 && name in r ? r[name] : r));
    return Response.json(many ? rows : rows[0] ?? null);
  } catch (e) { return Response.json({ message: (e as Error).message }, { status: 400 }); }
}

beforeAll(async () => {
  const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  privateKey = pair.privateKey;
  Object.assign(env, { SUPABASE_URL: URL_PROJECT, SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_proba', SUPABASE_SECRET_KEY: 'sb_secret_proba', SUPABASE_JWKS: JSON.stringify({ keys: [{ ...pair.publicKey.export({ format: 'jwk' }), kid: 'proba', alg: 'ES256', use: 'sig' }] }) });
  vi.stubGlobal('Deno', { env: { get: (name: string) => env[name], has: (name: string) => name in env, toObject: () => ({ ...env }) } });
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  ({ default: server } = await import('../../supabase/functions/grile/index.ts'));
  call = ({ user, clock, computer, body, pas = 'lucreaza', key = privateKey, method = 'POST' } = {}) => server.fetch(new Request(`${URL_PROJECT}/functions/v1/grile`, {
    method, ...(method === 'POST' && { body: JSON.stringify(body ?? { pas }) }),
    headers: { 'content-type': 'application/json', origin: SITE, apikey: env.SUPABASE_PUBLISHABLE_KEY, ...(user && { authorization: `Bearer ${session(user, key)}` }), ...(clock && { 'x-ceas': clock }), ...(computer && { 'x-calculator': computer }), ...(method === 'OPTIONS' && { 'access-control-request-method': 'POST', 'access-control-request-headers': 'authorization,x-client-info,apikey,content-type' }) },
  }));
}, 60_000);
beforeEach(async () => {
  env.GROQ_API_KEY = 'cheie-de-proba'; delete env.GITHUB_TOKEN_SITE; groqCalls = [];
  vi.stubGlobal('fetch', internet);
  // Proiectele de acum nu dau singure niciun drept: dacă lipsește unul din migrații, se vede aici.
  db = await openDatabase({ openByDefault: false });
  await db.owner(`with d as (insert into documents (title, page_count) values ('Test', 1) returning id) insert into pages (document_id, number) select id, 1 from d`);
}, 60_000);
afterEach(() => vi.restoreAllMocks());

describe('cine poate porni AI-ul', () => {
  it('nimeni fără cont și nici cu o parolă inventată', async () => {
    for (const init of [{}, { clock: 'orice' }, { clock: 'a'.repeat(64) }]) {
      const response = await call(init);
      expect([response.status, await response.json()]).toEqual([401, { message: 'Intră în cont.' }]);
    }
    expect([await pages(), groqCalls]).toEqual([[{ status: 'asteapta' }], []]);
  });
  it('un cont falsificat este respins, chiar dacă scrie că este administratorul', async () => {
    expect((await call({ user: db.admin, key: generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey })).status).toBe(401);
    expect(groqCalls).toEqual([]);
  });
  it('un cont obișnuit primește refuz', async () => {
    const response = await call({ user: db.other });
    expect([response.status, await response.json(), groqCalls]).toEqual([403, { message: 'Doar administratorul poate face asta.' }, []]);
  });
  it('administratorul: un singur pas, ca pagina să arate progresul', async () => {
    const response = await call({ user: db.admin });
    expect([response.status, await response.json(), groqCalls]).toEqual([200, { did: 'pagina' }, ['qwen/qwen3.8-27b']]);
    expect(await pages()).toEqual([{ status: 'citita' }]);
  });
  it('ceasul, cu parola lui: merge până la capăt dintr-o singură chemare', async () => {
    const response = await call({ clock: await clockKey() });
    expect([response.status, await response.json()]).toEqual([200, { did: null }]);
    expect(await db.look('select stem, section, answer, status from questions')).toEqual([{ stem: 'Enunț', section: 'Cap. 14 Sângele', answer: 'A', status: 'de_verificat' }]);
  });
});

describe('calculatorul administratorului', () => {
  it('ia pagina de la rând, chiar dacă Groq este în pauză, și duce documentul până la capăt cu AI-ul lui', async () => {
    await db.owner(`update worker set paused_until = now() + interval '5 hours'`);
    const tools = queue({ url: URL_PROJECT, password: await computerKey() }), did: (string | null)[] = [];
    do did.push(await workOnce(tools)); while (did.at(-1));
    expect(did).toEqual(['pagina', 'unire', 'raspunsuri', null]);
    expect(groqCalls.every((m) => !m.includes('/'))).toBe(true);
    expect(await db.look('select stem, section, answer, answer_source, status, warnings from questions')).toEqual([{ stem: 'Enunț', section: 'Cap. 14 Sângele', answer: 'A', answer_source: 'ai', status: 'de_verificat', warnings: ['Răspuns propus de un singur AI, nu era în document.'] }]);
  });
  it('nu poate publica, nu poate porni Groq și nu poate cere altceva din bază', async () => {
    const computer = await computerKey();
    for (const body of [{ pas: 'publica' }, { pas: 'lucreaza' }, { pas: 'baza', functie: 'mark_published', date: { codes: {} } }, { pas: 'baza', functie: 'publishable' }, { pas: 'baza', functie: 'is_clock', date: { key: 'x' } }, { pas: 'poza' }]) {
      const response = await call({ computer, body });
      expect([response.status, await response.json()]).toEqual([403, { message: 'Calculatorul poate doar să citească și să răspundă la grile.' }]);
    }
  });
  it('parolele nu se încurcă între ele, iar una inventată nu trece', async () => {
    for (const init of [{ computer: await clockKey() }, { clock: await computerKey() }, { computer: 'b'.repeat(64) }]) expect((await call(init)).status).toBe(401);
    expect(groqCalls).toEqual([]);
  });
});

describe('ce mai face funcția', () => {
  it('este testată cu aceeași versiune a bibliotecii ca la Supabase', () => {
    const read = (file: string) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
    expect(read('../../supabase/functions/grile/deno.json').imports['@supabase/server']).toBe(`npm:@supabase/server@${read('../../package.json').devDependencies['@supabase/server']}`);
  });
  it('ceasul nu poate publica, iar fără cheia GitHub spune ce lipsește', async () => {
    expect((await call({ clock: await clockKey(), pas: 'publica' })).status).toBe(403);
    const response = await call({ user: db.admin, pas: 'publica' });
    expect([response.status, await response.json()]).toEqual([409, { message: 'Lipsește cheia GitHub din Supabase.' }]);
  });
  it('fără cheia Groq spune ce lipsește și lasă paginile la rând', async () => {
    delete env.GROQ_API_KEY;
    const response = await call({ user: db.admin });
    expect([response.status, await response.json(), await pages()]).toEqual([409, { message: 'Lipsește cheia Groq din Supabase.' }, [{ status: 'asteapta' }]]);
  });
  it('browserul are voie să o cheme de pe site', async () => {
    const response = await call({ method: 'OPTIONS' }), allowed = response.headers.get('access-control-allow-headers')!.toLowerCase();
    expect([response.ok, ['*', SITE].includes(response.headers.get('access-control-allow-origin')!)]).toEqual([true, true]);
    for (const header of ['authorization', 'apikey', 'content-type', 'x-client-info']) expect(allowed).toContain(header);
  });
});
