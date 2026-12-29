'use client';

import { useEffect, useState } from 'react';
import type { AdminApi, DocumentRow } from '@/lib/admin/api';
import { chaptersOf, type OwnChapter } from '@/lib/admin/own';
import { formatNumber, questionCount, tally } from '@/lib/model';
import { scoreOf, useProgress } from '@/lib/progress';
import { LinkButton, TextLink } from '../button';
import { Circle, ScoreCircle } from '../circle';
import { Check, ChevronLeft } from '../icons';
import { OwnPlayer } from '../player/player';
import { RowContent, rowStyle } from '../question-row';
import { Problem } from './ui';

/** O carte din cont, gata de rezolvat: capitolele ei, apoi același ecran ca pe site. */
export function Solve({ api, documentId, chapter }: { api: AdminApi; documentId: string; chapter: string | null }) {
  const [document, setDocument] = useState<DocumentRow | null>(null);
  const [chapters, setChapters] = useState<OwnChapter[] | null>(null);
  const [problem, setProblem] = useState('');
  const { answers } = useProgress();
  useEffect(() => {
    let open = true;
    void Promise.all([api.documents(), api.questions(documentId)]).then(([all, list]) => { if (!open) return; setDocument(all.find((d) => d.id === documentId) ?? null); setChapters(chaptersOf(list)); }, (e: Error) => { if (open) setProblem(e.message); });
    return () => { open = false; };
  }, [api, documentId]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [chapter]);

  const home = `#rezolva/${documentId}`, at = chapters?.findIndex((c) => c.slug === chapter) ?? -1;
  if (chapters && at >= 0) {
    const { slug, subject, questions } = chapters[at], after = chapters[at + 1];
    return <OwnPlayer key={slug} home={home} set={{ questions, offset: 0, total: questions.length }} filter={{ subject, chapter: slug }} next={after ? { href: `${home}/${after.slug}`, label: 'Capitolul următor' } : { href: home, label: 'Toate capitolele' }} />;
  }

  const scored = (chapters ?? []).map((c) => ({ ...c, total: c.questions.length, score: scoreOf(c.questions.map((q) => q.id), answers) }));
  const total = scored.reduce((n, c) => n + c.total, 0), score = scoreOf(scored.flatMap((c) => c.questions.map((q) => q.id)), answers);
  const next = scored.find((c) => c.score.solved < c.total);
  return (
    <div className="grid gap-4">
      <div><TextLink href="#" className="press inline-flex min-h-8 items-center gap-2 rounded-control text-small font-[650] text-brand-ink underline-offset-4 hover:underline pointer-coarse:min-h-11"><ChevronLeft className="text-[1.125rem]" />Toate documentele</TextLink></div>
      <Problem>{problem}</Problem>
      {chapters === null ? <p className="py-6 text-muted">{problem ? '' : 'Se încarcă…'}</p> : !total ? (
        <p className="rounded-card bg-soft px-5 py-8 text-center font-semibold">Nicio grilă gata de rezolvat. Verifică și aprobă întâi câteva.</p>
      ) : (
        <>
          <section className="on-brand grid items-center gap-6 rounded-card bg-brand px-5 py-7 text-paper sm:grid-cols-[minmax(0,1fr)_auto] sm:px-9 sm:py-8">
            <div>
              <h2 className="text-title font-bold wrap-break-word">{document?.title}</h2>
              <p className="mt-2 text-lead font-semibold">{score.solved ? `${formatNumber(score.solved)} din ${formatNumber(total)} rezolvate: ${tally(score)}.` : `${questionCount(total)}, doar pentru tine.`}</p>
              {next && <div className="mt-5"><LinkButton kind="sun" href={`${home}/${next.slug}`}>{score.solved ? 'Continuă' : 'Începe'}</LinkButton></div>}
            </div>
            <ScoreCircle value={formatNumber(total)} label={questionCount(total).replace(/^\S+ /, '')} className="size-30 text-[1.75rem] max-sm:hidden" />
          </section>
          <ul className="grid gap-2" aria-label="Capitole">
            {scored.map((c, i) => {
              const done = c.score.solved === c.total;
              return (
                <li key={c.slug} data-subject={c.subject}>
                  <a href={`${home}/${c.slug}`} className={rowStyle}>
                    <RowContent mark={<Circle tone={done ? 'correct' : c.score.solved ? 'choice' : 'open'} size="size-8.5 text-[0.875rem]">{done ? <Check strokeWidth={3} className="text-[1.0625rem]" /> : i + 1}</Circle>} stem={c.name} note={c.score.solved ? `${c.score.solved} din ${questionCount(c.total)}: ${tally(c.score)}` : questionCount(c.total)} />
                  </a>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
