import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/logo';
import { SiteNav } from '@/components/site-nav';
import { Sync } from '@/components/sync';
import { getSources } from '@/lib/content';
import { EXAMS_KEY, SESSION_KEY, STORAGE_KEY } from '@/lib/storage-key';
import { fontVariables } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Grile Iași: admiterea la Medicină, UMF Iași', template: '%s · Grile Iași' },
  description: 'Grile de biologie, chimie organică și fizică pentru admiterea la Medicină la Iași. Răspunzi, verifici și vezi pe loc răspunsul corect.',
  // Numele scurt de sub iconiță, când site-ul este salvat pe ecranul unui iPhone.
  appleWebApp: { title: 'Grile Iași' },
};
export const viewport: Viewport = { themeColor: '#ffffff', width: 'device-width', initialScale: 1 };

/** Rulează înainte de prima desenare. Un elev cu progres, cu teste date, cu cont sau cu o grilă cerută în adresă nu vede o clipă altceva: pagina așteaptă să le citească. */
const waiting = `try{if(/[?&]grila=/.test(location.search)||${JSON.stringify([STORAGE_KEY, EXAMS_KEY, SESSION_KEY])}.some(function(k){return localStorage.getItem(k)}))document.documentElement.setAttribute('data-waiting','')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const sources = getSources();
  return (
    <html lang="ro" className={fontVariables} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: waiting }} /></head>
      <body className="flex min-h-dvh flex-col">
        <a href="#continut" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-strong focus:px-4 focus:py-2.5 focus:text-paper">Sari la conținut</a>
        <header className="shell flex h-15 shrink-0 items-center justify-between"><Logo /><SiteNav /></header>
        <main id="continut" className="shell flex-1">{children}</main>
        <Sync />
        <footer className="shell flex flex-wrap justify-between gap-x-6 gap-y-1 py-6 text-small text-muted">
          {sources.length ? <p className="max-w-2xl">O parte din grile sunt din {sources.join('; ')}: copie personală, doar pe acest calculator. Celelalte sunt scrise pentru acest site.</p>
            : <p className="max-w-2xl">Grile scrise pentru acest site. Cele de biologie urmează manualul „Anatomie și fiziologie umană pentru admitere la facultățile de medicină” (B. Krumhardt, I. E. Alcamo, 2022). Nu sunt subiecte oficiale.</p>}
          <div>
            <p>Proiect independent, fără legătură cu UMF Iași.</p>
            <p className="flex flex-wrap gap-x-4 sm:justify-end">{[['/confidentialitate/', 'Confidențialitate'], ['/termeni/', 'Termeni'], ['/admin/', 'Administrare']].map(([href, name]) => <Link key={href} href={href} prefetch={false} className="rounded-sm underline-offset-4 hover:underline pointer-coarse:py-2.5">{name}</Link>)}</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
