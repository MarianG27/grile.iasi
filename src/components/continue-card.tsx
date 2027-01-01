'use client';

import { useRouter } from 'next/navigation';
import { withOwn } from '@/lib/admin/own';
import { useShelf } from '@/lib/admin/shelf';
import { solveHref } from '@/lib/links';
import type { Subject } from '@/lib/model';
import { formatNumber, fraction, questionCount, redoLabel, tally } from '@/lib/model';
import { forgetAnswers, scoreOf, useProgress, useReady } from '@/lib/progress';
import { Button, LinkButton } from './button';
import { ScoreCircle } from './circle';
import { SubjectIcon } from './icons';
import { RichText, shorten } from './rich-text';

/** Pe prima pagină: de unde începi, unde ai rămas sau ce ai de reluat. */
export function ContinueCard({ subjects: open, first }: { subjects: Subject[]; first: { id: string; stem: string } }) {
  const ready = useReady();
  const router = useRouter();
  const { answers, resume } = useProgress();
  const subjects = withOwn(open, useShelf());
  const chapters = subjects.flatMap((s) => s.chapters.map((c) => ({ ...c, subject: s })));
  const ids = chapters.flatMap((c) => c.ids);
  const score = scoreOf(ids, answers);
  const badge = score.solved ? { value: fraction(score.solved, ids.length), label: score.solved === 1 && ids.length > 99 ? 'rezolvată' : 'rezolvate' }
    : { value: formatNumber(ids.length), label: questionCount(ids.length).replace(/^\S+ /, '') };
  const chapterOf = (id: string) => chapters.find((c) => c.ids.includes(id))!;
  const own = subjects.some((s) => s.href), here = resume && ids.includes(resume.id) ? resume : null;
  const hrefOf = (id: string) => { const c = chapterOf(id); return c.href ?? solveHref({ subject: c.subject.slug, chapter: c.slug }, c.ids.indexOf(id), id); };
  /** Dintr-o carte din cont se ține minte doar capitolul, care apare ca titlu. */
  const placeOf = (id: string) => { const c = chapterOf(id); return `Ai rămas la ${c.href ? c.subject.name : c.name}, grila ${c.ids.indexOf(id) + 1}`; };
  const next = chapters.find((c) => c.ids.some((id) => !answers[id]));
  const restart = (gone: string[]) => { forgetAnswers(gone); router.push(hrefOf(gone[0])); };

  const content = !own && !score.solved && !here ? { subject: chapterOf(first.id).subject.slug, where: 'Prima grilă', title: first.stem, action: <LinkButton href={hrefOf(first.id)}>Începe</LinkButton> }
    : here && !answers[here.id] ? { subject: chapterOf(here.id).subject.slug, where: placeOf(here.id), title: here.stem, action: <LinkButton href={hrefOf(here.id)}>Continuă</LinkButton> }
    : next ? { subject: next.subject.slug, where: score.solved ? `Urmează ${next.subject.name}` : `Începi cu ${next.subject.name}`, title: next.name, action: <LinkButton href={next.href ?? solveHref({ subject: next.subject.slug, chapter: next.slug }, next.ids.findIndex((id) => !answers[id]))}>{score.solved ? 'Continuă' : 'Începe'}</LinkButton> }
    : score.wrong ? { subject: '', where: 'Ai răspuns la toate', title: tally(score), action: <Button onClick={() => restart(ids.filter((id) => !answers[id].correct))}>{redoLabel(score.wrong)}</Button> }
    : { subject: '', where: 'Ai răspuns la toate', title: 'Toate sunt corecte.', action: <Button onClick={() => restart(ids)}>Ia-le de la capăt</Button> };

  return (
    <section aria-label="Continuă" data-subject={content.subject} className="on-paper rounded-[16px] bg-paper p-5 text-ink sm:p-5.5" data-await={ready ? undefined : ''}>
      {/* Cercul iese din colțul cardului, iar textul curge pe lângă el. */}
      <ScoreCircle {...badge} className="float-right -mt-11.5 -mr-6.5 mb-1 ml-2 size-22 text-[1.3125rem] [shape-margin:0.75rem] [shape-outside:circle()_border-box] sm:-mt-12 sm:-mr-10 sm:size-26 sm:text-[1.5625rem]" />
      <p className="text-small text-muted">{content.subject && <SubjectIcon slug={content.subject} className="mr-1.5 inline-block align-[-0.2em] text-[1.0625rem] text-subject" />}{content.where}</p>
      <h2 className="mt-1 mb-4.5 text-lead leading-[1.38] font-semibold tracking-[-0.015em] text-pretty"><RichText>{shorten(content.title)}</RichText></h2>
      {/* Altă materie înseamnă alt buton: apare direct în culoarea ei, fără să treacă din verde. */}
      <div key={content.subject} className="max-sm:*:w-full">{content.action}</div>
    </section>
  );
}
