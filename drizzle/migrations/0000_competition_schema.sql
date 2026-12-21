-- ===== Types =====
create type public.app_role as enum ('admin');
create type public.competitor_category as enum (
  'masters_men','masters_women','u30_men','u30_women',
  'u40_men','u40_women','seniors_men','seniors_women'
);
create type public.result_type as enum ('top','zone');

-- ===== Roles =====
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  )
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users read their own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

-- ===== Operator account state =====
create table public.admin_account (
  id boolean primary key default true check (id),
  user_id uuid not null,
  must_change_password boolean not null default true,
  email text
);
grant select on public.admin_account to authenticated;
grant all on public.admin_account to service_role;
alter table public.admin_account enable row level security;
create policy "Operator reads account state" on public.admin_account
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.is_operator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role(auth.uid(), 'admin')
    and not exists (select 1 from public.admin_account where must_change_password)
$$;
revoke execute on function public.is_operator() from public, anon;
grant execute on function public.is_operator() to authenticated, service_role;

-- ===== Routes =====
create table public.routes (
  route_number integer primary key,
  grade text not null,
  color text not null,
  top_points integer not null,
  zone_points integer not null
);
grant select on public.routes to authenticated;
grant all on public.routes to service_role;
alter table public.routes enable row level security;
create policy "Signed-in users read routes" on public.routes
  for select to authenticated using (true);

insert into public.routes (route_number, grade, color, top_points, zone_points) values
  (1,'6a+','ירוק',8,5),
  (2,'7b','שחור',30,20),
  (3,'6c+','צהוב',18,13),
  (4,'6b+','לבן',12,9),
  (5,'7a+','אדום',26,18),
  (6,'7b+','שחור',35,24),
  (7,'6c','צהוב',15,11),
  (8,'8b','שחור',77,52),
  (9,'6c+','כתום',18,13),
  (10,'6a','צהוב',6,4),
  (11,'6a','שחור',6,4),
  (12,'6b','ירוק',10,7),
  (13,'6b+','כחול',12,9),
  (14,'7a','אדום',22,15),
  (15,'7b','צהוב',30,20),
  (16,'8a','שחור',58,38),
  (17,'8a+','כחול',67,44),
  (18,'6c','ירוק',15,11),
  (19,'8c','אדום',100,68),
  (20,'7a','כתום',22,15),
  (21,'5c','צהוב',4,2),
  (22,'6b+','לבן',12,9),
  (23,'6c','צהוב',15,11),
  (24,'7c','שחור',42,28),
  (25,'7a+','צהוב',26,18),
  (26,'7c+','אדום',50,32),
  (27,'7b','כחול',30,20),
  (28,'6b','אפור',10,7);

-- ===== Competitors =====
create table public.competitors (
  id uuid primary key,
  first_name text not null,
  last_name text not null,
  category public.competitor_category not null,
  id_last4 text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index competitors_category_idx on public.competitors (category);
grant select on public.competitors to authenticated;
grant all on public.competitors to service_role;
alter table public.competitors enable row level security;
create policy "Competitor reads own row, operator reads all" on public.competitors
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_operator()));

create table public.competitor_identities (
  competitor_id uuid primary key references public.competitors(id) on delete cascade,
  national_id text not null unique
);
grant all on public.competitor_identities to service_role;
alter table public.competitor_identities enable row level security;

-- ===== Competition settings =====
create table public.competition_settings (
  id boolean primary key default true check (id),
  opens_at timestamptz,
  closes_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.competition_settings (id) values (true);
grant select, update on public.competition_settings to authenticated;
grant all on public.competition_settings to service_role;
alter table public.competition_settings enable row level security;
create policy "Signed-in users read settings" on public.competition_settings
  for select to authenticated using (true);
create policy "Operator updates settings" on public.competition_settings
  for update to authenticated
  using ((select public.is_operator()))
  with check ((select public.is_operator()));

create or replace function public.is_competition_open()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.competition_settings
    where opens_at is not null
      and now() >= opens_at
      and (closes_at is null or now() < closes_at)
  )
$$;
revoke execute on function public.is_competition_open() from public, anon;
grant execute on function public.is_competition_open() to authenticated, service_role;

-- ===== Results =====
create table public.results (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.competitors(id) on delete cascade,
  route_number integer not null references public.routes(route_number),
  result_type public.result_type not null,
  attempts integer not null default 1 check (attempts >= 1 and attempts <= 999),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (competitor_id, route_number)
);
create index results_route_number_idx on public.results (route_number);
grant select, insert, update, delete on public.results to authenticated;
grant all on public.results to service_role;
alter table public.results enable row level security;

create policy "Read own results or operator" on public.results
  for select to authenticated
  using (competitor_id = (select auth.uid()) or (select public.is_operator()));
create policy "Insert own results while open or operator" on public.results
  for insert to authenticated
  with check (
    (competitor_id = (select auth.uid()) and (select public.is_competition_open()))
    or (select public.is_operator())
  );
create policy "Update own results while open or operator" on public.results
  for update to authenticated
  using (
    (competitor_id = (select auth.uid()) and (select public.is_competition_open()))
    or (select public.is_operator())
  )
  with check (
    (competitor_id = (select auth.uid()) and (select public.is_competition_open()))
    or (select public.is_operator())
  );
create policy "Delete own results while open or operator" on public.results
  for delete to authenticated
  using (
    (competitor_id = (select auth.uid()) and (select public.is_competition_open()))
    or (select public.is_operator())
  );

-- ===== updated_at =====
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger competitors_touch before update on public.competitors
  for each row execute function public.touch_updated_at();
create trigger results_touch before update on public.results
  for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.competition_settings
  for each row execute function public.touch_updated_at();

-- ===== Login attempts (server only) =====
create table public.login_attempts (
  id bigint generated always as identity primary key,
  kind text not null,
  key text not null,
  created_at timestamptz not null default now()
);
create index login_attempts_lookup_idx on public.login_attempts (kind, key, created_at);
create index login_attempts_created_idx on public.login_attempts (created_at);
grant all on public.login_attempts to service_role;
alter table public.login_attempts enable row level security;

-- ===== Change log =====
create table public.audit_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_type text not null,
  actor_competitor_id uuid,
  actor_label text not null,
  action text not null,
  entity text not null,
  competitor_id uuid,
  competitor_label text,
  route_number integer,
  old_value jsonb,
  new_value jsonb
);
create index audit_log_competitor_idx on public.audit_log (competitor_id, created_at desc);
create index audit_log_created_idx on public.audit_log (created_at desc);
grant select on public.audit_log to authenticated;
grant select on public.audit_log to service_role;
alter table public.audit_log enable row level security;
create policy "Operator reads change log" on public.audit_log
  for select to authenticated using ((select public.is_operator()));

create or replace function public.audit_log_immutable()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'The change log cannot be edited or deleted';
end;
$$;
create trigger audit_log_no_change before update or delete on public.audit_log
  for each row execute function public.audit_log_immutable();

create or replace function public.audit_row()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_actor_type text := nullif(current_setting('app.actor_type', true), '');
  v_actor_id uuid := nullif(current_setting('app.actor_id', true), '')::uuid;
  v_actor_label text;
  v_action text;
  v_comp_id uuid;
  v_comp_label text;
  v_route integer;
  v_old jsonb;
  v_new jsonb;
  v_row record;
begin
  if v_actor_type is null then
    if v_uid is null then
      v_actor_type := 'system';
    elsif public.has_role(v_uid, 'admin') then
      v_actor_type := 'admin';
    else
      v_actor_type := 'competitor';
      v_actor_id := v_uid;
    end if;
  end if;

  if tg_op = 'INSERT' then
    v_action := 'create'; v_new := to_jsonb(new); v_row := new;
  elsif tg_op = 'UPDATE' then
    v_action := 'update'; v_old := to_jsonb(old); v_new := to_jsonb(new); v_row := new;
  else
    v_action := 'delete'; v_old := to_jsonb(old); v_row := old;
  end if;

  if tg_table_name = 'competitors' then
    v_comp_id := v_row.id;
    v_comp_label := v_row.first_name || ' ' || v_row.last_name || ' (••••' || v_row.id_last4 || ')';
  else
    v_comp_id := v_row.competitor_id;
    v_route := v_row.route_number;
    select c.first_name || ' ' || c.last_name || ' (••••' || c.id_last4 || ')'
      into v_comp_label from public.competitors c where c.id = v_comp_id;
  end if;

  if v_actor_type = 'admin' then
    v_actor_label := 'admin';
  elsif v_actor_type = 'competitor' then
    if v_actor_id = v_comp_id and v_comp_label is not null then
      v_actor_label := v_comp_label;
    else
      select c.first_name || ' ' || c.last_name || ' (••••' || c.id_last4 || ')'
        into v_actor_label from public.competitors c where c.id = v_actor_id;
      v_actor_label := coalesce(v_actor_label, 'מתחרה');
    end if;
  else
    v_actor_label := 'מערכת';
  end if;

  insert into public.audit_log
    (actor_type, actor_competitor_id, actor_label, action, entity,
     competitor_id, competitor_label, route_number, old_value, new_value)
  values
    (v_actor_type, v_actor_id, v_actor_label, v_action,
     case when tg_table_name = 'competitors' then 'competitor' else 'result' end,
     v_comp_id, v_comp_label, v_route, v_old, v_new);

  return null;
end;
$$;
revoke execute on function public.audit_row() from public, anon, authenticated;

create trigger competitors_audit after insert or update or delete on public.competitors
  for each row execute function public.audit_row();
create trigger results_audit after insert or update or delete on public.results
  for each row execute function public.audit_row();

-- ===== Server-only helpers (service role) =====
create or replace function public.srv_create_competitor(
  _id uuid, _first_name text, _last_name text,
  _category public.competitor_category, _national_id text,
  _actor_type text, _actor_id uuid
) returns void
language plpgsql
set search_path = public
as $$
begin
  perform set_config('app.actor_type', _actor_type, true);
  perform set_config('app.actor_id', coalesce(_actor_id::text, ''), true);
  insert into public.competitors (id, first_name, last_name, category, id_last4)
    values (_id, _first_name, _last_name, _category, right(_national_id, 4));
  insert into public.competitor_identities (competitor_id, national_id)
    values (_id, _national_id);
end;
$$;

create or replace function public.srv_update_competitor(
  _id uuid, _first_name text, _last_name text,
  _category public.competitor_category, _national_id text
) returns void
language plpgsql
set search_path = public
as $$
begin
  perform set_config('app.actor_type', 'admin', true);
  perform set_config('app.actor_id', '', true);
  update public.competitor_identities set national_id = _national_id
    where competitor_id = _id and national_id <> _national_id;
  update public.competitors
    set first_name = _first_name, last_name = _last_name,
        category = _category, id_last4 = right(_national_id, 4)
    where id = _id;
end;
$$;

create or replace function public.srv_delete_competitor(_id uuid) returns void
language plpgsql
set search_path = public
as $$
begin
  perform set_config('app.actor_type', 'admin', true);
  perform set_config('app.actor_id', '', true);
  delete from public.results where competitor_id = _id;
  delete from public.competitors where id = _id;
end;
$$;

-- Competitor login limit: records an attempt and says whether it is within the limit.
create or replace function public.srv_rate_limit(
  _kind text, _key text, _max integer, _window_seconds integer
) returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_count integer;
begin
  delete from public.login_attempts where created_at < now() - interval '1 day';
  insert into public.login_attempts (kind, key) values (_kind, _key);
  select count(*) into v_count from public.login_attempts
    where kind = _kind and key = _key
      and created_at > now() - make_interval(secs => _window_seconds);
  return v_count <= _max;
end;
$$;

-- Operator lockout: returns seconds left in the lock, 0 when login may be tried.
create or replace function public.srv_admin_lock_seconds(_key text) returns integer
language plpgsql
set search_path = public
as $$
declare
  v_count integer;
  v_last timestamptz;
begin
  delete from public.login_attempts
    where kind = 'admin_fail' and key = _key and created_at < now() - interval '15 minutes';
  select count(*), max(created_at) into v_count, v_last
    from public.login_attempts where kind = 'admin_fail' and key = _key;
  if v_count >= 5 then
    if v_last > now() - interval '5 minutes' then
      return greatest(1, ceil(extract(epoch from (v_last + interval '5 minutes' - now())))::integer);
    end if;
    delete from public.login_attempts where kind = 'admin_fail' and key = _key;
  end if;
  return 0;
end;
$$;

create or replace function public.srv_admin_login_failed(_key text) returns void
language sql
set search_path = public
as $$
  insert into public.login_attempts (kind, key) values ('admin_fail', _key);
$$;

create or replace function public.srv_admin_login_ok(_key text) returns void
language sql
set search_path = public
as $$
  delete from public.login_attempts where kind = 'admin_fail' and key = _key;
$$;

revoke execute on function public.srv_create_competitor(uuid, text, text, public.competitor_category, text, text, uuid) from public, anon, authenticated;
revoke execute on function public.srv_update_competitor(uuid, text, text, public.competitor_category, text) from public, anon, authenticated;
revoke execute on function public.srv_delete_competitor(uuid) from public, anon, authenticated;
revoke execute on function public.srv_rate_limit(text, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.srv_admin_lock_seconds(text) from public, anon, authenticated;
revoke execute on function public.srv_admin_login_failed(text) from public, anon, authenticated;
revoke execute on function public.srv_admin_login_ok(text) from public, anon, authenticated;
grant execute on function public.srv_create_competitor(uuid, text, text, public.competitor_category, text, text, uuid) to service_role;
grant execute on function public.srv_update_competitor(uuid, text, text, public.competitor_category, text) to service_role;
grant execute on function public.srv_delete_competitor(uuid) to service_role;
grant execute on function public.srv_rate_limit(text, text, integer, integer) to service_role;
grant execute on function public.srv_admin_lock_seconds(text) to service_role;
grant execute on function public.srv_admin_login_failed(text) to service_role;
grant execute on function public.srv_admin_login_ok(text) to service_role;

-- ===== Live updates =====
alter publication supabase_realtime add table public.results;
alter publication supabase_realtime add table public.competitors;