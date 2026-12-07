create extension if not exists pgcrypto;

insert into public.institutions (id, name)
values ('11111111-1111-4111-8111-111111111111', 'NMIET')
on conflict (id) do update set name = excluded.name;

insert into public.departments (institution_id, name) values
  ('11111111-1111-4111-8111-111111111111', 'Electrical Maintenance'),
  ('11111111-1111-4111-8111-111111111111', 'Plumbing Maintenance'),
  ('11111111-1111-4111-8111-111111111111', 'IT Support'),
  ('11111111-1111-4111-8111-111111111111', 'General Maintenance'),
  ('11111111-1111-4111-8111-111111111111', 'Campus Safety')
  on conflict do nothing;

insert into public.buildings (institution_id, name) values
  ('11111111-1111-4111-8111-111111111111', 'Main Academic Block'),
  ('11111111-1111-4111-8111-111111111111', 'Science Block'),
  ('11111111-1111-4111-8111-111111111111', 'Library'),
  ('11111111-1111-4111-8111-111111111111', 'Hostel A')
  on conflict do nothing;

create table if not exists public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  institution_id uuid references public.institutions(id),
  full_name text not null,
  role text not null check (role in ('student', 'staff', 'admin')),
  department text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (institution_id, name)
);

create table if not exists public.buildings (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (institution_id, name)
);

create table if not exists public.complaints (
  id text primary key,
  institution_id uuid not null references public.institutions(id) on delete cascade,
  reporter_id uuid references public.profiles(id),
  title text not null,
  description text not null,
  category text not null,
  department text not null,
  building text not null,
  floor text,
  room text,
  priority text not null check (priority in ('Critical', 'High', 'Medium', 'Low')),
  status text not null default 'Pending' check (status in ('Pending', 'In Progress', 'Resolved')),
  student_name text,
  assignee_name text,
  duplicate_count integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  complaint_id text not null references public.complaints(id) on delete cascade,
  staff_id uuid references public.profiles(id),
  department text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (complaint_id)
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  complaint_id text references public.complaints(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.duplicate_groups (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  representative_complaint_id text references public.complaints(id) on delete cascade,
  complaint_ids text[] not null default '{}',
  status text not null default 'Needs Review' check (status in ('Needs Review', 'Approved', 'Dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists complaints_institution_status_idx on public.complaints(institution_id, status);
create index if not exists complaints_institution_priority_idx on public.complaints(institution_id, priority);
create index if not exists complaints_created_at_idx on public.complaints(created_at desc);
create index if not exists activity_logs_complaint_idx on public.activity_logs(complaint_id, created_at desc);

create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace trigger set_profiles_updated_at before update on public.profiles
for each row execute function public.handle_updated_at();
create or replace trigger set_complaints_updated_at before update on public.complaints
for each row execute function public.handle_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, institution_id, full_name, role)
  values (
    new.id,
    coalesce((new.raw_user_meta_data->>'institution_id')::uuid, null),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'role', 'student')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.institutions enable row level security;
alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.buildings enable row level security;
alter table public.complaints enable row level security;
alter table public.assignments enable row level security;
alter table public.activity_logs enable row level security;
alter table public.duplicate_groups enable row level security;

create or replace function public.current_profile_role()
returns text language sql security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_profile_institution()
returns uuid language sql security definer set search_path = public as $$
  select institution_id from public.profiles where id = auth.uid();
$$;

create policy "profiles read own" on public.profiles for select to authenticated
using (id = auth.uid() or institution_id = public.current_profile_institution());
create policy "profiles update own" on public.profiles for update to authenticated
using (id = auth.uid()) with check (id = auth.uid());

create policy "departments institution read" on public.departments for select to authenticated
using (institution_id = public.current_profile_institution());
create policy "buildings institution read" on public.buildings for select to authenticated
using (institution_id = public.current_profile_institution());

create policy "student read own complaints" on public.complaints for select to authenticated
using (
  institution_id = public.current_profile_institution()
  and (public.current_profile_role() = 'admin'
    or public.current_profile_role() = 'staff'
    or reporter_id = auth.uid())
);
create policy "student insert own complaint" on public.complaints for insert to authenticated
with check (
  public.current_profile_role() = 'student'
  and institution_id = public.current_profile_institution()
  and reporter_id = auth.uid()
);
create policy "admin manage complaints" on public.complaints for all to authenticated
using (institution_id = public.current_profile_institution() and public.current_profile_role() = 'admin')
with check (institution_id = public.current_profile_institution() and public.current_profile_role() = 'admin');
create policy "staff update assigned complaints" on public.complaints for update to authenticated
using (
  institution_id = public.current_profile_institution()
  and public.current_profile_role() = 'staff'
  and exists (
    select 1 from public.assignments a
    where a.complaint_id = complaints.id and a.staff_id = auth.uid()
  )
)
with check (
  institution_id = public.current_profile_institution()
  and public.current_profile_role() = 'staff'
);

create policy "assignments institution read" on public.assignments for select to authenticated
using (
  institution_id = public.current_profile_institution()
  and (public.current_profile_role() = 'admin' or staff_id = auth.uid())
);
create policy "admin manage assignments" on public.assignments for all to authenticated
using (institution_id = public.current_profile_institution() and public.current_profile_role() = 'admin')
with check (institution_id = public.current_profile_institution() and public.current_profile_role() = 'admin');

create policy "institution activity read" on public.activity_logs for select to authenticated
using (
  institution_id = public.current_profile_institution()
  and (public.current_profile_role() = 'admin' or actor_id = auth.uid())
);
create policy "authenticated insert activity" on public.activity_logs for insert to authenticated
with check (institution_id = public.current_profile_institution() and actor_id = auth.uid());

create policy "admins manage duplicates" on public.duplicate_groups for all to authenticated
using (institution_id = public.current_profile_institution() and public.current_profile_role() = 'admin')
with check (institution_id = public.current_profile_institution() and public.current_profile_role() = 'admin');
