alter table public.live_classes add column if not exists public_intro boolean not null default false;

create table if not exists public.live_class_intro_guests (
  id uuid primary key default gen_random_uuid(),
  live_class_id uuid not null references public.live_classes(id) on delete cascade,
  guest_identity text not null,
  guest_name text not null,
  first_joined_at timestamptz not null default now(),
  last_joined_at timestamptz not null default now(),
  join_count integer not null default 1,
  unique(live_class_id, guest_identity)
);

create index if not exists live_class_intro_guests_class_idx
  on public.live_class_intro_guests(live_class_id, first_joined_at desc);

alter table public.live_class_intro_guests enable row level security;
