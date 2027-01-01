// Cifrele din pagina de statistici, toate calculate din jurnal. Zilele sunt cele din calendarul elevului, nu câte 24 de ore.
import { isAnswer, type Entry } from './log';

const dayOf = (at: number | Date) => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const shift = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);

export type Day = { date: Date; right: number; wrong: number };
/** Răspunsurile din ultimele `count` zile, ziua de azi fiind ultima. */
export function byDay(log: Entry[], count: number, now = new Date()): Day[] {
  const days = Array.from({ length: count }, (_, i): Day => ({ date: shift(now, i - count + 1), right: 0, wrong: 0 }));
  for (let i = log.length - 1; i >= 0 && log[i][0] >= days[0].date.getTime(); i--) {
    if (!isAnswer(log[i])) continue;
    const day = days.findLast((d) => log[i][0] >= d.date.getTime())!;
    if (log[i][3]) day.right += 1; else day.wrong += 1;
  }
  return days;
}

export type Streak = { days: number; best: number; /** A răspuns și azi. Altfel, șirul de ieri se mai poate continua. */ today: boolean };
/** Câte zile la rând s-a lucrat, până azi sau până ieri, și cel mai lung șir de până acum. */
export function streakOf(log: Entry[], now = new Date()): Streak {
  const active = new Set(log.filter((e) => isAnswer(e) && e[0] > 0).map((e) => dayOf(e[0]).getTime())), today = active.has(dayOf(now).getTime());
  const back = (from: Date) => { let n = 0; while (active.has(shift(from, -n).getTime())) n += 1; return n; };
  // Fiecare șir se numără o singură dată, de la ultima lui zi.
  const best = Math.max(0, ...[...active].filter((d) => !active.has(shift(new Date(d), 1).getTime())).map((d) => back(new Date(d))));
  return { days: back(today ? now : shift(now, -1)), best, today };
}

/** Procentul, rotunjit. Nimic rezolvat înseamnă zero. */
export const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
