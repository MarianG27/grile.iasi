'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ALL, listHref } from '@/lib/links';

const LINKS = [{ href: '/', name: 'Acasă', sections: [''] }, { href: listHref(ALL), name: 'Capitole', sections: ['grile', 'rezolva'] }, { href: '/test/', name: 'Test', sections: ['test'] }];

export function SiteNav() {
  const section = usePathname().split('/')[1];
  return (
    <nav aria-label="Meniu principal">
      <ul className="-mr-2 flex gap-1.5">
        {LINKS.map((l) => (
          // Pe telefon nu încap toate trei lângă logo, iar logo-ul duce și el acasă.
          <li key={l.href} className={l.href === '/' ? 'max-sm:hidden' : ''}><Link href={l.href} aria-current={l.sections.includes(section) ? 'page' : undefined} className="press flex h-9 items-center rounded-full px-3.5 text-[0.875rem] font-semibold text-muted hover:text-ink aria-[current=page]:bg-soft aria-[current=page]:text-brand-ink pointer-coarse:h-11">{l.name}</Link></li>
        ))}
      </ul>
    </nav>
  );
}
