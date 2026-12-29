'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [{ href: '/', name: 'Acasă', active: (p: string) => p === '/' }, { href: '/grile', name: 'Grile', active: (p: string) => p === '/grile' || p === '/rezolva' }];

export function SiteNav() {
  const path = usePathname();
  return (
    <nav aria-label="Meniu principal">
      <ul className="-mr-2 flex gap-1.5">
        {LINKS.map((l) => (
          <li key={l.href}><Link href={l.href} aria-current={l.active(path) ? 'page' : undefined} className="press flex h-9 items-center rounded-full px-3.5 text-[0.875rem] font-semibold text-muted hover:text-ink aria-[current=page]:bg-soft aria-[current=page]:text-brand-ink pointer-coarse:h-11">{l.name}</Link></li>
        ))}
      </ul>
    </nav>
  );
}
