-- Grilele dintr-o carte „doar pentru mine” se rezolvă din cont, nu ajung pe site. Ca să fie aprobate, le trebuie răspuns și capitol,
-- dar nu și explicație: cărțile nu o au. Pentru site, regula rămâne aceeași: fără explicație nu se aprobă și nu se publică.
create or replace function private.check_question() returns trigger language plpgsql security definer set search_path = '' as $$
declare position int := ascii(new.answer) - 64; missing int; own boolean := (select rights from public.documents where id = new.document_id) = 'privat';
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
    if not own and (length(trim(new.explanation)) < 60 or missing > 0) then
      raise exception 'Lipsește explicația sau „De ce nu” la o variantă greșită.' using errcode = 'check_violation';
    end if;
  end if;
  if new.on_site and (tg_op = 'INSERT' or not old.on_site) then
    if new.status <> 'aprobata' or new.public_id is null then
      raise exception 'Se publică doar grile aprobate.' using errcode = 'check_violation';
    end if;
    if own then
      raise exception 'Documentul este doar pentru tine, deci grilele lui nu se publică.' using errcode = 'check_violation';
    end if;
  end if;
  if tg_op = 'UPDATE' and (new.stem, new.options, new.subject, new.chapter, new.answer, new.explanation, new.why, new.status) is distinct from (old.stem, old.options, old.subject, old.chapter, old.answer, old.explanation, old.why, old.status) then
    new.dirty := true;
  end if;
  return new;
end $$;

-- Când un document devine publicabil, grilele aprobate fără explicație se întorc la verificat.
create function private.recheck_questions() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.questions q set status = 'de_verificat', warnings = array_append(q.warnings, 'Pentru site îi trebuie explicație și „De ce nu” la fiecare variantă greșită.')
  where q.document_id = new.id and q.status = 'aprobata'
    and (length(trim(q.explanation)) < 60 or exists (select 1 from generate_series(1, 5) as i where chr(64 + i) <> q.answer and coalesce(trim(q.why ->> chr(64 + i)), '') = ''));
  return null;
end $$;
revoke execute on function private.recheck_questions from public;
create trigger recheck_questions after update of rights on public.documents for each row when (old.rights = 'privat' and new.rights <> 'privat') execute function private.recheck_questions();
