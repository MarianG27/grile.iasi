-- Ceasul: cât timp mai este ceva de citit sau de rezolvat, baza de date cheamă singură funcția AI, o dată pe minut.
-- Așa merge lucrul mai departe și cu telefonul închis. Adresa proiectului vine din config.toml, la [db.vault].

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

-- Parola dintre bază și funcție. Se face aici, la întâmplare, și stă criptată în Vault: nu o vede și nu o copiază nimeni.
select vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'ceas', 'Parola cu care ceasul cheamă funcția grile');

/* Funcția întreabă aici dacă a chemat-o într-adevăr ceasul. */
create function public.is_clock(key text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'ceas' and decrypted_secret = key)
$$;
revoke execute on function public.is_clock from public, anon, authenticated;
grant execute on function public.is_clock to service_role;

/* Este ceva de făcut chiar acum? În timpul unei pauze cerute de Groq, nu. */
create function private.has_work() returns boolean language sql stable set search_path = '' as $$
  with ready as (select kind from public.worker where paused_until <= now())
  select exists (select 1 from public.pages where status = 'asteapta' and busy_until <= now() and 'citire' in (select kind from ready))
    or exists (select 1 from public.questions where status = 'nerezolvata' and busy_until <= now() and 'raspunsuri' in (select kind from ready))
    or exists (select 1 from public.next_to_join())
$$;

create function private.tick() returns void language plpgsql set search_path = '' as $$
declare
  address text := (select decrypted_secret from vault.decrypted_secrets where name = 'adresa');
  key text := (select decrypted_secret from vault.decrypted_secrets where name = 'ceas');
begin
  if address is null or key is null or not private.has_work() then return; end if;
  perform net.http_post(
    url := address || '/functions/v1/grile', body := '{"pas": "lucreaza"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-ceas', key), timeout_milliseconds := 140000
  );
end $$;
revoke execute on function private.has_work, private.tick from public;

select cron.schedule('citeste-grilele', '* * * * *', 'select private.tick()');
-- Istoricul ceasului se șterge după o săptămână, ca să nu ocupe loc degeaba.
select cron.schedule('curata-istoricul', '0 3 * * *', $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
