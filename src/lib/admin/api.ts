// Tot ce cere pagina de administrare de la Supabase, într-un singur loc.
// Accesul îl hotărăsc regulile din baza de date, nu pagina.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Letter } from '../../../supabase/functions/_shared/read.ts';
import { CloudError, every, explain, getClient } from '../cloud';
import { leave } from '../sync';

export type Rights = 'privat' | 'propriu' | 'acord';
export type DocumentRow = {
  id: string; title: string; rights: Rights; page_count: number; joined_at: string | null; created_at: string;
  uploaded: number; read: number; failed: number;
  unsolved: number; to_review: number; approved: number; rejected: number; published: number; to_publish: number;
};
export type QuestionStatus = 'nerezolvata' | 'de_verificat' | 'aprobata' | 'respinsa';
export type AdminQuestion = {
  id: string; document_id: string; first_page: number; last_page: number; number: number | null;
  stem: string; options: string[]; subject: string | null; chapter: string | null;
  answer: Letter | null; answer_source: 'document' | 'ai' | 'manual' | null; warnings: string[];
  explanation: string; why: Partial<Record<Letter, string>>; status: QuestionStatus; on_site: boolean; figure: string | null;
};
/** Un capitol dintr-o carte, cu grilele gata de rezolvat. */
export type ShelfRow = { document_id: string; title: string; subject: string | null; chapter: string | null; ids: string[] };
/** Doar pauzele lungi, ca limita zilnică. Cele de sub un minut sunt mersul obișnuit al planului gratuit. */
export type Pause = { until: Date; note: string | null } | null;
const FIELDS = 'id, document_id, first_page, last_page, number, stem, options, subject, chapter, answer, answer_source, warnings, explanation, why, status, on_site, figure';
const imagePath = (document: string, page: number) => `${document}/${page}.jpg`;

/** Mesajul trimis de funcția de pe server, dacă are unul. La o sesiune expirată răspunde biblioteca ei, în engleză. */
async function serverMessage(error: unknown, otherwise: string) {
  const response = (error as { context?: Response }).context;
  if (response?.status === 401) return new CloudError('Sesiunea a expirat. Intră din nou în cont.');
  const body = await response?.json?.().catch(() => null) as { message?: string } | null;
  return new CloudError(body?.message ?? otherwise);
}

export function adminApi(client: SupabaseClient) {
  const isAdmin = async () => { const { data, error } = await client.from('admins').select('user_id'); explain(error); return data.length > 0; };
  return {
    /** Adevărat dacă în acest browser este intrat administratorul. */
    async restore() { const { data } = await client.auth.getSession(); return Boolean(data.session) && isAdmin(); },
    async signIn(email: string, password: string) {
      explain((await client.auth.signInWithPassword({ email: email.trim(), password })).error);
      if (await isAdmin()) return;
      await client.auth.signOut();
      throw new CloudError('Contul există, dar nu este administrator.');
    },
    /** Ce a rezolvat administratorul pleacă întâi în cont, apoi se șterge de pe dispozitiv, ca la orice elev. */
    signOut: () => leave(true),
    /** Anunță când sesiunea se termină, în această filă sau în alta. */
    onSignedOut(then: () => void) { const { data } = client.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') then(); }); return () => data.subscription.unsubscribe(); },

    async documents() { const { data, error } = await client.from('document_progress').select('*').order('created_at', { ascending: false }); explain(error); return data as DocumentRow[]; },
    async addDocument(title: string, rights: Rights, pageCount: number) { const { data, error } = await client.from('documents').insert({ title: title.trim(), rights, page_count: pageCount }).select('id').single(); explain(error); return data.id as string; },
    async renameDocument(id: string, change: { title?: string; rights?: Rights }) { explain((await client.from('documents').update(change).eq('id', id)).error); },
    /** Șterge documentul, grilele și pozele lui. Grilele deja publicate rămân pe site până la următoarea publicare. */
    async deleteDocument(id: string, pageCount: number) {
      const paths = Array.from({ length: pageCount }, (_, i) => imagePath(id, i + 1));
      for (let i = 0; i < paths.length; i += 100) explain((await client.storage.from('pagini').remove(paths.slice(i, i + 100))).error);
      explain((await client.from('documents').delete().eq('id', id)).error);
    },
    /** Poza ajunge întâi în Storage, apoi pagina intră la rând. Repetată după o întrerupere, nu strică nimic. */
    async addPage(document: string, number: number, image: Blob) {
      explain((await client.storage.from('pagini').upload(imagePath(document, number), image, { contentType: 'image/jpeg', upsert: true })).error);
      explain((await client.from('pages').upsert({ document_id: document, number }, { onConflict: 'document_id,number', ignoreDuplicates: true })).error);
    },
    async uploadedPages(document: string) { const { data, error } = await client.from('pages').select('number').eq('document_id', document); explain(error); return new Set(data.map((p) => p.number as number)); },
    async failedPages(document: string) { const { data, error } = await client.from('pages').select('id, number, error').eq('document_id', document).eq('status', 'eroare').order('number'); explain(error); return data as { id: string; number: number; error: string | null }[]; },
    async retryPages(document: string) {
      explain((await client.from('pages').update({ status: 'asteapta', attempts: 0, error: null, busy_until: '-infinity' }).eq('document_id', document).eq('status', 'eroare')).error);
      explain((await client.from('documents').update({ joined_at: null }).eq('id', document)).error);
    },
    async pageImage(document: string, page: number) { const { data, error } = await client.storage.from('pagini').createSignedUrl(imagePath(document, page), 3600); explain(error); return data.signedUrl; },

    questions: (document: string) => every<AdminQuestion>((from, to) => client.from('questions').select(FIELDS).eq('document_id', document).neq('status', 'nerezolvata').order('first_page').order('number', { nullsFirst: false }).order('id').range(from, to)),
    /** Capitolele din toate cărțile care au grile gata de rezolvat, cu cea mai nouă carte prima. */
    async shelf() { const { data, error } = await client.from('shelf').select('document_id, title, subject, chapter, ids').order('created_at', { ascending: false }).order('place'); explain(error); return data as ShelfRow[]; },
    /** Grilele unui capitol, gata de rezolvat. */
    chapter: (document: string, name: string | null) => every<AdminQuestion>((from, to) => {
      const ready = client.from('questions').select(FIELDS).eq('document_id', document).eq('solvable', true);
      return (name === null ? ready.is('chapter', null) : ready.eq('chapter', name)).order('first_page').order('number', { nullsFirst: false }).order('id').range(from, to);
    }),
    async saveQuestion(id: string, change: Partial<AdminQuestion>) { const { data, error } = await client.from('questions').update(change).eq('id', id).select(FIELDS).single(); explain(error); return data as AdminQuestion; },

    async pause(): Promise<Pause> { const { data, error } = await client.from('worker').select('paused_until, note').gt('paused_until', new Date(Date.now() + 120_000).toISOString()).order('paused_until').limit(1); explain(error); return data.length ? { until: new Date(data[0].paused_until), note: data[0].note } : null; },
    /** Calculatorul administratorului a dat un semn de curând. Un grup de răspunsuri îi ia câteva minute, deci așteptăm puțin. */
    async computerWorks() { const { data, error } = await client.from('worker').select('seen_at').eq('kind', 'calculator').gt('seen_at', new Date(Date.now() - 8 * 60_000).toISOString()).limit(1); explain(error); return data.length > 0; },
    /** Un pas de lucru pe server. Întoarce fals când nu mai este nimic de făcut. */
    async work() { const { data, error } = await client.functions.invoke<{ did: string | null }>('grile', { body: { pas: 'lucreaza' } }); if (error) throw await serverMessage(error, 'Funcția de pe server nu răspunde.'); return data?.did ?? null; },
    async publish() { const { data, error } = await client.functions.invoke<{ count: number }>('grile', { body: { pas: 'publica' } }); if (error || !data) throw await serverMessage(error, 'Publicarea nu a mers. Grilele aprobate au rămas salvate.'); return data; },
  };
}
export type AdminApi = ReturnType<typeof adminApi>;

let admin: AdminApi | null = null;
/** Null până când site-ul este legat de proiectul Supabase. */
export const getAdmin = () => { const client = getClient(); return client ? (admin ??= adminApi(client)) : null; };
