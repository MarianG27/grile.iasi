// AI-ul de pe calculator: ce îi trimitem și ce spunem când lipsește ceva.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Request } from '../supabase/functions/_shared/groq.ts';
import { missing } from '../scripts/cititor.ts';
import { MODEL, ollama } from '../scripts/ollama.ts';

const request = (change: Partial<Request> = {}): Request => ({ model: 'orice', system: 'reguli', user: 'întrebare', schema: { type: 'object' }, effort: 'medium', maxTokens: 700, ...change });
const reply = (content: string, done_reason = 'stop') => Response.json({ message: { content }, done_reason, prompt_eval_count: 5, eval_count: 7 });
const net = (work: (url: string, init?: RequestInit) => Response | Promise<Response>) => { const calls: { url: string; body: Record<string, unknown> }[] = []; vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => { calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : {} }); return work(url, init); }); return calls; };
const problem = (work: Promise<unknown>) => work.then(() => null, (e) => ({ message: e.message, retryIn: e.retryIn, busy: e.busy }));
afterEach(() => vi.unstubAllGlobals());

describe('cererea către Ollama', () => {
  it('o pagină merge la modelul care vede, cu poza separată de text și cu forma cerută', async () => {
    const calls = net((url) => (url.includes('/api/chat') ? reply('{"ok": true}') : new Response(Buffer.from('poza'))));
    const { data, usage } = await ollama('http://aici')(request({ user: [{ type: 'text', text: 'Transcrie' }, { type: 'image_url', image_url: { url: 'https://proba/pagina.jpg' } }] }));
    expect([data, usage]).toEqual([{ ok: true }, { input: 5, output: 7 }]);
    expect(calls.map((c) => c.url)).toEqual(['https://proba/pagina.jpg', 'http://aici/api/chat']);
    expect(calls[1].body).toMatchObject({ model: MODEL, think: false, stream: false, format: { type: 'object' }, options: { num_predict: 700 }, messages: [{ role: 'system', content: 'reguli' }, { role: 'user', content: 'Transcrie', images: [Buffer.from('poza').toString('base64')] }] });
  });
  it('o cerere fără poză nu trimite una goală', async () => {
    const calls = net(() => reply('{}'));
    await ollama('http://aici')(request());
    expect(calls[0].body).toMatchObject({ model: MODEL, think: false });
    expect(JSON.stringify(calls[0].body)).not.toContain('images');
  });
  it('un răspuns tăiat sau stricat se reia, iar Ollama oprit nu blochează coada', async () => {
    net(() => reply('{"grile": [', 'length')); expect(await problem(ollama()(request()))).toMatchObject({ retryIn: 1, busy: false });
    net(() => reply('nu e json')); expect(await problem(ollama()(request()))).toMatchObject({ retryIn: 1, busy: false });
    net(() => { throw new TypeError('fetch failed'); }); expect(await problem(ollama()(request()))).toMatchObject({ message: 'Ollama nu răspunde pe acest calculator.', busy: false });
  });
});

describe('ce lipsește pe calculator', () => {
  it('spune pe înțeles ce este de făcut', async () => {
    net(() => { throw new TypeError('fetch failed'); }); expect(await missing()).toContain('Ollama nu este pornit');
    net(() => Response.json({ models: [{ name: 'altul:1b' }] })); expect(await missing()).toBe(`Lipsește AI-ul. Descarcă-l cu: ollama pull ${MODEL}`);
    net(() => Response.json({ models: [{ name: MODEL }] })); expect(await missing()).toBeNull();
  });
});
