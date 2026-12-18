alter table public.profiles
  add column if not exists staff_approval_status text not null default 'approved';

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('student','instructor','admin','staff'));

alter table public.profiles
  add constraint profiles_staff_approval_status_check
  check (staff_approval_status in ('pending','approved','rejected'));

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  requested_staff boolean := coalesce(new.raw_user_meta_data ->> 'account_type', '') = 'staff';
begin
  insert into public.profiles (id, full_name, role, preferred_language, staff_approval_status)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when requested_staff then 'staff' else 'student' end,
    'en',
    case when requested_staff then 'pending' else 'approved' end
  )
  on conflict (id) do update
    set full_name = excluded.full_name;

  return new;
end;
$function$;

-- Prevent authenticated users from changing their own role or approval state.
revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url, preferred_language, updated_at) on public.profiles to authenticated;
