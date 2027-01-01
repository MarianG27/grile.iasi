import type { ReactNode } from 'react';
import { LinkButton } from './button';

/** O pagină de citit: câteva părți scurte, fiecare cu titlul ei. */
export const TextPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <article className="grid max-w-2xl gap-7 py-4"><h1 className="text-title font-bold">{title}</h1>{children}<div><LinkButton kind="plain" href="/">Înapoi la grile</LinkButton></div></article>
);
export const Part = ({ title, children }: { title: string; children: ReactNode }) => <section><h2 className="text-heading font-bold">{title}</h2><div className="mt-2 grid gap-2">{children}</div></section>;
/** Locul în care se pun întrebări sau se spune de o greșeală. */
export const Contact = () => <p>Ne poți scrie pe <a href="https://github.com/MarianG27/grile.iasi/issues" className="inline-block rounded-sm font-semibold text-brand-ink underline underline-offset-4 pointer-coarse:py-1.5">pagina proiectului de pe GitHub</a>. Ce scrii acolo se vede public, deci nu pune date personale.</p>;
