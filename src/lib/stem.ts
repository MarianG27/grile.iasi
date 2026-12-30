/** O afirmație din enunț, cu semnul ei: „1.” și „este secretat de adenohipofiză”. */
export type Statement = { mark: string; text: string };
const NUMBERS = Array.from({ length: 14 }, (_, i) => String(i + 1));

/**
 * Desparte „Alegeți…: 1. una; 2. alta; 3. a treia a. … b. … c. …” în întrebare și liste.
 * Enunțul rămâne întreg dacă nu are cel puțin trei semne la rând. Ce este scris pe rândul următor („unde: c – viteza luminii”) este o lămurire.
 */
export function splitStem(stem: string): { lead: string; lists: Statement[][]; note: string } {
  /** Semnele găsite în ordine, de la o poziție încolo: 1, apoi 2, apoi 3. */
  const run = (from: number, marks: string[]) => {
    const found: { mark: string; start: number; end: number }[] = [];
    for (const mark of marks) {
      const next = new RegExp(`(?<=^|[\\s;:,.])${mark}\\.\\s`, 'g');
      next.lastIndex = found.at(-1)?.end ?? from;
      const hit = next.exec(stem);
      if (!hit) break;
      found.push({ mark: `${mark}.`, start: hit.index, end: hit.index + hit[0].length });
    }
    return found.length >= 3 ? found : [];
  };
  const numbers = run(0, NUMBERS), from = numbers.at(-1)?.end ?? 0;
  const lower = run(from, [...'abcdef']), letters = lower.length ? lower : run(from, [...'ABCDEF']);
  const all = [...numbers, ...letters], lead = all.length ? stem.slice(0, all[0].start).trim() : '';
  if (!lead) { const [question, ...rest] = stem.split('\n'); return { lead: question, lists: [], note: rest.join(' ') }; }
  const items = all.map((x, i): Statement => ({ mark: x.mark, text: stem.slice(x.end, all[i + 1]?.start).trim().replace(/[;,]$/, '') }));
  return { lead, lists: [items.slice(0, numbers.length), items.slice(numbers.length)].filter((list) => list.length), note: '' };
}
