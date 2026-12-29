// AI-ul de pe calculator, prin Ollama. Are aceeași formă ca legătura cu Groq, deci pașii de lucru nu știu pe care îl folosesc.
import { GroqError, type Ask, type Request } from '../supabase/functions/_shared/groq.ts';

export const OLLAMA = 'http://127.0.0.1:11434';
/** Vede pagini și știe să răspundă. Încape într-o placă video de 8 GB, deci merge repede. */
export const MODEL = 'qwen3.5:9b';
type Reply = { message: { content: string }; done_reason: string; prompt_eval_count?: number; eval_count?: number };

async function download(url: string): Promise<Buffer> {
  if (url.startsWith('data:')) return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  const response = await fetch(url);
  if (!response.ok) throw new GroqError('Nu pot lua poza paginii.', 5);
  return Buffer.from(await response.arrayBuffer());
}
/** Aceeași pagină, mărită și cu contrast: literele mici din tabele se văd altfel decât prima dată. */
export async function enlarge(url: string): Promise<string> {
  const { default: sharp } = await import('sharp');
  const image = sharp(await download(url)), { width = 1000, height = 1000 } = await image.metadata(), scale = Math.min(1.5, 2600 / Math.max(width, height));
  return `data:image/jpeg;base64,${(await image.resize(Math.round(width * scale)).greyscale().normalise().sharpen().jpeg({ quality: 90 }).toBuffer()).toString('base64')}`;
}

export const ollama = (url = OLLAMA): Ask => async <T>({ system, user, schema, maxTokens }: Request) => {
  const parts = typeof user === 'string' ? [{ type: 'text' as const, text: user }] : user;
  // Ollama primește pozele separat de text, ca base64.
  const images = await Promise.all(parts.flatMap((p) => (p.type === 'image_url' ? [download(p.image_url.url).then((b) => b.toString('base64'))] : [])));
  const content = parts.flatMap((p) => (p.type === 'text' ? [p.text] : [])).join('\n');
  let response: Response;
  try {
    response = await fetch(`${url}/api/chat`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      // Fără „gândire”: la probă a răspuns la fel de bine, de câteva ori mai repede și fără să se piardă în gânduri.
      body: JSON.stringify({ model: MODEL, stream: false, think: false, format: schema, messages: [{ role: 'system', content: system }, { role: 'user', content, ...(images.length && { images }) }], options: { temperature: 0.1, num_ctx: 8192, num_predict: maxTokens } }),
      signal: AbortSignal.timeout(600_000),
    });
  } catch { throw new GroqError('Ollama nu răspunde pe acest calculator.', 10); }
  if (!response.ok) throw new GroqError('AI-ul de pe calculator a refuzat cererea.', 10, false, (await response.text()).slice(0, 300));
  const body = await response.json() as Reply;
  if (body.done_reason === 'length') throw new GroqError('AI-ul s-a încurcat la această pagină.', 1);
  try { return { data: JSON.parse(body.message.content) as T, usage: { input: body.prompt_eval_count ?? 0, output: body.eval_count ?? 0 } }; } catch { throw new GroqError('AI-ul a trimis un răspuns stricat.', 1); }
};
