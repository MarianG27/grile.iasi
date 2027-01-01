// Pornește în memorie un PostgreSQL adevărat, cu baza administrării și două conturi: administratorul și altcineva.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PGlite, type Transaction } from '@electric-sql/pglite';

/** Ce există deja pe Supabase și nu face parte din migrații. */
const SUPABASE = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role supabase_auth_admin nologin;
  create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, created_at timestamptz default now());
  create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  create schema storage; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text);
  alter table storage.objects enable row level security;
  grant usage on schema auth, public, storage to anon, authenticated; grant usage on schema public to supabase_auth_admin; grant select, insert, update, delete on storage.objects to anon, authenticated;
  create schema extensions;
  create schema vault; create table vault.decrypted_secrets (name text unique, decrypted_secret text, description text);
  create function vault.create_secret(new_secret text, new_name text, new_description text default '') returns void language sql as $$ insert into vault.decrypted_secrets values (new_name, new_secret, new_description) $$;
  create schema cron; create table cron.job (jobname text, schedule text, command text);
  create function cron.schedule(text, text, text) returns void language sql as $$ insert into cron.job values ($1, $2, $3) $$;
  create schema net; create table net.sent (url text, body jsonb, headers jsonb, timeout_milliseconds int);
  create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns void language sql as $$ insert into net.sent values ($1, $2, $3, $4) $$;`;
/** Proiectele mai vechi dau singure drepturi pe tot ce este nou, cele de acum nu. Migrațiile trebuie să meargă la fel în ambele. */
const OPEN_BY_DEFAULT = 'alter default privileges in schema public grant all on tables to anon, authenticated, service_role; alter default privileges in schema public grant all on functions to anon, authenticated, service_role;';
const migrations = path.resolve(import.meta.dirname, '../../supabase/migrations');

export async function openDatabase({ openByDefault = true } = {}) {
  const db = await PGlite.create();
  await db.exec(SUPABASE + (openByDefault ? OPEN_BY_DEFAULT : ''));
  // Extensiile nu există în memorie: ceasul, seiful și internetul de mai sus le țin locul.
  for (const file of readdirSync(migrations).sort()) await db.exec(readFileSync(path.join(migrations, file), 'utf8').replace(/^create extension .*$/gm, ''));
  const { rows } = await db.query<{ id: string }>(`insert into auth.users (email) values ('admin@exemplu.ro'), ('altcineva@exemplu.ro') returning id`);
  const [admin, other] = rows.map((r) => r.id);
  // Ca în README: administratorul se numește din panoul Supabase, după ce își face cont.
  await db.query('insert into public.admins (user_id) values ($1)', [admin]);
  const run = <T>(role: string, user: string | null, query: string, values: unknown[]) => db.transaction(async (tx: Transaction) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [user ? JSON.stringify({ sub: user }) : '']);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<T>(query, values)).rows;
  });
  return {
    admin, other,
    owner: (query: string) => db.exec(query),
    /** Tot ca proprietar, dar cu răspuns. */
    look: async <T = Record<string, unknown>>(query: string) => (await db.query<T>(query)).rows,
    /** Ca vizitator (null), ca un cont obișnuit sau ca administrator, exact ca prin site. */
    as: <T = Record<string, unknown>>(user: string | null, query: string, values: unknown[] = []) => run<T>(user ? 'authenticated' : 'anon', user, query, values),
    /** Ca funcția de pe server. */
    server: <T = Record<string, unknown>>(query: string, values: unknown[] = []) => run<T>('service_role', null, query, values),
    /** Ca serviciul de conturi al lui Supabase. */
    auth: <T = Record<string, unknown>>(query: string, values: unknown[] = []) => run<T>('supabase_auth_admin', null, query, values),
    refused: (work: Promise<unknown>) => work.then(() => 'a reușit', (e: Error) => e.message),
  };
}
export type Database = Awaited<ReturnType<typeof openDatabase>>;
