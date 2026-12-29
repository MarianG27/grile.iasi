import Link from 'next/link';
import logo from './logo.svg';

export const Logo = () => (
  <Link href="/" className="press flex rounded-control">
    {/* eslint-disable-next-line @next/next/no-img-element -- un desen vectorial nu are ce optimiza */}
    <img src={logo.src} alt="grile iași, prima pagină" width={150} height={40} fetchPriority="high" className="h-10 w-auto" />
  </Link>
);
