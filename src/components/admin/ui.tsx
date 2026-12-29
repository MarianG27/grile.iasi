'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Warning } from '../icons';

/** Câmpurile din administrare: litere de 16px pe telefon, altfel iPhone-ul mărește pagina la fiecare atingere. */
export const field = 'w-full rounded-control border-[1.5px] border-line bg-paper px-3.5 py-2.5 text-[1rem] leading-[1.45] outline-offset-0 hover:border-brand-ink sm:text-body';
export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="grid gap-1.5"><span className="text-small font-semibold">{label}</span>{children}{hint && <span className="text-small text-muted">{hint}</span>}</label>
);
export const Input = ({ className = '', ...props }: ComponentProps<'input'>) => <input className={`${field} min-h-11 ${className}`} {...props} />;
/** Crește odată cu textul, ca să vezi mereu tot ce a citit AI-ul. */
export const TextArea = ({ className = '', ...props }: ComponentProps<'textarea'>) => <textarea rows={1} className={`${field} field-sizing-content min-h-11 resize-none ${className}`} {...props} />;
export const Select = ({ className = '', ...props }: ComponentProps<'select'>) => <select className={`${field} min-h-11 ${className}`} {...props} />;

export const Problem = ({ children }: { children: ReactNode }) => (children ? <p role="alert" className="rounded-control border-[1.5px] border-wrong-line bg-wrong-soft px-3.5 py-2.5 text-small font-semibold text-ink">{children}</p> : null);
export const Notice = ({ children }: { children: ReactNode }) => (
  <div className="flex gap-2.5 rounded-control border-[1.5px] border-choice-line bg-choice/45 px-3.5 py-2.5 text-small text-ink"><Warning className="mt-0.5 shrink-0 text-[1rem]" /><div className="grid gap-0.5">{children}</div></div>
);
export const Bar = ({ value, label }: { value: number; label: string }) => (
  <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-soft">
    <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${Math.round(value * 100)}%` }} />
  </div>
);
