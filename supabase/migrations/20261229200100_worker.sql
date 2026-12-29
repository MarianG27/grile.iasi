-- Coada de lucru a AI-ului. O folosește doar funcția de pe server; din site nu se poate apela.
-- Fiecare pagină este o sarcină separată: dacă se oprește ceva la pagina 63, se continuă de acolo.

-- Pauzele cerute de Groq, când se termină limita pe minut sau pe zi. Citirea și răspunsurile folosesc modele diferite, deci au pauze separate.
create table public.worker (
  kind text primary key check (kind in ('citire', 'raspunsuri')),
  paused_until timestamptz not null default '-infinity',
  note text
);
insert into public.worker (kind) values ('citire'), ('raspunsuri');
alter table public.worker enable row level security;
revoke all on public.worker from anon, authenticated;
grant select on public.worker to authenticated;
create policy "doar administratorul" on public.worker for select to authenticated using ((select private.is_admin()));

/* Rezervă următoarea pagină necitită. Două cereri în același timp primesc pagini diferite, iar o pagină uitată se eliberează singură. */
create function public.claim_page(lease_seconds int default 150) returns setof public.pages language sql set search_path = '' as $$
  update public.pages set busy_until = now() + make_interval(secs => lease_seconds)
  where id = (
    select p.id from public.pages p join public.documents d on d.id = p.document_id
    where p.status = 'asteapta' and p.busy_until <= now() and (select paused_until from public.worker where kind = 'citire') <= now()
    order by d.created_at, p.number limit 1 for update of p skip locked
  ) returning *
$$;

/* La fel, pentru grilele care așteaptă răspuns: până la cinci odată, din același document. */
create function public.claim_questions(amount int default 5, lease_seconds int default 150) returns setof public.questions language sql set search_path = '' as $$
  with first as (
    select q.document_id from public.questions q join public.documents d on d.id = q.document_id
    where q.status = 'nerezolvata' and q.busy_until <= now() and (select paused_until from public.worker where kind = 'raspunsuri') <= now()
    order by d.created_at, q.first_page limit 1
  )
  update public.questions set busy_until = now() + make_interval(secs => lease_seconds)
  where id in (
    select q.id from public.questions q where q.document_id = (select document_id from first) and q.status = 'nerezolvata' and q.busy_until <= now()
    order by q.first_page, q.number nulls last limit amount for update skip locked
  ) returning *
$$;

/* O problemă la citire. Pauzele cerute de Groq opresc citirea și nu se numără; o pagină care nu iese de trei ori rămâne cu mesajul ei. */
create function public.page_failed(page uuid, message text, retry_seconds int, busy boolean) returns void language plpgsql set search_path = '' as $$
begin
  if busy then
    update public.worker set paused_until = now() + make_interval(secs => greatest(retry_seconds, 1)), note = message where kind = 'citire';
    update public.pages set busy_until = '-infinity' where id = page;
  else
    update public.pages set attempts = attempts + 1, error = message, busy_until = now() + make_interval(secs => greatest(coalesce(retry_seconds, 1), 1)),
      status = case when retry_seconds is null or attempts + 1 >= 3 then 'eroare' else 'asteapta' end::public.page_status
    where id = page;
  end if;
end $$;

/* Ce s-a citit până acum dintr-o pagină. Una plină se termină din mai mulți pași și rămâne prima la rând. */
create function public.save_page(page uuid, content jsonb, finished boolean) returns void language sql set search_path = '' as $$
  update public.pages set status = case when finished then 'citita' else 'asteapta' end::public.page_status, result = content, error = null, attempts = 0, busy_until = '-infinity' where id = page;
$$;

/* Un document cu toate paginile urcate și citite, ale cărui grile nu au fost încă unite. */
create function public.next_to_join() returns setof uuid language sql stable set search_path = '' as $$
  select d.id from public.documents d
  where d.joined_at is null and (select count(*) from public.pages p where p.document_id = d.id) = d.page_count
    and not exists (select 1 from public.pages p where p.document_id = d.id and p.status = 'asteapta')
  order by d.created_at limit 1
$$;
create function public.read_pages(document uuid) returns table (number int, content jsonb) language sql stable set search_path = '' as $$
  select p.number, p.result from public.pages p where p.document_id = document and p.status = 'citita' order by p.number
$$;

/* Pune grilele la verificat. La recitirea unei pagini se adaugă doar grilele ei. Cele fără enunț sau variante nu mai merg la AI. */
create function public.add_questions(document uuid, drafts jsonb) returns int language plpgsql set search_path = '' as $$
declare added int;
begin
  perform 1 from public.documents where id = document and joined_at is null for update;
  if not found then return 0; end if;
  insert into public.questions (document_id, first_page, last_page, number, section, stem, options, answer, answer_source, warnings, status)
  select document, (d ->> 'firstPage')::int, (d ->> 'lastPage')::int, (d ->> 'number')::int, d ->> 'section', d ->> 'stem',
    array(select jsonb_array_elements_text(d -> 'options')), d ->> 'given', case when d ->> 'given' is not null then 'document'::public.answer_source end,
    array(select jsonb_array_elements_text(d -> 'warnings')),
    case when d ->> 'stem' = '' or jsonb_array_length(d -> 'options') < 2 then 'de_verificat' else 'nerezolvata' end::public.question_status
  from jsonb_array_elements(drafts) d
  where exists (select 1 from public.pages p where p.document_id = document and not p.joined and p.number between (d ->> 'firstPage')::int and (d ->> 'lastPage')::int);
  get diagnostics added = row_count;
  update public.pages set joined = true where document_id = document and status = 'citita';
  update public.documents set joined_at = now() where id = document;
  return added;
end $$;

/* Răspunsurile AI-ului. Cel din document rămâne mereu neschimbat. */
create function public.save_answers(answers jsonb) returns void language sql set search_path = '' as $$
  update public.questions q set
    subject = coalesce(a ->> 'subject', q.subject), chapter = coalesce(a ->> 'chapter', q.chapter),
    answer = coalesce(q.answer, a ->> 'answer'), answer_source = coalesce(q.answer_source, case when a ->> 'answer' is not null then 'ai'::public.answer_source end),
    explanation = coalesce(a ->> 'explanation', ''), why = coalesce(a -> 'why', '{}'),
    warnings = q.warnings || array(select jsonb_array_elements_text(a -> 'warnings')), status = 'de_verificat', busy_until = '-infinity'
  from jsonb_array_elements(answers) a where q.id = (a ->> 'id')::uuid and q.status = 'nerezolvata'
$$;

/* Grilele la care nu a mers răspunsul: după o pauză se reiau, iar altfel ajung la verificat fără răspuns. */
create function public.questions_failed(ids uuid[], message text, retry_seconds int, busy boolean) returns void language plpgsql set search_path = '' as $$
begin
  if busy then
    update public.worker set paused_until = now() + make_interval(secs => greatest(retry_seconds, 1)), note = message where kind = 'raspunsuri';
    update public.questions set busy_until = '-infinity' where id = any(ids);
  else
    update public.questions set status = 'de_verificat', warnings = warnings || message, busy_until = '-infinity' where id = any(ids);
  end if;
end $$;

revoke execute on function public.claim_page, public.claim_questions, public.page_failed, public.save_page, public.next_to_join, public.read_pages, public.add_questions, public.save_answers, public.questions_failed from public, anon, authenticated;
grant execute on function public.claim_page, public.claim_questions, public.page_failed, public.save_page, public.next_to_join, public.read_pages, public.add_questions, public.save_answers, public.questions_failed to service_role;
grant select, insert, update, delete on public.documents, public.pages, public.questions, public.worker to service_role;
grant select on public.admins to service_role;

-- Progresul fiecărui document, pentru lista din pagina de administrare. Respectă aceleași reguli de acces ca tabelele.
create view public.document_progress with (security_invoker = true) as
  select d.id, d.title, d.rights, d.page_count, d.joined_at, d.created_at,
    p.uploaded, p.read, p.failed, q.unsolved, q.to_review, q.approved, q.rejected, q.published, case when d.rights = 'privat' then 0 else q.to_publish end as to_publish
  from public.documents d
  cross join lateral (select count(*)::int as uploaded, count(*) filter (where status = 'citita')::int as read, count(*) filter (where status = 'eroare')::int as failed from public.pages where document_id = d.id) p
  cross join lateral (select count(*) filter (where status = 'nerezolvata')::int as unsolved, count(*) filter (where status = 'de_verificat')::int as to_review,
    count(*) filter (where status = 'aprobata')::int as approved, count(*) filter (where status = 'respinsa')::int as rejected, count(*) filter (where on_site)::int as published,
    count(*) filter (where dirty and (status = 'aprobata' or on_site))::int as to_publish from public.questions where document_id = d.id) q;
revoke all on public.document_progress from anon, authenticated;
grant select on public.document_progress to authenticated, service_role;

/* Ce trebuie să fie pe site din administrare: toate grilele aprobate, din documente pe care avem dreptul să le publicăm. */
create function public.publishable() returns table (id uuid, public_id text, subject text, chapter text, stem text, options text[], answer text, explanation text, why jsonb) language sql stable set search_path = '' as $$
  select q.id, q.public_id, q.subject, q.chapter, q.stem, q.options, q.answer, q.explanation, q.why
  from public.questions q join public.documents d on d.id = q.document_id where q.status = 'aprobata' and d.rights <> 'privat' order by d.created_at, q.first_page, q.number
$$;
create function public.used_codes() returns setof text language sql stable set search_path = '' as $$ select public_id from public.questions where public_id is not null $$;
/* După ce fișierele au ajuns pe GitHub: `codes` leagă fiecare grilă de codul ei. Restul celor de pe site au fost retrase. */
create function public.mark_published(codes jsonb) returns void language sql set search_path = '' as $$
  update public.questions q set on_site = false, dirty = false where q.on_site and not codes ? q.id::text;
  update public.questions q set public_id = codes ->> q.id::text, on_site = true, dirty = false where codes ? q.id::text;
$$;
revoke execute on function public.publishable, public.used_codes, public.mark_published from public, anon, authenticated;
grant execute on function public.publishable, public.used_codes, public.mark_published to service_role;
