-- Calculatorul administratorului poate lua și el pagini de la rând, cu un AI local care nu are limită.
-- Merge în paralel cu funcția de pe server: fiecare primește alte pagini. Pauzele cerute de Groq nu îl opresc.

select vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'calculator', 'Parola cu care calculatorul administratorului ia pagini de citit');
create function public.is_computer(key text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'calculator' and decrypted_secret = key)
$$;

drop function public.claim_page(int);
create function public.claim_page(lease_seconds int default 150, skip_pause boolean default false) returns setof public.pages language sql set search_path = '' as $$
  update public.pages set busy_until = now() + make_interval(secs => lease_seconds)
  where id = (
    select p.id from public.pages p join public.documents d on d.id = p.document_id
    where p.status = 'asteapta' and p.busy_until <= now() and (skip_pause or (select paused_until from public.worker where kind = 'citire') <= now())
    order by d.created_at, p.number limit 1 for update of p skip locked
  ) returning *
$$;

drop function public.claim_questions(int, int);
create function public.claim_questions(amount int default 5, lease_seconds int default 150, skip_pause boolean default false) returns setof public.questions language sql set search_path = '' as $$
  with first as (
    select q.document_id from public.questions q join public.documents d on d.id = q.document_id
    where q.status = 'nerezolvata' and q.busy_until <= now() and (skip_pause or (select paused_until from public.worker where kind = 'raspunsuri') <= now())
    order by d.created_at, q.first_page limit 1
  )
  update public.questions set busy_until = now() + make_interval(secs => lease_seconds)
  where id in (
    select q.id from public.questions q where q.document_id = (select document_id from first) and q.status = 'nerezolvata' and q.busy_until <= now()
    order by q.first_page, q.number nulls last limit amount for update skip locked
  ) returning *
$$;

revoke execute on function public.is_computer, public.claim_page, public.claim_questions from public, anon, authenticated;
grant execute on function public.is_computer, public.claim_page, public.claim_questions to service_role;
