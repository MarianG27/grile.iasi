-- Administrarea grilelor: documentele încărcate, paginile lor și grilele citite de AI.
-- Totul se vede doar de administrator. Site-ul public nu citește de aici, ci din content/.

create type public.rights as enum ('privat', 'propriu', 'acord');
create type public.page_status as enum ('asteapta', 'citita', 'eroare');
create type public.answer_source as enum ('document', 'ai', 'manual');
create type public.question_status as enum ('nerezolvata', 'de_verificat', 'aprobata', 'respinsa');

-- Cine este administrator. Se adaugă doar din panoul Supabase, niciodată din site.
create table public.admins (user_id uuid primary key references auth.users on delete cascade);

create schema private;
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()))
$$;

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 200),
  -- „privat”: cărți și culegeri cu drepturi rezervate. Grilele lor nu ajung niciodată pe site.
  rights public.rights not null default 'privat',
  page_count int not null check (page_count between 1 and 1000),
  -- Când au fost citite toate paginile și unite grilele.
  joined_at timestamptz,
  created_at timestamptz not null default now()
);

-- Poza paginii stă în Storage, la pagini/<document>/<număr>.jpg.
create table public.pages (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents on delete cascade,
  number int not null check (number > 0),
  status public.page_status not null default 'asteapta',
  result jsonb,
  error text,
  attempts int not null default 0,
  -- Cine lucrează la pagină o rezervă până la acest moment. Tot aici se notează pauzele cerute de Groq.
  busy_until timestamptz not null default '-infinity',
  -- Grilele ei au fost deja puse la verificat.
  joined boolean not null default false,
  unique (document_id, number)
);
create index pages_waiting on public.pages (document_id, number) where status = 'asteapta';

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents on delete cascade,
  first_page int not null,
  last_page int not null check (last_page >= first_page),
  number int,
  -- Titlul scris în document deasupra grilei, de exemplu „Cap. 14 Sângele”.
  section text,
  stem text not null,
  options text[] not null check (cardinality(options) <= 5),
  subject text,
  chapter text,
  answer text check (answer in ('A', 'B', 'C', 'D', 'E')),
  answer_source public.answer_source,
  -- De ce cere atenție: răspuns propus de AI, variante lipsă, grilă tăiată între pagini.
  warnings text[] not null default '{}',
  explanation text not null default '',
  why jsonb not null default '{}' check (jsonb_typeof(why) = 'object'),
  status public.question_status not null default 'nerezolvata',
  busy_until timestamptz not null default '-infinity',
  -- Codul de pe site, de exemplu bio-012. Îl primește la publicare și nu se mai schimbă.
  public_id text unique check (public_id ~ '^[a-z]{3}-[0-9]{3,}$'),
  -- Este acum pe site. O grilă retrasă își păstrează codul, ca să nu îl primească alta.
  on_site boolean not null default false,
  -- S-a schimbat de la ultima publicare.
  dirty boolean not null default true,
  created_at timestamptz not null default now()
);
create index questions_by_document on public.questions (document_id, first_page, number);
create index questions_by_status on public.questions (status);

-- O grilă se aprobă doar întreagă și se publică doar dacă este aprobată și avem dreptul.
create function private.check_question() returns trigger language plpgsql security definer set search_path = '' as $$
declare position int := ascii(new.answer) - 64; missing int;
begin
  if new.status = 'aprobata' then
    if new.answer is null or cardinality(new.options) <> 5 or position > cardinality(new.options) then
      raise exception 'Grila trebuie să aibă cinci variante și un răspuns corect.' using errcode = 'check_violation';
    end if;
    if new.subject is null or new.chapter is null then
      raise exception 'Alege materia și capitolul.' using errcode = 'check_violation';
    end if;
    if exists (select 1 from unnest(array_prepend(new.stem, new.options)) as t where trim(t) = '') then
      raise exception 'Enunțul sau o variantă este goală.' using errcode = 'check_violation';
    end if;
    select count(*) into missing from generate_series(1, 5) as i where i <> position and coalesce(trim(new.why ->> chr(64 + i)), '') = '';
    if length(trim(new.explanation)) < 60 or missing > 0 then
      raise exception 'Lipsește explicația sau „De ce nu” la o variantă greșită.' using errcode = 'check_violation';
    end if;
  end if;
  if new.on_site and (tg_op = 'INSERT' or not old.on_site) then
    if new.status <> 'aprobata' or new.public_id is null then
      raise exception 'Se publică doar grile aprobate.' using errcode = 'check_violation';
    end if;
    if (select rights from public.documents where id = new.document_id) = 'privat' then
      raise exception 'Documentul este doar pentru tine, deci grilele lui nu se publică.' using errcode = 'check_violation';
    end if;
  end if;
  if tg_op = 'UPDATE' and (new.stem, new.options, new.subject, new.chapter, new.answer, new.explanation, new.why, new.status) is distinct from (old.stem, old.options, old.subject, old.chapter, old.answer, old.explanation, old.why, old.status) then
    new.dirty := true;
  end if;
  return new;
end $$;
create trigger check_question before insert or update on public.questions for each row execute function private.check_question();

-- Un document cu grile publicate nu poate redeveni „doar pentru mine” fără să le retragi întâi.
create function private.check_rights() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.rights = 'privat' and old.rights <> 'privat' and exists (select 1 from public.questions where document_id = new.id and on_site) then
    raise exception 'Retrage întâi de pe site grilele din acest document.' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger check_rights before update of rights on public.documents for each row execute function private.check_rights();

-- Accesul: numai administratorul intrat în cont.
alter table public.admins enable row level security;
alter table public.documents enable row level security;
alter table public.pages enable row level security;
alter table public.questions enable row level security;
revoke all on public.admins, public.documents, public.pages, public.questions from anon, authenticated;
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public;
grant execute on function private.is_admin() to authenticated;
grant select on public.admins to authenticated;
grant select, insert, update, delete on public.documents, public.pages, public.questions to authenticated;

create policy "își vede propriul rol" on public.admins for select to authenticated using (user_id = (select auth.uid()));
create policy "doar administratorul" on public.documents for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "doar administratorul" on public.pages for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "doar administratorul" on public.questions for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- Pozele paginilor: folder privat, cel mult 3 MB o poză.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('pagini', 'pagini', false, 3145728, array['image/jpeg']);
create policy "doar administratorul" on storage.objects for all to authenticated
  using (bucket_id = 'pagini' and (select private.is_admin())) with check (bucket_id = 'pagini' and (select private.is_admin()));
