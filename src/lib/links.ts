import { SET_LIMIT, type Filter } from './model';

export const ALL: Filter = { subject: null, chapter: null };

/** Fiecare materie, capitol și set are adresa lui, de exemplu /grile/biologie/sistemul-nervos/. Așa se pot pregăti dinainte, iar site-ul merge fără server. */
const address = (...parts: (string | number | null)[]) => `/${parts.filter((part) => part !== null).join('/')}/`;
/** Capitolele unei materii sau, cu un capitol ales, grilele lui. */
export const listHref = (f: Filter) => address('grile', f.subject, f.chapter);

/** Partea din adresă care cere o anumită grilă dintr-un set. */
export const askFor = (id: string) => `?grila=${encodeURIComponent(id)}`;
/** Adresa unui set. `index` este poziția grilei în capitol, din care aflăm setul, iar `id` este grila la care se deschide. */
export const solveHref = (f: Filter, index = 0, id: string | null = null) => address('rezolva', f.subject, f.chapter, index < SET_LIMIT ? null : Math.floor(index / SET_LIMIT) + 1) + (id ? askFor(id) : '');
