import type { Filter } from './model';

function search(entries: [string, string | number | null][]): string {
  const params = new URLSearchParams();
  for (const [key, value] of entries) if (value !== null) params.set(key, String(value));
  const text = params.toString();
  return text ? `?${text}` : '';
}
export const listHref = (f: Filter, page = 1) => `/grile${search([['materie', f.subject], ['capitol', f.chapter], ['pagina', page > 1 ? page : null]])}`;
export const solveHref = (f: Filter, id: string | null = null) => `/rezolva${search([['materie', f.subject], ['capitol', f.chapter], ['grila', id]])}`;
export const ALL: Filter = { subject: null, chapter: null };
