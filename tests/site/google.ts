// Pagina Google din teste. Niciun test nu ajunge la Google cel adevărat.
import type { BrowserContext, Page, Route } from 'playwright-core';

/** Cel care își alege contul. Null înseamnă că a renunțat. */
export type Person = { email: string; name: string; picture?: string } | null;
export const GOOGLE = 'https://accounts.google.com/**';
/** Ca pagina lui Google: se întoarce la adresa cerută, cu dovada sau cu eroarea în partea de după #. */
export const answerAs = (person: () => Person) => async (route: Route) => {
  const ask = new URL(route.request().url()).searchParams, chosen = person();
  const wanted = { response_type: 'id_token', scope: 'openid email profile' };
  for (const [name, value] of Object.entries(wanted)) if (ask.get(name) !== value) throw new Error(`Google nu ar fi primit ${name}=${ask.get(name)}`);
  const proof = ['x', Buffer.from(JSON.stringify({ ...chosen, aud: ask.get('client_id'), nonce: ask.get('nonce') })).toString('base64url'), 'x'].join('.');
  const back = `${ask.get('redirect_uri')}#${new URLSearchParams(chosen ? { state: ask.get('state')!, id_token: proof, authuser: '0', prompt: 'none' } : { state: ask.get('state')!, error: 'access_denied' })}`;
  await route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(back)})</script>` });
};
export const connectGoogle = (at: Page | BrowserContext, person: () => Person = () => ({ email: 'ana@exemplu.ro', name: 'Ana Pop' })) => at.route(GOOGLE, answerAs(person));
