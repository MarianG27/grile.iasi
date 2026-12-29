// Citește paginile încărcate în administrare cu AI-ul de pe acest calculator, fără limită pe zi.
// Pornește-l cu dublu clic pe „Porneste cititorul.bat” și lasă fereastra deschisă. Îl poți închide oricând: reia de unde a rămas.
import { spawn } from 'node:child_process';
import { CATALOG } from '../supabase/functions/_shared/catalog.ts';
import { groq, GroqError, type Ask } from '../supabase/functions/_shared/groq.ts';
import { readInSteps } from '../supabase/functions/_shared/read.ts';
import { SECOND_MODEL } from '../supabase/functions/_shared/solve.ts';
import { workOnce, type Did, type Tools } from '../supabase/functions/_shared/work.ts';
import { enlarge, MODEL, ollama, OLLAMA } from './ollama.ts';

/** Cât timp își rezervă o pagină sau câteva grile. Calculatorul lucrează mai încet decât Groq. */
const LEASE = 1800;
type Settings = { url: string; password: string; groqKey?: string };

/** Coada din Supabase, văzută prin funcția de pe server. */
export function queue({ url, password, groqKey }: Settings): Tools {
  // Tot ce este mult se face aici. Groq rămâne pentru a doua părere, care este scurtă și trebuie să vină de la alt AI.
  const here = ollama(), there: Ask = groqKey ? (request) => groq(groqKey)({ ...request, maxTokens: Math.min(request.maxTokens, request.model === SECOND_MODEL ? 5000 : 1000) }) : () => Promise.reject(new GroqError('Fără a doua părere.'));
  async function call<T>(body: object): Promise<T> {
    const response = await fetch(`${url}/functions/v1/grile`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-calculator': password }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error(((await response.json().catch(() => null)) as { message?: string } | null)?.message ?? `serverul a răspuns ${response.status}`);
    return await response.json() as T;
  }
  return {
    ask: (request) => (request.model === SECOND_MODEL ? there(request) : here(request)),
    // Baremul se citește de două ori: a doua oară la Groq, cât are loc în limita zilei, altfel tot aici, pe poza mărită.
    read: readInSteps(async (imageUrl) => [{ imageUrl, ask: there }, { imageUrl: await enlarge(imageUrl) }]),
    catalog: CATALOG.map((s) => ({ subject: s.name, chapters: s.chapters })),
    imageUrl: async (document, pagina) => (await call<{ url: string }>({ pas: 'poza', document, pagina })).url,
    // Pauzele sunt ale lui Groq, deci pe calculator nu îl privesc.
    rpc: async <T>(functie: string, date: Record<string, unknown> = {}) => (await call<{ rows: T[] }>({ pas: 'baza', functie, date: functie.startsWith('claim_') ? { ...date, lease_seconds: LEASE, skip_pause: true } : date })).rows,
  };
}

/** Ce lipsește ca să poată lucra, spus pe înțeles. */
export async function missing(url = OLLAMA): Promise<string | null> {
  const list = await fetch(`${url}/api/tags`, { signal: AbortSignal.timeout(5000) }).then((r) => r.json() as Promise<{ models: { name: string }[] }>, () => null);
  if (!list) return 'Ollama nu este pornit. Deschide aplicația Ollama, apoi pornește din nou cititorul.';
  return list.models.some((m) => m.name === MODEL) ? null : `Lipsește AI-ul. Descarcă-l cu: ollama pull ${MODEL}`;
}

/** Cât are de lucru, calculatorul nu adoarme singur. Nu schimbă nicio setare: când se oprește cititorul, totul e ca înainte. */
function keepAwake(): () => void {
  if (process.platform !== 'win32') return () => {};
  const nudge = `$w = Add-Type -Name W -Namespace N -PassThru -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'; while ($true) { [void]$w::SetThreadExecutionState(1); Start-Sleep 45 }`;
  const helper = spawn('powershell.exe', ['-NoProfile', '-Command', nudge], { stdio: 'ignore', windowsHide: true });
  const stop = () => { helper.kill(); };
  process.once('exit', stop);
  return () => { process.off('exit', stop); stop(); };
}

const SAID: Record<Exclude<Did, null>, string> = { pagina: 'O pagină citită', unire: 'Document citit până la capăt. Urmează răspunsurile', raspunsuri: 'Câteva grile rezolvate', pauza: 'O mică pauză' };
async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, password = process.env.CALCULATOR_PAROLA;
  if (!url || !password) { console.log('\nLipsesc adresa proiectului sau parola calculatorului din .env.local.\n'); process.exit(1); }
  const problem = await missing();
  if (problem) { console.log(`\n${problem}\n`); process.exit(1); }
  const tools = queue({ url, password, groqKey: process.env.GROQ_API_KEY?.trim() }), hour = () => new Date().toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
  console.log('\nCititorul a pornit. Lasă fereastra deschisă cât vrei să lucreze.\n');
  let rest: (() => void) | null = null;
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.once(signal, () => process.exit(0));
  for (let idle = false; ;) {
    const started = Date.now();
    const did = await workOnce(tools).catch((e: Error) => { console.log(`${hour()}  Nu pot ajunge la administrare: ${e.message}. Încerc din nou.`); return 'pauza' as const; });
    if (did) { console.log(`${hour()}  ${SAID[did]} (${Math.round((Date.now() - started) / 1000)} s)`); idle = false; rest ??= keepAwake(); if (did === 'pauza') await new Promise((r) => setTimeout(r, 30_000)); continue; }
    if (!idle) console.log(`${hour()}  Nu mai este nimic de citit. Aștept.`);
    idle = true;
    rest?.(); rest = null;
    await new Promise((r) => setTimeout(r, 60_000));
  }
}
if (import.meta.main) await main();
