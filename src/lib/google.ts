'use client';

// Intrarea cu Google: pagina merge la Google și se întoarce cu o dovadă semnată, în partea din adresă care nu ajunge la niciun server.
// Nimic de la Google nu se încarcă pe site până când elevul nu apasă butonul.
import { GOOGLE_ID } from './config';
import { GOOGLE_KEY } from './storage-key';

const random = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/[+/=]/g, '');
const sha256 = async (text: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Pleacă la Google. Cele două cuvinte la întâmplare se țin minte aici: la întoarcere, ele arată că dovada este răspunsul la cererea noastră. */
export async function goToGoogle() {
  const asked = { nonce: random(), state: random() };
  try { window.localStorage.setItem(GOOGLE_KEY, JSON.stringify(asked)); } catch { throw new Error('Browserul nu permite salvarea, deci aici nu poți intra în cont.'); }
  const query = new URLSearchParams({ client_id: GOOGLE_ID, redirect_uri: window.location.origin + window.location.pathname, response_type: 'id_token', scope: 'openid email profile', nonce: await sha256(asked.nonce), state: asked.state, prompt: 'select_account', hl: 'ro' });
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${query}`);
}

/** Ce a răspuns Google: dovada, o problemă sau nimic, dacă pagina a fost deschisă altfel. Adresa se curăță pe loc. */
function readAnswer(): { token: string; nonce: string } | { problem: string } | null {
  const said = new URLSearchParams(window.location.hash.slice(1)), token = said.get('id_token'), error = said.get('error');
  if (!token && !error) return null;
  window.history.replaceState(null, '', window.location.pathname);
  let asked: { nonce?: string; state?: string } | null = null;
  try { asked = JSON.parse(window.localStorage.getItem(GOOGLE_KEY) ?? 'null'); window.localStorage.removeItem(GOOGLE_KEY); } catch { /* ca și cum nu am fi cerut nimic */ }
  if (error) return { problem: error === 'access_denied' ? 'Nu ai terminat intrarea cu Google. Poți încerca din nou.' : 'Google nu a putut face intrarea. Încearcă din nou.' };
  return token && asked?.nonce && asked.state === said.get('state') ? { token, nonce: asked.nonce } : { problem: 'Intrarea a expirat. Încearcă din nou.' };
}
/** Pagina s-a deschis cu un răspuns de la Google. */
export const isArriving = () => /[#&](id_token|error)=/.test(window.location.hash);
/** La întoarcerea de la Google intră în cont. Dă înapoi ce nu a mers, pe înțelesul elevului, sau nimic. */
export async function arrive(): Promise<string | null> {
  const answer = readAnswer();
  if (!answer) return null;
  if ('problem' in answer) return answer.problem;
  try { await (await import('./cloud')).getStudent()!.signIn(answer.token, answer.nonce); return null; } catch (e) { return (e as Error).message; }
}
