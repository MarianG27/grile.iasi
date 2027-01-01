'use client';

import { useState } from 'react';

/** Poza din contul Google sau, fără ea, inițiala numelui. Este doar un semn: numele stă mereu scris lângă ea sau în eticheta linkului. */
export function Avatar({ name, photo, className }: { name: string; photo: string | null; className: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  // eslint-disable-next-line @next/next/no-img-element -- poza este deja mică și vine direct de la Google
  if (photo && broken !== photo) return <img src={photo} alt="" referrerPolicy="no-referrer" onError={() => setBroken(photo)} className={`shrink-0 rounded-full object-cover ${className}`} />;
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-choice font-bold text-ink ${className}`}>{[...name][0]?.toLocaleUpperCase('ro') ?? '?'}</span>;
}
