// Forma grilelor, folosită atât pe server, cât și în browser. Conținutul propriu-zis stă în folderul content/.

export const LABELS = ['A', 'B', 'C', 'D', 'E'] as const;
export type Label = (typeof LABELS)[number];

type Place = { slug: string; name: string };
export type Option = { label: Label; text: string };
export type Question = {
  id: string;
  stem: string;
  options: Option[];
  correct: Label;
  /** Desenul din carte, ca imagine scrisă direct în adresă: data:image/png;base64,… */
  figure: string | null;
  demo: boolean;
  /** Cartea din care este luată sau după care este scrisă, cu locul din ea. */
  source: string | null;
  subject: Place;
  chapter: Place;
};

/** `href` au doar materiile și capitolele din cont. Cele publice stau la adresele din links.ts. */
export type Chapter = Place & { ids: string[]; href?: string };
export type Subject = Place & { chapters: Chapter[]; total: number; /** Are numai grile demonstrative. */ demo: boolean; href?: string };

/** Ce grile se văd: toate, o materie sau un capitol. */
export type Filter = { subject: string | null; chapter: string | null };
/** Un set de rezolvat are cel mult 100 de grile, ca pagina să rămână ușoară. */
export const SET_LIMIT = 100;

export const formatNumber = (n: number) => n.toLocaleString('ro-RO');
/** Scorul scurt din cercul galben: 8/10. Peste 99 de grile fracția nu mai încape, așa că rămâne doar numărul. */
export const fraction = (n: number, total: number) => (total > 99 ? formatNumber(n) : `${n}/${total}`);

/** Formele de plural din română: 1 grilă, 2 grile, 20 de grile. */
export function count(n: number, one: string, many: string): string {
  const rest = Math.abs(n) % 100;
  return `${formatNumber(n)} ${n === 1 ? one : n !== 0 && (rest === 0 || rest >= 20) ? `de ${many}` : many}`;
}
export const questionCount = (n: number) => count(n, 'grilă', 'grile');

export type Score = { solved: number; correct: number; wrong: number };
/** „8 corecte, 1 greșită”. */
export const tally = ({ correct, wrong }: Score) => `${correct} ${correct === 1 ? 'corectă' : 'corecte'}, ${wrong} ${wrong === 1 ? 'greșită' : 'greșite'}`;

/** Ce îi spunem elevului la sfârșitul unui set. */
export function resultText(score: Score, total: number): { title: string; text: string } {
  const left = total - score.solved;
  if (left) return { title: `Mai ai ${questionCount(left)}.`, text: score.solved ? `Până acum: ${tally(score)}.` : 'Nu ai răspuns încă la nicio grilă.' };
  if (score.wrong) return { title: 'Ai terminat setul.', text: `${tally(score)}. ${score.wrong === 1 ? 'Greșeala merită reluată cât timp o ții minte.' : 'Greșelile merită reluate cât timp le ții minte.'}` };
  return total === 1 ? { title: 'Răspuns corect.', text: 'Ai rezolvat singura grilă de aici.' } : { title: 'Toate corecte.', text: `Ai răspuns bine la toate cele ${questionCount(total)}.` };
}
/** Butonul de reluare, după câte greșeli sunt. */
export const redoLabel = (wrong: number) => (wrong === 1 ? 'Reia greșeala' : 'Reia greșelile');

/** Fereastra de pași afișată pentru o grilă: 1–10, 11–20 și așa mai departe, oricât de mare ar fi setul. */
const STEPS = 10;
export function stepWindow(index: number, total: number): { from: number; to: number } {
  const from = Math.floor(index / STEPS) * STEPS;
  return { from, to: Math.min(total, from + STEPS) };
}
