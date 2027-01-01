'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { GOOGLE_ID } from '@/lib/config';
import { ALL, listHref } from '@/lib/links';
import { useAccount } from '@/lib/session';
import { Chart, User } from './icons';
import { Avatar } from './stats/avatar';

/** Pe telefon nu încap toate lângă logo, iar logo-ul duce și el acasă. */
const LINKS = [{ href: '/', name: 'Acasă', sections: [''], className: 'max-sm:hidden' }, { href: listHref(ALL), name: 'Capitole', sections: ['grile', 'rezolva'], className: '' }, { href: '/test/', name: 'Test', sections: ['test'], className: '' }];
const item = 'press flex h-9 items-center gap-2 rounded-full px-3.5 text-[0.875rem] font-semibold text-muted hover:text-ink aria-[current=page]:bg-soft aria-[current=page]:text-brand-ink pointer-coarse:h-11 max-sm:px-3';

export function SiteNav() {
  const section = usePathname().split('/')[1], account = useAccount();
  // Cât timp site-ul nu are intrarea cu Google, pagina este numai cu statistici.
  const name = account ? 'Contul meu' : GOOGLE_ID ? 'Intră în cont' : 'Statistici', Icon = GOOGLE_ID ? User : Chart;
  return (
    <nav aria-label="Meniu principal">
      <ul className="-mr-2 flex items-center gap-1.5 max-sm:gap-0.5">
        {LINKS.map((l) => <li key={l.href} className={l.className}><Link href={l.href} aria-current={l.sections.includes(section) ? 'page' : undefined} className={item}>{l.name}</Link></li>)}
        <li><Link href="/cont/" aria-current={section === 'cont' ? 'page' : undefined} className={`${item} max-sm:size-11 max-sm:justify-center max-sm:px-0 ${account ? 'sm:pl-1.5' : ''}`}>
          {account ? <Avatar name={account.name} photo={account.photo} className="size-7 text-[0.8125rem] max-sm:size-8" /> : <Icon className="text-[1.0625rem] max-sm:text-[1.375rem]" />}<span className="max-sm:sr-only">{name}</span>
        </Link></li>
      </ul>
    </nav>
  );
}
