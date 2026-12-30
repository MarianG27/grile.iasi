-- Grilele tale pe pagina principală, și desenul din carte al unei grile.

alter table public.questions
  -- Gata de rezolvat: aprobată, sau citită din carte cu răspunsul din barem și fără nimic de lămurit.
  -- Un răspuns propus de AI nu trebuie învățat înainte să-l vadă cineva.
  add column solvable boolean not null generated always as (
    answer is not null and cardinality(options) > 1 and (status = 'aprobata' or (status = 'de_verificat' and answer_source is not distinct from 'document' and cardinality(warnings) = 0))
  ) stored,
  -- O imagine mică, scrisă direct aici. Doar poze: nimic care s-ar putea executa în pagină.
  add column figure text check (figure ~ '^data:image/(png|webp);base64,[A-Za-z0-9+/]+={0,2}$' and length(figure) <= 200000);

-- Raftul: capitolele din cărți care au grile gata de rezolvat, cu codurile grilelor, fără textul lor. Respectă aceleași reguli de acces ca tabelele.
create view public.shelf with (security_invoker = true) as
  with ready as (
    select id, document_id, subject, chapter, row_number() over (partition by document_id order by first_page, number nulls last, id) as place
    from public.questions where solvable
  )
  select r.document_id, d.title, d.created_at, r.subject, r.chapter, min(r.place)::int as place, array_agg(r.id order by r.place) as ids
  from ready r join public.documents d on d.id = r.document_id
  group by r.document_id, d.title, d.created_at, r.subject, r.chapter;
revoke all on public.shelf from anon, authenticated;
grant select on public.shelf to authenticated;

-- La publicare, desenul merge cu grila lui.
drop function public.publishable();
create function public.publishable() returns table (id uuid, public_id text, subject text, chapter text, stem text, options text[], answer text, explanation text, why jsonb, figure text) language sql stable set search_path = '' as $$
  select q.id, q.public_id, q.subject, q.chapter, q.stem, q.options, q.answer, q.explanation, q.why, q.figure
  from public.questions q join public.documents d on d.id = q.document_id where q.status = 'aprobata' and d.rights <> 'privat' order by d.created_at, q.first_page, q.number
$$;
revoke execute on function public.publishable from public, anon, authenticated;
grant execute on function public.publishable to service_role;
