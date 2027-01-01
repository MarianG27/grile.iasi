// Testul de admitere: cum se împart grilele, cum trece timpul și ce rămâne salvat.
import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerExam, finishExam, forgetExam, nextExam, parseAttempts, startExam, useAttempts, type Attempt } from '@/lib/attempts';
import { buildExams, clock, duration, EXAM_SIZE, examTime } from '@/lib/exam';
import { getExamInfo, getExams, readManual, readSubject } from '@/lib/content';
import type { Question } from '@/lib/model';

vi.mock('react', () => ({ useSyncExternalStore: (_: unknown, read: () => unknown) => read() }));
const MIN = 60_000, HOUR = 60 * MIN;
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

describe('împărțirea grilelor', () => {
  vi.stubEnv('DOAR_PROBA', '');
  const questions = readManual().flatMap(readSubject), exams = buildExams(questions);
  it('fiecare test are 78 de grile, iar o grilă este într-un singur test', () => {
    expect([questions.length, exams.length, EXAM_SIZE]).toEqual([2300, 29, 78]);
    expect(new Set(exams.map((e) => e.length))).toEqual(new Set([78]));
    expect(new Set(exams.flat().map((q) => q.id)).size).toBe(29 * 78);
  });
  it('fiecare test are trei sau patru grile din fiecare dintre cele 23 de capitole, amestecate', () => {
    for (const exam of exams) {
      const chapters = Map.groupBy(exam, (q) => q.chapter.slug);
      expect([chapters.size, [...new Set([...chapters.values()].map((l) => l.length))].sort()]).toEqual([23, [3, 4]]);
      expect(exam.slice(1).filter((q, i) => q.chapter.slug === exam[i].chapter.slug).length).toBeLessThan(15);
    }
  });
  it('rămâne aceeași de la o publicare la alta', () => {
    // Un test început de un elev trebuie să aibă și mâine aceleași grile. Dacă împărțirea se schimbă (de exemplu, pentru că se adaugă
    // grile), testele vechi nu se mai potrivesc: odată cu amprenta de aici se schimbă și EXAMS_KEY, ca ele să nu mai fie citite.
    expect(createHash('sha256').update(exams.map((e) => e.map((q) => q.id).join()).join('\n')).digest('hex').slice(0, 16)).toBe('b8e96e2303ad6c81');
  });
  it('capitolele mai mari dau mai multe grile, iar cu puține grile este un singur test', () => {
    const make = (chapter: string, n: number) => Array.from({ length: n }, (_, i) => ({ id: `${chapter}${i}`, subject: { slug: 's' }, chapter: { slug: chapter } }));
    for (const exam of buildExams([...make('mic', 20), ...make('mare', 80)], 20)) expect(exam.filter((q) => q.chapter.slug === 'mic').length).toBe(4);
    expect(buildExams(make('mic', 7), 20).map((e) => e.length)).toEqual([7]);
  });
  it('fără grile adevărate, testul se face din cele demonstrative', () => {
    expect(getExams().map((e) => e.length)).toEqual([10]);
    expect(getExamInfo()).toEqual({ total: 1, size: 10, about: '10 grile de biologie, chimie organică și fizică, din toate cele 9 capitole' });
  });
});

describe('timpul', () => {
  it('sunt două minute de grilă, ca la admitere: 90 de grile în 3 ore', () => {
    expect([examTime(90), examTime(EXAM_SIZE)]).toEqual([3 * HOUR, 156 * MIN]);
  });
  it('se scrie ca pe ceas sau pe scurt', () => {
    expect([examTime(78), HOUR, 61_000, 59_400, 1, 0, -5000].map(clock)).toEqual(['2:36:00', '1:00:00', '0:01:01', '0:01:00', '0:00:01', '0:00:00', '0:00:00']);
    expect([examTime(78), 2 * HOUR, 45 * MIN, 100].map(duration)).toEqual(['2\u00a0h 36\u00a0min', '2\u00a0h', '45\u00a0min', '1\u00a0min']);
  });
});

describe('testele salvate', () => {
  const questions = [{ id: 'a', correct: 'A' }, { id: 'b', correct: 'B' }, { id: 'c', correct: 'C' }] as Question[];
  const attempt = (change: Partial<Attempt> = {}): Attempt => ({ start: 1000, end: null, correct: 0, answers: {}, ...change });
  it('un test început primește răspunsuri, se încheie o dată și își numără scorul', () => {
    vi.useFakeTimers({ now: 1_000_000 });
    startExam(4);
    answerExam(4, 'a', 'D');
    answerExam(4, 'a', 'A');
    answerExam(4, 'b', 'C');
    vi.advanceTimersByTime(2 * MIN);
    finishExam(4, questions);
    const done = attempt({ start: 1_000_000, end: 1_000_000 + 2 * MIN, correct: 1, answers: { a: 'A', b: 'C' } });
    expect(useAttempts()).toEqual({ 4: done });
    // După încheiere nu se mai schimbă nimic.
    answerExam(4, 'c', 'C');
    vi.advanceTimersByTime(MIN);
    finishExam(4, questions);
    expect(useAttempts()).toEqual({ 4: done });
    forgetExam(4);
    expect(useAttempts()).toEqual({});
  });
  it('dacă timpul trece cât site-ul este închis, testul se încheie la ora la care trebuia', () => {
    vi.useFakeTimers({ now: 5_000_000 });
    startExam(1);
    vi.advanceTimersByTime(24 * HOUR);
    finishExam(1, questions);
    expect(useAttempts()[1].end).toBe(5_000_000 + 6 * MIN);
    forgetExam(1);
  });
  it('urmează testul început, apoi primul nedat, apoi cel dat cel mai demult', () => {
    expect(nextExam({}, 29)).toBe(1);
    expect(nextExam({ 1: attempt({ end: 5 }), 3: attempt({ end: 6 }) }, 29)).toBe(2);
    expect(nextExam({ 1: attempt({ end: 5 }), 7: attempt() }, 29)).toBe(7);
    expect(nextExam({ 1: attempt({ end: 9 }), 2: attempt({ end: 4 }), 3: attempt({ end: 7 }) }, 3)).toBe(2);
  });
  it('se citesc înapoi, iar ce este stricat se lasă deoparte', () => {
    const good = { 1: attempt({ answers: { 'bar-1001': 'E' } }), 2: attempt({ end: 2000, correct: 1 }) };
    expect(parseAttempts(JSON.stringify(good))).toEqual(good);
    for (const text of [null, '', 'null', '5', '[]', '{', '{"1":null}', '{"1":{"start":"x"}}', '{"x":{"start":1,"end":null,"correct":0,"answers":{}}}', '{"1":{"start":1,"end":null,"correct":0}}', '{"1":{"start":1,"end":null,"correct":0,"answers":{"a":"Z"}}}']) expect([text, parseAttempts(text)]).toEqual([text, {}]);
  });
});
