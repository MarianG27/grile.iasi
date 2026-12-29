import type { Metadata } from 'next';
import { LinkButton } from '@/components/button';

export const metadata: Metadata = { title: 'Pagina nu există' };

export default function NotFound() {
  return <div className="max-w-xl py-14"><h1 className="text-display font-bold">Pagina nu există.</h1><p className="mt-3 text-lead text-muted">Linkul este greșit sau pagina a fost mutată.</p><LinkButton href="/" className="mt-6">Înapoi la prima pagină</LinkButton></div>;
}
