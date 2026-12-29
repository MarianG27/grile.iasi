// Pune paginile cap la cap: unește grilele tăiate între două pagini și leagă baremul de grile. Fără AI, doar reguli.
import { LETTERS, type KeyEntry, type Letter, type ReadPage, type ReadQuestion } from './read.ts';

export type Draft = {
  firstPage: number; lastPage: number;
  number: number | null;
  section: string | null;
  stem: string;
  options: string[];
  /** Răspunsul din document: din barem sau marcat pe pagină. */
  given: Letter | null;
  /** De ce trebuie privită atent. */
  warnings: string[];
};
type Page = ReadPage & { number: number };

const fold = (t: string | null) => (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** „Răspunsuri corecte” sau „Barem” nu spune despre ce capitol este vorba, deci nu este un titlu. */
const nameOf = (section: string | null) => { const title = fold(section); return title.split(' ').every((w) => /^(raspuns|barem|corect|gril|solutii|chei|teste?$|de$|la$|si$|cu$)/.test(w)) ? '' : title; };

/** Bucăți cu aceeași numerotare: una nouă începe când numărul o ia de la capăt și, dacă titlurile contează, când se schimbă titlul. */
function runs<T extends { number: number | null; section: string | null }>(items: T[], byTitle = true): { title: string; items: T[] }[] {
  const out: { title: string; items: T[]; last: number }[] = [];
  for (const item of items) {
    const now = out.at(-1), title = byTitle ? nameOf(item.section) : '';
    const restarts = now && item.number !== null && item.number <= now.last;
    if (!now || restarts || (title && now.title && title !== now.title)) out.push({ title: title || (restarts ? '' : now?.title ?? ''), items: [], last: 0 });
    const run = out.at(-1)!;
    run.title ||= title;
    run.items.push(item);
    if (item.number !== null) run.last = item.number;
  }
  return out;
}

/**
 * Leagă fiecare bucată de barem de bucata ei de grile: după titlu sau, când sunt la fel de multe, după ordine. Un barem fără titluri
 * se ia numai după numerotare: un test cu grilele 1–60 din mai multe capitole are, la sfârșit, un singur șir de răspunsuri.
 */
function attachKey(drafts: Draft[], key: KeyEntry[]): void {
  if (!key.length) return;
  const byTitle = key.some((k) => nameOf(k.section));
  const questions = runs(drafts, byTitle), answers = runs(key, byTitle);
  for (const [i, run] of questions.entries()) {
    const titled = run.title ? answers.filter((a) => a.title && (a.title === run.title || a.title.includes(run.title) || run.title.includes(a.title))) : [];
    const match = titled.length === 1 ? titled[0] : answers.length === questions.length ? answers[i] : null;
    for (const draft of run.items) {
      const entry = match?.items.find((k) => k.number === draft.number), found = entry?.answer ?? null;
      if (entry && entry.other !== undefined) draft.warnings.push(`Litera din barem se vede greu: ${entry.answer}${entry.other ? ` sau ${entry.other}` : ''}. Verifică în carte.`);
      if (found && draft.given && found !== draft.given) draft.warnings.push('Pe pagină este marcată altă variantă decât în barem.');
      if (found) draft.given = found; else if (!draft.given) draft.warnings.push('Nu i-am găsit răspunsul în barem.');
    }
  }
}

const draftOf = (q: ReadQuestion, page: number): Draft => ({ firstPage: page, lastPage: page, number: q.number, section: q.section, stem: q.stem, options: q.options, given: q.marked, warnings: [] });

export function joinPages(pages: Page[]): Draft[] {
  const sorted = [...pages].sort((a, b) => a.number - b.number);
  const drafts: Draft[] = [];
  let open: Draft | null = null;
  let section: string | null = null;
  for (const page of sorted) {
    for (const [i, q] of page.questions.entries()) {
      section = q.section ?? section;
      const last = i === page.questions.length - 1;
      // A doua jumătate: prima grilă de pe pagină, după una rămasă neterminată pe pagina dinainte.
      if (i === 0 && open && open.lastPage === page.number - 1 && (q.cut || !q.stem || q.number === null || q.number === open.number)) {
        open.stem = open.options.length ? open.stem : `${open.stem} ${q.stem}`.trim();
        open.options = [...open.options, ...q.options];
        open.given ??= q.marked ? LETTERS[LETTERS.indexOf(q.marked) + open.options.length - q.options.length] ?? null : null;
        open.lastPage = page.number;
        open.warnings.push('Grila era pe două pagini. Verifică dacă s-a unit bine.');
        open = null;
        continue;
      }
      const draft = { ...draftOf(q, page.number), section };
      drafts.push(draft);
      open = last && (q.cut || q.options.length < 5) ? draft : null;
    }
    if (!page.questions.length) open = null;
  }
  attachKey(drafts, sorted.flatMap((p) => p.key));
  for (const d of drafts) {
    if (!d.stem) d.warnings.push('Lipsește enunțul.');
    if (d.options.length !== 5) d.warnings.push(`Are ${d.options.length === 1 ? 'o singură variantă' : `${d.options.length} variante`}, nu cinci.`);
    d.options = d.options.slice(0, 5);
    if (d.given && LETTERS.indexOf(d.given) >= d.options.length) d.given = null;
  }
  return drafts;
}
