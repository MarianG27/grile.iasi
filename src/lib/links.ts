import { SET_LIMIT, type Filter } from './model';

export const ALL: Filter = { subject: null, chapter: null };

/** Fiecare filtru și fiecare pagină are adresa ei, de exemplu /grile/biologie/sistemul-nervos/2/. Așa se pot pregăti dinainte, iar site-ul merge fără server. */
const address = (start: string, f: Filter, page: number) => `/${[start, f.subject, f.chapter, page > 1 ? page : null].filter((part) => part !== null).join('/')}/`;
export const listHref = (f: Filter, page = 1) => address('grile', f, page);

/** Partea din adresă care cere o anumită grilă dintr-un set. */
export const askFor = (id: string) => `?grila=${encodeURIComponent(id)}`;
/** Adresa unui set. `index` este poziția grilei în filtru, din care aflăm setul, iar `id` este grila la care se deschide. */
export const solveHref = (f: Filter, index = 0, id: string | null = null) => address('rezolva', f, Math.floor(index / SET_LIMIT) + 1) + (id ? askFor(id) : '');
