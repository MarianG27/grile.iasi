-- Când a dat ultimul semn calculatorul administratorului, ca pagina să arate dacă lucrează.
alter table public.worker drop constraint worker_kind_check;
alter table public.worker add constraint worker_kind_check check (kind in ('citire', 'raspunsuri', 'calculator'));
alter table public.worker add column seen_at timestamptz;
insert into public.worker (kind) values ('calculator');

create or replace function public.is_computer(key text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'calculator' and decrypted_secret = key) then return false; end if;
  update public.worker set seen_at = now() where kind = 'calculator' and (seen_at is null or seen_at < now() - interval '20 seconds');
  return true;
end $$;
