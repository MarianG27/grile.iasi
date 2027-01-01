'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';

/** Un rând de filtre. Pe telefon se derulează lateral, iar filtrul ales este adus în vedere. */
export function PillRow({ label, current, children }: { label: string; current: string | null; children: ReactNode }) {
  const row = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const list = row.current;
    const pill = list?.querySelector<HTMLElement>('[aria-current]');
    if (list && pill) list.scrollLeft = pill.offsetLeft - (list.clientWidth - pill.offsetWidth) / 2;
  }, [current]);
  return (
    <nav aria-label={label} className="min-w-0 max-sm:w-full">
      <ul ref={row} className="relative flex gap-2 max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:py-1 max-sm:[scrollbar-width:none] sm:flex-wrap">{children}</ul>
    </nav>
  );
}
