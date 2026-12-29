import type { ReactNode } from 'react';
import { ChevronRight } from './icons';
import { RichText, shorten } from './rich-text';

/** Un rând cu o grilă: în listă este link, la rezultat este buton, dar arată la fel. Enunțurile lungi se scurtează. */
export const rowStyle = 'press flex w-full items-center gap-3.5 rounded-[16px] border-[1.5px] border-line py-3 pr-4 pl-3 text-left hover:border-brand-ink';
export const RowContent = ({ mark, stem, note }: { mark: ReactNode; stem: string; note: string | null }) => (
  <>
    {mark}
    <span className="min-w-0 flex-1">
      <span className="block leading-snug font-semibold tracking-[-0.01em] text-pretty"><RichText>{shorten(stem)}</RichText></span>
      {note && <span className="mt-0.5 block text-small text-muted"><RichText>{shorten(note, 110)}</RichText></span>}
    </span>
    <ChevronRight className="shrink-0 text-[1.125rem] text-brand" />
  </>
);
