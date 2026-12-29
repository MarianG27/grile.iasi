'use client';

import { Button } from '@/components/button';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="max-w-xl py-14"><h1 className="text-display font-bold">Pagina nu s-a încărcat.</h1><p className="mt-3 text-lead text-muted">Progresul tău este în siguranță, salvat în browser. Încearcă din nou.</p><Button className="mt-6" onClick={reset}>Încearcă din nou</Button></div>;
}
