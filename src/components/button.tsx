import type { ComponentProps } from 'react';
import Link from 'next/link';

const base = 'press inline-flex shrink-0 items-center justify-center gap-2 font-[650] whitespace-nowrap select-none';
const kinds = {
  /** O singură acțiune principală pe ecran, în culoarea materiei. */
  primary: 'h-11 rounded-control bg-subject-fill px-5.5 text-on-subject hover:bg-subject-hover',
  /** Pe fundal verde. */
  sun: 'h-11 rounded-control bg-choice px-5.5 text-ink hover:bg-[#ffdc66]',
  outline: 'h-11 rounded-control border-[1.5px] border-paper/70 px-5.5 text-paper hover:border-paper',
  plain: 'h-11 rounded-control border-[1.5px] border-line bg-paper px-5.5 text-subject-ink hover:border-subject-ink',
  round: 'size-11 rounded-full border-[1.5px] border-line bg-paper text-subject-ink hover:border-subject-ink disabled:text-line disabled:hover:border-line',
  text: 'min-h-8 rounded-control text-small text-brand-ink underline-offset-4 hover:underline pointer-coarse:min-h-11',
};
type Kind = keyof typeof kinds;
const classes = (kind: Kind, extra = '') => `${base} ${kinds[kind]} ${extra}`;

export const Button = ({ kind = 'primary', className, type = 'button', ...props }: ComponentProps<'button'> & { kind?: Kind }) => <button type={type} className={classes(kind, className)} {...props} />;
/** În administrare, ecranele stau după #. Acolo mergem cu un link obișnuit, ca butonul Înapoi al telefonului să știe de ele. */
export const TextLink = ({ href, ...props }: Omit<ComponentProps<'a'>, 'href'> & { href: string }) => (href.startsWith('#') ? <a href={href} {...props} /> : <Link href={href} {...props} />);
export const LinkButton = ({ kind = 'primary', className, ...props }: ComponentProps<typeof TextLink> & { kind?: Kind }) => <TextLink className={classes(kind, className)} {...props} />;
