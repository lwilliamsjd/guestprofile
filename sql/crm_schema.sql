-- GR GT Concierge CRM tables, added to the SAME Supabase project as Applicant Profiles.
-- Paste this whole file into Supabase > SQL Editor and run it once. Safe to re-run.
-- The profiles table already exists (from schema.sql), so the CRM's extra
-- profile columns are added here first.

alter table public.profiles add column if not exists concierge text;
alter table public.profiles add column if not exists notify_comments boolean not null default true;
alter table public.profiles add column if not exists notify_activity boolean not null default true;
alter table public.profiles add column if not exists last_export_at timestamptz;
do $$ begin
  alter table public.profiles add constraint profiles_concierge_check check (concierge is null or concierge in ('Freddie','Logan'));
exception when duplicate_object then null; end $$;


create extension if not exists "pgcrypto";

-- ============================================================
-- PROFILES  (one row per team member, mirrors auth.users)
-- ============================================================
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text,
  is_admin boolean not null default false,
  concierge text check (concierge is null or concierge in ('Freddie','Logan')), -- which Concierge this login represents
  notify_comments boolean not null default true,
  notify_activity boolean not null default true,
  last_export_at timestamptz, -- when this person last ran Export to Excel
  created_at timestamptz not null default now()
);

create or replace function handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- Is the current user an admin? (security definer so it can read profiles
-- without tripping over profiles' own RLS)
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- Lets a signed-in user rename themselves (and only themselves) without
-- being able to touch is_admin.
create or replace function public.set_display_name(new_name text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.profiles
  set full_name = trim(new_name)
  where id = auth.uid() and length(trim(new_name)) > 0;
$$;

-- Lets a signed-in user change their own notification preferences.
create or replace function public.set_notification_prefs(p_comments boolean, p_activity boolean)
returns void
language sql
security definer
set search_path = public
as $$
  update public.profiles
  set notify_comments = coalesce(p_comments, notify_comments),
      notify_activity = coalesce(p_activity, notify_activity)
  where id = auth.uid();
$$;

-- Records that the signed-in user just ran an export (backup nudge on Account page).
create or replace function public.mark_exported()
returns void
language sql
security definer
set search_path = public
as $$
  update public.profiles set last_export_at = now() where id = auth.uid();
$$;

-- ============================================================
-- MEISTERS
-- ============================================================
create table if not exists meisters (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  dealership text,
  dealership_website text,
  city text,
  state text,
  zip text,
  status text not null default 'New' check (status in ('New','Contacted','Engaged','Sold','Not Interested')),
  concierge text check (concierge is null or concierge in ('Freddie','Logan')),
  job_title text,
  profile_summary text,
  -- Key facts (structured program details, shown on the profile sidebar)
  allocation_count int,
  pma text,
  delivery_eta date,
  -- Soft delete: admins "delete" by setting deleted_at; Trash on the Account page restores.
  deleted_at timestamptz,
  deleted_by_name text,
  created_by uuid references auth.users(id),
  created_by_name text,
  updated_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists meisters_name_idx on meisters (name);
create index if not exists meisters_dealership_idx on meisters (dealership);
create index if not exists meisters_status_idx on meisters (status);
create index if not exists meisters_deleted_idx on meisters (deleted_at);

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists meisters_set_updated_at on meisters;
create trigger meisters_set_updated_at
  before update on meisters
  for each row execute procedure set_updated_at();

-- Only admins may move a Meister to/from the Trash (deleted_at).
create or replace function public.guard_meister_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.deleted_at is distinct from old.deleted_at and not public.is_admin() then
    raise exception 'Only an admin can delete or restore a Meister';
  end if;
  return new;
end;
$$;

drop trigger if exists meisters_guard_delete on meisters;
create trigger meisters_guard_delete
  before update on meisters
  for each row execute procedure public.guard_meister_delete();

-- ============================================================
-- STATUS HISTORY  (every status change, written by the database)
-- Powers pipeline movement, time in stage, and sales per month.
-- ============================================================
create table if not exists status_history (
  id uuid primary key default gen_random_uuid(),
  meister_id uuid not null references meisters(id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid,
  changed_by_name text,
  changed_at timestamptz not null default now()
);

create index if not exists status_history_meister_idx on status_history (meister_id, changed_at desc);
create index if not exists status_history_changed_idx on status_history (changed_at desc);
create index if not exists status_history_to_idx on status_history (to_status, changed_at desc);

create or replace function public.record_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into status_history (meister_id, from_status, to_status, changed_by, changed_by_name)
    values (new.id, null, new.status, auth.uid(), new.created_by_name);
  elsif new.status is distinct from old.status then
    insert into status_history (meister_id, from_status, to_status, changed_by, changed_by_name)
    values (new.id, old.status, new.status, auth.uid(), new.updated_by_name);
  end if;
  return new;
end;
$$;

drop trigger if exists meisters_status_history on meisters;
create trigger meisters_status_history
  after insert or update on meisters
  for each row execute procedure public.record_status_change();

-- ============================================================
-- QUESTION CATEGORIES  (inbound question types, for client reporting)
-- ============================================================
create table if not exists question_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order int not null default 100,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into question_categories (name, sort_order) values
  ('Allocation', 10), ('PMA', 20), ('Delivery', 30), ('Build Options', 40), ('Guest Engagement', 50), ('Events', 60)
on conflict (name) do nothing;

-- ============================================================
-- INTERACTIONS  (conversation log per Meister)
-- occurred_at = when the conversation happened (editable, can be backdated)
-- created_at  = when it was logged (fixed)
-- ============================================================
create table if not exists interactions (
  id uuid primary key default gen_random_uuid(),
  meister_id uuid not null references meisters(id) on delete cascade,
  method text not null check (method in ('Phone','Text','Email','In Person','Other')),
  note text not null,
  direction text check (direction is null or direction in ('Inbound','Outbound')), -- who reached out
  category_id uuid references question_categories(id) on delete set null, -- optional question type
  occurred_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  created_by_name text,
  edited_at timestamptz,
  edited_by_name text,
  created_at timestamptz not null default now()
);

create index if not exists interactions_meister_idx on interactions (meister_id);
create index if not exists interactions_occurred_idx on interactions (occurred_at desc);
create index if not exists interactions_category_idx on interactions (category_id);
create index if not exists interactions_note_search_idx on interactions using gin (to_tsvector('english', note));

-- Logged entries are locked, but the question type is reporting metadata:
-- this lets any signed-in user fix ONLY that field.
create or replace function public.set_interaction_category(p_id uuid, p_category_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.interactions set category_id = p_category_id
  where id = p_id and auth.role() = 'authenticated';
$$;

-- Fix a logged entry's method, direction or date (the note text stays locked).
create or replace function public.set_interaction_details(p_id uuid, p_method text, p_direction text, p_occurred_at timestamptz)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() <> 'authenticated' then raise exception 'Not signed in'; end if;
  if p_method not in ('Phone','Text','Email','In Person','Other') then raise exception 'Unknown method'; end if;
  if p_direction is not null and p_direction not in ('Inbound','Outbound') then raise exception 'Unknown direction'; end if;
  if p_occurred_at is null or p_occurred_at > now() + interval '1 day' then raise exception 'Date cannot be in the future'; end if;
  update public.interactions
     set method = p_method, direction = p_direction, occurred_at = p_occurred_at,
         edited_at = now(), edited_by_name = (select full_name from public.profiles where id = auth.uid())
   where id = p_id;
end;
$$;
revoke all on function public.set_interaction_details(uuid, text, text, timestamptz) from public, anon;
grant execute on function public.set_interaction_details(uuid, text, text, timestamptz) to authenticated;

-- ============================================================
-- GUESTS  (people this Meister has referred/sold a vehicle to)
-- ============================================================
create table if not exists guests (
  id uuid primary key default gen_random_uuid(),
  meister_id uuid not null references meisters(id) on delete cascade,
  guest_name text not null,
  vehicle_purchased text,
  guest_status text not null default 'Allocated' check (guest_status in ('Allocated','Ordered','Delivered')),
  purchase_date date,
  delivery_date date,
  notes text,
  created_by uuid references auth.users(id),
  created_by_name text,
  created_at timestamptz not null default now()
);

create index if not exists guests_meister_idx on guests (meister_id);

-- ============================================================
-- FOLLOW-UPS  (personal reminders, optionally tied to an activity)
-- ============================================================
create table if not exists follow_ups (
  id uuid primary key default gen_random_uuid(),
  meister_id uuid not null references meisters(id) on delete cascade,
  interaction_id uuid references interactions(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_name text,
  title text not null,
  due_at timestamptz not null,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists follow_ups_user_due_idx on follow_ups (user_id, due_at);
create index if not exists follow_ups_meister_idx on follow_ups (meister_id);
create index if not exists follow_ups_interaction_idx on follow_ups (interaction_id);

-- ============================================================
-- COMMENTS  (replies on a logged activity)
-- ============================================================
create table if not exists interaction_comments (
  id uuid primary key default gen_random_uuid(),
  interaction_id uuid not null references interactions(id) on delete cascade,
  body text not null,
  created_by uuid references auth.users(id),
  created_by_name text,
  edited_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists interaction_comments_interaction_idx on interaction_comments (interaction_id);

-- ============================================================
-- NOTIFICATIONS  (created by the database when someone else acts on a
-- Meister assigned to you; see notify_concierge() below)
-- ============================================================
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid,
  actor_name text,
  kind text not null,
  meister_id uuid references meisters(id) on delete cascade,
  interaction_id uuid references interactions(id) on delete cascade,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on notifications (user_id, read_at, created_at desc);

alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check check (kind in ('comment','activity','mention','assigned'));

create or replace function public.notify_concierge()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meister_id uuid;
  v_kind text;
  v_interaction_id uuid;
  v_actor_id uuid;
  v_actor_name text;
  v_snippet text;
  v_method text;
  m record;
  target record;
  p record;
  msg text;
  notified uuid[] := '{}';
begin
  -- Housekeeping: read notifications older than 90 days are dropped so the table stays small.
  delete from notifications where read_at is not null and read_at < now() - interval '90 days';

  if tg_table_name = 'interaction_comments' then
    v_kind := 'comment';
    v_interaction_id := new.interaction_id;
    v_actor_id := new.created_by;
    v_actor_name := new.created_by_name;
    v_snippet := new.body;
    select i.meister_id, i.method into v_meister_id, v_method from interactions i where i.id = new.interaction_id;
  else
    v_kind := 'activity';
    v_interaction_id := new.id;
    v_actor_id := new.created_by;
    v_actor_name := new.created_by_name;
    v_snippet := new.note;
    v_meister_id := new.meister_id;
    v_method := new.method;
  end if;

  if v_meister_id is null then return new; end if;
  select id, name, concierge into m from meisters where id = v_meister_id;
  v_snippet := left(regexp_replace(coalesce(v_snippet, ''), '\s+', ' ', 'g'), 120);

  -- @mentions in comments: "@Full Name" anywhere in the body notifies that teammate.
  if v_kind = 'comment' then
    for p in select id, full_name, notify_comments from profiles where id <> coalesce(v_actor_id, '00000000-0000-0000-0000-000000000000'::uuid) loop
      if position(lower('@' || p.full_name) in lower(new.body)) > 0 and p.notify_comments then
        insert into notifications (user_id, actor_id, actor_name, kind, meister_id, interaction_id, message)
        values (p.id, v_actor_id, v_actor_name, 'mention', v_meister_id, v_interaction_id,
                coalesce(v_actor_name, 'Someone') || ' mentioned you on ' || m.name || ': ' || v_snippet);
        notified := notified || p.id;
      end if;
    end loop;
  end if;

  if m.concierge is null then return new; end if;
  select id, notify_comments, notify_activity into target from profiles where concierge = m.concierge limit 1;
  if target.id is null or target.id = v_actor_id or target.id = any(notified) then return new; end if;
  if v_kind = 'comment' and not target.notify_comments then return new; end if;
  if v_kind = 'activity' and not target.notify_activity then return new; end if;

  if v_kind = 'comment' then
    msg := coalesce(v_actor_name, 'Someone') || ' commented on ' || m.name || ': ' || v_snippet;
  else
    msg := coalesce(v_actor_name, 'Someone') || ' logged ' ||
           case v_method when 'Other' then 'a note' when 'In Person' then 'an in-person visit' when 'Email' then 'an email' else 'a ' || lower(v_method) end ||
           ' with ' || m.name || ': ' || v_snippet;
  end if;

  insert into notifications (user_id, actor_id, actor_name, kind, meister_id, interaction_id, message)
  values (target.id, v_actor_id, v_actor_name, v_kind, v_meister_id, v_interaction_id, msg);
  return new;
end;
$$;

drop trigger if exists notify_on_comment on interaction_comments;
create trigger notify_on_comment after insert on interaction_comments
  for each row execute procedure public.notify_concierge();

drop trigger if exists notify_on_activity on interactions;
create trigger notify_on_activity after insert on interactions
  for each row execute procedure public.notify_concierge();

-- ============================================================
-- ROW LEVEL SECURITY
-- Any signed-in team member can read, add, and edit everything.
-- Only admins (profiles.is_admin = true) can DELETE.
-- ============================================================
alter table profiles enable row level security;
alter table meisters enable row level security;
alter table interactions enable row level security;
alter table guests enable row level security;
alter table follow_ups enable row level security;
alter table interaction_comments enable row level security;
alter table notifications enable row level security;
alter table question_categories enable row level security;
alter table status_history enable row level security;

-- status history: read-only for the team; only the database writes it
drop policy if exists "status_history_select" on status_history;
create policy "status_history_select" on status_history for select using (auth.role() = 'authenticated');

-- question categories: everyone reads; only admins manage
drop policy if exists "categories_select" on question_categories;
drop policy if exists "categories_admin_insert" on question_categories;
drop policy if exists "categories_admin_update" on question_categories;
drop policy if exists "categories_admin_delete" on question_categories;
create policy "categories_select" on question_categories for select using (auth.role() = 'authenticated');
create policy "categories_admin_insert" on question_categories for insert with check (public.is_admin());
create policy "categories_admin_update" on question_categories for update using (public.is_admin()) with check (public.is_admin());
create policy "categories_admin_delete" on question_categories for delete using (public.is_admin());

-- profiles: everyone signed in can read the team list; edits go through set_display_name()
drop policy if exists "profiles_read_all" on profiles;
create policy "profiles_read_all" on profiles for select using (auth.role() = 'authenticated');

-- meisters
drop policy if exists "meisters_all_authenticated" on meisters;
drop policy if exists "meisters_select" on meisters;
drop policy if exists "meisters_insert" on meisters;
drop policy if exists "meisters_update" on meisters;
drop policy if exists "meisters_delete_admin" on meisters;
create policy "meisters_select" on meisters for select using (auth.role() = 'authenticated');
create policy "meisters_insert" on meisters for insert with check (auth.role() = 'authenticated');
create policy "meisters_update" on meisters for update using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "meisters_delete_admin" on meisters for delete using (public.is_admin());

-- interactions: logged entries are a record — they can be read, added, and
-- (by admins) deleted, but never edited. Add context as a comment instead.
drop policy if exists "interactions_all_authenticated" on interactions;
drop policy if exists "interactions_select" on interactions;
drop policy if exists "interactions_insert" on interactions;
drop policy if exists "interactions_update" on interactions;
drop policy if exists "interactions_delete_admin" on interactions;
create policy "interactions_select" on interactions for select using (auth.role() = 'authenticated');
create policy "interactions_insert" on interactions for insert with check (auth.role() = 'authenticated');
create policy "interactions_delete_admin" on interactions for delete using (public.is_admin());

-- guests
drop policy if exists "guests_all_authenticated" on guests;
drop policy if exists "guests_select" on guests;
drop policy if exists "guests_insert" on guests;
drop policy if exists "guests_update" on guests;
drop policy if exists "guests_delete_admin" on guests;
create policy "guests_select" on guests for select using (auth.role() = 'authenticated');
create policy "guests_insert" on guests for insert with check (auth.role() = 'authenticated');
create policy "guests_update" on guests for update using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "guests_delete_admin" on guests for delete using (public.is_admin());

-- follow-ups: everyone can see them; only the owner (or an admin) can change or remove theirs
drop policy if exists "follow_ups_select" on follow_ups;
drop policy if exists "follow_ups_insert" on follow_ups;
drop policy if exists "follow_ups_update" on follow_ups;
drop policy if exists "follow_ups_delete" on follow_ups;
create policy "follow_ups_select" on follow_ups for select using (auth.role() = 'authenticated');
create policy "follow_ups_insert" on follow_ups for insert with check (auth.role() = 'authenticated' and user_id = auth.uid());
create policy "follow_ups_update" on follow_ups for update using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "follow_ups_delete" on follow_ups for delete using (user_id = auth.uid() or public.is_admin());

-- comments: everyone can read/add; only the author (or admin) edits; only admins delete
drop policy if exists "comments_select" on interaction_comments;
drop policy if exists "comments_insert" on interaction_comments;
drop policy if exists "comments_update" on interaction_comments;
drop policy if exists "comments_delete_admin" on interaction_comments;
create policy "comments_select" on interaction_comments for select using (auth.role() = 'authenticated');
create policy "comments_insert" on interaction_comments for insert with check (auth.role() = 'authenticated' and created_by = auth.uid());
create policy "comments_update" on interaction_comments for update using (created_by = auth.uid() or public.is_admin()) with check (created_by = auth.uid() or public.is_admin());
create policy "comments_delete_admin" on interaction_comments for delete using (public.is_admin());

-- notifications: private to the person they're for. Only the database creates them.
drop policy if exists "notifications_select_own" on notifications;
drop policy if exists "notifications_update_own" on notifications;
drop policy if exists "notifications_delete_own" on notifications;
create policy "notifications_select_own" on notifications for select using (user_id = auth.uid());
create policy "notifications_update_own" on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications_delete_own" on notifications for delete using (user_id = auth.uid());

-- ============================================================
-- REALTIME  (wrapped so re-running never errors with "already member")
-- ============================================================
do $$ begin
  alter publication supabase_realtime add table notifications;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table question_categories;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table follow_ups;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table interaction_comments;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table meisters;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table interactions;
exception when duplicate_object then null; end $$;

do $$ begin
  alter publication supabase_realtime add table guests;
exception when duplicate_object then null; end $$;

-- ============================================================
-- MAKE YOURSELF ADMIN + LINK LOGINS TO CONCIERGE NAMES  (run once)
-- The concierge link is what routes notifications: when someone acts on a
-- Meister assigned to "Logan", the profile with concierge = 'Logan' is notified.
-- ============================================================
-- update profiles set is_admin = true where email = 'lwilliams@jacksondawson.com';
-- update profiles set concierge = 'Logan'   where email = 'lwilliams@jacksondawson.com';
-- update profiles set concierge = 'Freddie' where email = 'ftinkler@jacksondawson.com';

-- How many potential buyers (guests) each Meister has for the GR GT. A number only, no names.
alter table meisters add column if not exists guest_estimate int check (guest_estimate is null or guest_estimate >= 0);

-- ============================================================
-- FOLLOW-UP ASSIGNMENT (Oct 2026)
-- A follow-up can be assigned to Logan, Freddie or Rob. Left blank in the
-- form, it goes to the Meister's concierge. The assignee can complete,
-- snooze, edit and delete it, and gets a bell notification when someone
-- else assigns it to them. Safe to run more than once.
-- ============================================================
alter table follow_ups add column if not exists assigned_to text;
alter table follow_ups drop constraint if exists follow_ups_assigned_to_check;
alter table follow_ups add constraint follow_ups_assigned_to_check check (assigned_to is null or assigned_to in ('Logan','Freddie','Rob'));
create index if not exists follow_ups_assigned_idx on follow_ups (assigned_to, due_at);

-- Rob can be linked to a login the same way as Logan and Freddie.
alter table profiles drop constraint if exists profiles_concierge_check;
alter table profiles add constraint profiles_concierge_check check (concierge is null or concierge in ('Freddie','Logan','Rob'));

-- Existing follow-ups stay with whoever created them.
update follow_ups f set assigned_to = p.concierge
  from profiles p where p.id = f.user_id and f.assigned_to is null and p.concierge is not null;

create or replace function public.my_concierge()
returns text language sql stable security definer set search_path = public
as $$ select concierge from profiles where id = auth.uid() $$;

drop policy if exists "follow_ups_update" on follow_ups;
drop policy if exists "follow_ups_delete" on follow_ups;
create policy "follow_ups_update" on follow_ups for update
  using (user_id = auth.uid() or public.is_admin() or (assigned_to is not null and assigned_to = public.my_concierge()))
  with check (auth.role() = 'authenticated'); -- whoever can edit it can also hand it to someone else
create policy "follow_ups_delete" on follow_ups for delete
  using (user_id = auth.uid() or public.is_admin() or (assigned_to is not null and assigned_to = public.my_concierge()));

alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check check (kind in ('comment','activity','mention','assigned'));

create or replace function public.notify_follow_up_assignee()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  target uuid;
  actor uuid := auth.uid();
  actor_name text;
  m_name text;
begin
  if new.assigned_to is null or new.done_at is not null then return new; end if;
  if tg_op = 'UPDATE' and old.assigned_to is not distinct from new.assigned_to then return new; end if;
  select id into target from profiles where concierge = new.assigned_to limit 1;
  if target is null or target = coalesce(actor, new.user_id) then return new; end if;
  select full_name into actor_name from profiles where id = coalesce(actor, new.user_id);
  select name into m_name from meisters where id = new.meister_id;
  insert into notifications (user_id, actor_id, actor_name, kind, meister_id, message)
  values (target, coalesce(actor, new.user_id), actor_name, 'assigned', new.meister_id,
          coalesce(actor_name, 'Someone') || ' assigned you a follow-up for ' || coalesce(m_name, 'a Meister') || ': ' || left(new.title, 120));
  return new;
end;
$$;

drop trigger if exists notify_on_follow_up_assign on follow_ups;
create trigger notify_on_follow_up_assign after insert or update of assigned_to on follow_ups
  for each row execute procedure public.notify_follow_up_assignee();

-- ============================================================
-- DEALER CODE (Oct 2026): replaces PMA on the Meister profile.
-- The old pma column is kept (hidden) so nothing already entered is lost.
-- ============================================================
alter table meisters add column if not exists dealer_code text;

-- ============================================================
-- DEPARTED MEISTERS (Nov 2026)
-- A Meister who leaves the store is marked Departed instead of deleted:
-- every conversation, follow-up and guest stays on their record, the
-- dealership data stays, and they drop out of Going Quiet, follow-up
-- counts and analytics. "Add new Meister for this dealership" creates the
-- replacement with the store data copied over and links the two records.
-- Safe to run more than once.
-- ============================================================
alter table meisters add column if not exists departed_at timestamptz;
alter table meisters add column if not exists departed_note text;
alter table meisters add column if not exists departed_by_name text;
alter table meisters add column if not exists previous_meister_id uuid references meisters(id) on delete set null;
alter table meisters add column if not exists replaced_by_id uuid references meisters(id) on delete set null;
create index if not exists meisters_departed_idx on meisters (departed_at);

-- Mark departed (or bring back). Records the change on the timeline and
-- optionally closes that Meister's open follow-ups (anyone's).
create or replace function public.set_meister_departed(p_id uuid, p_departed boolean, p_note text default null, p_when timestamptz default null, p_close_follow_ups boolean default true)
returns void language plpgsql security definer set search_path = public
as $$
declare
  who text;
  cur_status text;
  was timestamptz;
begin
  if auth.uid() is null then raise exception 'not allowed'; end if;
  select coalesce(full_name, 'someone') into who from profiles where id = auth.uid();
  select status, departed_at into cur_status, was from meisters where id = p_id and deleted_at is null;
  if not found then raise exception 'Meister not found'; end if;
  if p_when is not null and p_when > now() + interval '1 day' then raise exception 'Departure date cannot be in the future'; end if;

  if p_departed then
    update meisters set departed_at = coalesce(p_when, departed_at, now()), departed_note = nullif(trim(coalesce(p_note, '')), ''),
      departed_by_name = who, updated_by_name = who where id = p_id;
    if was is null then
      insert into status_history (meister_id, from_status, to_status, changed_by, changed_by_name) values (p_id, cur_status, 'Departed', auth.uid(), who);
    end if;
    if p_close_follow_ups then
      update follow_ups set done_at = now() where meister_id = p_id and done_at is null;
    end if;
  else
    update meisters set departed_at = null, departed_note = null, departed_by_name = null, updated_by_name = who where id = p_id;
    if was is not null then
      insert into status_history (meister_id, from_status, to_status, changed_by, changed_by_name) values (p_id, 'Departed', cur_status, auth.uid(), who);
    end if;
  end if;
end;
$$;

-- When a replacement is created from a departed Meister, link the old record to it.
create or replace function public.link_replacement_meister()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.previous_meister_id is not null then
    update meisters set replaced_by_id = new.id where id = new.previous_meister_id and id <> new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists meisters_link_replacement on meisters;
create trigger meisters_link_replacement after insert on meisters
  for each row execute procedure public.link_replacement_meister();

-- ============================================================
-- CRM ACCESS
-- Some logins (e.g. our client at Toyota) use Applicant Profiles only.
-- profiles.crm_access = false blocks every CRM table for that login,
-- not just the CRM pages. Everyone who exists when this runs keeps
-- access; accounts created afterwards start without it until an admin
-- turns it on (Applicant Profiles → Account → Team access).
-- Safe to run more than once.
-- ============================================================
alter table profiles add column if not exists crm_access boolean;
update profiles set crm_access = true where crm_access is null;
alter table profiles alter column crm_access set default false;
alter table profiles alter column crm_access set not null;

create or replace function public.has_crm_access()
returns boolean language sql security definer stable set search_path = public as $$
  select coalesce((select crm_access from public.profiles where id = auth.uid()), false);
$$;

-- A restrictive policy is ANDed with the existing ones, so CRM users keep
-- exactly the rights they have today and everyone else gets nothing.
do $$
declare t text;
begin
  foreach t in array array['meisters','status_history','question_categories','interactions','guests','follow_ups','interaction_comments'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists crm_access_only on public.%I', t);
      execute format('create policy crm_access_only on public.%I as restrictive for all using (public.has_crm_access()) with check (public.has_crm_access())', t);
    end if;
  end loop;
end $$;

-- Applicant Profiles still needs dealer names and ZIPs for "closest dealer".
-- This hands out just those columns, to any signed in user.
create or replace function public.dealer_locations()
returns table (dealership text, city text, state text, zip text)
language sql security definer stable set search_path = public as $$
  select distinct on (lower(trim(m.dealership))) trim(m.dealership), coalesce(m.city, ''), coalesce(m.state, ''), m.zip::text
  from public.meisters m
  where auth.uid() is not null and m.deleted_at is null and m.departed_at is null
    and coalesce(trim(m.dealership), '') <> '' and coalesce(trim(m.zip::text), '') <> ''
  order by lower(trim(m.dealership)), m.created_at;
$$;

create or replace function public.set_crm_access(p_user uuid, p_access boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only admins can change CRM access'; end if;
  if p_user = auth.uid() and not p_access then raise exception 'You can''t remove your own CRM access'; end if;
  update public.profiles set crm_access = p_access where id = p_user;
end $$;

revoke execute on function public.dealer_locations() from anon;
revoke execute on function public.set_crm_access(uuid, boolean) from anon;

-- ============================================================
-- USER ACCESS LEVELS (run after CRM ACCESS; safe to run more than once)
-- 'admin'    = CRM + Profiles, can delete records and manage users
-- 'full'     = CRM + Profiles
-- 'profiles' = Applicant Profiles only (clients)
-- ============================================================
create or replace function public.set_user_access(p_user uuid, p_level text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only admins can change access'; end if;
  if p_level not in ('admin', 'full', 'profiles') then raise exception 'Unknown access level'; end if;
  if p_user = auth.uid() then raise exception 'You can''t change your own access'; end if;
  update public.profiles
     set is_admin = (p_level = 'admin'),
         crm_access = (p_level <> 'profiles')
   where id = p_user;
end $$;
revoke execute on function public.set_user_access(uuid, text) from anon;

-- ============================================================
-- NOMINATED GUESTS
-- The Guests tab on a Meister tracks every guest the Meister nominates,
-- from Submitted through Delivered (most won't be allocated).
-- purchase_date is shown as "Order Date". vehicle_purchased is no longer used.
-- Safe to run more than once.
-- ============================================================
alter table guests drop constraint if exists guests_guest_status_check;
update guests set guest_status = 'Allocated' where guest_status = 'Ordered';
alter table guests add constraint guests_guest_status_check
  check (guest_status in ('Submitted','Nominated','Waitlist','Denied','Allocated','Delivered'));
alter table guests alter column guest_status set default 'Submitted';

alter table guests add column if not exists vip boolean not null default false;
alter table guests add column if not exists variant text;
alter table guests add column if not exists launch_edition boolean not null default false;
alter table guests add column if not exists spec_tags jsonb not null default '[]'::jsonb;
alter table guests add column if not exists applicant_id uuid references applicants(id) on delete set null;
alter table guests add column if not exists pdf_path text;
alter table guests add column if not exists pdf_name text;
alter table guests add column if not exists updated_at timestamptz;

-- every status change, so each guest's journey can be shown with dates
create table if not exists guest_status_history (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references guests(id) on delete cascade,
  status text not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users(id),
  changed_by_name text
);
create index if not exists guest_status_history_guest_idx on guest_status_history (guest_id, changed_at);
alter table guest_status_history enable row level security;
drop policy if exists gsh_select on guest_status_history;
create policy gsh_select on guest_status_history for select to authenticated using (public.has_crm_access());
drop policy if exists gsh_delete on guest_status_history;
create policy gsh_delete on guest_status_history for delete to authenticated using (public.is_admin());

create or replace function public.log_guest_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.guest_status is distinct from old.guest_status then
    insert into guest_status_history (guest_id, status, changed_by, changed_by_name)
    values (new.id, new.guest_status, auth.uid(), (select full_name from profiles where id = auth.uid()));
  end if;
  return null;
end $$;
drop trigger if exists guests_status_log on guests;
create trigger guests_status_log after insert or update of guest_status on guests
  for each row execute function public.log_guest_status();

create or replace function public.touch_guest()
returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists guests_touch on guests;
create trigger guests_touch before update on guests for each row execute function public.touch_guest();

-- starting history for guests that existed before this ran
insert into guest_status_history (guest_id, status, changed_at, changed_by, changed_by_name)
select g.id, g.guest_status, g.created_at, g.created_by, g.created_by_name
from guests g where not exists (select 1 from guest_status_history h where h.guest_id = g.id);

-- linked Applicant Profiles: CRM users look them up by name to link a guest
-- (applicants are already readable by signed in users; nothing new needed)

-- uploaded profile PDFs (or anything else) for a guest
insert into storage.buckets (id, name, public, file_size_limit)
values ('guest-files', 'guest-files', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = 26214400;
drop policy if exists guest_files_read on storage.objects;
create policy guest_files_read on storage.objects for select to authenticated
  using (bucket_id = 'guest-files' and public.has_crm_access());
drop policy if exists guest_files_upload on storage.objects;
create policy guest_files_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'guest-files' and public.has_crm_access());
drop policy if exists guest_files_remove on storage.objects;
create policy guest_files_remove on storage.objects for delete to authenticated
  using (bucket_id = 'guest-files' and public.has_crm_access());

-- ============================================================
-- INQUIRY ↔ MEISTER GUEST MATCH
-- Inquiries flags a guest whose name matches someone on a Meister's Guests tab.
-- Anyone signed in can ask about the names they already have; only CRM users
-- get the Meister, dealership and status back (clients just see "a match").
-- Safe to run more than once.
-- ============================================================
create or replace function public.norm_person_name(s text)
returns text language sql immutable as $$
  select trim(regexp_replace(regexp_replace(lower(coalesce(s, '')), '[^a-z0-9 ]', ' ', 'g'), '\s+', ' ', 'g'));
$$;

create or replace function public.meister_guest_matches(p_names text[])
returns table (name_key text, guest_name text, guest_status text, meister_id uuid, meister_name text, dealership text)
language sql security definer stable set search_path = public as $$
  with keys as (
    select distinct public.norm_person_name(n) as k from unnest(p_names) n
    where length(public.norm_person_name(n)) > 2
  )
  select public.norm_person_name(g.guest_name),
         g.guest_name,
         case when public.has_crm_access() then g.guest_status end,
         case when public.has_crm_access() then m.id end,
         case when public.has_crm_access() then m.name end,
         case when public.has_crm_access() then m.dealership end
  from public.guests g
  join public.meisters m on m.id = g.meister_id
  join keys on keys.k = public.norm_person_name(g.guest_name)
  where auth.uid() is not null and m.deleted_at is null;
$$;
revoke execute on function public.meister_guest_matches(text[]) from anon;

-- ============================================================
-- SHARED NOTIFICATIONS (one bell for both tools)
-- Notifications belong to the person, not the CRM: everyone signed in sees their own,
-- in either tool. A new inquiry saved with "Notify the team" notifies every other user.
-- Safe to run more than once.
-- ============================================================
drop policy if exists crm_access_only on notifications;

alter table notifications add column if not exists inquiry_id uuid references inquiries(id) on delete cascade;
alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check
  check (kind in ('comment','activity','mention','assigned','inquiry'));

create or replace function public.notify_new_inquiry()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.notify_team then
    insert into notifications (user_id, actor_id, actor_name, kind, inquiry_id, message)
    select p.id, new.created_by, new.created_by_name, 'inquiry', new.id,
           coalesce(nullif(trim(new.created_by_name), ''), 'Someone') || ' added a new inquiry: ' || new.name
             || case when new.vip then ' (VIP)' else '' end
    from profiles p
    where p.id is distinct from new.created_by;
  end if;
  return null;
end $$;
drop trigger if exists inquiries_notify_team on inquiries;
create trigger inquiries_notify_team after insert on inquiries
  for each row execute function public.notify_new_inquiry();

-- ============================================================
-- LEVEL 3 MATCHING (run after level-3-data.sql and level-3-undo.sql)
-- * Meister guests get an email, a ZIP and a GIH Level 3 flag.
-- * Each Level 3 import is logged; GIH 3 marks it puts on existing Inquiries or
--   Meister guests are tagged with the import, so undo can take them back off.
-- * Matching runs in the database so it stays fast with tens of thousands of rows.
-- Safe to run more than once.
-- ============================================================
alter table guests add column if not exists email text;
alter table guests add column if not exists zip text;
alter table guests add column if not exists gih_level3 boolean not null default false;
alter table guests add column if not exists gih3_added_at timestamptz;
alter table guests add column if not exists gih3_batch uuid;
create index if not exists guests_email_idx on guests (lower(email));

alter table inquiries add column if not exists gih3_added_at timestamptz;
alter table inquiries add column if not exists gih3_batch uuid;
create index if not exists inquiries_name_key_idx on inquiries (public.norm_person_name(name));
create index if not exists guests_name_key_idx on guests (public.norm_person_name(guest_name));
create index if not exists inquiries_source_idx on inquiries (source, received_on desc);

create table if not exists inquiry_imports (
  id uuid primary key,
  file_name text,
  imported_at timestamptz not null default now(),
  imported_by uuid references auth.users(id) default auth.uid(),
  imported_by_name text,
  added int not null default 0,
  marked int not null default 0,
  skipped int not null default 0,
  undone_at timestamptz
);
alter table inquiry_imports enable row level security;
drop policy if exists inquiry_imports_select on inquiry_imports;
create policy inquiry_imports_select on inquiry_imports for select to authenticated using (true);
drop policy if exists inquiry_imports_insert on inquiry_imports;
create policy inquiry_imports_insert on inquiry_imports for insert to authenticated with check (imported_by = auth.uid());

-- Everything on file that could be the same person as rows in an import file.
-- Guests: CRM users see the Meister and status; others get just enough to match.
create or replace function public.level3_candidates(p_emails text[], p_names text[], p_phones text[])
returns jsonb language sql security definer stable set search_path = public as $$
  with e as (select distinct lower(trim(x)) v from unnest(p_emails) x where coalesce(trim(x), '') <> ''),
       n as (select distinct public.norm_person_name(x) v from unnest(p_names) x where length(public.norm_person_name(x)) > 2),
       p as (select distinct right(regexp_replace(x, '\D', '', 'g'), 10) v from unnest(p_phones) x where length(regexp_replace(x, '\D', '', 'g')) >= 10)
  select jsonb_build_object(
    'inquiries', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'source', i.source, 'name', i.name, 'email', i.email, 'phone', i.phone, 'zip', i.zip,
        'received_on', i.received_on, 'gih_levels', i.gih_levels, 'status', i.status))
      from inquiries i
      where lower(i.email) in (select v from e) or public.norm_person_name(i.name) in (select v from n)
         or right(regexp_replace(coalesce(i.phone, ''), '\D', '', 'g'), 10) in (select v from p)), '[]'::jsonb),
    'guests', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.guest_name, 'email', g.email, 'zip', g.zip, 'gih_level3', g.gih_level3,
        'status', case when public.has_crm_access() then g.guest_status end,
        'meister_id', case when public.has_crm_access() then m.id end,
        'meister_name', case when public.has_crm_access() then m.name end))
      from guests g join meisters m on m.id = g.meister_id
      where m.deleted_at is null
        and (lower(g.email) in (select v from e) or public.norm_person_name(g.guest_name) in (select v from n))), '[]'::jsonb),
    'applicants', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'city', a.city, 'state', a.state))
      from applicants a where a.deleted_at is null and public.norm_person_name(a.name) in (select v from n)), '[]'::jsonb)
  )
  where auth.uid() is not null;
$$;

-- Put GIH Level 3 on existing Inquiries and Meister guests, tagged with the import.
create or replace function public.level3_mark(p_batch uuid, p_inquiry_ids uuid[], p_guest_ids uuid[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_i int; v_g int;
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  update inquiries set gih_levels = (select array_agg(distinct x order by x) from unnest(gih_levels || array[3]::smallint[]) x),
         gih3_added_at = now(), gih3_batch = p_batch
   where id = any(p_inquiry_ids) and not (3 = any(gih_levels));
  get diagnostics v_i = row_count;
  update guests set gih_level3 = true, gih3_added_at = now(), gih3_batch = p_batch
   where id = any(p_guest_ids) and not gih_level3;
  get diagnostics v_g = row_count;
  return jsonb_build_object('inquiries', v_i, 'guests', v_g);
end $$;

-- Undo now uses the import log, and also takes back the GIH 3 marks that import made.
create or replace function public.undo_inquiry_import(p_batch uuid)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_latest uuid; v_owner uuid; v_paths text[]; v_deleted int; v_kept int; v_ui int; v_ug int;
begin
  select id, imported_by into v_latest, v_owner from inquiry_imports where undone_at is null order by imported_at desc limit 1;
  if v_latest is null then  -- imports from before the log existed
    select import_batch, created_by into v_latest, v_owner from inquiries where import_batch is not null
      order by imported_at desc nulls last, created_at desc limit 1;
  end if;
  if v_latest is null or v_latest <> p_batch then raise exception 'Only the most recent import can be undone'; end if;
  if not (public.is_admin() or v_owner = auth.uid()) then raise exception 'Only the person who ran this import, or an admin, can undo it'; end if;
  select coalesce(array_agg(f.path), '{}') into v_paths from inquiry_files f join inquiries i on i.id = f.inquiry_id
    where i.import_batch = p_batch and i.status <> 'Moved';
  select count(*) into v_kept from inquiries where import_batch = p_batch and status = 'Moved';
  delete from inquiries where import_batch = p_batch and status <> 'Moved';
  get diagnostics v_deleted = row_count;
  update inquiries set import_batch = null where import_batch = p_batch;
  update inquiries set gih_levels = array_remove(gih_levels, 3::smallint), gih3_added_at = null, gih3_batch = null where gih3_batch = p_batch;
  get diagnostics v_ui = row_count;
  update guests set gih_level3 = false, gih3_added_at = null, gih3_batch = null where gih3_batch = p_batch;
  get diagnostics v_ug = row_count;
  update inquiry_imports set undone_at = now() where id = p_batch;
  return json_build_object('deleted', v_deleted, 'kept', v_kept, 'unmarked', v_ui + v_ug, 'paths', v_paths);
end $$;

revoke execute on function public.level3_candidates(text[], text[], text[]) from anon;
revoke execute on function public.level3_mark(uuid, uuid[], uuid[]) from anon;
revoke execute on function public.undo_inquiry_import(uuid) from anon;

-- ============================================================
-- LEVEL 3: FILL MISSING CONTACT INFO (run after level-3-matching.sql)
-- When an import matches someone already on file (automatically or "Same person"),
-- a blank email, ZIP or phone on that Inquiry / Meister guest is filled from the file.
-- Existing values are never changed. Undo takes filled values back out.
-- Safe to run more than once.
-- ============================================================
alter table guests add column if not exists contact_filled jsonb;
alter table guests add column if not exists contact_filled_batch uuid;
alter table inquiries add column if not exists contact_filled jsonb;
alter table inquiries add column if not exists contact_filled_batch uuid;

drop function if exists public.level3_mark(uuid, uuid[], uuid[]);
-- p_fill: [{ "kind": "inquiry" | "guest", "id": uuid, "email": text, "zip": text, "phone": text }]
create or replace function public.level3_mark(p_batch uuid, p_inquiry_ids uuid[], p_guest_ids uuid[], p_fill jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_i int; v_g int; v_f int := 0; f jsonb; n int;
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  update inquiries set gih_levels = (select array_agg(distinct x order by x) from unnest(gih_levels || array[3]::smallint[]) x),
         gih3_added_at = now(), gih3_batch = p_batch
   where id = any(p_inquiry_ids) and not (3 = any(gih_levels));
  get diagnostics v_i = row_count;
  update guests set gih_level3 = true, gih3_added_at = now(), gih3_batch = p_batch
   where id = any(p_guest_ids) and not gih_level3;
  get diagnostics v_g = row_count;

  for f in select * from jsonb_array_elements(coalesce(p_fill, '[]'::jsonb)) loop
    if f->>'kind' = 'guest' then
      update guests g set
        email = coalesce(nullif(g.email, ''), nullif(f->>'email', '')),
        zip = coalesce(nullif(g.zip, ''), nullif(f->>'zip', '')),
        contact_filled = jsonb_strip_nulls(jsonb_build_object(
          'email', case when coalesce(g.email, '') = '' and coalesce(f->>'email', '') <> '' then true end,
          'zip', case when coalesce(g.zip, '') = '' and coalesce(f->>'zip', '') <> '' then true end)),
        contact_filled_batch = p_batch
      where g.id = (f->>'id')::uuid and g.contact_filled_batch is null
        and ((coalesce(g.email, '') = '' and coalesce(f->>'email', '') <> '') or (coalesce(g.zip, '') = '' and coalesce(f->>'zip', '') <> ''));
    else
      update inquiries i set
        email = coalesce(nullif(i.email, ''), nullif(f->>'email', '')),
        zip = coalesce(nullif(i.zip, ''), nullif(f->>'zip', '')),
        phone = coalesce(nullif(i.phone, ''), nullif(f->>'phone', '')),
        contact_filled = jsonb_strip_nulls(jsonb_build_object(
          'email', case when coalesce(i.email, '') = '' and coalesce(f->>'email', '') <> '' then true end,
          'zip', case when coalesce(i.zip, '') = '' and coalesce(f->>'zip', '') <> '' then true end,
          'phone', case when coalesce(i.phone, '') = '' and coalesce(f->>'phone', '') <> '' then true end)),
        contact_filled_batch = p_batch
      where i.id = (f->>'id')::uuid and i.contact_filled_batch is null
        and ((coalesce(i.email, '') = '' and coalesce(f->>'email', '') <> '') or (coalesce(i.zip, '') = '' and coalesce(f->>'zip', '') <> '')
          or (coalesce(i.phone, '') = '' and coalesce(f->>'phone', '') <> ''));
    end if;
    get diagnostics n = row_count; v_f := v_f + n;
  end loop;
  return jsonb_build_object('inquiries', v_i, 'guests', v_g, 'filled', v_f);
end $$;
revoke execute on function public.level3_mark(uuid, uuid[], uuid[], jsonb) from anon;

-- Undo also clears contact info that import filled in.
create or replace function public.undo_level3_fills()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.undone_at is not null and old.undone_at is null then
    update guests set
      email = case when contact_filled ? 'email' then null else email end,
      zip = case when contact_filled ? 'zip' then null else zip end,
      contact_filled = null, contact_filled_batch = null
    where contact_filled_batch = new.id;
    update inquiries set
      email = case when contact_filled ? 'email' then null else email end,
      zip = case when contact_filled ? 'zip' then null else zip end,
      phone = case when contact_filled ? 'phone' then null else phone end,
      contact_filled = null, contact_filled_batch = null
    where contact_filled_batch = new.id;
  end if;
  return new;
end $$;
drop trigger if exists inquiry_imports_undo_fills on inquiry_imports;
create trigger inquiry_imports_undo_fills after update of undone_at on inquiry_imports
  for each row execute function public.undo_level3_fills();

-- ============================================================
-- INVITE EMAIL SENT
-- Checkbox on each nominated guest card, stamped with when it was
-- checked and who checked it. Safe to run more than once.
-- ============================================================
alter table guests add column if not exists invite_sent_at timestamptz;
alter table guests add column if not exists invite_sent_by_name text;
notify pgrst, 'reload schema';

-- ============================================================
-- GUEST ↔ INQUIRY MERGE
-- A Meister guest can be merged with the Inquiry / Level 3 entry for the same person,
-- so both are tracked as one. Merging fills a blank email or ZIP on either side and
-- carries GIH Level 3 over to the guest. Both pages show the link, and Inquiries shows
-- when the invite email went out. Unmerge just removes the link.
-- Safe to run more than once.
-- ============================================================
alter table guests add column if not exists inquiry_id uuid references inquiries(id) on delete set null;
alter table guests add column if not exists merged_at timestamptz;
alter table guests add column if not exists merged_by_name text;
create index if not exists guests_inquiry_idx on guests (inquiry_id);
create index if not exists inquiries_email_idx on inquiries (lower(email));

create or replace function public.zip5(s text)
returns text language sql immutable as $$ select nullif(left(regexp_replace(coalesce(s, ''), '\D', '', 'g'), 5), '') $$;

-- Inquiries that could be the same person as these Meister guests (same email, or same name)
create or replace function public.guest_inquiry_candidates(p_guests uuid[])
returns table (guest_id uuid, inquiry_id uuid, source text, name text, email text, phone text, zip text,
               received_on date, gih_levels smallint[], status text, why text)
language sql security definer stable set search_path = public as $$
  select g.id, i.id, i.source, i.name, i.email, i.phone, i.zip, i.received_on, i.gih_levels, i.status,
    case when coalesce(g.email, '') <> '' and lower(i.email) = lower(g.email) then 'email'
         when public.zip5(g.zip) is not null and public.zip5(i.zip) = public.zip5(g.zip) then 'name_zip'
         else 'name' end
  from guests g
  join inquiries i on (coalesce(g.email, '') <> '' and lower(i.email) = lower(g.email))
                   or (length(public.norm_person_name(g.guest_name)) > 2 and public.norm_person_name(i.name) = public.norm_person_name(g.guest_name))
  where g.id = any(p_guests) and public.has_crm_access() and i.id is distinct from g.inquiry_id;
$$;

-- Search Inquiries and Level 3 Data by name, email or phone (for a manual merge)
create or replace function public.search_inquiries_for_merge(p_q text)
returns table (id uuid, source text, name text, email text, phone text, zip text, city text, state text,
               received_on date, gih_levels smallint[], status text)
language sql security definer stable set search_path = public as $$
  select i.id, i.source, i.name, i.email, i.phone, i.zip, i.city, i.state, i.received_on, i.gih_levels, i.status
  from inquiries i
  where public.has_crm_access() and length(trim(coalesce(p_q, ''))) > 1
    and (i.name ilike '%' || trim(p_q) || '%' or i.email ilike '%' || trim(p_q) || '%'
         or (length(regexp_replace(p_q, '\D', '', 'g')) >= 4 and regexp_replace(coalesce(i.phone, ''), '\D', '', 'g') like '%' || regexp_replace(p_q, '\D', '', 'g') || '%'))
  order by i.received_on desc
  limit 25;
$$;

-- Merge (or with p_inquiry null, unmerge) a Meister guest and an inquiry
create or replace function public.merge_guest_inquiry(p_guest uuid, p_inquiry uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g guests; i inquiries; v_name text;
begin
  if not public.has_crm_access() then raise exception 'Only Concierge CRM users can merge guests'; end if;
  select * into g from guests where id = p_guest;
  if not found then raise exception 'Guest not found'; end if;
  if p_inquiry is null then
    update guests set inquiry_id = null, merged_at = null, merged_by_name = null where id = p_guest;
    return jsonb_build_object('unmerged', true);
  end if;
  select * into i from inquiries where id = p_inquiry;
  if not found then raise exception 'Inquiry not found'; end if;
  select full_name into v_name from profiles where id = auth.uid();
  update guests set inquiry_id = i.id, merged_at = now(), merged_by_name = v_name,
         email = coalesce(nullif(email, ''), nullif(lower(trim(i.email)), '')),
         zip = coalesce(nullif(zip, ''), public.zip5(i.zip)),
         gih_level3 = gih_level3 or (3 = any(coalesce(i.gih_levels, '{}')))
   where id = p_guest;
  update inquiries set email = coalesce(nullif(email, ''), nullif(g.email, '')),
                       zip = coalesce(nullif(zip, ''), nullif(g.zip, ''))
   where id = i.id and ((coalesce(email, '') = '' and coalesce(g.email, '') <> '') or (coalesce(zip, '') = '' and coalesce(g.zip, '') <> ''));
  return jsonb_build_object('merged', true,
    'guest_email', coalesce(g.email, '') = '' and coalesce(i.email, '') <> '',
    'guest_zip', coalesce(g.zip, '') = '' and public.zip5(i.zip) is not null,
    'gih3', not g.gih_level3 and 3 = any(coalesce(i.gih_levels, '{}')),
    'inquiry_email', coalesce(i.email, '') = '' and coalesce(g.email, '') <> '',
    'inquiry_zip', coalesce(i.zip, '') = '' and coalesce(g.zip, '') <> '');
end $$;

-- Meister guests tied to inquiries: merged ones, plus sure matches (same email, or same name and ZIP).
-- Everyone signed in sees that a guest exists and when the invite email went out;
-- only CRM users get the guest, Meister and status.
create or replace function public.inquiry_guest_links(p_inquiry uuid default null)
returns table (inquiry_id uuid, how text, guest_name text, invite_sent_at timestamptz, invite_sent_by_name text,
               guest_id uuid, guest_status text, meister_id uuid, meister_name text, dealership text)
language sql security definer stable set search_path = public as $$
  with gs as (
    select g.*, m.name as m_name, m.dealership as m_deal from guests g join meisters m on m.id = g.meister_id where m.deleted_at is null
  ), l as (
    select i.id as iid, 1 as rank, 'merged' as how, gs.* from gs join inquiries i on i.id = gs.inquiry_id
     where p_inquiry is null or i.id = p_inquiry
    union all
    select i.id, 2, 'email', gs.* from gs join inquiries i on coalesce(gs.email, '') <> '' and lower(i.email) = lower(gs.email)
     where (p_inquiry is null or i.id = p_inquiry) and i.id is distinct from gs.inquiry_id
    union all
    select i.id, 3, 'name_zip', gs.* from gs join inquiries i on public.norm_person_name(i.name) = public.norm_person_name(gs.guest_name)
     where length(public.norm_person_name(gs.guest_name)) > 2 and public.zip5(gs.zip) is not null and public.zip5(i.zip) = public.zip5(gs.zip)
       and (p_inquiry is null or i.id = p_inquiry) and i.id is distinct from gs.inquiry_id
  )
  select distinct on (l.iid, l.id) l.iid, l.how, l.guest_name, l.invite_sent_at, l.invite_sent_by_name,
         case when public.has_crm_access() then l.id end,
         case when public.has_crm_access() then l.guest_status end,
         case when public.has_crm_access() then l.meister_id end,
         case when public.has_crm_access() then l.m_name end,
         case when public.has_crm_access() then l.m_deal end
  from l where auth.uid() is not null
  order by l.iid, l.id, l.rank;
$$;

-- Name matches now also return the guest id (CRM users) so Inquiries can offer Merge
drop function if exists public.meister_guest_matches(text[]);
create or replace function public.meister_guest_matches(p_names text[])
returns table (name_key text, guest_name text, guest_status text, meister_id uuid, meister_name text, dealership text, guest_id uuid, merged_inquiry_id uuid)
language sql security definer stable set search_path = public as $$
  with keys as (
    select distinct public.norm_person_name(n) as k from unnest(p_names) n
    where length(public.norm_person_name(n)) > 2
  )
  select public.norm_person_name(g.guest_name),
         g.guest_name,
         case when public.has_crm_access() then g.guest_status end,
         case when public.has_crm_access() then m.id end,
         case when public.has_crm_access() then m.name end,
         case when public.has_crm_access() then m.dealership end,
         case when public.has_crm_access() then g.id end,
         g.inquiry_id
  from public.guests g
  join public.meisters m on m.id = g.meister_id
  join keys on keys.k = public.norm_person_name(g.guest_name)
  where auth.uid() is not null and m.deleted_at is null;
$$;

revoke execute on function public.guest_inquiry_candidates(uuid[]) from anon;
revoke execute on function public.search_inquiries_for_merge(text) from anon;
revoke execute on function public.merge_guest_inquiry(uuid, uuid) from anon;
revoke execute on function public.inquiry_guest_links(uuid) from anon;
revoke execute on function public.meister_guest_matches(text[]) from anon;
notify pgrst, 'reload schema';

-- ============================================================
-- GUEST INVITE EMAILS IN THE COMMUNICATION LOG
-- Checking "Invite Email Sent" on a guest logs an outbound Email on that Meister's
-- Activity, marked as to the guest. Unchecking removes it. Analytics counts it like any
-- other email, as a conversation with a guest rather than the Meister.
-- Run after the INVITE EMAIL SENT block. Safe to run more than once.
-- ============================================================
alter table interactions add column if not exists guest_id uuid references guests(id) on delete set null;
alter table interactions add column if not exists guest_name text;
alter table interactions add column if not exists kind text;
create index if not exists interactions_guest_idx on interactions (guest_id);

create or replace function public.log_guest_invite()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.invite_sent_at is not null and old.invite_sent_at is null then
    insert into interactions (meister_id, method, direction, note, occurred_at, created_by, created_by_name, guest_id, guest_name, kind)
    values (new.meister_id, 'Email', 'Outbound', 'Invite email sent to guest ' || new.guest_name || ' to schedule a time.',
            new.invite_sent_at, auth.uid(), coalesce(new.invite_sent_by_name, (select full_name from profiles where id = auth.uid())),
            new.id, new.guest_name, 'guest_invite');
  elsif new.invite_sent_at is null and old.invite_sent_at is not null then
    delete from interactions where guest_id = new.id and kind = 'guest_invite';
  end if;
  return new;
end $$;
drop trigger if exists guests_log_invite on guests;
create trigger guests_log_invite after update of invite_sent_at on guests
  for each row execute procedure public.log_guest_invite();

-- invites already checked before this ran
insert into interactions (meister_id, method, direction, note, occurred_at, created_by_name, guest_id, guest_name, kind)
select g.meister_id, 'Email', 'Outbound', 'Invite email sent to guest ' || g.guest_name || ' to schedule a time.',
       g.invite_sent_at, g.invite_sent_by_name, g.id, g.guest_name, 'guest_invite'
from guests g
where g.invite_sent_at is not null
  and not exists (select 1 from interactions i where i.guest_id = g.id and i.kind = 'guest_invite');
notify pgrst, 'reload schema';

-- ============================================================
-- NOTIFICATIONS: ONLY @MENTIONS AND "NOTIFY TEAM" INQUIRIES
-- Logged calls, texts, emails, comments and follow-up assignments no longer
-- notify anyone. Your own actions never notify you. Clears the old ones.
-- Safe to run more than once.
-- ============================================================
create or replace function public.notify_concierge()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_meister_id uuid; v_actor_id uuid; v_actor_name text; v_snippet text; m record; p record;
begin
  delete from notifications where read_at is not null and read_at < now() - interval '90 days';
  if tg_table_name <> 'interaction_comments' then return new; end if;  -- logged activity: no notification
  v_actor_id := coalesce(new.created_by, auth.uid());
  v_actor_name := new.created_by_name;
  select i.meister_id into v_meister_id from interactions i where i.id = new.interaction_id;
  if v_meister_id is null then return new; end if;
  select id, name into m from meisters where id = v_meister_id;
  v_snippet := left(regexp_replace(coalesce(new.body, ''), '\s+', ' ', 'g'), 120);
  -- "@Full Name" anywhere in a comment notifies that teammate (never the person who wrote it)
  for p in select id, full_name, notify_comments from profiles
           where id is distinct from v_actor_id and coalesce(trim(full_name), '') <> '' loop
    if position(lower('@' || p.full_name) in lower(new.body)) > 0 and coalesce(p.notify_comments, true) then
      insert into notifications (user_id, actor_id, actor_name, kind, meister_id, interaction_id, message)
      values (p.id, v_actor_id, v_actor_name, 'mention', v_meister_id, new.interaction_id,
              coalesce(v_actor_name, 'Someone') || ' mentioned you on ' || m.name || ': ' || v_snippet);
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists notify_on_activity on interactions;
drop trigger if exists notify_on_follow_up_assign on follow_ups;

create or replace function public.notify_new_inquiry()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.notify_team then
    insert into notifications (user_id, actor_id, actor_name, kind, inquiry_id, message)
    select p.id, coalesce(new.created_by, auth.uid()), new.created_by_name, 'inquiry', new.id,
           coalesce(nullif(trim(new.created_by_name), ''), 'Someone') || ' added a new inquiry: ' || new.name
             || case when new.vip then ' (VIP)' else '' end
    from profiles p
    where p.id is distinct from coalesce(new.created_by, auth.uid());
  end if;
  return null;
end $$;

delete from notifications where kind in ('activity', 'comment', 'assigned') or actor_id = user_id;

-- ============================================================
-- INVITE EMAIL SENT ON INQUIRIES
-- Same checkbox as the Meister guest cards, for Level 3 entries that aren't on a
-- Meister's guest list. If the entry is later merged with a Meister guest, the
-- invite date carries over to the guest (and is logged on that Meister's Activity).
-- Run after the GUEST ↔ INQUIRY MERGE block. Safe to run more than once.
-- ============================================================
alter table inquiries add column if not exists invite_sent_at timestamptz;
alter table inquiries add column if not exists invite_sent_by_name text;

create or replace function public.merge_guest_inquiry(p_guest uuid, p_inquiry uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g guests; i inquiries; v_name text;
begin
  if not public.has_crm_access() then raise exception 'Only Concierge CRM users can merge guests'; end if;
  select * into g from guests where id = p_guest;
  if not found then raise exception 'Guest not found'; end if;
  if p_inquiry is null then
    update guests set inquiry_id = null, merged_at = null, merged_by_name = null where id = p_guest;
    return jsonb_build_object('unmerged', true);
  end if;
  select * into i from inquiries where id = p_inquiry;
  if not found then raise exception 'Inquiry not found'; end if;
  select full_name into v_name from profiles where id = auth.uid();
  update guests set inquiry_id = i.id, merged_at = now(), merged_by_name = v_name,
         email = coalesce(nullif(email, ''), nullif(lower(trim(i.email)), '')),
         zip = coalesce(nullif(zip, ''), public.zip5(i.zip)),
         gih_level3 = gih_level3 or (3 = any(coalesce(i.gih_levels, '{}'))),
         invite_sent_at = coalesce(invite_sent_at, i.invite_sent_at),
         invite_sent_by_name = case when invite_sent_at is null and i.invite_sent_at is not null then i.invite_sent_by_name else invite_sent_by_name end
   where id = p_guest;
  update inquiries set email = coalesce(nullif(email, ''), nullif(g.email, '')),
                       zip = coalesce(nullif(zip, ''), nullif(g.zip, ''))
   where id = i.id and ((coalesce(email, '') = '' and coalesce(g.email, '') <> '') or (coalesce(zip, '') = '' and coalesce(g.zip, '') <> ''));
  return jsonb_build_object('merged', true,
    'guest_email', coalesce(g.email, '') = '' and coalesce(i.email, '') <> '',
    'guest_zip', coalesce(g.zip, '') = '' and public.zip5(i.zip) is not null,
    'gih3', not g.gih_level3 and 3 = any(coalesce(i.gih_levels, '{}')),
    'inquiry_email', coalesce(i.email, '') = '' and coalesce(g.email, '') <> '',
    'inquiry_zip', coalesce(i.zip, '') = '' and coalesce(g.zip, '') <> '');
end $$;
notify pgrst, 'reload schema';

-- ============================================================
-- PROFILE LINKED TO A MEISTER GUEST CLOSES OUT THE INQUIRY
-- Once a Meister guest has an applicant profile linked, any Inquiry / Level 3 entry
-- for that person (merged with the guest, or same email, or same name and ZIP)
-- moves to "Moved to profiles" on its own. It comes back to the open list if the
-- profile is unlinked or the guest is unmerged or deleted.
-- Run after the GUEST ↔ INQUIRY MERGE block. Safe to run more than once.
-- ============================================================
alter table inquiries add column if not exists moved_via text;  -- 'guest' = moved because a Meister guest's profile was linked

-- Move open entries that belong to a Meister guest with a linked profile
create or replace function public.auto_move_inquiries(p_inquiries uuid[] default null, p_guests uuid[] default null)
returns int language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  with hit as (
    select distinct on (i.id) i.id, g.applicant_id, m.name as m_name
    from inquiries i
    join guests g on g.applicant_id is not null
      and (g.inquiry_id = i.id
           or (coalesce(g.email, '') <> '' and lower(i.email) = lower(g.email))
           or (length(public.norm_person_name(g.guest_name)) > 2 and public.zip5(g.zip) is not null
               and public.norm_person_name(i.name) = public.norm_person_name(g.guest_name) and public.zip5(i.zip) = public.zip5(g.zip)))
    join meisters m on m.id = g.meister_id and m.deleted_at is null
    where i.status <> 'Moved'
      and (p_inquiries is null or i.id = any(p_inquiries))
      and (p_guests is null or g.id = any(p_guests))
    order by i.id, (g.inquiry_id = i.id) desc
  )
  update inquiries i set status = 'Moved', applicant_id = hit.applicant_id, moved_at = now(),
         moved_by_name = hit.m_name, moved_via = 'guest'
  from hit where i.id = hit.id;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Put back entries that were moved only because of this guest, then re-check them
create or replace function public.reopen_guest_inquiries(p_applicant uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_ids uuid[];
begin
  if p_applicant is null then return; end if;
  with u as (
    update inquiries set status = 'Open', applicant_id = null, moved_at = null, moved_by_name = null, moved_via = null
     where moved_via = 'guest' and applicant_id = p_applicant
    returning id
  ) select array_agg(id) into v_ids from u;
  if v_ids is not null then perform public.auto_move_inquiries(v_ids, null); end if;
end $$;

create or replace function public.guests_sync_inquiries()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    perform public.reopen_guest_inquiries(old.applicant_id);
    return old;
  end if;
  if tg_op = 'UPDATE' and old.applicant_id is not null
     and (new.applicant_id is distinct from old.applicant_id or new.inquiry_id is distinct from old.inquiry_id
          or new.email is distinct from old.email or new.zip is distinct from old.zip or new.guest_name is distinct from old.guest_name) then
    perform public.reopen_guest_inquiries(old.applicant_id);
  end if;
  if new.applicant_id is not null then perform public.auto_move_inquiries(null, array[new.id]); end if;
  return new;
end $$;
drop trigger if exists guests_sync_inquiries on guests;
create trigger guests_sync_inquiries after insert or delete or update of applicant_id, inquiry_id, email, zip, guest_name on guests
  for each row execute procedure public.guests_sync_inquiries();

-- New entries (typed in or from a Level 3 import) for someone already done are moved right away
create or replace function public.inquiries_auto_move_new()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_ids uuid[];
begin
  select array_agg(id) into v_ids from new_rows where status <> 'Moved';
  if v_ids is not null then perform public.auto_move_inquiries(v_ids, null); end if;
  return null;
end $$;
drop trigger if exists inquiries_auto_move_new on inquiries;
create trigger inquiries_auto_move_new after insert on inquiries
  referencing new table as new_rows for each statement execute procedure public.inquiries_auto_move_new();

-- Undoing an import also removes its entries that were moved this way
create or replace function public.undo_inquiry_import(p_batch uuid)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_latest uuid; v_owner uuid; v_paths text[]; v_deleted int; v_kept int; v_ui int; v_ug int;
begin
  select id, imported_by into v_latest, v_owner from inquiry_imports where undone_at is null order by imported_at desc limit 1;
  if v_latest is null then  -- imports from before the log existed
    select import_batch, created_by into v_latest, v_owner from inquiries where import_batch is not null
      order by imported_at desc nulls last, created_at desc limit 1;
  end if;
  if v_latest is null or v_latest <> p_batch then raise exception 'Only the most recent import can be undone'; end if;
  if not (public.is_admin() or v_owner = auth.uid()) then raise exception 'Only the person who ran this import, or an admin, can undo it'; end if;
  select coalesce(array_agg(f.path), '{}') into v_paths from inquiry_files f join inquiries i on i.id = f.inquiry_id
    where i.import_batch = p_batch and (i.status <> 'Moved' or i.moved_via = 'guest');
  select count(*) into v_kept from inquiries where import_batch = p_batch and status = 'Moved' and moved_via is distinct from 'guest';
  delete from inquiries where import_batch = p_batch and (status <> 'Moved' or moved_via = 'guest');
  get diagnostics v_deleted = row_count;
  update inquiries set import_batch = null where import_batch = p_batch;
  update inquiries set gih_levels = array_remove(gih_levels, 3::smallint), gih3_added_at = null, gih3_batch = null where gih3_batch = p_batch;
  get diagnostics v_ui = row_count;
  update guests set gih_level3 = false, gih3_added_at = null, gih3_batch = null where gih3_batch = p_batch;
  get diagnostics v_ug = row_count;
  update inquiry_imports set undone_at = now() where id = p_batch;
  return json_build_object('deleted', v_deleted, 'kept', v_kept, 'unmarked', v_ui + v_ug, 'paths', v_paths);
end $$;

revoke execute on function public.auto_move_inquiries(uuid[], uuid[]) from anon, authenticated;
revoke execute on function public.reopen_guest_inquiries(uuid) from anon, authenticated;

-- catch up everyone already linked
select public.auto_move_inquiries() as moved_now;
notify pgrst, 'reload schema';

-- ============================================================
-- SAME EMAIL = SAME PERSON
-- Meister guests, Inquiries and Level 3 Data entries that share an email are merged
-- automatically and share their details: the guest is merged with the entry, the
-- invite email checkbox, GIH Level 3, a blank ZIP or phone, and "moved to profiles"
-- all stay in step across every record with that email.
-- Run after the PROFILE LINKED TO A MEISTER GUEST block. Safe to run more than once.
-- ============================================================
update inquiries set email = nullif(trim(email), '') where email is distinct from nullif(trim(email), '');
update guests set email = nullif(trim(email), '') where email is distinct from nullif(trim(email), '');
create index if not exists guests_email_idx on guests (lower(email));

-- keep emails trimmed so matching is exact
create or replace function public.trim_email()
returns trigger language plpgsql as $$
begin new.email := nullif(trim(new.email), ''); return new; end $$;
drop trigger if exists inquiries_trim_email on inquiries;
create trigger inquiries_trim_email before insert or update of email on inquiries for each row execute procedure public.trim_email();
drop trigger if exists guests_trim_email on guests;
create trigger guests_trim_email before insert or update of email on guests for each row execute procedure public.trim_email();

-- Bring every record with this email into step. Re-entry is blocked while it runs.
create or replace function public.link_same_email(p_email text)
returns void language plpgsql security definer set search_path = public as $$
declare
  e text := lower(trim(coalesce(p_email, '')));
  v_inq uuid; v_inv timestamptz; v_inv_by text; v_l3 boolean; v_batch uuid; v_zip text; v_phone text; v_app uuid; v_app_name text;
begin
  if e = '' or position('@' in e) = 0 then return; end if;
  if coalesce(current_setting('app.same_email_sync', true), '') = '1' then return; end if;
  perform set_config('app.same_email_sync', '1', true);

  -- the entry a guest merges with: a direct inquiry first, then the oldest
  select id into v_inq from inquiries where lower(email) = e order by (source = 'website'), created_at limit 1;
  if v_inq is not null then
    update guests set inquiry_id = v_inq, merged_at = now(), merged_by_name = 'Automatic (same email)'
     where lower(email) = e and (inquiry_id is null or inquiry_id not in (select id from inquiries where lower(email) = e));
  end if;

  -- invite email: the earliest one counts for everyone
  select t.at, t.by into v_inv, v_inv_by from (
    select invite_sent_at as at, invite_sent_by_name as by from inquiries where lower(email) = e and invite_sent_at is not null
    union all
    select invite_sent_at, invite_sent_by_name from guests where lower(email) = e and invite_sent_at is not null
  ) t order by t.at limit 1;
  if v_inv is not null then
    update inquiries set invite_sent_at = v_inv, invite_sent_by_name = v_inv_by where lower(email) = e and invite_sent_at is null;
    update guests set invite_sent_at = v_inv, invite_sent_by_name = v_inv_by where lower(email) = e and invite_sent_at is null;
  end if;

  -- GIH Level 3 on one means GIH Level 3 on all
  select bool_or(3 = any(coalesce(gih_levels, '{}'))) into v_l3 from inquiries where lower(email) = e;
  v_l3 := coalesce(v_l3, false) or exists (select 1 from guests where lower(email) = e and gih_level3);
  if v_l3 then
    select import_batch into v_batch from inquiries where lower(email) = e and 3 = any(coalesce(gih_levels, '{}')) and import_batch is not null order by imported_at desc nulls last limit 1;
    update inquiries set gih_levels = array_append(coalesce(gih_levels, '{}'), 3::smallint),
           gih3_added_at = case when v_batch is not null then now() else gih3_added_at end,
           gih3_batch = coalesce(v_batch, gih3_batch)
     where lower(email) = e and not (3 = any(coalesce(gih_levels, '{}')));
    update guests set gih_level3 = true,
           gih3_added_at = case when v_batch is not null then now() else gih3_added_at end,
           gih3_batch = coalesce(v_batch, gih3_batch)
     where lower(email) = e and not gih_level3;
  end if;

  -- fill a blank ZIP or phone from another record
  select z into v_zip from (select public.zip5(zip) z from inquiries where lower(email) = e union all select public.zip5(zip) from guests where lower(email) = e) t where z is not null limit 1;
  if v_zip is not null then
    update inquiries set zip = v_zip where lower(email) = e and coalesce(zip, '') = '';
    update guests set zip = v_zip where lower(email) = e and coalesce(zip, '') = '';
  end if;
  select phone into v_phone from inquiries where lower(email) = e and coalesce(phone, '') <> '' limit 1;
  if v_phone is not null then update inquiries set phone = v_phone where lower(email) = e and coalesce(phone, '') = ''; end if;

  -- a profile started from one entry closes out the others
  select applicant_id into v_app from inquiries where lower(email) = e and status = 'Moved' and applicant_id is not null order by (moved_via is null) desc, moved_at limit 1;
  if v_app is not null then
    select name into v_app_name from applicants where id = v_app;
    update inquiries set status = 'Moved', applicant_id = v_app, moved_at = now(), moved_by_name = v_app_name, moved_via = 'email'
     where lower(email) = e and status <> 'Moved';
  end if;

  perform set_config('app.same_email_sync', '', true);
end $$;


-- Inquiries: a new entry, or a change to one, brings its email group into step
create or replace function public.inquiries_same_email()
returns trigger language plpgsql security definer set search_path = public as $$
declare e text;
begin
  if coalesce(current_setting('app.same_email_sync', true), '') = '1' then return null; end if;
  if tg_op = 'INSERT' then
    for e in select distinct lower(n.email) from new_rows n
             where coalesce(n.email, '') <> ''
               and (exists (select 1 from inquiries i where lower(i.email) = lower(n.email) and i.id <> n.id)
                    or exists (select 1 from guests g where lower(g.email) = lower(n.email))) loop
      perform public.link_same_email(e);
    end loop;
    return null;
  end if;
  -- UPDATE (row level)
  if coalesce(new.email, '') = '' then return null; end if;
  if old.invite_sent_at is not null and new.invite_sent_at is null then   -- unchecked: clear it everywhere
    perform set_config('app.same_email_sync', '1', true);
    update inquiries set invite_sent_at = null, invite_sent_by_name = null where lower(email) = lower(new.email) and id <> new.id and invite_sent_at is not null;
    update guests set invite_sent_at = null, invite_sent_by_name = null where lower(email) = lower(new.email) and invite_sent_at is not null;
    perform set_config('app.same_email_sync', '', true);
  end if;
  if old.status = 'Moved' and new.status = 'Open' and coalesce(old.moved_via, '') <> 'email' then   -- Undo: reopen the ones that followed it
    perform set_config('app.same_email_sync', '1', true);
    update inquiries set status = 'Open', applicant_id = null, moved_at = null, moved_by_name = null, moved_via = null
     where lower(email) = lower(new.email) and moved_via = 'email' and applicant_id = old.applicant_id;
    perform set_config('app.same_email_sync', '', true);
    return null;
  end if;
  perform public.link_same_email(new.email);
  return null;
end $$;
drop trigger if exists inquiries_same_email_ins on inquiries;
create trigger inquiries_same_email_ins after insert on inquiries
  referencing new table as new_rows for each statement execute procedure public.inquiries_same_email();
drop trigger if exists inquiries_same_email_upd on inquiries;
create trigger inquiries_same_email_upd after update of email, invite_sent_at, gih_levels, zip, phone, status on inquiries
  for each row execute procedure public.inquiries_same_email();

-- Meister guests: same idea
create or replace function public.guests_same_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('app.same_email_sync', true), '') = '1' then return null; end if;
  if coalesce(new.email, '') = '' then return null; end if;
  if tg_op = 'UPDATE' and old.invite_sent_at is not null and new.invite_sent_at is null then
    perform set_config('app.same_email_sync', '1', true);
    update inquiries set invite_sent_at = null, invite_sent_by_name = null where lower(email) = lower(new.email) and invite_sent_at is not null;
    update guests set invite_sent_at = null, invite_sent_by_name = null where lower(email) = lower(new.email) and id <> new.id and invite_sent_at is not null;
    perform set_config('app.same_email_sync', '', true);
    return null;
  end if;
  perform public.link_same_email(new.email);
  return null;
end $$;
drop trigger if exists guests_same_email on guests;
create trigger guests_same_email after insert or update of email, invite_sent_at, gih_level3, zip, inquiry_id on guests
  for each row execute procedure public.guests_same_email();

-- Every entry with the same email as another (for the "merged" marks on Inquiries / Level 3 Data)
create or replace function public.inquiry_email_siblings()
returns table (inquiry_id uuid, sibling_id uuid, sibling_source text, sibling_name text)
language sql security definer stable set search_path = public as $$
  select a.id, b.id, coalesce(b.source, 'direct'), b.name
  from inquiries a join inquiries b on lower(a.email) = lower(b.email) and a.id <> b.id
  where coalesce(a.email, '') <> '' and auth.uid() is not null;
$$;

create or replace function public.undo_inquiry_import(p_batch uuid)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_latest uuid; v_owner uuid; v_paths text[]; v_deleted int; v_kept int; v_ui int; v_ug int;
begin
  select id, imported_by into v_latest, v_owner from inquiry_imports where undone_at is null order by imported_at desc limit 1;
  if v_latest is null then  -- imports from before the log existed
    select import_batch, created_by into v_latest, v_owner from inquiries where import_batch is not null
      order by imported_at desc nulls last, created_at desc limit 1;
  end if;
  if v_latest is null or v_latest <> p_batch then raise exception 'Only the most recent import can be undone'; end if;
  if not (public.is_admin() or v_owner = auth.uid()) then raise exception 'Only the person who ran this import, or an admin, can undo it'; end if;
  perform set_config('app.same_email_sync', '1', true);  -- undo exactly what the import did, without re-syncing
  select coalesce(array_agg(f.path), '{}') into v_paths from inquiry_files f join inquiries i on i.id = f.inquiry_id
    where i.import_batch = p_batch and (i.status <> 'Moved' or i.moved_via in ('guest', 'email'));
  select count(*) into v_kept from inquiries where import_batch = p_batch and status = 'Moved' and coalesce(moved_via, '') not in ('guest', 'email');
  delete from inquiries where import_batch = p_batch and (status <> 'Moved' or moved_via in ('guest', 'email'));
  get diagnostics v_deleted = row_count;
  update inquiries set import_batch = null where import_batch = p_batch;
  update inquiries set gih_levels = array_remove(gih_levels, 3::smallint), gih3_added_at = null, gih3_batch = null where gih3_batch = p_batch;
  get diagnostics v_ui = row_count;
  update guests set gih_level3 = false, gih3_added_at = null, gih3_batch = null where gih3_batch = p_batch;
  get diagnostics v_ug = row_count;
  update inquiry_imports set undone_at = now() where id = p_batch;
  perform set_config('app.same_email_sync', '', true);
  return json_build_object('deleted', v_deleted, 'kept', v_kept, 'unmarked', v_ui + v_ug, 'paths', v_paths);
end $$;

revoke execute on function public.link_same_email(text) from anon, authenticated;
revoke execute on function public.inquiry_email_siblings() from anon;

-- Links now say whether the guest and entry share an email (those merges are automatic)
drop function if exists public.inquiry_guest_links(uuid);
create or replace function public.inquiry_guest_links(p_inquiry uuid default null)
returns table (inquiry_id uuid, how text, guest_name text, invite_sent_at timestamptz, invite_sent_by_name text,
               guest_id uuid, guest_status text, meister_id uuid, meister_name text, dealership text, same_email boolean)
language sql security definer stable set search_path = public as $$
  with gs as (
    select g.*, m.name as m_name, m.dealership as m_deal from guests g join meisters m on m.id = g.meister_id where m.deleted_at is null
  ), l as (
    select i.id as iid, 1 as rank, 'merged' as how, coalesce(lower(i.email) = lower(gs.email), false) as se, gs.* from gs join inquiries i on i.id = gs.inquiry_id
     where p_inquiry is null or i.id = p_inquiry
    union all
    select i.id, 2, 'email', true, gs.* from gs join inquiries i on coalesce(gs.email, '') <> '' and lower(i.email) = lower(gs.email)
     where (p_inquiry is null or i.id = p_inquiry) and i.id is distinct from gs.inquiry_id
    union all
    select i.id, 3, 'name_zip', false, gs.* from gs join inquiries i on public.norm_person_name(i.name) = public.norm_person_name(gs.guest_name)
     where length(public.norm_person_name(gs.guest_name)) > 2 and public.zip5(gs.zip) is not null and public.zip5(i.zip) = public.zip5(gs.zip)
       and (p_inquiry is null or i.id = p_inquiry) and i.id is distinct from gs.inquiry_id
  )
  select distinct on (l.iid, l.id) l.iid, l.how, l.guest_name, l.invite_sent_at, l.invite_sent_by_name,
         case when public.has_crm_access() then l.id end,
         case when public.has_crm_access() then l.guest_status end,
         case when public.has_crm_access() then l.meister_id end,
         case when public.has_crm_access() then l.m_name end,
         case when public.has_crm_access() then l.m_deal end,
         l.se
  from l where auth.uid() is not null
  order by l.iid, l.id, l.rank;
$$;
revoke execute on function public.inquiry_guest_links(uuid) from anon;

-- catch up: every email that shows up on more than one record
do $$
declare e text;
begin
  for e in select k from (
      select lower(email) k from inquiries where coalesce(email, '') <> ''
      union all select lower(email) from guests where coalesce(email, '') <> ''
    ) t group by k having count(*) > 1 loop
    perform public.link_same_email(e);
  end loop;
end $$;
select public.auto_move_inquiries() as moved_now;
notify pgrst, 'reload schema';

-- ============================================================
-- APPLICANT PHOTOS
-- The photo added on a profile's Outputs page is now saved (private storage),
-- so it's there every time the Buyer Profile PDF is opened. One photo per profile.
-- Safe to run more than once.
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('applicant-photos', 'applicant-photos', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

drop policy if exists "applicant_photos_read" on storage.objects;
drop policy if exists "applicant_photos_upload" on storage.objects;
drop policy if exists "applicant_photos_remove" on storage.objects;
create policy "applicant_photos_read" on storage.objects for select using (bucket_id = 'applicant-photos' and auth.role() = 'authenticated');
create policy "applicant_photos_upload" on storage.objects for insert with check (bucket_id = 'applicant-photos' and auth.role() = 'authenticated');
create policy "applicant_photos_remove" on storage.objects for delete using (bucket_id = 'applicant-photos' and auth.role() = 'authenticated');

-- kept apart from the applicants row so adding a photo doesn't count as editing the profile
create table if not exists applicant_photos (
  applicant_id uuid primary key references applicants(id) on delete cascade,
  path text not null,
  uploaded_by uuid references auth.users(id),
  uploaded_by_name text,
  uploaded_at timestamptz not null default now()
);
alter table applicant_photos enable row level security;
drop policy if exists "applicant_photos_all" on applicant_photos;
create policy "applicant_photos_all" on applicant_photos for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
notify pgrst, 'reload schema';

-- ============================================================
-- GUEST DASHBOARD: ACCESS AND TABLES
-- A third tool at /dashboard/ (Rob's buyer list dashboard). Separate from
-- the CRM and Applicants CRM, and shares no guest data with them.
-- profiles.dashboard_access = the "Guest Dashboard" checkbox in Team and
-- access. Admins always have it; everyone else starts without it.
-- dashboard_people: one row per email from the FileMaker (GIH) export.
-- dashboard_imports: one row per import. Only admins import or change data;
-- anyone with dashboard access can read it. Never store Right to Delete people.
-- Safe to run more than once.
-- ============================================================
alter table profiles add column if not exists dashboard_access boolean not null default false;

create or replace function public.has_dashboard_access()
returns boolean language sql security definer stable set search_path = public as $$
  select coalesce((select is_admin or dashboard_access from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.set_dashboard_access(p_user uuid, p_access boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only admins can change Guest Dashboard access'; end if;
  update public.profiles set dashboard_access = p_access where id = p_user;
end $$;

revoke execute on function public.has_dashboard_access() from anon;
revoke execute on function public.set_dashboard_access(uuid, boolean) from anon;

create table if not exists dashboard_imports (
  id uuid primary key default gen_random_uuid(),
  file_name text,
  row_count integer not null default 0,
  people_count integer not null default 0,
  found_count integer,
  rtd_removed integer not null default 0,
  imported_by uuid references auth.users(id),
  imported_by_name text,
  created_at timestamptz not null default now(),
  undone_at timestamptz
);

create table if not exists dashboard_people (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(trim(email)) and email <> ''),
  acxiom_id text,
  first_name text,
  last_name text,
  city text,
  state text,
  zip text,
  highest_level text check (highest_level is null or highest_level in ('L1','L2','L3','OT')),
  levels jsonb not null default '{}'::jsonb,   -- first date and record count per level
  record_count integer not null default 0,
  last_record_at timestamptz,
  is_test boolean not null default false,
  is_internal boolean not null default false,  -- Toyota, Lexus or agency
  unsubscribed boolean,
  do_not_sell boolean,
  answers jsonb not null default '{}'::jsonb,  -- Ready to Buy and My GR answers
  details jsonb not null default '{}'::jsonb,  -- other kept fields, agreed with Rob
  first_import_id uuid references dashboard_imports(id) on delete set null,
  last_import_id uuid references dashboard_imports(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists dashboard_people_state_idx on dashboard_people (state, zip);

alter table dashboard_imports enable row level security;
alter table dashboard_people enable row level security;
do $$
declare t text;
begin
  foreach t in array array['dashboard_imports','dashboard_people'] loop
    execute format('drop policy if exists dash_read on public.%I', t);
    execute format('drop policy if exists dash_write on public.%I', t);
    execute format('create policy dash_read on public.%I for select using (public.has_dashboard_access())', t);
    execute format('create policy dash_write on public.%I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;
revoke all on dashboard_imports, dashboard_people from anon;
notify pgrst, 'reload schema';

-- ============================================================
-- GUEST DASHBOARD: EXPORT ROWS (run after GUEST DASHBOARD: ACCESS AND TABLES)
-- The dashboard now keeps the FileMaker (GIH) export row by row, the way
-- Rob's dashboard reads it, and counts everything in the browser.
-- dashboard_records: one row per export row, as cleaned by the import:
-- no phones, no street addresses, no Acxiom income / net worth / home value /
-- affordability, no deceased / prison / profanity / dispute flags, and no
-- Right to Delete people at all.
-- Each import adds its rows, is marked complete, then the older rows are
-- deleted, so a failed import never leaves the dashboard half empty.
-- dashboard_people (from the earlier block) was never used and is dropped.
-- Safe to run more than once.
-- ============================================================
drop table if exists dashboard_people;

alter table dashboard_imports add column if not exists completed_at timestamptz;
alter table dashboard_imports add column if not exists data_through timestamptz;

create table if not exists dashboard_records (
  id bigint generated always as identity primary key,
  import_id uuid not null references dashboard_imports(id) on delete cascade,
  rec jsonb not null
);
create index if not exists dashboard_records_import_idx on dashboard_records (import_id, id);

alter table dashboard_records enable row level security;
drop policy if exists dash_read on dashboard_records;
drop policy if exists dash_write on dashboard_records;
create policy dash_read on dashboard_records for select using (public.has_dashboard_access());
create policy dash_write on dashboard_records for all using (public.is_admin()) with check (public.is_admin());
revoke all on dashboard_records from anon;
notify pgrst, 'reload schema';

-- ============================================================
-- LEVEL 3 HAND OFF: SAVED FOR LATER REVIEW
-- Each Guest Dashboard import saves its Level 3 list here, so the Level 3
-- import review (duplicates to merge) can be reopened later by anyone with
-- Guest Dashboard access (admins included), not only by whoever imported.
-- level3_handoffs: one row per Guest Dashboard import (name, email, phone,
--   ZIP, first Level 3 date per person). done_at is set once nothing is
--   left to review.
-- level3_decisions: the Same person / Different person choices made in
--   review, so a reopened list doesn't ask again. Removed if that import is
--   undone. Matching and merging are unchanged.
-- Safe to run more than once.
-- ============================================================
create table if not exists level3_handoffs (
  id uuid primary key default gen_random_uuid(),
  file_name text,
  rows jsonb not null default '[]'::jsonb,
  people integer not null default 0,
  created_by uuid references auth.users(id) default auth.uid(),
  created_by_name text,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  done_by_name text,
  done_batch uuid
);
create index if not exists level3_handoffs_created_idx on level3_handoffs (created_at desc);

create table if not exists level3_decisions (
  key text primary key,
  choice text not null check (choice in ('same','new')),
  handoff_id uuid references level3_handoffs(id) on delete cascade,
  import_batch uuid,
  decided_by uuid references auth.users(id) default auth.uid(),
  decided_by_name text,
  decided_at timestamptz not null default now()
);
create index if not exists level3_decisions_batch_idx on level3_decisions (import_batch);

alter table level3_handoffs enable row level security;
alter table level3_decisions enable row level security;
do $$
declare t text;
begin
  foreach t in array array['level3_handoffs','level3_decisions'] loop
    execute format('drop policy if exists l3h_read on public.%I', t);
    execute format('drop policy if exists l3h_insert on public.%I', t);
    execute format('drop policy if exists l3h_update on public.%I', t);
    execute format('drop policy if exists l3h_delete on public.%I', t);
    execute format('create policy l3h_read on public.%I for select to authenticated using (public.has_dashboard_access())', t);
    execute format('create policy l3h_insert on public.%I for insert to authenticated with check (public.has_dashboard_access())', t);
    execute format('create policy l3h_update on public.%I for update to authenticated using (public.has_dashboard_access()) with check (public.has_dashboard_access())', t);
    execute format('create policy l3h_delete on public.%I for delete to authenticated using (public.has_dashboard_access())', t);
  end loop;
end $$;
revoke all on level3_handoffs, level3_decisions from anon;
notify pgrst, 'reload schema';

-- ============================================================
-- PIPELINE: GIH LEVELS FROM THE SALES DASHBOARD BUYER LIST (Dec 2026, Rob)
-- Guest Tracker → Pipeline shows which GIH profile levels (1, 2, 3) each person has done.
-- Level 3 Data entries only carry Level 3 (the hand off sends just that), so this reads the
-- levels each email reached in the current Sales Dashboard buyer list, classified the same way
-- as the dashboard (L3 first, then L2, then L1, per record). Returns levels only, and only for
-- emails already in Guest Tracker (inquiries) or on a Meister's guest list. Read only.
-- Safe to run more than once.
-- ============================================================
create or replace function public.pipeline_gih_levels()
returns table (email text, levels smallint[])
language sql security definer stable set search_path = public as $$
  with cur as (
    select r.rec from dashboard_records r join dashboard_imports i on i.id = r.import_id
     where i.undone_at is null and i.completed_at is not null
  ), lv as (
    select lower(trim(rec->>'em')) as em,
           case when t ~* '(ready\s*to\s*buy|concierge|level\s*3|\ml3\M|LWLX60002051)' then 3
                when t ~* '(gr\s*account|gr\s*profile|LWLX60002058)' then 2
                when t ~* '(handraiser|LWLX60001680)' then 1 end::smallint as l
      from (select rec, coalesce(rec->>'camp', '') || ' ' || coalesce(rec->>'cc', '') as t from cur) x
  ), wanted as (
    select lower(trim(email)) as em from inquiries where coalesce(trim(email), '') <> ''
    union select lower(trim(email)) from guests where coalesce(trim(email), '') <> ''
  )
  select lv.em, array_agg(distinct lv.l order by lv.l)
    from lv join wanted w on w.em = lv.em
   where auth.uid() is not null and lv.l is not null
   group by lv.em;
$$;
revoke execute on function public.pipeline_gih_levels() from anon;
notify pgrst, 'reload schema';

-- ============================================================
-- PIPELINE GIH LEVELS: FASTER (Dec 2026)
-- The first version read the whole buyer list (about 114,000 rows) and took about 15 seconds,
-- past the 8 second limit for signed in users, so it returned nothing. This indexes the buyer
-- list email, starts from Guest Tracker's own emails so it only reads those people's rows, and
-- checks the sign in once per call instead of once per row (under a second). Same result as
-- before. Safe to run more than once.
-- ============================================================
create index if not exists dashboard_records_email_idx on dashboard_records ((lower(trim(rec->>'em'))));
create or replace function public.pipeline_gih_levels()
returns table (email text, levels smallint[])
language sql security definer stable set search_path = public as $$
  with wanted as (
    select lower(trim(email)) as em from inquiries where coalesce(trim(email), '') <> ''
    union select lower(trim(email)) from guests where coalesce(trim(email), '') <> ''
  ), lv as (
    select w.em,
           case when t ~* '(ready\s*to\s*buy|concierge|level\s*3|\ml3\M|LWLX60002051)' then 3
                when t ~* '(gr\s*account|gr\s*profile|LWLX60002058)' then 2
                when t ~* '(handraiser|LWLX60001680)' then 1 end::smallint as l
      from wanted w
      cross join lateral (
        select coalesce(r.rec->>'camp', '') || ' ' || coalesce(r.rec->>'cc', '') as t
          from dashboard_records r join dashboard_imports i on i.id = r.import_id
         where lower(trim(r.rec->>'em')) = w.em and i.undone_at is null and i.completed_at is not null
      ) x
  )
  select em, array_remove(array[
           case when bool_or(l = 1) then 1 end,
           case when bool_or(l = 2) then 2 end,
           case when bool_or(l = 3) then 3 end]::smallint[], null)
    from lv
   where (select auth.uid()) is not null  -- checked once per call, not once per row
   group by em;
$$;
revoke execute on function public.pipeline_gih_levels() from anon;
analyze dashboard_records;
notify pgrst, 'reload schema';

-- ============================================================
-- PIPELINE GIH LEVELS: QUICKEST (Dec 2026)
-- Same result again, about twice as fast (about a third of a second): each buyer list row is
-- unpacked once instead of once per field, and the sign in is checked once up front. Needs the
-- dashboard_records_email_idx index from the block above. Safe to run more than once.
-- ============================================================
create index if not exists dashboard_records_email_idx on dashboard_records ((lower(trim(rec->>'em'))));
drop function if exists public.pipeline_gih_levels();
create function public.pipeline_gih_levels()
returns table (email text, levels smallint[])
language plpgsql security definer stable set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  return query
  with wanted as (
    select lower(trim(q.email)) as em from inquiries q where coalesce(trim(q.email), '') <> ''
    union select lower(trim(g.email)) from guests g where coalesce(trim(g.email), '') <> ''
  ), recs as materialized (
    select w.em, coalesce(x.camp, '') || ' ' || coalesce(x.cc, '') as t
      from wanted w
      join dashboard_records r on lower(trim(r.rec->>'em')) = w.em
      join dashboard_imports i on i.id = r.import_id and i.undone_at is null and i.completed_at is not null
      cross join lateral jsonb_to_record(r.rec) as x(camp text, cc text)
  ), lv as (
    select recs.em,
           case when t ~* '(ready\s*to\s*buy|concierge|level\s*3|\ml3\M|LWLX60002051)' then 3
                when t ~* '(gr\s*account|gr\s*profile|LWLX60002058)' then 2
                when t ~* '(handraiser|LWLX60001680)' then 1 end::smallint as l
      from recs
  )
  select lv.em, array_remove(array[
           case when bool_or(lv.l = 1) then 1 end,
           case when bool_or(lv.l = 2) then 2 end,
           case when bool_or(lv.l = 3) then 3 end]::smallint[], null)
    from lv group by lv.em;
end $$;
revoke execute on function public.pipeline_gih_levels() from anon;
notify pgrst, 'reload schema';

-- ============================================================
-- INQUIRY TAGS: LFA OWNER AND ME LIST (Dec 2026, Rob)
-- Two tags on Inquiries and Level 3 Data entries, shown in the VIP area of the form, on the
-- list, in the Excel export and on the Pipeline: LFA Owner, and ME List (people on the Lexus
-- marketing lead's list). Independent of VIP. Safe to run more than once.
-- ============================================================
alter table inquiries add column if not exists lfa_owner boolean not null default false;
alter table inquiries add column if not exists me_list boolean not null default false;
notify pgrst, 'reload schema';

-- ============================================================
-- DELIVERY OPTIONS ON MEISTER GUESTS (Dec 2026, Logan)
-- Checkboxes on the guest card: Japan Factory / Fuji Experience, GREC Delivery,
-- Local Track Delivery, Custom Delivery. Any number can be checked. Safe to run more than once.
-- ============================================================
alter table guests add column if not exists delivery_options text[] not null default '{}';
notify pgrst, 'reload schema';

-- ============================================================
-- SALES DASHBOARD: DEALER LIST FOR THE MAP (Dec 2026, Rob)
-- A list of dealerships (name, city, state, ZIP) shown as an overlay on the Sales Dashboard's
-- US map and in its PDF. Anyone with Sales Dashboard access can see it; admins add and remove.
-- Safe to run more than once.
-- ============================================================
create table if not exists dashboard_dealers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text,
  state text,
  zip text,
  created_by uuid references auth.users(id),
  created_by_name text,
  created_at timestamptz not null default now()
);
alter table dashboard_dealers enable row level security;
drop policy if exists dash_dealers_read on dashboard_dealers;
drop policy if exists dash_dealers_write on dashboard_dealers;
create policy dash_dealers_read on dashboard_dealers for select to authenticated using (public.has_dashboard_access());
create policy dash_dealers_write on dashboard_dealers for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on dashboard_dealers from anon;
notify pgrst, 'reload schema';

-- ============================================================
-- APPLICANT ME LIST (Dec 2026, Rob)
-- The ME List tag (a list from Lexus marketing) on applicant profiles too, beside VIP, so it can be
-- reported across the whole pipeline. Stored only: the Buyer Profile PDF does not show it.
-- Safe to run more than once.
-- ============================================================
alter table applicants add column if not exists me_list boolean not null default false;
notify pgrst, 'reload schema';

-- ============================================================
-- PIPELINE GIH LEVELS: CURRENT IMPORT ONLY (Dec 2026, Rob)
-- The Pipeline's GIH Level 1 / 2 lookup sometimes hit the 8 second limit. It read every Sales
-- Dashboard import still stored, not just the current list. Now it reads only the current
-- import (the same one the Sales Dashboard shows), through an index on import + email.
-- Safe to run more than once.
-- ============================================================
create index if not exists dashboard_records_import_email_idx on dashboard_records (import_id, (lower(trim(rec->>'em'))));
drop function if exists public.pipeline_gih_levels();
create function public.pipeline_gih_levels()
returns table (email text, levels smallint[])
language plpgsql security definer stable set search_path = public as $$
declare cur uuid;
begin
  if auth.uid() is null then return; end if;
  select i.id into cur from dashboard_imports i
   where i.completed_at is not null and i.undone_at is null
   order by i.completed_at desc limit 1;
  if cur is null then return; end if;
  return query
  with wanted as (
    select lower(trim(q.email)) as em from inquiries q where coalesce(trim(q.email), '') <> ''
    union select lower(trim(g.email)) from guests g where coalesce(trim(g.email), '') <> ''
  ), recs as materialized (
    select w.em, coalesce(x.camp, '') || ' ' || coalesce(x.cc, '') as t
      from wanted w
      join dashboard_records r on r.import_id = cur and lower(trim(r.rec->>'em')) = w.em
      cross join lateral jsonb_to_record(r.rec) as x(camp text, cc text)
  ), lv as (
    select recs.em,
           case when t ~* '(ready\s*to\s*buy|concierge|level\s*3|\ml3\M|LWLX60002051)' then 3
                when t ~* '(gr\s*account|gr\s*profile|LWLX60002058)' then 2
                when t ~* '(handraiser|LWLX60001680)' then 1 end::smallint as l
      from recs
  )
  select lv.em, array_remove(array[
           case when bool_or(lv.l = 1) then 1 end,
           case when bool_or(lv.l = 2) then 2 end,
           case when bool_or(lv.l = 3) then 3 end]::smallint[], null)
    from lv group by lv.em;
end $$;
revoke execute on function public.pipeline_gih_levels() from anon;
notify pgrst, 'reload schema';

-- ============================================================
-- SALES DASHBOARD: REMOVE OLDER LISTS IN BATCHES (Dec 2026, Rob)
-- Each import is meant to replace the whole list, but removing the old rows in one go ran past
-- the 8 second limit and failed silently, so every past import stayed stored. This removes the
-- rows of every finished import except the current one (and of unfinished imports over an hour
-- old), 5000 rows per call, and returns how many are
-- left; the import calls it until 0. Admins only. The import rows themselves (file name, date,
-- who) are kept as history. Safe to run more than once.
-- ============================================================
create or replace function public.dashboard_prune_old_records()
returns integer
language plpgsql security definer set search_path = public as $$
declare cur uuid; n integer;
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Admins only'; end if;
  select i.id into cur from dashboard_imports i
   where i.completed_at is not null and i.undone_at is null
   order by i.completed_at desc limit 1;
  if cur is null then return 0; end if;
  -- older imports, plus abandoned unfinished ones (an import still running is left alone)
  delete from dashboard_records where id in (
    select r.id from dashboard_records r join dashboard_imports i on i.id = r.import_id
     where i.id <> cur and (i.completed_at is not null or i.created_at < now() - interval '1 hour')
     limit 5000);
  select count(*) into n from dashboard_records r join dashboard_imports i on i.id = r.import_id
   where i.id <> cur and (i.completed_at is not null or i.created_at < now() - interval '1 hour');
  return n;
end $$;
revoke execute on function public.dashboard_prune_old_records() from anon;
notify pgrst, 'reload schema';

-- ============================================================
-- SALES DASHBOARD: KEEP THE LAST 3 LISTS + DROP-OFF CHECK (Dec 2026, Rob)
-- 1. dashboard_prune_old_records() now keeps the 3 newest finished imports (the current list
--    plus two earlier ones as a safety copy) and removes the rows of anything older, 5000 rows
--    per call. Everything still reads only the current list.
-- 2. dashboard_dropped: anyone who was on the previous list but is missing from the new one,
--    kept for an admin to review (Right to Delete, or a gap in the export). If they show up in
--    a later list they are marked returned. Read = Sales Dashboard access, change = admins.
-- 3. dashboard_check_dropoffs(): run by the import right after a list is saved; returns how many
--    people newly dropped off. Admins only.
-- Safe to run more than once.
-- ============================================================
create or replace function public.dashboard_prune_old_records()
returns integer
language plpgsql security definer set search_path = public as $$
declare keep uuid[]; n integer;
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Admins only'; end if;
  select array_agg(id) into keep from (
    select i.id from dashboard_imports i where i.completed_at is not null and i.undone_at is null
     order by i.completed_at desc limit 3) k;
  if keep is null then return 0; end if;
  -- older imports, plus abandoned unfinished ones (an import still running is left alone)
  delete from dashboard_records where id in (
    select r.id from dashboard_records r join dashboard_imports i on i.id = r.import_id
     where i.id <> all(keep) and (i.completed_at is not null or i.created_at < now() - interval '1 hour')
     limit 5000);
  select count(*) into n from dashboard_records r join dashboard_imports i on i.id = r.import_id
   where i.id <> all(keep) and (i.completed_at is not null or i.created_at < now() - interval '1 hour');
  return n;
end $$;
revoke execute on function public.dashboard_prune_old_records() from anon;

create table if not exists dashboard_dropped (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  first_name text,
  last_name text,
  city text,
  state text,
  zip text,
  highest_level text,
  last_seen_import_id uuid references dashboard_imports(id) on delete set null,
  last_seen_at timestamptz,
  dropped_import_id uuid references dashboard_imports(id) on delete set null,
  detected_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'reviewed', 'returned')),
  returned_at timestamptz,
  reviewed_by_name text,
  reviewed_at timestamptz
);
alter table dashboard_dropped enable row level security;
drop policy if exists dash_dropped_read on dashboard_dropped;
drop policy if exists dash_dropped_write on dashboard_dropped;
create policy dash_dropped_read on dashboard_dropped for select to authenticated using (public.has_dashboard_access());
create policy dash_dropped_write on dashboard_dropped for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on dashboard_dropped from anon;

create or replace function public.dashboard_check_dropoffs()
returns integer
language plpgsql security definer set search_path = public as $$
declare cur uuid; prev uuid; prev_at timestamptz; n integer;
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Admins only'; end if;
  select i.id into cur from dashboard_imports i where i.completed_at is not null and i.undone_at is null
   order by i.completed_at desc limit 1;
  select i.id, coalesce(i.data_through, i.completed_at) into prev, prev_at from dashboard_imports i
   where i.completed_at is not null and i.undone_at is null order by i.completed_at desc offset 1 limit 1;
  if cur is null or prev is null then return 0; end if;
  -- back on the new list
  update dashboard_dropped d set status = 'returned', returned_at = now()
   where d.status <> 'returned'
     and exists (select 1 from dashboard_records r where r.import_id = cur and lower(trim(r.rec->>'em')) = d.email);
  -- on the previous list, missing from the new one
  with p as (select distinct lower(trim(r.rec->>'em')) em from dashboard_records r where r.import_id = prev and coalesce(trim(r.rec->>'em'), '') <> ''),
  c as (select distinct lower(trim(r.rec->>'em')) em from dashboard_records r where r.import_id = cur and coalesce(trim(r.rec->>'em'), '') <> ''),
  gone as (select em from p except select em from c),
  info as (
    select g.em,
      (array_agg(nullif(trim(r.rec->>'fn'), '') order by (nullif(trim(r.rec->>'fn'), '') is null), r.rec->>'ts' desc))[1] fn,
      (array_agg(nullif(trim(r.rec->>'ln'), '') order by (nullif(trim(r.rec->>'ln'), '') is null), r.rec->>'ts' desc))[1] ln,
      (array_agg(nullif(trim(r.rec->>'city'), '') order by (nullif(trim(r.rec->>'city'), '') is null), r.rec->>'ts' desc))[1] city,
      (array_agg(nullif(trim(r.rec->>'st'), '') order by (nullif(trim(r.rec->>'st'), '') is null), r.rec->>'ts' desc))[1] st,
      (array_agg(nullif(trim(r.rec->>'zip'), '') order by (nullif(trim(r.rec->>'zip'), '') is null), r.rec->>'ts' desc))[1] zip,
      max(case when t ~* '(ready\s*to\s*buy|concierge|level\s*3|\ml3\M|LWLX60002051)' then 3
               when t ~* '(gr\s*account|gr\s*profile|LWLX60002058)' then 2
               when t ~* '(handraiser|LWLX60001680)' then 1 end) lv
    from gone g
    join dashboard_records r on r.import_id = prev and lower(trim(r.rec->>'em')) = g.em
    cross join lateral (select coalesce(r.rec->>'camp', '') || ' ' || coalesce(r.rec->>'cc', '') t) x
    group by g.em
  )
  insert into dashboard_dropped (email, first_name, last_name, city, state, zip, highest_level, last_seen_import_id, last_seen_at, dropped_import_id)
  select em, fn, ln, city, st, zip, case when lv is null then null else 'L' || lv end, prev, prev_at, cur from info
  on conflict (email) do update set
    first_name = excluded.first_name, last_name = excluded.last_name, city = excluded.city, state = excluded.state, zip = excluded.zip,
    highest_level = excluded.highest_level, last_seen_import_id = excluded.last_seen_import_id, last_seen_at = excluded.last_seen_at,
    dropped_import_id = excluded.dropped_import_id, detected_at = now(), status = 'open', returned_at = null,
    reviewed_by_name = null, reviewed_at = null
  -- already recorded for this same import: leave it (and any review) alone
  where dashboard_dropped.dropped_import_id is distinct from excluded.dropped_import_id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.dashboard_check_dropoffs() from anon;
notify pgrst, 'reload schema';

-- ============================================================
-- SALES DASHBOARD: DROP-OFF CHECK, FASTER (Dec 2026, Rob)
-- Same check; the two email lists are read from the import + email index instead of whole rows,
-- so it stays well under the 8 second limit even when the older list isn't in memory.
-- Safe to run more than once.
-- ============================================================
create or replace function public.dashboard_check_dropoffs()
returns integer
language plpgsql security definer set search_path = public as $$
declare cur uuid; prev uuid; prev_at timestamptz; n integer;
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Admins only'; end if;
  select i.id into cur from dashboard_imports i where i.completed_at is not null and i.undone_at is null
   order by i.completed_at desc limit 1;
  select i.id, coalesce(i.data_through, i.completed_at) into prev, prev_at from dashboard_imports i
   where i.completed_at is not null and i.undone_at is null order by i.completed_at desc offset 1 limit 1;
  if cur is null or prev is null then return 0; end if;
  -- back on the new list
  update dashboard_dropped d set status = 'returned', returned_at = now()
   where d.status <> 'returned'
     and exists (select 1 from dashboard_records r where r.import_id = cur and lower(trim(r.rec->>'em')) = d.email);
  -- on the previous list, missing from the new one
  -- written on the indexed expression so both lists come straight from dashboard_records_import_email_idx
  with p as (select distinct lower(trim(r.rec->>'em')) em from dashboard_records r where r.import_id = prev and lower(trim(r.rec->>'em')) <> ''),
  c as (select distinct lower(trim(r.rec->>'em')) em from dashboard_records r where r.import_id = cur and lower(trim(r.rec->>'em')) <> ''),
  gone as (select em from p except select em from c),
  info as (
    select g.em,
      (array_agg(nullif(trim(r.rec->>'fn'), '') order by (nullif(trim(r.rec->>'fn'), '') is null), r.rec->>'ts' desc))[1] fn,
      (array_agg(nullif(trim(r.rec->>'ln'), '') order by (nullif(trim(r.rec->>'ln'), '') is null), r.rec->>'ts' desc))[1] ln,
      (array_agg(nullif(trim(r.rec->>'city'), '') order by (nullif(trim(r.rec->>'city'), '') is null), r.rec->>'ts' desc))[1] city,
      (array_agg(nullif(trim(r.rec->>'st'), '') order by (nullif(trim(r.rec->>'st'), '') is null), r.rec->>'ts' desc))[1] st,
      (array_agg(nullif(trim(r.rec->>'zip'), '') order by (nullif(trim(r.rec->>'zip'), '') is null), r.rec->>'ts' desc))[1] zip,
      max(case when t ~* '(ready\s*to\s*buy|concierge|level\s*3|\ml3\M|LWLX60002051)' then 3
               when t ~* '(gr\s*account|gr\s*profile|LWLX60002058)' then 2
               when t ~* '(handraiser|LWLX60001680)' then 1 end) lv
    from gone g
    join dashboard_records r on r.import_id = prev and lower(trim(r.rec->>'em')) = g.em
    cross join lateral (select coalesce(r.rec->>'camp', '') || ' ' || coalesce(r.rec->>'cc', '') t) x
    group by g.em
  )
  insert into dashboard_dropped (email, first_name, last_name, city, state, zip, highest_level, last_seen_import_id, last_seen_at, dropped_import_id)
  select em, fn, ln, city, st, zip, case when lv is null then null else 'L' || lv end, prev, prev_at, cur from info
  on conflict (email) do update set
    first_name = excluded.first_name, last_name = excluded.last_name, city = excluded.city, state = excluded.state, zip = excluded.zip,
    highest_level = excluded.highest_level, last_seen_import_id = excluded.last_seen_import_id, last_seen_at = excluded.last_seen_at,
    dropped_import_id = excluded.dropped_import_id, detected_at = now(), status = 'open', returned_at = null,
    reviewed_by_name = null, reviewed_at = null
  -- already recorded for this same import: leave it (and any review) alone
  where dashboard_dropped.dropped_import_id is distinct from excluded.dropped_import_id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.dashboard_check_dropoffs() from anon;
notify pgrst, 'reload schema';

-- ============================================================
-- SALES DASHBOARD: EMAIL COLUMN FOR QUICK LOOKUPS (Dec 2026, Rob)
-- Each buyer list row's email is kept in its own column (em, filled in by the database from
-- rec->>'em', lower case, trimmed) with an index on import + email, so the Pipeline GIH lookup
-- and the drop-off check can list a whole import's emails from the index alone, even when the
-- rows aren't in memory. The older expression indexes are replaced. Adding the column rewrites
-- the table once (a few seconds). Safe to run more than once.
-- ============================================================
alter table dashboard_records add column if not exists em text generated always as (lower(trim(rec->>'em'))) stored;
create index if not exists dashboard_records_import_em_idx on dashboard_records (import_id, em);
drop index if exists dashboard_records_import_email_idx;
drop index if exists dashboard_records_email_idx;
create or replace function public.pipeline_gih_levels()
returns table (email text, levels smallint[])
language plpgsql security definer stable set search_path = public as $$
declare cur uuid;
begin
  if auth.uid() is null then return; end if;
  select i.id into cur from dashboard_imports i
   where i.completed_at is not null and i.undone_at is null
   order by i.completed_at desc limit 1;
  if cur is null then return; end if;
  return query
  with wanted as (
    select lower(trim(q.email)) as em from inquiries q where coalesce(trim(q.email), '') <> ''
    union select lower(trim(g.email)) from guests g where coalesce(trim(g.email), '') <> ''
  ), recs as materialized (
    select w.em, coalesce(x.camp, '') || ' ' || coalesce(x.cc, '') as t
      from wanted w
      join dashboard_records r on r.import_id = cur and r.em = w.em
      cross join lateral jsonb_to_record(r.rec) as x(camp text, cc text)
  ), lv as (
    select recs.em,
           case when t ~* '(ready\s*to\s*buy|concierge|level\s*3|\ml3\M|LWLX60002051)' then 3
                when t ~* '(gr\s*account|gr\s*profile|LWLX60002058)' then 2
                when t ~* '(handraiser|LWLX60001680)' then 1 end::smallint as l
      from recs
  )
  select lv.em, array_remove(array[
           case when bool_or(lv.l = 1) then 1 end,
           case when bool_or(lv.l = 2) then 2 end,
           case when bool_or(lv.l = 3) then 3 end]::smallint[], null)
    from lv group by lv.em;
end $$;
revoke execute on function public.pipeline_gih_levels() from anon;
create or replace function public.dashboard_check_dropoffs()
returns integer
language plpgsql security definer set search_path = public as $$
declare cur uuid; prev uuid; prev_at timestamptz; n integer;
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Admins only'; end if;
  select i.id into cur from dashboard_imports i where i.completed_at is not null and i.undone_at is null
   order by i.completed_at desc limit 1;
  select i.id, coalesce(i.data_through, i.completed_at) into prev, prev_at from dashboard_imports i
   where i.completed_at is not null and i.undone_at is null order by i.completed_at desc offset 1 limit 1;
  if cur is null or prev is null then return 0; end if;
  -- back on the new list
  update dashboard_dropped d set status = 'returned', returned_at = now()
   where d.status <> 'returned'
     and exists (select 1 from dashboard_records r where r.import_id = cur and r.em = d.email);
  -- on the previous list, missing from the new one
  -- both lists come straight from the (import_id, em) index, without reading whole rows
  with p as (select distinct r.em from dashboard_records r where r.import_id = prev and r.em <> ''),
  c as (select distinct r.em from dashboard_records r where r.import_id = cur and r.em <> ''),
  gone as (select em from p except select em from c),
  info as (
    select g.em,
      (array_agg(nullif(trim(r.rec->>'fn'), '') order by (nullif(trim(r.rec->>'fn'), '') is null), r.rec->>'ts' desc))[1] fn,
      (array_agg(nullif(trim(r.rec->>'ln'), '') order by (nullif(trim(r.rec->>'ln'), '') is null), r.rec->>'ts' desc))[1] ln,
      (array_agg(nullif(trim(r.rec->>'city'), '') order by (nullif(trim(r.rec->>'city'), '') is null), r.rec->>'ts' desc))[1] city,
      (array_agg(nullif(trim(r.rec->>'st'), '') order by (nullif(trim(r.rec->>'st'), '') is null), r.rec->>'ts' desc))[1] st,
      (array_agg(nullif(trim(r.rec->>'zip'), '') order by (nullif(trim(r.rec->>'zip'), '') is null), r.rec->>'ts' desc))[1] zip,
      max(case when t ~* '(ready\s*to\s*buy|concierge|level\s*3|\ml3\M|LWLX60002051)' then 3
               when t ~* '(gr\s*account|gr\s*profile|LWLX60002058)' then 2
               when t ~* '(handraiser|LWLX60001680)' then 1 end) lv
    from gone g
    join dashboard_records r on r.import_id = prev and r.em = g.em
    cross join lateral (select coalesce(r.rec->>'camp', '') || ' ' || coalesce(r.rec->>'cc', '') t) x
    group by g.em
  )
  insert into dashboard_dropped (email, first_name, last_name, city, state, zip, highest_level, last_seen_import_id, last_seen_at, dropped_import_id)
  select em, fn, ln, city, st, zip, case when lv is null then null else 'L' || lv end, prev, prev_at, cur from info
  on conflict (email) do update set
    first_name = excluded.first_name, last_name = excluded.last_name, city = excluded.city, state = excluded.state, zip = excluded.zip,
    highest_level = excluded.highest_level, last_seen_import_id = excluded.last_seen_import_id, last_seen_at = excluded.last_seen_at,
    dropped_import_id = excluded.dropped_import_id, detected_at = now(), status = 'open', returned_at = null,
    reviewed_by_name = null, reviewed_at = null
  -- already recorded for this same import: leave it (and any review) alone
  where dashboard_dropped.dropped_import_id is distinct from excluded.dropped_import_id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.dashboard_check_dropoffs() from anon;
analyze dashboard_records;
notify pgrst, 'reload schema';

-- =====================================================================
-- DELIVERY INTEREST (Dec 2026, Logan)
-- Applicant profiles: which delivery options the guest is interested in
-- (Japan/Fuji Experience, Track Experience, GREC, Custom Delivery).
-- Shown on the form (Buyer Profile section) and on page 1 of the Buyer Profile PDF.
-- The old What Drives You column stays in the table but is no longer used.
-- Safe to run twice.
-- =====================================================================
alter table applicants add column if not exists delivery_interest text[] not null default '{}';
notify pgrst, 'reload schema';

-- =====================================================================
-- REFERRALS (Dec 2026, Logan)
-- Guest Tracker gets a Referrals page: guests the client referred who aren't
-- actively engaged with us yet. Same inquiries table, source = 'referral'.
-- Moving between Referrals and Inquiries just changes source. was_referral stays
-- true on anyone who was ever on Referrals, so after they move to Inquiries or to
-- a profile we can still tell they came in as a referral.
-- Safe to run twice.
-- =====================================================================
alter table inquiries drop constraint if exists inquiries_source_check;
alter table inquiries add constraint inquiries_source_check check (source in ('direct','website','referral'));
alter table inquiries add column if not exists was_referral boolean not null default false;
notify pgrst, 'reload schema';

-- =====================================================================
-- MERGE TWO ENTRIES BY HAND (Dec 2026, Logan)
-- A Level 3 Data entry and an Inquiry (or any two Inquiries / Level 3 /
-- Referrals entries) flagged as the same person by name or phone, but without
-- the same email, can now be merged with a Merge button. The direct inquiry is
-- the main record (then Referrals, then Level 3; the older one on a tie); the
-- other points at it through merged_into. Both stay on their pages, marked
-- Merged, and from then on share GIH Level 3, the invite email, a blank ZIP or
-- phone, and moved to profiles, like a same email merge. A blank email on one
-- side is filled from the other, so they also merge by email everywhere.
-- Unmerge removes only the link (and reopens what the merge itself moved).
-- Safe to run twice.
-- =====================================================================
alter table inquiries add column if not exists merged_into uuid references inquiries(id) on delete set null;
alter table inquiries add column if not exists merged_at timestamptz;
alter table inquiries add column if not exists merged_by_name text;
create index if not exists inquiries_merged_into_idx on inquiries (merged_into) where merged_into is not null;

-- Bring a merged pair into step. Re-entry is blocked while it runs.
create or replace function public.sync_merged_pair(p_a uuid, p_b uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a inquiries; b inquiries; x inquiries; v_inv timestamptz; v_inv_by text; v_app uuid; v_app_name text;
begin
  if coalesce(current_setting('app.merge_sync', true), '') = '1' then return; end if;
  select * into a from inquiries where id = p_a;
  select * into b from inquiries where id = p_b;
  if a.id is null or b.id is null or a.id = b.id then return; end if;
  perform set_config('app.merge_sync', '1', true);

  -- GIH Level 3 on one means GIH Level 3 on both (undoing that Level 3 import takes it back off)
  if (3 = any(coalesce(a.gih_levels, '{}'))) <> (3 = any(coalesce(b.gih_levels, '{}'))) then
    if 3 = any(coalesce(a.gih_levels, '{}')) then x := a; else x := b; end if;
    update inquiries set gih_levels = array_append(coalesce(gih_levels, '{}'), 3::smallint),
           gih3_added_at = case when coalesce(x.import_batch, x.gih3_batch) is not null then now() else gih3_added_at end,
           gih3_batch = coalesce(x.import_batch, x.gih3_batch, gih3_batch)
     where id in (a.id, b.id) and not (3 = any(coalesce(gih_levels, '{}')));
  end if;

  -- invite email: the earliest one counts for both
  if a.invite_sent_at is not null or b.invite_sent_at is not null then
    if b.invite_sent_at is null or (a.invite_sent_at is not null and a.invite_sent_at <= b.invite_sent_at)
      then v_inv := a.invite_sent_at; v_inv_by := a.invite_sent_by_name;
      else v_inv := b.invite_sent_at; v_inv_by := b.invite_sent_by_name; end if;
    update inquiries set invite_sent_at = v_inv, invite_sent_by_name = v_inv_by where id in (a.id, b.id) and invite_sent_at is null;
  end if;

  -- fill a blank ZIP or phone from the other
  update inquiries set zip = public.zip5(b.zip) where id = a.id and coalesce(zip, '') = '' and public.zip5(b.zip) is not null;
  update inquiries set zip = public.zip5(a.zip) where id = b.id and coalesce(zip, '') = '' and public.zip5(a.zip) is not null;
  update inquiries set phone = b.phone where id = a.id and coalesce(phone, '') = '' and coalesce(b.phone, '') <> '';
  update inquiries set phone = a.phone where id = b.id and coalesce(phone, '') = '' and coalesce(a.phone, '') <> '';

  -- a profile started from one closes out the other
  if a.status = 'Moved' and a.applicant_id is not null and b.status <> 'Moved' then v_app := a.applicant_id;
  elsif b.status = 'Moved' and b.applicant_id is not null and a.status <> 'Moved' then v_app := b.applicant_id; end if;
  if v_app is not null then
    select name into v_app_name from applicants where id = v_app;
    update inquiries set status = 'Moved', applicant_id = v_app, moved_at = now(), moved_by_name = v_app_name, moved_via = 'merge'
     where id in (a.id, b.id) and status <> 'Moved';
  end if;

  perform set_config('app.merge_sync', '', true);
end $$;

-- A change on a merged entry carries over to its partners
create or replace function public.inquiries_merged_sync()
returns trigger language plpgsql security definer set search_path = public as $$
declare p uuid;
begin
  if coalesce(current_setting('app.merge_sync', true), '') = '1' then return null; end if;
  if new.merged_into is null and not exists (select 1 from inquiries where merged_into = new.id) then return null; end if;
  if old.invite_sent_at is not null and new.invite_sent_at is null then   -- unchecked: clear it on the partners too
    perform set_config('app.merge_sync', '1', true);
    update inquiries set invite_sent_at = null, invite_sent_by_name = null
     where (id = new.merged_into or merged_into = new.id or (new.merged_into is not null and merged_into = new.merged_into and id <> new.id)) and invite_sent_at is not null;
    perform set_config('app.merge_sync', '', true);
    return null;
  end if;
  if old.status = 'Moved' and new.status = 'Open' and coalesce(old.moved_via, '') <> 'merge' then   -- Undo: reopen what followed it
    perform set_config('app.merge_sync', '1', true);
    update inquiries set status = 'Open', applicant_id = null, moved_at = null, moved_by_name = null, moved_via = null
     where (id = new.merged_into or merged_into = new.id or (new.merged_into is not null and merged_into = new.merged_into and id <> new.id))
       and moved_via = 'merge' and applicant_id = old.applicant_id;
    perform set_config('app.merge_sync', '', true);
    return null;
  end if;
  for p in select id from inquiries where id = new.merged_into or merged_into = new.id loop
    perform public.sync_merged_pair(new.id, p);
  end loop;
  return null;
end $$;
drop trigger if exists inquiries_merged_sync on inquiries;
create trigger inquiries_merged_sync after update of invite_sent_at, gih_levels, zip, phone, status on inquiries
  for each row execute procedure public.inquiries_merged_sync();

-- Merge two entries (either order; the main record is chosen here)
create or replace function public.merge_inquiries(p_a uuid, p_b uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a inquiries; b inquiries; m inquiries; o inquiries; v_name text; v_email boolean := false; c uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into a from inquiries where id = p_a;
  select * into b from inquiries where id = p_b;
  if a.id is null or b.id is null then raise exception 'Entry not found'; end if;
  if a.merged_into is not null then select * into a from inquiries where id = a.merged_into; end if;   -- work with the main records
  if b.merged_into is not null then select * into b from inquiries where id = b.merged_into; end if;
  if a.id = b.id then return jsonb_build_object('merged', true, 'already', true); end if;
  -- main record: Inquiries, then Referrals, then Level 3 Data; the older one on a tie
  if array_position(array['direct','referral','website'], coalesce(b.source, 'direct')) < array_position(array['direct','referral','website'], coalesce(a.source, 'direct'))
     or (coalesce(b.source, 'direct') = coalesce(a.source, 'direct') and b.created_at < a.created_at)
    then m := b; o := a; else m := a; o := b; end if;
  select full_name into v_name from profiles where id = auth.uid();
  update inquiries set merged_into = m.id, merged_at = now(), merged_by_name = v_name where id = o.id;
  update inquiries set merged_into = m.id where merged_into = o.id;   -- anything merged into the other follows it
  -- a blank email takes the other's, so they're also the same person by email everywhere
  if coalesce(m.email, '') = '' and coalesce(o.email, '') <> '' then update inquiries set email = o.email where id = m.id; v_email := true;
  elsif coalesce(o.email, '') = '' and coalesce(m.email, '') <> '' then update inquiries set email = m.email where id = o.id; v_email := true; end if;
  for c in select id from inquiries where merged_into = m.id loop perform public.sync_merged_pair(m.id, c); end loop;
  return jsonb_build_object('merged', true, 'main', m.id, 'email_filled', v_email);
end $$;

-- Unmerge: only the link goes (and anything the merge itself moved to profiles reopens)
create or replace function public.unmerge_inquiry(p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r inquiries;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select * into r from inquiries where id = p_id;
  if r.id is null or r.merged_into is null then return jsonb_build_object('unmerged', false); end if;
  perform set_config('app.merge_sync', '1', true);
  update inquiries set merged_into = null, merged_at = null, merged_by_name = null where id = r.id;
  update inquiries set status = 'Open', applicant_id = null, moved_at = null, moved_by_name = null, moved_via = null
   where id in (r.id, r.merged_into) and moved_via = 'merge';
  perform set_config('app.merge_sync', '', true);
  return jsonb_build_object('unmerged', true);
end $$;

-- Merged marks on Inquiries / Level 3 Data: same email, or merged by hand
drop function if exists public.inquiry_email_siblings();
create or replace function public.inquiry_email_siblings()
returns table (inquiry_id uuid, sibling_id uuid, sibling_source text, sibling_name text, same_email boolean, merged_by_name text)
language sql security definer stable set search_path = public as $$
  with grp as (
    select id, coalesce(merged_into, id) g from inquiries
     where merged_into is not null or id in (select merged_into from inquiries where merged_into is not null)
  ), pairs as (
    select a.id x, b.id y from inquiries a join inquiries b on lower(a.email) = lower(b.email) and a.id <> b.id where coalesce(a.email, '') <> ''
    union
    select p.id, q.id from grp p join grp q on p.g = q.g and p.id <> q.id
  )
  select a.id, b.id, coalesce(b.source, 'direct'), b.name,
         coalesce(a.email, '') <> '' and lower(a.email) = lower(coalesce(b.email, '')),
         case when a.merged_into = b.id then a.merged_by_name when b.merged_into = a.id then b.merged_by_name end
  from pairs join inquiries a on a.id = pairs.x join inquiries b on b.id = pairs.y
  where auth.uid() is not null;
$$;

revoke execute on function public.sync_merged_pair(uuid, uuid) from anon, authenticated;
revoke execute on function public.merge_inquiries(uuid, uuid) from anon;
revoke execute on function public.unmerge_inquiry(uuid) from anon;
revoke execute on function public.inquiry_email_siblings() from anon;
notify pgrst, 'reload schema';

-- =====================================================================
-- REFERRALS IMPORT (Dec 2026, Logan)
-- Import Excel on the Referrals page: the client sends lists all through the program.
-- Each import is logged in its own table (so it never blocks undoing a Level 3 import),
-- and the most recent one can be undone by the person who ran it or an admin.
-- Undo removes what it added that is still on Referrals; anyone moved to Inquiries
-- or to a profile since is kept.
-- Safe to run twice.
-- =====================================================================
create table if not exists referral_imports (
  id uuid primary key,
  file_name text,
  imported_at timestamptz not null default now(),
  imported_by uuid references auth.users(id) default auth.uid(),
  imported_by_name text,
  added int not null default 0,
  skipped int not null default 0,
  undone_at timestamptz
);
alter table referral_imports enable row level security;
drop policy if exists referral_imports_select on referral_imports;
create policy referral_imports_select on referral_imports for select to authenticated using (true);
drop policy if exists referral_imports_insert on referral_imports;
create policy referral_imports_insert on referral_imports for insert to authenticated with check (imported_by = auth.uid());

create or replace function public.undo_referral_import(p_batch uuid)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_latest uuid; v_owner uuid; v_paths text[]; v_deleted int; v_kept int;
begin
  select id, imported_by into v_latest, v_owner from referral_imports where undone_at is null order by imported_at desc limit 1;
  if v_latest is null or v_latest <> p_batch then raise exception 'Only the most recent import can be undone'; end if;
  if not (public.is_admin() or v_owner = auth.uid()) then raise exception 'Only the person who ran this import, or an admin, can undo it'; end if;
  perform set_config('app.same_email_sync', '1', true);  -- undo exactly what the import did, without re-syncing
  select coalesce(array_agg(f.path), '{}') into v_paths from inquiry_files f join inquiries i on i.id = f.inquiry_id
    where i.import_batch = p_batch and i.source = 'referral' and i.status <> 'Moved';
  select count(*) into v_kept from inquiries where import_batch = p_batch and not (source = 'referral' and status <> 'Moved');
  delete from inquiries where import_batch = p_batch and source = 'referral' and status <> 'Moved';
  get diagnostics v_deleted = row_count;
  update inquiries set import_batch = null where import_batch = p_batch;
  update referral_imports set undone_at = now() where id = p_batch;
  perform set_config('app.same_email_sync', '', true);
  return json_build_object('deleted', v_deleted, 'kept', v_kept, 'paths', v_paths);
end $$;
revoke execute on function public.undo_referral_import(uuid) from anon;
notify pgrst, 'reload schema';

-- =====================================================================
-- REFERRALS REACHING LEVEL 3 (Dec 2026, Logan)
-- When a Level 3 Data upload marks a referral GIH Level 3 (a sure match, a review
-- "Same person", or the same email / merged sync from a new Level 3 entry), the
-- referral moves to Inquiries on its own, with the time it moved (l3_moved_at).
-- It keeps was_referral, so it still shows the Referral tag.
-- Undoing that Level 3 import puts it back on Referrals.
-- Only Level 3 uploads do this (they set gih3_batch); ticking GIH 3 by hand does not.
-- Safe to run twice.
-- =====================================================================
alter table inquiries add column if not exists l3_moved_at timestamptz;
alter table inquiries add column if not exists l3_moved_batch uuid;

create or replace function public.inquiries_referral_l3_move()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.source = 'referral' and new.gih3_batch is not null
     and new.gih3_batch is distinct from old.gih3_batch and 3 = any(coalesce(new.gih_levels, '{}')) then
    new.source := 'direct';
    new.was_referral := true;
    new.l3_moved_at := now();
    new.l3_moved_batch := new.gih3_batch;
  elsif new.source = 'direct' and old.l3_moved_batch is not null and old.gih3_batch = old.l3_moved_batch
     and new.gih3_batch is null then   -- that Level 3 import was undone
    new.source := 'referral';
    new.l3_moved_at := null;
    new.l3_moved_batch := null;
  end if;
  return new;
end $$;
drop trigger if exists inquiries_referral_l3_move on inquiries;
create trigger inquiries_referral_l3_move before update of gih3_batch, gih_levels on inquiries
  for each row execute procedure public.inquiries_referral_l3_move();
notify pgrst, 'reload schema';

-- ============================================================
-- FUTURE GR LEAD (Dec 2026, Logan)
-- A Future GR Lead toggle in the Concierge Assessment section of an applicant profile. Shown on
-- page 2 of the Buyer Profile PDF as a checkbox beside the assessment bar.
-- Safe to run more than once.
-- ============================================================
alter table applicants add column if not exists future_gr_lead boolean not null default false;
notify pgrst, 'reload schema';

-- ============================================================
-- AG LIST TAG (Dec 2026, Rob)
-- "AG List": people sent to the program by AG, the program's senior executive (an HQ referral).
-- A tag like ME List, separate from AG Approved: being on the AG List does not mean approved.
-- On Inquiries, Referrals and Level 3 Data (inquiries table) and on applicant profiles.
-- Safe to run more than once.
-- ============================================================
alter table inquiries add column if not exists ag_list boolean not null default false;
alter table applicants add column if not exists ag_list boolean not null default false;
notify pgrst, 'reload schema';

-- ============================================================
-- APPLICANT OCCUPATION (Dec 2026, Rob)
-- Employment / Professional Occupation on an applicant profile (Buyer Profile section of the form).
-- Data capture only for now: in the Applicants Excel export, not on the Buyer Profile PDF.
-- Safe to run more than once.
-- ============================================================
alter table applicants add column if not exists occupation text;
notify pgrst, 'reload schema';

-- ============================================================
-- SALES DASHBOARD: FASTER ACCESS CHECK ON THE BUYER LIST (Dec 2026, Rob)
-- The read and write policies on dashboard_records called has_dashboard_access() and is_admin()
-- once for every row, so loading the list (21 pages of 1000 at once) ran past the 8 second limit
-- ("canceling statement due to statement timeout"). Wrapping each call in (select ...) checks
-- access once per query instead. Same rules, about 50 times faster on the last page.
-- Safe to run more than once.
-- ============================================================
drop policy if exists dash_read on dashboard_records;
drop policy if exists dash_write on dashboard_records;
create policy dash_read on dashboard_records for select using ((select public.has_dashboard_access()));
create policy dash_write on dashboard_records for all using ((select public.is_admin())) with check ((select public.is_admin()));
notify pgrst, 'reload schema';

-- ============================================================
-- LOCK FUNCTIONS TO SIGNED IN USERS (Dec 2026, Rob)
-- Postgres lets everyone (PUBLIC) run a new function unless told otherwise, so 49 functions could be
-- called without signing in, even where "revoke ... from anon" had been run. This removes PUBLIC and
-- anon from every function in the public schema. Signed in users keep what they had. Only keepalive()
-- (the daily ping) stays open. Four helpers that only other functions call are closed to everyone.
-- New functions start closed to PUBLIC and anon.
-- Safe to run more than once.
-- ============================================================
do $$
declare r record; keep boolean;
begin
  for r in select p.oid, p.proname, p.oid::regprocedure as sig from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
              and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    keep := has_function_privilege('authenticated', r.oid, 'execute')
            and r.proname not in ('auto_move_inquiries', 'link_same_email', 'reopen_guest_inquiries', 'sync_merged_pair');
    execute format('revoke execute on function %s from public, anon, authenticated', r.sig);
    if keep then execute format('grant execute on function %s to authenticated', r.sig); end if;
  end loop;
end $$;
grant execute on function public.keepalive() to anon;
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public revoke execute on functions from anon;
notify pgrst, 'reload schema';

-- ============================================================
-- EXPORT HISTORY (Dec 2026, Rob)
-- One row each time someone downloads, copies or opens a PDF of guest data: who, when, which tool,
-- what, and how many rows. Written only through log_export(), which fills in the person itself.
-- Admins can read it (Guest Tracker, Account, Export history). No one can edit or delete it from the
-- site. It never holds guest names.
-- Safe to run more than once.
-- ============================================================
create table if not exists public.export_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid,
  user_name text,
  user_email text,
  tool text not null,
  what text not null,
  row_count integer,
  detail text
);
create index if not exists export_log_at_idx on public.export_log (at desc);
alter table public.export_log enable row level security;
revoke all on public.export_log from public, anon, authenticated;
grant select on public.export_log to authenticated;
drop policy if exists export_log_admin_read on public.export_log;
create policy export_log_admin_read on public.export_log for select to authenticated using ((select public.is_admin()));

create or replace function public.log_export(p_tool text, p_what text, p_rows integer default null, p_detail text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into export_log (user_id, user_name, user_email, tool, what, row_count, detail)
  select auth.uid(), p.full_name, p.email, left(coalesce(nullif(trim(p_tool), ''), '?'), 40), left(coalesce(nullif(trim(p_what), ''), '?'), 120),
         p_rows, left(nullif(trim(p_detail), ''), 300)
    from (select 1) one left join profiles p on p.id = auth.uid();
end $$;
revoke execute on function public.log_export(text, text, integer, text) from public, anon;
grant execute on function public.log_export(text, text, integer, text) to authenticated;
notify pgrst, 'reload schema';

-- ============================================================
-- LOGIN HISTORY (Dec 2026, Rob)
-- One row per sign in, written by the database itself when Supabase opens a session (trigger on
-- auth.sessions), so the site can't skip or fake it. When a session closes, its last activity and end
-- time are kept. Admins read it through login_history() (Guest Tracker, Account, Login history).
-- A failure here never blocks a sign in. Failed password attempts are not included (Supabase only
-- keeps those in its own logs).
-- Safe to run more than once.
-- ============================================================
create table if not exists public.login_log (
  session_id uuid primary key,
  user_id uuid,
  user_name text,
  user_email text,
  at timestamptz not null default now(),
  last_active timestamptz,
  ended_at timestamptz,
  ip text,
  user_agent text
);
create index if not exists login_log_at_idx on public.login_log (at desc);
alter table public.login_log enable row level security;
revoke all on public.login_log from public, anon, authenticated;

create or replace function public.log_login() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    if tg_op = 'INSERT' then
      insert into login_log (session_id, user_id, user_name, user_email, at, ip, user_agent)
      select new.id, new.user_id, p.full_name, p.email, coalesce(new.created_at, now()), host(new.ip), left(new.user_agent, 400)
        from (select 1) one left join profiles p on p.id = new.user_id
      on conflict (session_id) do nothing;
    else
      update login_log set ended_at = now(), last_active = coalesce(old.refreshed_at at time zone 'utc', at) where session_id = old.id;
    end if;
  exception when others then raise warning 'login_log: %', sqlerrm;  -- never block a sign in or sign out
  end;
  return null;
end $$;
revoke execute on function public.log_login() from public, anon, authenticated;
drop trigger if exists login_log_open on auth.sessions;
create trigger login_log_open after insert on auth.sessions for each row execute function public.log_login();
drop trigger if exists login_log_close on auth.sessions;
create trigger login_log_close after delete on auth.sessions for each row execute function public.log_login();

-- logins still on file when this was first run
insert into public.login_log (session_id, user_id, user_name, user_email, at, ip, user_agent)
select s.id, s.user_id, p.full_name, p.email, s.created_at, host(s.ip), left(s.user_agent, 400)
  from auth.sessions s left join public.profiles p on p.id = s.user_id
on conflict (session_id) do nothing;

create or replace function public.login_history(p_limit integer default 200)
returns table (at timestamptz, user_name text, user_email text, last_active timestamptz, ended_at timestamptz, ip text, user_agent text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Admins only'; end if;
  return query
  select l.at, coalesce(p.full_name, l.user_name), coalesce(p.email, l.user_email),
         case when l.ended_at is null then coalesce(s.refreshed_at at time zone 'utc', l.at) else l.last_active end,
         l.ended_at, l.ip, l.user_agent
    from login_log l
    left join profiles p on p.id = l.user_id
    left join auth.sessions s on s.id = l.session_id
   order by l.at desc limit least(greatest(coalesce(p_limit, 200), 1), 1000);
end $$;
revoke execute on function public.login_history(integer) from public, anon;
grant execute on function public.login_history(integer) to authenticated;
notify pgrst, 'reload schema';

-- ============================================================
-- SALES DASHBOARD: LIGHTER CLEANUP AND DROP-OFF CHECK (Dec 2026, Rob)
-- On Dec 21 both ran past the 8 second limit right after an import, so older lists stayed stored and
-- the drop-off check didn't run. The cleanup now removes 2000 rows of one old list per call and no
-- longer counts what is left (returns 1 while there is more, 0 when done). The drop-off check first
-- refreshes the table's statistics, which are out of date right after an import and led Postgres to a
-- slow plan. Same rules as before: the last 3 finished lists are kept.
-- Safe to run more than once.
-- ============================================================
create or replace function public.dashboard_prune_old_records()
returns integer language plpgsql security definer set search_path = public as $$
declare keep uuid[]; old uuid;
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Admins only'; end if;
  select array_agg(id) into keep from (
    select i.id from dashboard_imports i where i.completed_at is not null and i.undone_at is null
     order by i.completed_at desc limit 3) k;
  if keep is null then return 0; end if;
  -- older imports, plus abandoned unfinished ones (an import still running is left alone)
  select i.id into old from dashboard_imports i
   where i.id <> all(keep) and (i.completed_at is not null or i.created_at < now() - interval '1 hour')
     and exists (select 1 from dashboard_records r where r.import_id = i.id)
   order by i.created_at limit 1;
  if old is null then return 0; end if;
  delete from dashboard_records where id in (
    select r.id from dashboard_records r where r.import_id = old order by r.id limit 2000);
  return 1;
end $$;
revoke execute on function public.dashboard_prune_old_records() from public, anon;
grant execute on function public.dashboard_prune_old_records() to authenticated;

create or replace function public.dashboard_refresh_stats()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(public.is_admin(), false) then raise exception 'Admins only'; end if;
  analyze dashboard_records (id, import_id, em);
end $$;
revoke execute on function public.dashboard_refresh_stats() from public, anon;
grant execute on function public.dashboard_refresh_stats() to authenticated;
notify pgrst, 'reload schema';

-- =====================================================================
-- PIPELINE MEISTER GUESTS (Dec 2026, Rob)
-- Level 3 guests who are only on a Meister's guest list, so the Pipeline's Level 3 stage
-- holds everyone who reached Level 3. The Level 3 import matches them to the guest list and
-- never adds them to Guest Tracker, so the Pipeline used to miss them.
-- Left out: guests linked to a profile, and guests the Pipeline already shows as an
-- inquiry, a Level 3 entry or a Level 3 referral (merged, same email, or same name + ZIP).
-- Everyone signed in gets name, ZIP, VIP, GIH levels, Level 3 date and invite sent.
-- The guest, Meister, dealership and status come back only for Concierge CRM users.
-- Safe to run twice.
-- =====================================================================
create or replace function public.pipeline_meister_guests()
returns table (guest_name text, zip text, vip boolean, levels smallint[], l3_on date, invite_sent boolean,
               guest_id uuid, guest_status text, meister_id uuid, meister_name text, dealership text)
language plpgsql security definer stable set search_path = public as $$
declare cur uuid; crm boolean;
begin
  if auth.uid() is null then return; end if;
  crm := coalesce(public.has_crm_access(), false);
  select i.id into cur from dashboard_imports i
   where i.completed_at is not null and i.undone_at is null
   order by i.completed_at desc limit 1;
  return query
  with shown as materialized (
    select q.id, lower(trim(q.email)) as em, public.norm_person_name(q.name) as nm, public.zip5(q.zip) as z
      from inquiries q
     where q.applicant_id is not null or q.status = 'Moved'
        or q.source is distinct from 'referral' or 3 = any(coalesce(q.gih_levels, '{}'))
  ), gs as materialized (
    select g.*, m.name as m_name, m.dealership as m_deal, lower(trim(g.email)) as em,
           public.norm_person_name(g.guest_name) as nm, public.zip5(g.zip) as z
      from guests g join meisters m on m.id = g.meister_id
     where m.deleted_at is null and g.gih_level3 and g.applicant_id is null
  ), only_guest as (
    select gs.* from gs
     where not exists (select 1 from shown s where s.id = gs.inquiry_id)
       and not exists (select 1 from shown s where gs.em <> '' and s.em = gs.em)
       and not exists (select 1 from shown s where length(gs.nm) > 2 and s.nm = gs.nm and s.z = gs.z)
       -- the same person on another Meister's list is already on a profile
       and not exists (select 1 from guests o where o.applicant_id is not null and gs.em <> '' and lower(trim(o.email)) = gs.em)
  ), one as ( -- on two lists: once
    select distinct on (coalesce(nullif(o.em, ''), o.nm || '|' || coalesce(o.z, o.id::text))) o.*
      from only_guest o
     order by coalesce(nullif(o.em, ''), o.nm || '|' || coalesce(o.z, o.id::text)), (o.invite_sent_at is null), o.created_at
  )
  select o.guest_name, o.zip, coalesce(o.vip, false),
         array(select distinct x from unnest(coalesce(b.lv, '{}'::smallint[]) || 3::smallint) x order by x),
         coalesce(b.d3, o.gih3_added_at::date, o.created_at::date),
         o.invite_sent_at is not null,
         case when crm then o.id end, case when crm then o.guest_status end,
         case when crm then o.meister_id end, case when crm then o.m_name end, case when crm then o.m_deal end
    from one o
    left join lateral (
      select array_agg(distinct r.l) filter (where r.l is not null) as lv,
             min(left(r.ts, 10)) filter (where r.l = 3 and r.ts ~ '^\d{4}-\d{2}-\d{2}')::date as d3
        from (select d.rec->>'ts' as ts,
                     (case when t.t ~* '(ready\s*to\s*buy|concierge|level\s*3|\ml3\M|LWLX60002051)' then 3
                           when t.t ~* '(gr\s*account|gr\s*profile|LWLX60002058)' then 2
                           when t.t ~* '(handraiser|LWLX60001680)' then 1 end)::smallint as l
                from dashboard_records d
                cross join lateral (select coalesce(d.rec->>'camp', '') || ' ' || coalesce(d.rec->>'cc', '') as t) t
               where d.import_id = cur and d.em = o.em and o.em <> '') r
    ) b on true;
end $$;
revoke execute on function public.pipeline_meister_guests() from public, anon;
grant execute on function public.pipeline_meister_guests() to authenticated;

-- Which profiles are linked to a Meister guest, for people without CRM access, so their Pipeline
-- counts Level 3 and Dealer nominated the same way. No names, Meister or dealership.
create or replace function public.pipeline_applicant_guests()
returns table (applicant_id uuid, vip boolean, gih_level3 boolean)
language sql security definer stable set search_path = public as $$
  select g.applicant_id, bool_or(coalesce(g.vip, false)), bool_or(coalesce(g.gih_level3, false))
    from guests g join meisters m on m.id = g.meister_id
   where auth.uid() is not null and m.deleted_at is null and g.applicant_id is not null
   group by g.applicant_id;
$$;
revoke execute on function public.pipeline_applicant_guests() from public, anon;
grant execute on function public.pipeline_applicant_guests() to authenticated;
notify pgrst, 'reload schema';
