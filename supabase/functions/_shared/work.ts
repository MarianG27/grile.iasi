// Un pas de lucru: citește o pagină, unește un document sau cere răspunsuri pentru câteva grile. Se apelează iar și iar, până nu mai este nimic.
import { GroqError, MAX_ATTEMPTS, type Ask } from './groq.ts';
import { joinPages } from './join.ts';
import { readPage, type Letter, type Reader, type ReadPage } from './read.ts';
import { secondOpinion, SOLVE_BATCH, solveQuestions, type Catalog, type Solved } from './solve.ts';

export type Tools = {
  /** Funcțiile din baza de date. */
  rpc: <T>(name: string, args?: Record<string, unknown>) => Promise<T[]>;
  /** Un link care expiră repede, către poza unei pagini. */
  imageUrl: (document: string, page: number) => Promise<string>;
  ask: Ask;
  /** Cum citește o pagină. Dacă lipsește, ca pentru planul gratuit Groq. */
  read?: Reader;
  catalog: Catalog;
};
export type Did = 'pagina' | 'unire' | 'raspunsuri' | 'pauza' | null;

const reason = (e: unknown) => { if (e instanceof GroqError) { if (e.detail) console.error('groq:', e.detail); return e; } console.error('pas de lucru:', e); return new GroqError('Ceva nu a mers. Încearcă din nou pagina.', 5); };

/** Ce îi spunem administratorului despre un răspuns care nu era în document. */
const opinion = (first: Letter, second: Letter | null) => (second === null ? 'Răspuns propus de un singur AI, nu era în document.' : first === second ? 'Răspuns propus de AI, nu era în document. Două modele au ajuns la el.' : `Atenție: un model AI zice ${first}, altul zice ${second}. Verifică în carte.`);

async function solveSome({ rpc, ask, catalog }: Tools): Promise<Did> {
  type Row = { id: string; first_page: number; number: number | null; section: string | null; stem: string; options: string[]; answer: Letter | null };
  const questions = (await rpc<Row>('claim_questions', { amount: SOLVE_BATCH })).sort((a, b) => a.first_page - b.first_page || (a.number ?? 0) - (b.number ?? 0));
  if (!questions.length) return null;
  for (let attempt = 1; ; attempt++) {
    try {
      const { solved } = await solveQuestions(questions.map((q) => ({ stem: q.stem, options: q.options, given: q.answer, section: q.section })), catalog, ask);
      // Unde documentul nu spune răspunsul, întrebăm și al doilea model. Dacă nu poate răspunde acum, mergem mai departe fără el.
      const open = questions.filter((q) => !q.answer);
      const second = new Map(open.length ? await secondOpinion(open, ask).then(({ answers }) => open.map((q, i) => [q.id, answers[i]] as const), () => []) : []);
      const warnings = (s: Solved | null, q: Row) => [
        ...(!s ? ['AI-ul nu a putut răspunde la această grilă.'] : q.answer ? (s.sure ? [] : ['AI-ul nu este de acord cu răspunsul din document. Verifică-l.']) : [opinion(s.answer, second.get(q.id) ?? null)]),
        ...(s && !s.chapter ? ['Alege capitolul.'] : []),
      ];
      await rpc('save_answers', { answers: questions.map((q, i) => ({ id: q.id, ...solved[i], warnings: warnings(solved[i], q) })) });
      return 'raspunsuri';
    } catch (e) {
      const error = reason(e);
      if (!error.busy && error.retryIn !== null && attempt < MAX_ATTEMPTS) continue;
      await rpc('questions_failed', { ids: questions.map((q) => q.id), message: error.message, retry_seconds: error.retryIn, busy: error.busy });
      return error.busy ? 'pauza' : 'raspunsuri';
    }
  }
}

export async function workOnce(tools: Tools): Promise<Did> {
  const { rpc, imageUrl, ask, read = readPage } = tools;
  const [page] = await rpc<{ id: string; document_id: string; number: number; attempts: number; result: ReadPage | null }>('claim_page');
  if (page) {
    try {
      const { page: content, more } = await read(await imageUrl(page.document_id, page.number), ask, page.result ?? undefined, page.attempts);
      await rpc('save_page', { page: page.id, content, finished: !more });
      return 'pagina';
    } catch (e) {
      const error = reason(e);
      await rpc('page_failed', { page: page.id, message: error.message, retry_seconds: error.retryIn, busy: error.busy });
      return error.busy ? 'pauza' : 'pagina';
    }
  }
  const [document] = await rpc<string>('next_to_join');
  if (document) {
    const pages = await rpc<{ number: number; content: ReadPage }>('read_pages', { document });
    await rpc('add_questions', { document, drafts: joinPages(pages.map((p) => ({ number: p.number, ...p.content }))) });
    return 'unire';
  }
  return solveSome(tools);
}
