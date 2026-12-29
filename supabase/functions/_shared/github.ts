// Trimite grilele aprobate pe GitHub, într-o singură modificare. De acolo, site-ul se verifică și se publică singur.
import { CATALOG } from './catalog.ts';
import { buildContent, formatContent, type Approved, type ContentFile } from './publish.ts';

export type Rpc = <T>(name: string, args?: Record<string, unknown>) => Promise<T[]>;
export class PublishError extends Error {}

const READ = `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) {
  ref(qualifiedName: "refs/heads/main") { target { oid } }
  ${CATALOG.map((s, i) => `f${i}: object(expression: "main:content/${s.slug}.json") { ... on Blob { text } }`).join('\n  ')}
} }`;
const WRITE = 'mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }';

async function github<T>(token: string, query: string, variables: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'grile-iasi' }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(30_000) });
  } catch { throw new PublishError('Nu pot ajunge la GitHub. Încearcă din nou.'); }
  if (response.status === 401) throw new PublishError('Cheia GitHub a expirat sau nu este bună. Fă una nouă.');
  const body = await response.json().catch(() => null) as { data?: T; errors?: { type?: string; message: string }[] } | null;
  if (body?.errors?.some((e) => e.type === 'STALE_DATA')) throw new PublishError('Site-ul s-a schimbat chiar acum. Apasă din nou „Publică pe site”.');
  if (!response.ok || !body?.data || body.errors?.length) throw new PublishError('GitHub a refuzat modificarea. Cheia trebuie să aibă drept de scriere pe proiectul site-ului.');
  return body.data;
}
/** Text în base64, cu diacritice cu tot. */
const base64 = (text: string) => { let raw = ''; for (const byte of new TextEncoder().encode(text)) raw += String.fromCharCode(byte); return btoa(raw); };

/** Întoarce câte grile din administrare are site-ul după publicare. */
export async function publishAll(rpc: Rpc, repository: string, token: string): Promise<number> {
  const [owner, name] = repository.split('/');
  const [approved, used] = await Promise.all([rpc<Approved>('publishable'), rpc<string>('used_codes')]);
  type Now = { repository: ({ ref: { target: { oid: string } } } & Record<`f${number}`, { text: string } | null>) | null };
  const { repository: now } = await github<Now>(token, READ, { owner, name });
  if (!now) throw new PublishError('Nu găsesc proiectul site-ului pe GitHub.');
  const old = Object.fromEntries(CATALOG.flatMap((s, i) => { const text = now[`f${i}`]?.text; return text ? [[s.slug, text]] : []; }));
  const { files, codes } = buildContent(Object.fromEntries(Object.entries(old).map(([slug, text]) => [slug, JSON.parse(text) as ContentFile])), approved, used);
  const additions = Object.entries(files).map(([slug, file]) => ({ slug, text: formatContent(file) })).filter(({ slug, text }) => text !== old[slug] && (old[slug] || files[slug].capitole.length)).map(({ slug, text }) => ({ path: `content/${slug}.json`, contents: base64(text) }));
  if (additions.length) {
    const headline = `Grile din administrare: ${approved.length} pe site`;
    await github(token, WRITE, { input: { branch: { repositoryNameWithOwner: repository, branchName: 'main' }, message: { headline }, fileChanges: { additions }, expectedHeadOid: now.ref.target.oid } });
  }
  // Abia acum: dacă GitHub refuza, grilele rămâneau „de publicat”.
  await rpc('mark_published', { codes });
  return approved.length;
}
