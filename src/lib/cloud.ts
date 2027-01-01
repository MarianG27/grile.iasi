// Legătura cu Supabase și contul elevului: intrarea cu Google, istoricul și testele. Se descarcă doar când este nevoie de ea.
// Cheia de aici este cea publică, făcută să fie văzută. Accesul îl hotărăsc regulile din baza de date, nu pagina.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Attempt } from './attempts';
import type { Entry, What } from './log';
import { accountChanged } from './session';
import { SESSION_KEY } from './storage-key';

/** O problemă spusă pe înțelesul celui din fața ecranului. */
export class CloudError extends Error {}
const KNOWN: Record<string, string> = {
  invalid_credentials: 'Emailul sau parola nu este bună.',
  signup_disabled: 'Conturile noi sunt oprite momentan.',
  provider_disabled: 'Intrarea cu Google este oprită momentan.',
  over_request_rate_limit: 'Prea multe încercări. Așteaptă un minut.',
  PGRST301: 'Sesiunea a expirat. Intră din nou în cont.',
};
type Failure = { message: string; code?: string; status?: number } | null;
/** Mesajele scrise de noi în bază sunt deja în română. Celelalte se traduc. */
export function explain(error: Failure): asserts error is null {
  if (!error) return;
  if (error.code === '23514' && /^[A-ZȘȚÎÂĂ„]/.test(error.message)) throw new CloudError(error.message);
  if (error.code && KNOWN[error.code]) throw new CloudError(KNOWN[error.code]);
  if (error.status === 429) throw new CloudError(KNOWN.over_request_rate_limit);
  if (/fetch|network/i.test(error.message)) throw new CloudError('Nu pot ajunge la server. Verifică internetul.');
  if (error.status === 401) throw new CloudError(KNOWN.PGRST301);
  throw new CloudError('Ceva nu a mers. Încearcă din nou.');
}
/** Supabase dă cel mult 1.000 de rânduri odată. Ordinea trebuie să fie fără egalități, ca bucățile să se lege fără goluri. */
export async function every<T>(part: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: Failure }>): Promise<T[]> {
  const all: T[] = [];
  for (let got = 1000; got === 1000;) {
    const { data, error } = await part(all.length, all.length + 999);
    explain(error);
    got = data!.length;
    all.push(...data as T[]);
  }
  return all;
}
/** Data viitoarei citiri. Ultimul minut se citește încă o dată: două dispozitive pot scrie în aceeași clipă. */
const nextSince = (latest: string | undefined, since: string | null) => (latest ? new Date(Date.parse(latest) - 60_000).toISOString() : since);
const iso = (at: number) => new Date(at).toISOString();

function studentApi(client: SupabaseClient) {
  return {
    /** Primește dovada de la Google. La prima intrare, contul se face singur. */
    async signIn(token: string, nonce: string) { explain((await client.auth.signInWithIdToken({ provider: 'google', token, nonce })).error); accountChanged(); },
    /** Doar de pe acest dispozitiv. Pe celelalte, contul rămâne deschis. Merge și fără internet: sesiunea se șterge de aici oricum. */
    async signOut() {
      if ((await client.auth.signOut({ scope: 'local' })).error) window.localStorage.removeItem(SESSION_KEY);
      accountChanged();
    },
    async deleteAccount() {
      explain((await client.rpc('delete_account')).error);
      await client.auth.signOut({ scope: 'local' });
      accountChanged();
    },

    /** Trimise din nou după o întrerupere, rândurile nu se dublează. */
    async push(entries: Entry[]) {
      for (let i = 0; i < entries.length; i += 500) {
        const rows = entries.slice(i, i + 500).map(([at, question_id, what, right]) => ({ question_id, at: iso(at), what, correct: right === 1 }));
        explain((await client.from('events').upsert(rows, { onConflict: 'user_id,question_id,at,what', ignoreDuplicates: true })).error);
      }
    },
    /** Ce a ajuns în cont de la ultima citire, de pe orice dispozitiv. */
    async pull(since: string | null): Promise<{ entries: Entry[]; since: string | null }> {
      type Row = { question_id: string; at: string; what: What; correct: boolean; received_at: string };
      const rows = await every<Row>((from, to) => {
        const all = client.from('events').select('question_id, at, what, correct, received_at');
        return (since ? all.gte('received_at', since) : all).order('received_at').order('question_id').order('at').order('what').range(from, to);
      });
      return { entries: rows.map((r): Entry => [Date.parse(r.at), r.question_id, r.what, r.correct ? 1 : 0]), since: nextSince(rows.at(-1)?.received_at, since) };
    },
    async pushExams(exams: Attempt[]) {
      if (!exams.length) return;
      const rows = exams.map((e) => ({ started_at: iso(e.start), ended_at: iso(e.end!), number: e.number, size: e.size, correct: e.correct, answers: e.answers }));
      explain((await client.from('exams').upsert(rows, { onConflict: 'user_id,started_at', ignoreDuplicates: true })).error);
    },
    async pullExams(since: string | null): Promise<{ attempts: Attempt[]; since: string | null }> {
      type Row = { started_at: string; ended_at: string; number: number; size: number; correct: number; answers: Attempt['answers']; received_at: string };
      const rows = await every<Row>((from, to) => {
        const all = client.from('exams').select('started_at, ended_at, number, size, correct, answers, received_at');
        return (since ? all.gte('received_at', since) : all).order('received_at').order('started_at').range(from, to);
      });
      return { attempts: rows.map((r) => ({ number: r.number, size: r.size, start: Date.parse(r.started_at), end: Date.parse(r.ended_at), correct: r.correct, answers: r.answers })), since: nextSince(rows.at(-1)?.received_at, since) };
    },
  };
}
export type StudentApi = ReturnType<typeof studentApi>;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
let client: SupabaseClient | null = null, student: StudentApi | null = null;
/** O singură legătură pe pagină, ca două să nu reînnoiască deodată aceeași sesiune. Null până când site-ul este legat de Supabase. */
export function getClient() {
  if (!client && url && key) {
    client = createClient(url, key, { auth: { storageKey: SESSION_KEY, detectSessionInUrl: false } });
    client.auth.onAuthStateChange(() => accountChanged());
  }
  return client;
}
export const getStudent = () => { const link = getClient(); return link ? (student ??= studentApi(link)) : null; };
