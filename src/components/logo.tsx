import Link from 'next/link';

/** Punctul de pe „i” este o bulă completată. */
export const Logo = () => (
  <Link href="/" className="press flex rounded-control text-[1.375rem] leading-none font-extrabold tracking-[-0.05em]">
    <span className="sr-only">grile iași, prima pagină</span>
    <span aria-hidden="true"><span className="text-brand">gr<span className="relative after:absolute after:top-[0.01em] after:left-1/2 after:-ml-[0.165em] after:size-[0.27em] after:rounded-full after:bg-[#f2c335]">ı</span>le</span> iași</span>
  </Link>
);
