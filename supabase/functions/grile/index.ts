// Funcția de pe server a administrării. O cheamă pagina de admin, cu contul administratorului, ceasul bazei de date și calculatorul
// administratorului, fiecare cu parola lui.
// Cheile Groq și GitHub stau doar aici, în Supabase, la Edge Functions → Secrets.
import { withSupabase } from '@supabase/server';
import { CATALOG } from '../_shared/catalog.ts';
import { publishAll, PublishError, type Rpc } from '../_shared/github.ts';
import { groq } from '../_shared/groq.ts';
import { workOnce, type Tools } from '../_shared/work.ts';

const secret = (name: string) => Deno.env.get(name)?.trim() || null;
/** Ceasul vine o dată pe minut, așa că își umple minutul. Pagina deschisă cere pas cu pas, ca să arate progresul. */
const CLOCK_WORKS_FOR = 45_000;
/** Calculatorul face singur pașii de lucru, cu AI-ul lui. De aici ia și pune numai ce ține de ei. */
const FOR_COMPUTER = ['claim_page', 'save_page', 'page_failed', 'next_to_join', 'read_pages', 'add_questions', 'claim_questions', 'save_answers', 'questions_failed'];
type Body = { pas: string | null; functie?: string; date?: Record<string, unknown>; document?: string; pagina?: number };

const server = {
  // „none” lasă cererea să ajungă aici fără cont. Mai departe trec numai ceasul și calculatorul, dacă au parola bună.
  fetch: withSupabase({ auth: ['user', 'none'] }, async (request, ctx) => {
    const database = ctx.supabaseAdmin;
    const rpc: Rpc = async <T>(name: string, args?: Record<string, unknown>) => {
      const { data, error } = await database.rpc(name, args);
      if (error) throw new Error(`${name}: ${error.message}`);
      return (data === null ? [] : Array.isArray(data) ? data : [data]) as T[];
    };
    const knows = async (header: string, check: string) => { const key = request.headers.get(header) ?? ''; return /^[0-9a-f]{64}$/.test(key) && (await rpc<boolean>(check, { key }))[0]; };
    const byClock = ctx.authMode === 'none' && await knows('x-ceas', 'is_clock'), byComputer = ctx.authMode === 'none' && !byClock && await knows('x-calculator', 'is_computer');
    if (ctx.authMode === 'user') {
      const { data } = await ctx.supabase.from('admins').select('user_id');
      if (!data?.length) return Response.json({ message: 'Doar administratorul poate face asta.' }, { status: 403 });
    } else if (!byClock && !byComputer) return Response.json({ message: 'Intră în cont.' }, { status: 401 });

    const imageUrl = async (document: string, page: number) => {
      const { data, error } = await database.storage.from('pagini').createSignedUrl(`${document}/${page}.jpg`, 300);
      if (error) throw new Error(`poza ${document}/${page}: ${error.message}`);
      return data.signedUrl;
    };
    const { pas, functie = '', date, document, pagina } = await request.json().catch(() => ({ pas: null })) as Body;

    if (byComputer) {
      if (pas === 'baza' && FOR_COMPUTER.includes(functie)) return Response.json({ rows: await rpc(functie, date) });
      if (pas === 'poza' && document && pagina) return Response.json({ url: await imageUrl(document, pagina) });
      return Response.json({ message: 'Calculatorul poate doar să citească și să răspundă la grile.' }, { status: 403 });
    }

    if (pas === 'publica') {
      if (byClock) return Response.json({ message: 'Publicarea o pornește doar administratorul.' }, { status: 403 });
      const token = secret('GITHUB_TOKEN_SITE');
      if (!token) return Response.json({ message: 'Lipsește cheia GitHub din Supabase.' }, { status: 409 });
      try { return Response.json({ count: await publishAll(rpc, secret('GITHUB_REPO') ?? 'MarianG27/grile.iasi', token) }); } catch (e) {
        console.error('publicare', e);
        return Response.json({ message: e instanceof PublishError ? e.message : 'Publicarea nu a mers. Grilele aprobate au rămas salvate.' }, { status: 502 });
      }
    }

    const key = secret('GROQ_API_KEY');
    if (!key) return Response.json({ message: 'Lipsește cheia Groq din Supabase.' }, { status: 409 });
    const tools: Tools = { rpc, imageUrl, ask: groq(key), catalog: CATALOG.map((s) => ({ subject: s.name, chapters: s.chapters })) };
    const started = Date.now();
    let did = await workOnce(tools);
    while (byClock && did && Date.now() - started < CLOCK_WORKS_FOR) did = await workOnce(tools);
    return Response.json({ did });
  }),
};
export default server;
