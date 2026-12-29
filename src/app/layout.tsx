import type { Metadata, Viewport } from 'next';
import { Logo } from '@/components/logo';
import { SiteNav } from '@/components/site-nav';
import { STORAGE_KEY } from '@/lib/storage-key';
import { fontVariables } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Grile Iași: admiterea la Medicină, UMF Iași', template: '%s · Grile Iași' },
  description: 'Grile de biologie, chimie organică și fizică pentru admiterea la Medicină la Iași. Răspunzi, verifici și afli pe loc de ce.',
};
export const viewport: Viewport = { themeColor: '#ffffff', width: 'device-width', initialScale: 1 };

/** Rulează înainte de prima desenare. Marchează elevul care are deja progres, ca să nu vadă o clipă textul pentru vizitatori noi. */
const returning = `try{if(localStorage.getItem('${STORAGE_KEY}'))document.documentElement.setAttribute('data-returning','')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ro" className={fontVariables} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: returning }} /></head>
      <body className="flex min-h-dvh flex-col">
        <a href="#continut" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-strong focus:px-4 focus:py-2.5 focus:text-paper">Sari la conținut</a>
        <header className="shell flex h-15 shrink-0 items-center justify-between"><Logo /><SiteNav /></header>
        <main id="continut" className="shell flex-1">{children}</main>
        <footer className="shell flex flex-wrap justify-between gap-x-6 gap-y-1 py-6 text-small text-muted">
          <p>Grile demonstrative, scrise pentru acest site. Nu sunt subiecte oficiale.</p>
          <p>Proiect independent, fără legătură cu UMF Iași.</p>
        </footer>
      </body>
    </html>
  );
}
