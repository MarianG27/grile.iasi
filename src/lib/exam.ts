// Testul de admitere: din ce este făcut și cât durează. Aceleași reguli la pregătirea paginilor și în browser.

export const EXAM_SIZE = 78;
/** La admiterea de la Iași sunt 90 de grile în 3 ore, adică două minute de grilă. Testul păstrează ritmul. */
const PER_QUESTION = 2 * 60_000;
export const examTime = (size: number) => size * PER_QUESTION;
export const examHref = (number: number | string) => `/test/${number}/`;

/** Amestecă mereu la fel pentru același cuvânt, ca un test început ieri să fie același și astăzi. */
function shuffle<T>(list: T[], seed: string): T[] {
  let state = [...seed].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619), 2166136261);
  const random = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

type Placed = { subject: { slug: string }; chapter: { slug: string } };
/** Împarte grilele în teste. Fiecare test are grile din toate capitolele, după mărimea lor, iar o grilă este într-un singur test. */
export function buildExams<T extends Placed>(questions: T[], size = EXAM_SIZE): T[][] {
  const chapters = new Map<string, T[]>();
  for (const q of questions) { const key = `${q.subject.slug}/${q.chapter.slug}`; chapters.set(key, chapters.get(key) ?? []); chapters.get(key)!.push(q); }
  // Grilele fiecărui capitol se întind la distanțe egale pe tot șirul. Orice bucată tăiată din el are de toate.
  const row = [...chapters].flatMap(([key, list]) => shuffle(list, key).map((q, i) => ({ q, at: (i + 0.5) / list.length }))).sort((a, b) => a.at - b.at).map(({ q }) => q);
  return Array.from({ length: Math.max(1, Math.floor(row.length / size)) }, (_, i) => shuffle(row.slice(i * size, (i + 1) * size), `testul ${i + 1}`));
}

/** Cât a mai rămas: 2:36:00. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n, i) => (i ? String(n).padStart(2, '0') : n)).join(':');
}
/** O durată scrisă scurt: 2 h 36 min. Numărul rămâne lângă unitatea lui. */
export function duration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000)), hours = Math.floor(minutes / 60);
  return [hours && `${hours}\u00a0h`, minutes % 60 && `${minutes % 60}\u00a0min`].filter(Boolean).join(' ');
}
