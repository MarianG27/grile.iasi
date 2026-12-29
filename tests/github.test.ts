// Publicarea pe GitHub, fără internet: ce trimitem și ce se întâmplă când ceva nu merge.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { publishAll } from '../supabase/functions/_shared/github.ts';

const text = (slug: string) => readFileSync(path.resolve(import.meta.dirname, `../content/${slug}.json`), 'utf8').replaceAll('\r\n', '\n');
const question = { id: 'x', public_id: null, subject: 'Biologie', chapter: 'Sângele', stem: 'Hematiile conțin:', options: ['a', 'b', 'c', 'd', 'e'], answer: 'A', explanation: 'Explicație.', why: { B: 'Nu.', C: 'Nu.', D: 'Nu.', E: 'Nu.' } };
const now = { data: { repository: { ref: { target: { oid: 'abc123' } }, f0: { text: text('biologie') }, f1: { text: text('chimie-organica') }, f2: { text: text('fizica') } } } };
const github = (...replies: [number, unknown][]) => { const sent: { headers: Record<string, string>; body: { query: string; variables: Record<string, unknown> } }[] = []; vi.stubGlobal('fetch', vi.fn(async (_: string, init: RequestInit) => { sent.push({ headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) }); const [status, body] = replies.shift()!; return new Response(JSON.stringify(body), { status }); })); return sent; };
const database = (approved: object[]) => { const calls: [string, unknown][] = []; return { calls, rpc: async <T>(name: string, args?: Record<string, unknown>) => { calls.push([name, args]); return (name === 'publishable' ? approved : []) as T[]; } }; };
afterEach(() => { vi.unstubAllGlobals(); });

describe('publicarea pe GitHub', () => {
  it('trimite doar fișierul schimbat, peste versiunea citită, apoi marchează grilele', async () => {
    const sent = github([200, now], [200, { data: { createCommitOnBranch: { commit: { oid: 'nou' } } } }]);
    const { rpc, calls } = database([question]);
    expect(await publishAll(rpc, 'cineva/site', 'cheie')).toBe(1);
    const input = sent[1].body.variables.input as { expectedHeadOid: string; branch: object; fileChanges: { additions: { path: string; contents: string }[] } };
    expect([input.expectedHeadOid, input.branch, input.fileChanges.additions.map((a) => a.path)]).toEqual(['abc123', { repositoryNameWithOwner: 'cineva/site', branchName: 'main' }, ['content/biologie.json']]);
    const written = Buffer.from(input.fileChanges.additions[0].contents, 'base64').toString('utf8');
    expect(written).toContain('"nume": "Sângele"');
    expect(JSON.stringify(sent[0].body)).not.toContain('cheie');
    expect(calls.at(-1)).toEqual(['mark_published', { codes: { x: 'bio-005' } }]);
  });
  it('când nu s-a schimbat nimic, nu face o modificare goală', async () => {
    const sent = github([200, now]);
    const { rpc, calls } = database([]);
    expect(await publishAll(rpc, 'cineva/site', 'cheie')).toBe(0);
    expect([sent.length, calls.at(-1)]).toEqual([1, ['mark_published', { codes: {} }]]);
  });
  it('dacă GitHub refuză, spune de ce și nu marchează nimic ca publicat', async () => {
    const cases: [[number, unknown][], RegExp][] = [
      [[[401, {}]], /expirat/], [[[200, { data: { repository: null } }]], /Nu găsesc/],
      [[[200, now], [200, { errors: [{ type: 'STALE_DATA', message: 'x' }] }]], /din nou/], [[[200, now], [200, { errors: [{ type: 'FORBIDDEN', message: 'x' }] }]], /drept de scriere/],
    ];
    for (const [replies, message] of cases) {
      github(...replies);
      const { rpc, calls } = database([question]);
      await expect(publishAll(rpc, 'cineva/site', 'cheie')).rejects.toThrow(message);
      expect(calls.map(([name]) => name)).not.toContain('mark_published');
    }
  });
});
