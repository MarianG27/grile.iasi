-- Conturile elevilor: răspunsurile și testele de admitere. Fiecare își vede numai datele lui. Numele și poza rămân la Google.

-- De acum își poate face cont oricine, deci niciun cont nou nu mai devine singur administrator. Cel de acum rămâne.
drop trigger first_admin on auth.users;
drop function private.first_admin();

-- Jurnalul elevului: fiecare răspuns și fiecare reluare. Nu se schimbă niciodată un rând, deci istoricul rămâne întreg.
-- Literele mici sunt răspunsuri dintr-un test de admitere. Data necunoscută, din versiunile vechi ale site-ului, este 1 ianuarie 1970.
create table public.events (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  question_id text not null check (question_id ~ '^[A-Za-z0-9-]{1,40}$'),
  at timestamptz not null check (at >= '1970-01-01Z' and at < '2100-01-01Z'),
  what text not null check (what ~ '^[A-Ea-e]$' or what = 'reia'),
  correct boolean not null default false check (not correct or length(what) = 1),
  -- Când a ajuns aici. Alt dispozitiv cere doar ce este mai nou decât a văzut.
  received_at timestamptz not null default now(),
  primary key (user_id, question_id, at, what)
);
create index events_by_arrival on public.events (user_id, received_at);

-- Testele de admitere încheiate, cu răspunsurile lor.
create table public.exams (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  started_at timestamptz not null check (started_at >= '2026-01-01Z' and started_at < '2100-01-01Z'),
  ended_at timestamptz not null check (ended_at between started_at and started_at + interval '12 hours'),
  number int not null check (number between 1 and 10000),
  size int not null check (size between 1 and 300),
  correct int not null check (correct between 0 and size),
  answers jsonb not null check (jsonb_typeof(answers) = 'object' and length(answers::text) < 20000),
  received_at timestamptz not null default now(),
  primary key (user_id, started_at)
);
create index exams_by_arrival on public.exams (user_id, received_at);

/* Un cont nu poate umple baza: atâtea rânduri înseamnă sute de grile pe zi, ani la rând. */
create function private.check_room() returns trigger language plpgsql security definer set search_path = '' as $$
declare rows bigint;
begin
  execute format('select count(*) from %I.%I where user_id = $1', tg_table_schema, tg_table_name) into rows using (select auth.uid());
  if rows > tg_argv[0]::bigint then raise exception 'Istoricul contului este plin.' using errcode = 'check_violation'; end if;
  return null;
end $$;
revoke execute on function private.check_room from public;
create trigger check_room after insert on public.events for each statement execute function private.check_room('200000');
create trigger check_room after insert on public.exams for each statement execute function private.check_room('3000');

/* Șterge contul celui care cere, cu tot ce ține de el. */
create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select private.is_admin()) then raise exception 'Contul de administrator nu se șterge din site.' using errcode = 'check_violation'; end if;
  delete from auth.users where id = (select auth.uid());
end $$;

/* Conturile noi se fac numai prin Google. Altfel, cineva ar putea cere direct serverului un cont pe un email care nu este al lui.
   Se pornește din config.toml, la [auth.hook.before_user_created]. */
create function public.only_google(event jsonb) returns jsonb language sql stable set search_path = '' as $$
  select case when event #>> '{user,app_metadata,provider}' = 'google' then '{}'::jsonb
    else jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'Conturile se fac numai cu Google.')) end
$$;

-- Accesul.
alter table public.events enable row level security;
alter table public.exams enable row level security;
revoke all on public.events, public.exams from anon, authenticated;
-- Proprietarul rândului și data primirii le pune baza, nu pagina.
grant select, delete on public.events, public.exams to authenticated;
grant insert (question_id, at, what, correct) on public.events to authenticated;
grant insert (started_at, ended_at, number, size, correct, answers) on public.exams to authenticated;
revoke execute on function public.delete_account, public.only_google from public, anon, authenticated;
grant execute on function public.delete_account to authenticated;
grant execute on function public.only_google to supabase_auth_admin;

create policy "doar răspunsurile proprii" on public.events for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "doar testele proprii" on public.exams for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
