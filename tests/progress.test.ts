// Progresul și statistica: istoricul rămâne când reiei grile, zilele se numără corect, iar datele de pe două dispozitive se unesc fără să se piardă ceva.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fold, merge, scoreOf, type Entry } from '@/lib/log';
import type { Label, Question } from '@/lib/model';
import { byDay, percent, streakOf } from '@/lib/stats';
import { EXAMS_KEY, SESSION_KEY, STORAGE_KEY } from '@/lib/storage-key';

const at = (text: string) => new Date(text).getTime();
const MIN = 60_000;

describe('jurnalul', () => {
  const log: Entry[] = [[1, 'a', 'B', 1], [2, 'b', 'A', 0], [3, 'b', 'reia', 0], [5, 'a', 'reia', 0], [6, 'a', 'C', 0]];
  it('o grilă reluată iese din progres, dar rămâne în statistică până la noul răspuns', () => {
    expect(fold(log)).toEqual({ answers: { a: { chosen: 'C', correct: false } }, last: { a: { chosen: 'C', correct: false, at: 6 }, b: { chosen: 'A', correct: false, at: 2 } }, tries: 3, right: 1 });
  });
  it('răspunsurile dintr-un test intră în statistică, nu și în progresul pe capitole', () => {
    expect(fold([[1, 'a', 'B', 0], [2, 'a', 'c', 1], [2, 'b', 'd', 0]])).toEqual({ answers: { a: { chosen: 'B', correct: false } }, last: { a: { chosen: 'C', correct: true, at: 2 }, b: { chosen: 'D', correct: false, at: 2 } }, tries: 3, right: 1 });
  });
  it('se unește la fel, oricare parte ar fi prima, fără rânduri repetate', () => {
    const one = log.slice(0, 4), two = log.slice(2);
    expect(merge(one, two)).toEqual(log);
    expect(merge(two, one)).toEqual(log);
    expect(merge(log, two)).toBe(log);
  });
  it('numără doar grilele cerute', () => {
    expect(scoreOf(['a', 'b', 'c'], { a: { chosen: 'A', correct: true }, b: { chosen: 'A', correct: false }, z: { chosen: 'A', correct: true } })).toEqual({ solved: 2, correct: 1, wrong: 1 });
  });
});

describe('statistica', () => {
  it('zilele sunt cele din calendar, și la schimbarea orei, iar ce este mai vechi sau fără dată nu intră', () => {
    // La 25 octombrie 2026, în România, ziua are 25 de ore.
    const now = new Date(2026, 9, 26, 12), entries: Entry[] = [[0, 'x', 'A', 1], [at('2026-10-23T23:59:59'), 'x', 'A', 1], [at('2026-10-24T00:00:00'), 'a', 'A', 1], [at('2026-10-25T00:00:00'), 'b', 'A', 0], [at('2026-10-25T23:59:59'), 'c', 'b', 1], [at('2026-10-26T00:00:00'), 'd', 'B', 1], [at('2026-10-26T09:00:00'), 'd', 'reia', 0]];
    expect(byDay(entries, 3, now).map((d) => [d.date.getDate(), d.right, d.wrong])).toEqual([[24, 1, 0], [25, 1, 1], [26, 1, 0]]);
    expect(byDay([], 30, now)).toHaveLength(30);
  });
  it('zilele la rând se numără până azi, iar cele până ieri încă nu s-au pierdut', () => {
    const now = new Date(2026, 9, 27, 8), day = (d: number, what: 'A' | 'reia' = 'A'): Entry => [new Date(2026, 9, d, 21, 30).getTime(), `g${d}`, what, 1], on = (...days: number[]) => streakOf(days.map((d) => day(d)), now);
    expect(on()).toEqual({ days: 0, best: 0, today: false });
    expect(on(24, 25, 26)).toEqual({ days: 3, best: 3, today: false });
    expect(streakOf([day(25), day(26), [now.getTime(), 'azi', 'A', 1]], now)).toEqual({ days: 3, best: 3, today: true });
    expect(on(10, 11, 12, 13, 25)).toEqual({ days: 0, best: 4, today: false });
    // Peste granița dintre luni, apoi răspunsuri fără dată și reluări, care nu sunt zile de lucru.
    expect(streakOf([[new Date(2026, 8, 30, 12).getTime(), 'a', 'A', 1], [new Date(2026, 9, 1, 12).getTime(), 'b', 'A', 0]], new Date(2026, 9, 1, 13))).toEqual({ days: 2, best: 2, today: true });
    expect(streakOf([[0, 'a', 'A', 1], day(26, 'reia')], now)).toEqual({ days: 0, best: 0, today: false });
  });
  it('procentele se rotunjesc, iar fără răspunsuri nu se împarte la zero', () => { expect([percent(2, 3), percent(1, 1), percent(0, 0)]).toEqual([67, 100, 0]); });
});

describe('ce rămâne în browser', () => {
  let kept: Map<string, string>;
  const load = async () => { vi.resetModules(); return { ...await import('@/lib/progress'), ...await import('@/lib/attempts') }; };
  const user = (id: string) => kept.set(SESSION_KEY, JSON.stringify({ user: { id, email: `${id}@exemplu.ro` } }));
  const exams = (key = EXAMS_KEY) => JSON.parse(kept.get(key)!).attempts as { number: number; end: number | null; correct: number }[];
  beforeEach(() => {
    for (const name of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_GOOGLE_CLIENT_ID']) vi.stubEnv(name, 'proba');
    kept = new Map();
    vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {}, localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } } });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers(); });

  it('progresul din versiunea veche se păstrează, fără o dată inventată', async () => {
    const { parseSaved } = await load();
    expect(parseSaved(JSON.stringify({ answers: { 'bio-001': { chosen: 'B', correct: true }, 'bio-002': { chosen: 'A', correct: false } }, resume: { id: 'bio-004', href: '/rezolva/3/?grila=bio-004', where: 'Ai rămas la Biologie, grila 4', stem: 'Glucoza' } }))).toEqual({ log: [[0, 'bio-001', 'B', 1], [0, 'bio-002', 'A', 0]], resume: { id: 'bio-004', stem: 'Glucoza' }, unsent: [], since: null });
  });
  it('datele stricate înseamnă progres gol, nu o eroare', async () => {
    const { parseSaved, parseExams } = await load();
    for (const text of [null, '', 'null', '5', '[]', '{', '{"answers":null}', '{"answers":{"x":null}}', '{"answers":{"x":{"chosen":1}}}', '{"answers":{"x":{"chosen":"reia","correct":true}}}', '{"answers":{"x":{"chosen":"b","correct":true}}}', '{"resume":5}', '{"resume":{"id":1}}', '{"log":5}', '{"log":[1,[],["x"],[1,"a","Z",1],[-1,"a","A",1],[1,"","A",1]]}']) expect([text, parseSaved(text)]).toEqual([text, { log: [], resume: null, unsent: [], since: null }]);
    for (const text of [null, '', 'null', '5', '[]', '{', '{"1":null}', '{"1":{"start":"x"}}', '{"x":{"start":1,"end":null,"correct":0,"answers":{}}}', '{"1":{"start":1,"end":null,"correct":0}}', '{"1":{"start":1,"end":null,"correct":0,"answers":{"a":"Z"}}}', '{"attempts":5,"unsent":"x"}', '{"attempts":[null,5,{"number":1}]}']) expect([text, parseExams(text)]).toEqual([text, { attempts: [], unsent: [], since: null }]);
  });
  it('fiecare cont are copia lui pe dispozitiv, separat de vizitator', async () => {
    const p = await load();
    p.saveAnswer('a', { chosen: 'A', correct: true });
    user('ana');
    expect(p.unsentEntries()).toEqual([]);
    p.saveAnswer('b', { chosen: 'B', correct: false });
    expect(p.unsentEntries().map((e) => e.slice(1))).toEqual([['b', 'B', 0]]);
    user('ion');
    expect(p.unsentEntries()).toEqual([]);
    expect([...kept.keys()].sort()).toEqual([STORAGE_KEY, SESSION_KEY, `${STORAGE_KEY}:ana`].sort());
    expect(p.visitorLog().map((e) => e[1])).toEqual(['a']);
  });
  it('cât timp conturile nu sunt pornite, nici administratorul intrat nu își vede progresul mutat', async () => {
    vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', '');
    user('admin');
    const p = await load();
    p.saveAnswer('a', { chosen: 'A', correct: true });
    expect([p.unsentEntries(), p.visitorLog().length, kept.has(`${STORAGE_KEY}:admin`)]).toEqual([[], 1, false]);
  });
  it('progresul de vizitator se aduce o singură dată în cont și așteaptă să plece', async () => {
    const p = await load();
    p.saveAnswer('a', { chosen: 'A', correct: true });
    p.importVisitor();
    expect(p.visitorLog()).toHaveLength(1);
    user('ana');
    p.saveAnswer('b', { chosen: 'B', correct: false });
    p.importVisitor();
    expect([p.unsentEntries().map((e) => e[1]).sort(), p.visitorLog(), kept.has(STORAGE_KEY)]).toEqual([['a', 'b'], [], false]);
  });
  it('ce a plecat nu mai așteaptă, iar ce vine de pe alt dispozitiv se adaugă', async () => {
    const p = await load();
    user('ana');
    p.saveAnswer('a', { chosen: 'A', correct: true });
    const sent = p.unsentEntries();
    p.saveAnswer('b', { chosen: 'B', correct: false });
    p.markSent(sent);
    expect(p.unsentEntries().map((e) => e[1])).toEqual(['b']);
    p.receive([...sent, [5, 'c', 'C', 1]], '2026-12-30T10:00:00.000Z');
    const saved = p.parseSaved(kept.get(`${STORAGE_KEY}:ana`)!);
    expect([saved.log.map((e) => e[1]), saved.since]).toEqual([['c', 'a', 'b'], '2026-12-30T10:00:00.000Z']);
    p.forgetProgress('ana');
    expect(kept.has(`${STORAGE_KEY}:ana`)).toBe(false);
  });
  it('un ceas dat înapoi nu face ca un răspuns nou să pară mai vechi', async () => {
    const p = await load(), clock = vi.spyOn(Date, 'now');
    clock.mockReturnValue(5000); p.saveAnswer('a', { chosen: 'A', correct: false });
    clock.mockReturnValue(1000); p.startAgain(['a']); p.saveAnswer('a', { chosen: 'B', correct: true });
    expect(fold(p.visitorLog()).last.a).toEqual({ chosen: 'B', correct: true, at: 5002 });
    clock.mockRestore();
  });

  const questions = [{ id: 'a', correct: 'A' }, { id: 'b', correct: 'B' }, { id: 'c', correct: 'C' }] as Question[];
  it('un test început primește răspunsuri, se încheie o dată, își numără scorul și intră în statistică', async () => {
    const p = await load();
    vi.useFakeTimers({ now: 1_000_000 });
    p.startExam(4, 3);
    for (const [id, label] of [['a', 'D'], ['a', 'A'], ['b', 'C']] as [string, Label][]) p.answerExam(4, id, label);
    vi.advanceTimersByTime(2 * MIN);
    p.finishExam(4, questions);
    const end = 1_000_000 + 2 * MIN, done = { number: 4, size: 3, start: 1_000_000, end, correct: 1, answers: { a: 'A', b: 'C' } };
    // După încheiere nu se mai schimbă nimic.
    p.answerExam(4, 'c', 'C');
    vi.advanceTimersByTime(MIN);
    p.finishExam(4, questions);
    expect(exams()).toEqual([done]);
    expect(p.visitorLog()).toEqual([[end, 'a', 'a', 1], [end, 'b', 'c', 0]]);
    // Dat din nou, cel vechi rămâne în istoric. Dacă renunță la cel nou, cel vechi nu se atinge.
    p.startExam(4, 3);
    expect(exams().map((a) => a.end)).toEqual([end, null]);
    p.dropExam(4);
    expect(exams()).toEqual([done]);
  });
  it('dacă timpul trece cât site-ul este închis, testul se încheie la ora la care trebuia', async () => {
    const p = await load();
    vi.useFakeTimers({ now: 5_000_000 });
    p.startExam(1, 3);
    vi.advanceTimersByTime(24 * 60 * MIN);
    p.finishExam(1, questions);
    expect(exams()[0].end).toBe(5_000_000 + 6 * MIN);
  });
  it('urmează testul început, apoi primul nedat, apoi cel dat cel mai demult', async () => {
    const { nextExam } = await load(), given = (number: number, start: number, end: number | null = start + 1) => ({ number, size: 3, start, end, correct: 0, answers: {} });
    expect(nextExam([], 29)).toBe(1);
    expect(nextExam([given(1, 5), given(3, 6)], 29)).toBe(2);
    expect(nextExam([given(1, 5), given(7, 8, null)], 29)).toBe(7);
    expect(nextExam([given(2, 1), given(3, 4), given(1, 9), given(2, 12)], 3)).toBe(3);
  });
  it('testele salvate de prima versiune se citesc mai departe', async () => {
    const { parseExams } = await load();
    expect(parseExams(JSON.stringify({ 2: { start: 50, end: 90, correct: 1, answers: { x: 'A' } }, 1: { start: 10, end: null, correct: 0, answers: {} } })).attempts).toEqual([{ number: 1, size: 78, start: 10, end: null, correct: 0, answers: {} }, { number: 2, size: 78, start: 50, end: 90, correct: 1, answers: { x: 'A' } }]);
  });
  it('testele încheiate așteaptă să ajungă în cont, iar cele de pe alt dispozitiv se adaugă', async () => {
    const p = await load();
    vi.useFakeTimers({ now: 1_000_000 });
    p.startExam(1, 3);
    p.finishExam(1, questions);
    expect([p.unsentExams(), p.visitorExams().length]).toEqual([[], 1]);
    user('ana');
    p.importVisitorExams();
    vi.advanceTimersByTime(MIN);
    p.startExam(2, 3);
    expect([p.unsentExams().map((a) => a.number), p.visitorExams()]).toEqual([[1], []]);
    p.markExamsSent(p.unsentExams());
    p.receiveExams([{ number: 5, size: 3, start: 7, end: 8, correct: 2, answers: {} }], 'x');
    expect([p.unsentExams(), exams(`${EXAMS_KEY}:ana`).map((a) => a.number)]).toEqual([[], [5, 1, 2]]);
  });
});

it('numele și poza vin din sesiunea Google, iar fără ele rămâne începutul emailului', async () => {
  const { parseAccount } = await import('@/lib/session'), of = (about: object) => parseAccount(JSON.stringify({ user: { id: 'x', email: 'ana.pop@exemplu.ro', user_metadata: about } }));
  expect(of({ full_name: 'Ana Pop', avatar_url: 'https://lh3.googleusercontent.com/a/x' })).toEqual({ id: 'x', email: 'ana.pop@exemplu.ro', name: 'Ana Pop', photo: 'https://lh3.googleusercontent.com/a/x' });
  expect(of({ picture: 'javascript:alert(1)' })).toMatchObject({ name: 'ana.pop', photo: null });
  for (const text of [null, '', '{}', '{"user":5}', '{"user":{"id":1}}']) expect(parseAccount(text)).toBeNull();
});
