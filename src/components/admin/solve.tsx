'use client';

import { useEffect, useState } from 'react';
import type { AdminApi } from '@/lib/admin/api';
import { bookHash, chaptersOf, toQuestion, type OwnChapter } from '@/lib/admin/own';
import { refreshShelf, useShelf } from '@/lib/admin/shelf';
import type { NextStep } from '@/lib/content';
import { formatNumber, questionCount, tally, type Question } from '@/lib/model';
import { scoreOf, useProgress } from '@/lib/progress';
import { LinkButton, TextLink } from '../button';
import { Circle, ScoreCircle } from '../circle';
import { Check, ChevronLeft } from '../icons';
import { OwnPlayer } from '../player/player';
import { RowContent, rowStyle } from '../question-row';
import { Problem } from './ui';

const Loading = ({ problem }: { problem: string }) => (problem ? <Problem>{problem}</Problem> : <p className="py-6 text-muted">Se încarcă…</p>);

/** Grilele unui capitol se cer abia când îl deschizi, ca o carte de mii de grile să meargă repede și pe telefon. */
function Chapter({ api, document, chapter: { asked, slug, subject }, next }: { api: AdminApi; document: string; chapter: OwnChapter; next: NextStep }) {
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    let open = true;
    api.chapter(document, asked).then((list) => { if (open) setQuestions(list.map(toQuestion)); }, (e: Error) => { if (open) setProblem(e.message); });
    return () => { open = false; };
  }, [api, document, asked]);
  if (!questions) return <Loading problem={problem} />;
  return <OwnPlayer home={bookHash(document)} set={{ questions, offset: 0, total: questions.length }} filter={{ subject, chapter: slug }} next={next} />;
}

/** O carte din cont, gata de rezolvat: capitolele ei, apoi același ecran ca pe site. */
export function Solve({ api, document, chapter }: { api: AdminApi; document: string; chapter: string | null }) {
  const [checked, setChecked] = useState(false);
  const [problem, setProblem] = useState('');
  const { answers } = useProgress();
  const shelf = useShelf(), chapters = chaptersOf(shelf, document), title = shelf.find((r) => r.document_id === document)?.title;
  useEffect(() => {
    let open = true;
    refreshShelf().then(() => { if (open) setChecked(true); }, (e: Error) => { if (open) setProblem(e.message); });
    return () => { open = false; };
  }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [chapter]);

  const home = bookHash(document), at = chapters.findIndex((c) => c.slug === chapter);
  if (at >= 0) {
    const after = chapters[at + 1];
    return <Chapter key={chapters[at].slug} api={api} document={document} chapter={chapters[at]} next={after ? { href: `${home}/${after.slug}`, label: 'Capitolul următor' } : { href: home, label: 'Toate capitolele' }} />;
  }

  const scored = chapters.map((c) => ({ ...c, total: c.ids.length, score: scoreOf(c.ids, answers) }));
  const total = scored.reduce((n, c) => n + c.total, 0), score = scoreOf(scored.flatMap((c) => c.ids), answers);
  const next = scored.find((c) => c.score.solved < c.total);
  return (
    <div className="grid gap-4">
      <div><TextLink href="#" className="press inline-flex min-h-8 items-center gap-2 rounded-control text-small font-[650] text-brand-ink underline-offset-4 hover:underline pointer-coarse:min-h-11"><ChevronLeft className="text-[1.125rem]" />Toate documentele</TextLink></div>
      {!total ? (checked ? <p className="rounded-card bg-soft px-5 py-8 text-center font-semibold">Nicio grilă gata de rezolvat. Verifică și aprobă întâi câteva.</p> : <Loading problem={problem} />) : (
        <>
          <section className="on-brand grid items-center gap-6 rounded-card bg-brand px-5 py-7 text-paper sm:grid-cols-[minmax(0,1fr)_auto] sm:px-9 sm:py-8">
            <div>
              <h2 className="text-title font-bold wrap-break-word">{title}</h2>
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
