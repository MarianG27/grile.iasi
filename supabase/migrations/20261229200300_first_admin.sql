-- Primul cont făcut din panoul Supabase devine administrator. Din site nu se poate înscrie nimeni, deci îl poate face doar proprietarul.
-- Dacă își uită parola, își șterge contul din panou și face altul: devine din nou administrator. Documentele rămân la locul lor.
create function private.first_admin() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins) then insert into public.admins (user_id) values (new.id); end if;
  return new;
end $$;
revoke execute on function private.first_admin from public;
create trigger first_admin after insert on auth.users for each row execute function private.first_admin();

-- Un cont făcut înainte de această regulă.
insert into public.admins (user_id) select id from auth.users where not exists (select 1 from public.admins) order by created_at limit 1;
