create table if not exists public.live_class_breakout_groups (
  id uuid primary key default gen_random_uuid(),
  live_class_id uuid not null references public.live_classes(id) on delete cascade,
  group_number integer not null,
  room_name text not null unique,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (live_class_id, group_number)
);

create table if not exists public.live_class_breakout_members (
  id uuid primary key default gen_random_uuid(),
  live_class_id uuid not null references public.live_classes(id) on delete cascade,
  group_id uuid not null references public.live_class_breakout_groups(id) on delete cascade,
  participant_identity text not null,
  participant_name text not null default '',
  created_at timestamptz not null default now(),
  unique (live_class_id, participant_identity)
);

create index if not exists live_class_breakout_members_group_idx
  on public.live_class_breakout_members(group_id);

alter table public.live_class_breakout_groups enable row level security;
alter table public.live_class_breakout_members enable row level security;
