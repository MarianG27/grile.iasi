'use client';

import { useEffect } from 'react';
import { withOwn } from '@/lib/admin/own';
import { refreshShelf, useShelf } from '@/lib/admin/shelf';
import type { Subject } from '@/lib/model';
import { useReady } from '@/lib/progress';
import { SubjectCard } from './subject-card';

/** Materiile de pe pagina principală. Cine este intrat în cont își vede aici grilele lui. */
export function SubjectCards({ subjects }: { subjects: Subject[] }) {
  const ready = useReady(), shelf = useShelf();
  useEffect(() => { refreshShelf().catch(() => { /* fără internet rămâne raftul de data trecută */ }); }, []);
  return <div className="grid gap-4 md:grid-cols-3 md:max-lg:gap-3" data-await={ready ? undefined : ''}>{withOwn(subjects, shelf).map((s) => <SubjectCard key={s.href ?? s.slug} subject={s} />)}</div>;
}
