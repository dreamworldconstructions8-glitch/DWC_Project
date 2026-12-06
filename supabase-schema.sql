create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  category text not null check (char_length(category) between 1 and 80),
  description text not null check (char_length(description) between 1 and 2000),
  image_url text not null,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.projects enable row level security;
revoke all on table public.projects from anon, authenticated;