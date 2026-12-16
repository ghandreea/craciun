-- Un strop de magie: schema, privacy rules and server-side operations.
--
-- Design notes
-- * Every protected operation runs either under Row Level Security or inside a
--   SECURITY DEFINER function that checks auth.uid(), family membership and
--   ownership itself. Clients (web today, SwiftUI later) use the same API.
-- * Reservations and Secret Santa assignments have no client-readable policies
--   beyond "your own row", so nobody (organizers included) can read them in bulk.
-- * Invitation tokens are returned once and stored only as SHA-256 hashes; the
--   hash column is not granted to API roles.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.touch_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.version := old.version + 1;
  end if;
  return new;
end $$;

-- Verified email of the caller, or null when the address is not confirmed.
create or replace function public.current_verified_email() returns text
language sql stable security definer set search_path = '' as $$
  select lower(u.email::text)
  from auth.users u
  where u.id = auth.uid() and u.email_confirmed_at is not null
$$;
revoke all on function public.current_verified_email() from public, anon;
grant execute on function public.current_verified_email() to authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

-- Removal batches let the organizer undo "remove test profiles" safely.
create table public.family_removals (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  removed_by uuid not null references auth.users (id),
  removed_user_ids uuid[] not null,
  created_at timestamptz not null default now(),
  undone_at timestamptz
);

create table public.memberships (
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('organizer', 'member')),
  joined_at timestamptz not null default now(),
  removed_at timestamptz,
  removal_id uuid references public.family_removals (id),
  primary key (family_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id) where removed_at is null;

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  email extensions.citext not null check (position('@' in email) > 1),
  token_hash text not null unique,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '72 hours',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id),
  revoked_at timestamptz
);
create index invitations_email_idx on public.invitations (email) where accepted_at is null and revoked_at is null;

create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 300),
  url text check (url is null or (url ~* '^https?://' and char_length(url) <= 2048)),
  image_url text check (image_url is null or (image_url ~* '^https?://' and char_length(image_url) <= 2048)),
  image_path text check (image_path is null or char_length(image_path) <= 300),
  retailer text check (retailer is null or char_length(retailer) <= 120),
  price numeric(12, 2) check (price is null or price >= 0),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  note text check (note is null or char_length(note) <= 500),
  variant text check (variant is null or char_length(variant) <= 200),
  archived_at timestamptz,
  removal_id uuid references public.family_removals (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);
create index gifts_family_idx on public.gifts (family_id, owner_id);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  gift_id uuid not null references public.gifts (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  buyer_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'reserved' check (status in ('reserved', 'purchased', 'cancelled')),
  occasion text not null default 'craciun' check (occasion in ('craciun', 'zi_de_nastere', 'alta')),
  occasion_label text check (occasion_label is null or char_length(occasion_label) <= 80),
  removal_id uuid references public.family_removals (id),
  status_before_removal text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);
-- One active reservation per gift: this is what stops two people reserving at once.
create unique index reservations_one_active_per_gift on public.reservations (gift_id) where status <> 'cancelled';
create index reservations_buyer_idx on public.reservations (buyer_id);

create table public.santa_exchanges (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  event_date date not null,
  budget numeric(12, 2) check (budget is null or budget >= 0),
  currency text not null default 'RON' check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'draft' check (status in ('draft', 'drawn', 'cancelled')),
  created_by uuid not null references auth.users (id),
  drawn_at timestamptz,
  removal_id uuid references public.family_removals (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1
);

create table public.santa_participants (
  exchange_id uuid not null references public.santa_exchanges (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (exchange_id, user_id)
);

create table public.santa_assignments (
  exchange_id uuid not null references public.santa_exchanges (id) on delete cascade,
  giver_id uuid not null references auth.users (id) on delete cascade,
  receiver_id uuid not null references auth.users (id) on delete cascade,
  revealed_at timestamptz,
  primary key (exchange_id, giver_id),
  unique (exchange_id, receiver_id),
  check (giver_id <> receiver_id)
);

create trigger profiles_touch before insert or update on public.profiles for each row execute function public.touch_row();
create trigger families_touch before insert or update on public.families for each row execute function public.touch_row();
create trigger gifts_touch before insert or update on public.gifts for each row execute function public.touch_row();
create trigger reservations_touch before insert or update on public.reservations for each row execute function public.touch_row();
create trigger santa_touch before insert or update on public.santa_exchanges for each row execute function public.touch_row();

-- ---------------------------------------------------------------------------
-- Membership helpers (SECURITY DEFINER so policies don't recurse)
-- ---------------------------------------------------------------------------

create or replace function public.is_member(fid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.family_id = fid and m.user_id = auth.uid() and m.removed_at is null
  )
$$;

create or replace function public.is_organizer(fid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.family_id = fid and m.user_id = auth.uid() and m.removed_at is null and m.role = 'organizer'
  )
$$;

create or replace function public.shares_family_with(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships a
    join public.memberships b on b.family_id = a.family_id
    where a.user_id = auth.uid() and a.removed_at is null
      and b.user_id = other and b.removed_at is null
  )
$$;

create or replace function public.is_member_user(fid uuid, uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.family_id = fid and m.user_id = uid and m.removed_at is null)
$$;
revoke all on function public.is_member_user(uuid, uuid) from public, anon, authenticated;

revoke all on function public.is_member(uuid), public.is_organizer(uuid), public.shares_family_with(uuid) from public, anon;
grant execute on function public.is_member(uuid), public.is_organizer(uuid), public.shares_family_with(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.families enable row level security;
alter table public.family_removals enable row level security;
alter table public.memberships enable row level security;
alter table public.invitations enable row level security;
alter table public.gifts enable row level security;
alter table public.reservations enable row level security;
alter table public.santa_exchanges enable row level security;
alter table public.santa_participants enable row level security;
alter table public.santa_assignments enable row level security;

-- Start from nothing and grant only what the API needs.
revoke all on all tables in schema public from anon, authenticated;

-- profiles: you manage your own; you can read people you share a family with.
grant select on public.profiles to authenticated;
grant insert (id, display_name), update (display_name) on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_family_with(id));
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- families: members read; organizer renames. Creation goes through create_family().
grant select on public.families to authenticated;
grant update (name) on public.families to authenticated;
create policy families_select on public.families for select to authenticated using (public.is_member(id));
create policy families_update on public.families for update to authenticated
  using (public.is_organizer(id)) with check (public.is_organizer(id));

-- memberships: members see the active member list of their families.
grant select on public.memberships to authenticated;
create policy memberships_select on public.memberships for select to authenticated
  using (public.is_member(family_id) and (removed_at is null or public.is_organizer(family_id)));

-- removal batches: organizer only, read-only (writes go through functions).
grant select on public.family_removals to authenticated;
create policy removals_select on public.family_removals for select to authenticated using (public.is_organizer(family_id));

-- invitations: organizer reads the family's invitations; the token hash is never granted.
grant select (id, family_id, email, created_by, created_at, expires_at, accepted_at, accepted_by, revoked_at)
  on public.invitations to authenticated;
create policy invitations_select on public.invitations for select to authenticated
  using (public.is_organizer(family_id));

-- gifts: owners manage their own; members read non-archived gifts of active members.
grant select on public.gifts to authenticated;
grant insert (family_id, owner_id, title, url, image_url, image_path, retailer, price, currency, note, variant)
  on public.gifts to authenticated;
grant update (title, url, image_url, image_path, retailer, price, currency, note, variant, archived_at)
  on public.gifts to authenticated;
create policy gifts_select_own on public.gifts for select to authenticated
  using (owner_id = auth.uid() and public.is_member(family_id));
create policy gifts_select_family on public.gifts for select to authenticated
  using (
    archived_at is null and removal_id is null and public.is_member(family_id)
    and exists (select 1 from public.memberships m where m.family_id = gifts.family_id and m.user_id = gifts.owner_id and m.removed_at is null)
  );
create policy gifts_insert on public.gifts for insert to authenticated
  with check (owner_id = auth.uid() and public.is_member(family_id));
create policy gifts_update on public.gifts for update to authenticated
  using (owner_id = auth.uid() and public.is_member(family_id))
  with check (owner_id = auth.uid() and public.is_member(family_id));

-- reservations: only the buyer can ever read a reservation row. No organizer bypass.
grant select on public.reservations to authenticated;
create policy reservations_select_own on public.reservations for select to authenticated
  using (buyer_id = auth.uid());

-- Secret Santa: exchange metadata and participant list are visible to family members;
-- assignments are never readable directly (see my_santa_recipient()).
grant select on public.santa_exchanges, public.santa_participants to authenticated;
create policy santa_select on public.santa_exchanges for select to authenticated using (public.is_member(family_id));
create policy santa_participants_select on public.santa_participants for select to authenticated
  using (exists (select 1 from public.santa_exchanges e where e.id = exchange_id and public.is_member(e.family_id)));

-- ---------------------------------------------------------------------------
-- Onboarding
-- ---------------------------------------------------------------------------

create or replace function public.save_profile(p_display_name text)
returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare r public.profiles;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if char_length(btrim(coalesce(p_display_name, ''))) not between 1 and 60 then
    raise exception 'invalid_name' using errcode = '22023';
  end if;
  insert into public.profiles (id, display_name) values (auth.uid(), btrim(p_display_name))
  on conflict (id) do update set display_name = excluded.display_name
  returning * into r;
  return r;
end $$;

create or replace function public.create_family(p_name text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare fid uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'profile_required' using errcode = 'P0001';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 80 then
    raise exception 'invalid_name' using errcode = '22023';
  end if;
  insert into public.families (name, created_by) values (btrim(p_name), auth.uid()) returning id into fid;
  insert into public.memberships (family_id, user_id, role) values (fid, auth.uid(), 'organizer');
  return fid;
end $$;

-- ---------------------------------------------------------------------------
-- Invitations
-- ---------------------------------------------------------------------------

create or replace function public.hash_token(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex')
$$;
revoke all on function public.hash_token(text) from public, anon, authenticated;

-- Returns the raw token exactly once. Only its hash is stored.
create or replace function public.create_invitation(p_family_id uuid, p_email text)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_token text;
  v_id uuid;
  v_exp timestamptz;
begin
  if not public.is_organizer(p_family_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 254 then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.memberships m join auth.users u on u.id = m.user_id
    where m.family_id = p_family_id and m.removed_at is null and lower(u.email::text) = v_email
  ) then
    raise exception 'already_member' using errcode = 'P0001';
  end if;
  -- One live invitation per address: revoke older ones.
  update public.invitations i set revoked_at = now()
  where i.family_id = p_family_id and i.email = v_email and i.accepted_at is null and i.revoked_at is null;

  v_token := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_');
  insert into public.invitations (family_id, email, token_hash, created_by)
  values (p_family_id, v_email, public.hash_token(v_token), auth.uid())
  returning id, invitations.expires_at into v_id, v_exp;
  return query select v_id, v_token, v_exp;
end $$;

create or replace function public.revoke_invitation(p_invitation_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare fid uuid;
begin
  select family_id into fid from public.invitations where id = p_invitation_id;
  if fid is null or not public.is_organizer(fid) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.invitations set revoked_at = now()
  where id = p_invitation_id and accepted_at is null and revoked_at is null;
end $$;

-- What someone holding a link may learn before signing in: family name, inviter name,
-- the address it is meant for (masked) and whether it can still be used.
create or replace function public.invitation_preview(p_token text)
returns table (family_name text, invited_by text, email_hint text, state text)
language plpgsql stable security definer set search_path = '' as $$
declare i public.invitations;
begin
  select * into i from public.invitations where token_hash = public.hash_token(coalesce(p_token, ''));
  if i.id is null then
    return query select null::text, null::text, null::text, 'invalid'::text; return;
  end if;
  return query
  select f.name, p.display_name,
    regexp_replace(i.email::text, '^(.).*(@.*)$', '\1•••\2'),
    case
      when i.revoked_at is not null then 'revoked'
      when i.accepted_at is not null then 'accepted'
      when i.expires_at < now() then 'expired'
      else 'pending'
    end
  from public.families f left join public.profiles p on p.id = i.created_by
  where f.id = i.family_id;
end $$;

create or replace function public.accept_invitation_row(i public.invitations)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_email text := public.current_verified_email();
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if v_email is null then raise exception 'email_not_verified' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'profile_required' using errcode = 'P0001';
  end if;
  if i.id is null then raise exception 'invitation_invalid' using errcode = 'P0001'; end if;
  if lower(i.email::text) <> v_email then raise exception 'invitation_wrong_email' using errcode = '42501'; end if;

  -- Accepting twice (double click, second device) is a no-op, not an error.
  if i.accepted_at is not null then
    if i.accepted_by = auth.uid() and public.is_member(i.family_id) then return i.family_id; end if;
    raise exception 'invitation_used' using errcode = 'P0001';
  end if;
  if i.revoked_at is not null then raise exception 'invitation_revoked' using errcode = 'P0001'; end if;
  if i.expires_at < now() then raise exception 'invitation_expired' using errcode = 'P0001'; end if;

  insert into public.memberships (family_id, user_id, role)
  values (i.family_id, auth.uid(), 'member')
  on conflict (family_id, user_id) do update
    set removed_at = null, removal_id = null, joined_at = now()
    where public.memberships.removed_at is not null;

  update public.invitations set accepted_at = now(), accepted_by = auth.uid() where id = i.id;
  return i.family_id;
end $$;
revoke all on function public.accept_invitation_row(public.invitations) from public, anon, authenticated;

create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.invitations;
begin
  select * into i from public.invitations where token_hash = public.hash_token(coalesce(p_token, '')) for update;
  return public.accept_invitation_row(i);
end $$;

create or replace function public.accept_invitation_by_id(p_invitation_id uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.invitations;
begin
  select * into i from public.invitations where id = p_invitation_id for update;
  return public.accept_invitation_row(i);
end $$;

-- Pending invitations addressed to the caller's verified email.
create or replace function public.my_invitations()
returns table (invitation_id uuid, family_id uuid, family_name text, invited_by text, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.family_id, f.name, p.display_name, i.expires_at
  from public.invitations i
  join public.families f on f.id = i.family_id
  left join public.profiles p on p.id = i.created_by
  where i.email = public.current_verified_email()
    and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
    and not exists (select 1 from public.memberships m where m.family_id = i.family_id and m.user_id = auth.uid() and m.removed_at is null)
  order by i.created_at desc
$$;

-- ---------------------------------------------------------------------------
-- Family view
-- ---------------------------------------------------------------------------

create or replace function public.family_members(p_family_id uuid)
returns table (user_id uuid, display_name text, role text, joined_at timestamptz, gift_count bigint, is_me boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_member(p_family_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select m.user_id, p.display_name, m.role, m.joined_at,
    (select count(*) from public.gifts g where g.family_id = m.family_id and g.owner_id = m.user_id and g.archived_at is null and g.removal_id is null),
    m.user_id = auth.uid()
  from public.memberships m
  join public.profiles p on p.id = m.user_id
  where m.family_id = p_family_id and m.removed_at is null
  order by (m.user_id = auth.uid()) desc, p.display_name;
end $$;

-- Gifts of one member with an availability flag computed for the caller.
-- Own gifts never carry reservation information.
create or replace function public.member_gifts(p_family_id uuid, p_owner_id uuid)
returns table (
  id uuid, owner_id uuid, owner_name text, title text, url text, image_url text, image_path text,
  retailer text, price numeric, currency text, note text, variant text, created_at timestamptz,
  updated_at timestamptz, version integer, availability text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_member(p_family_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_owner_id = auth.uid() then raise exception 'use_own_list' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.memberships m where m.family_id = p_family_id and m.user_id = p_owner_id and m.removed_at is null) then
    raise exception 'not_a_member' using errcode = 'P0001';
  end if;
  return query
  select g.id, g.owner_id, p.display_name, g.title, g.url, g.image_url, g.image_path, g.retailer, g.price, g.currency,
    g.note, g.variant, g.created_at, g.updated_at, g.version,
    case
      when r.id is null then 'available'
      when r.buyer_id = auth.uid() and r.status = 'purchased' then 'purchased_by_me'
      when r.buyer_id = auth.uid() then 'reserved_by_me'
      else 'reserved'
    end
  from public.gifts g
  join public.profiles p on p.id = g.owner_id
  left join public.reservations r on r.gift_id = g.id and r.status <> 'cancelled'
  where g.family_id = p_family_id and g.owner_id = p_owner_id and g.archived_at is null and g.removal_id is null
  order by g.created_at desc;
end $$;

-- ---------------------------------------------------------------------------
-- Reservations
-- ---------------------------------------------------------------------------

create or replace function public.reserve_gift(p_gift_id uuid, p_occasion text default 'craciun', p_occasion_label text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare g public.gifts; rid uuid;
begin
  select * into g from public.gifts where id = p_gift_id for update;
  if g.id is null or not public.is_member(g.family_id) or g.archived_at is not null or g.removal_id is not null then
    raise exception 'gift_not_found' using errcode = 'P0001';
  end if;
  if g.owner_id = auth.uid() then raise exception 'own_gift' using errcode = '42501'; end if;
  if p_occasion not in ('craciun', 'zi_de_nastere', 'alta') then raise exception 'invalid_occasion' using errcode = '22023'; end if;
  begin
    insert into public.reservations (gift_id, family_id, buyer_id, occasion, occasion_label)
    values (g.id, g.family_id, auth.uid(), p_occasion, nullif(btrim(coalesce(p_occasion_label, '')), ''))
    returning id into rid;
  exception when unique_violation then
    raise exception 'already_reserved' using errcode = 'P0001';
  end;
  return rid;
end $$;

create or replace function public.set_reservation_status(p_reservation_id uuid, p_status text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_status not in ('reserved', 'purchased', 'cancelled') then raise exception 'invalid_status' using errcode = '22023'; end if;
  update public.reservations set status = p_status
  where id = p_reservation_id and buyer_id = auth.uid() and status <> 'cancelled' and public.is_member(family_id);
  if not found then raise exception 'reservation_not_found' using errcode = 'P0001'; end if;
end $$;

create or replace function public.my_reservations(p_family_id uuid)
returns table (
  reservation_id uuid, status text, occasion text, occasion_label text, reserved_at timestamptz,
  gift_id uuid, owner_id uuid, owner_name text, title text, url text, image_url text, image_path text,
  retailer text, price numeric, currency text, note text, variant text, gift_archived boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_member(p_family_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select r.id, r.status, r.occasion, r.occasion_label, r.created_at,
    g.id, g.owner_id, p.display_name, g.title, g.url, g.image_url, g.image_path, g.retailer, g.price, g.currency,
    g.note, g.variant, g.archived_at is not null
  from public.reservations r
  join public.gifts g on g.id = r.gift_id
  join public.profiles p on p.id = g.owner_id
  where r.buyer_id = auth.uid() and r.family_id = p_family_id and r.status <> 'cancelled'
  order by r.created_at desc;
end $$;

-- ---------------------------------------------------------------------------
-- Secret Santa
-- ---------------------------------------------------------------------------

create or replace function public.create_santa_exchange(
  p_family_id uuid, p_name text, p_event_date date, p_budget numeric, p_currency text, p_participants uuid[]
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare eid uuid; n int;
begin
  if not public.is_organizer(p_family_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 80 then raise exception 'invalid_name' using errcode = '22023'; end if;
  if p_event_date is null then raise exception 'invalid_date' using errcode = '22023'; end if;
  select count(distinct u) into n
  from unnest(p_participants) u
  join public.memberships m on m.user_id = u and m.family_id = p_family_id and m.removed_at is null;
  if n <> coalesce(cardinality(array(select distinct unnest(p_participants))), 0) then
    raise exception 'participant_not_member' using errcode = 'P0001';
  end if;
  if n < 3 then raise exception 'need_three_participants' using errcode = 'P0001'; end if;
  insert into public.santa_exchanges (family_id, name, event_date, budget, currency, created_by)
  values (p_family_id, btrim(p_name), p_event_date, p_budget, coalesce(nullif(upper(p_currency), ''), 'RON'), auth.uid())
  returning id into eid;
  insert into public.santa_participants (exchange_id, user_id) select distinct eid, u from unnest(p_participants) u;
  return eid;
end $$;

-- Draws once. The derangement is a single random cycle, so nobody gets themselves
-- and everyone gives and receives exactly once. Nothing is returned to the caller.
create or replace function public.draw_santa_exchange(p_exchange_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare e public.santa_exchanges; ids uuid[]; n int;
begin
  select * into e from public.santa_exchanges where id = p_exchange_id for update;
  if e.id is null or not public.is_organizer(e.family_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if e.status = 'drawn' then raise exception 'already_drawn' using errcode = 'P0001'; end if;
  if e.status <> 'draft' then raise exception 'exchange_closed' using errcode = 'P0001'; end if;
  select array_agg(p.user_id order by extensions.gen_random_uuid()) into ids
  from public.santa_participants p
  join public.memberships m on m.user_id = p.user_id and m.family_id = e.family_id and m.removed_at is null
  where p.exchange_id = e.id;
  n := coalesce(cardinality(ids), 0);
  if n < 3 then raise exception 'need_three_participants' using errcode = 'P0001'; end if;
  insert into public.santa_assignments (exchange_id, giver_id, receiver_id)
  select e.id, ids[k], ids[(k % n) + 1] from generate_series(1, n) k;
  update public.santa_exchanges set status = 'drawn', drawn_at = now() where id = e.id;
end $$;

create or replace function public.cancel_santa_exchange(p_exchange_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare fid uuid;
begin
  select family_id into fid from public.santa_exchanges where id = p_exchange_id;
  if fid is null or not public.is_organizer(fid) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.santa_exchanges set status = 'cancelled' where id = p_exchange_id and status <> 'cancelled';
end $$;

-- The caller's own recipient, and nobody else's.
create or replace function public.my_santa_recipient(p_exchange_id uuid)
returns table (receiver_id uuid, receiver_name text, revealed_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare e public.santa_exchanges;
begin
  select * into e from public.santa_exchanges where id = p_exchange_id;
  if e.id is null or not public.is_member(e.family_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if e.status <> 'drawn' then raise exception 'not_drawn' using errcode = 'P0001'; end if;
  update public.santa_assignments a set revealed_at = coalesce(a.revealed_at, now())
  where a.exchange_id = e.id and a.giver_id = auth.uid();
  return query
  select a.receiver_id, p.display_name, a.revealed_at
  from public.santa_assignments a join public.profiles p on p.id = a.receiver_id
  where a.exchange_id = e.id and a.giver_id = auth.uid();
end $$;

-- Exchanges list with only the caller's own state.
create or replace function public.santa_exchanges_for(p_family_id uuid)
returns table (
  id uuid, name text, event_date date, budget numeric, currency text, status text, drawn_at timestamptz,
  participant_count bigint, i_participate boolean, i_revealed boolean, participant_names text[]
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_member(p_family_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select e.id, e.name, e.event_date, e.budget, e.currency, e.status, e.drawn_at,
    (select count(*) from public.santa_participants sp where sp.exchange_id = e.id),
    exists (select 1 from public.santa_participants sp where sp.exchange_id = e.id and sp.user_id = auth.uid()),
    exists (select 1 from public.santa_assignments a where a.exchange_id = e.id and a.giver_id = auth.uid() and a.revealed_at is not null),
    array(select p.display_name from public.santa_participants sp join public.profiles p on p.id = sp.user_id where sp.exchange_id = e.id order by p.display_name)
  from public.santa_exchanges e
  where e.family_id = p_family_id and e.status <> 'cancelled'
  order by e.event_date desc, e.created_at desc;
end $$;

-- ---------------------------------------------------------------------------
-- Family access management (organizer)
-- ---------------------------------------------------------------------------

-- Removes members from one family. Their family data is detached under one removal
-- batch, their invitation links stop working, and nothing outside this family changes.
create or replace function public.remove_family_members(p_family_id uuid, p_user_ids uuid[])
returns uuid
language plpgsql security definer set search_path = '' as $$
declare rid uuid; targets uuid[];
begin
  if not public.is_organizer(p_family_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  perform 1 from public.families where id = p_family_id for update;
  select array_agg(m.user_id) into targets
  from public.memberships m
  where m.family_id = p_family_id and m.removed_at is null and m.user_id = any (p_user_ids) and m.user_id <> auth.uid();
  if targets is null then raise exception 'nothing_to_remove' using errcode = 'P0001'; end if;

  insert into public.family_removals (family_id, removed_by, removed_user_ids)
  values (p_family_id, auth.uid(), targets) returning id into rid;

  update public.memberships set removed_at = now(), removal_id = rid
  where family_id = p_family_id and user_id = any (targets) and removed_at is null;

  update public.gifts set removal_id = rid
  where family_id = p_family_id and owner_id = any (targets) and removal_id is null;

  -- Reservations made by or on behalf of removed members in this family.
  update public.reservations r set status_before_removal = r.status, status = 'cancelled', removal_id = rid
  where r.family_id = p_family_id and r.status <> 'cancelled'
    and (r.buyer_id = any (targets) or exists (select 1 from public.gifts g where g.id = r.gift_id and g.owner_id = any (targets)));

  -- Exchanges that include a removed member can no longer be valid.
  update public.santa_exchanges e set status = 'cancelled', removal_id = rid
  where e.family_id = p_family_id and e.status <> 'cancelled'
    and exists (select 1 from public.santa_participants p where p.exchange_id = e.id and p.user_id = any (targets));

  -- Old links for these people (and any link they could still use) stop working.
  update public.invitations i set revoked_at = now()
  where i.family_id = p_family_id and i.accepted_at is null and i.revoked_at is null
    and exists (select 1 from auth.users u where u.id = any (targets) and lower(u.email::text) = lower(i.email::text));

  return rid;
end $$;

create or replace function public.reset_family_to_me(p_family_id uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare others uuid[]; rid uuid;
begin
  if not public.is_organizer(p_family_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  select array_agg(user_id) into others from public.memberships
  where family_id = p_family_id and removed_at is null and user_id <> auth.uid();
  -- All pending invitations die with a reset.
  update public.invitations set revoked_at = now()
  where family_id = p_family_id and accepted_at is null and revoked_at is null;
  if others is null then return null; end if;
  rid := public.remove_family_members(p_family_id, others);
  return rid;
end $$;

-- Undo restores only rows still in exactly the state the removal left them in, so it can
-- never overwrite anything that changed afterwards. Invitation links stay revoked.
create or replace function public.undo_family_removal(p_removal_id uuid)
returns integer
language plpgsql security definer set search_path = '' as $$
declare r public.family_removals; back uuid[];
begin
  select * into r from public.family_removals where id = p_removal_id for update;
  if r.id is null or not public.is_organizer(r.family_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if r.undone_at is not null then raise exception 'already_undone' using errcode = 'P0001'; end if;
  if r.created_at < now() - interval '7 days' then raise exception 'undo_expired' using errcode = 'P0001'; end if;

  -- Only people still removed by exactly this batch come back. Someone who was
  -- re-invited and rejoined since then is left as they are now.
  with restored as (
    update public.memberships set removed_at = null, removal_id = null
    where family_id = r.family_id and removal_id = r.id and removed_at is not null
    returning user_id
  ) select coalesce(array_agg(user_id), '{}') into back from restored;

  update public.gifts set removal_id = null
  where family_id = r.family_id and removal_id = r.id and owner_id = any (back);

  -- A cancelled reservation comes back only if nobody reserved that gift since,
  -- and only if both the buyer and the gift owner are members again.
  update public.reservations res
  set status = coalesce(res.status_before_removal, 'reserved'), status_before_removal = null, removal_id = null
  where res.family_id = r.family_id and res.removal_id = r.id and res.status = 'cancelled'
    and public.is_member_user(r.family_id, res.buyer_id)
    and exists (select 1 from public.gifts g where g.id = res.gift_id and g.removal_id is null and public.is_member_user(r.family_id, g.owner_id))
    and not exists (select 1 from public.reservations o where o.gift_id = res.gift_id and o.status <> 'cancelled');

  -- An exchange comes back only if every participant is a member again.
  update public.santa_exchanges e
  set status = case when e.drawn_at is null then 'draft' else 'drawn' end, removal_id = null
  where e.family_id = r.family_id and e.removal_id = r.id and e.status = 'cancelled'
    and not exists (
      select 1 from public.santa_participants p
      where p.exchange_id = e.id and not public.is_member_user(r.family_id, p.user_id)
    );

  update public.family_removals set undone_at = now() where id = r.id;
  return coalesce(cardinality(back), 0);
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
  end loop;
end $$;

grant execute on function
  public.save_profile(text),
  public.create_family(text),
  public.create_invitation(uuid, text),
  public.revoke_invitation(uuid),
  public.accept_invitation(text),
  public.accept_invitation_by_id(uuid),
  public.my_invitations(),
  public.family_members(uuid),
  public.member_gifts(uuid, uuid),
  public.reserve_gift(uuid, text, text),
  public.set_reservation_status(uuid, text),
  public.my_reservations(uuid),
  public.create_santa_exchange(uuid, text, date, numeric, text, uuid[]),
  public.draw_santa_exchange(uuid),
  public.cancel_santa_exchange(uuid),
  public.my_santa_recipient(uuid),
  public.santa_exchanges_for(uuid),
  public.remove_family_members(uuid, uuid[]),
  public.reset_family_to_me(uuid),
  public.undo_family_removal(uuid)
to authenticated;

-- The only thing an anonymous visitor can do: look at an invitation link they hold.
grant execute on function public.invitation_preview(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage: private bucket, paths are <family_id>/<user_id>/<file>
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gift-images', 'gift-images', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

create or replace function public.storage_family(path text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(path, '/', 1) ~ '^[0-9a-f-]{36}$' then split_part(path, '/', 1)::uuid end
$$;
create or replace function public.storage_owner(path text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(path, '/', 2) ~ '^[0-9a-f-]{36}$' then split_part(path, '/', 2)::uuid end
$$;
grant execute on function public.storage_family(text), public.storage_owner(text) to authenticated;

create policy gift_images_read on storage.objects for select to authenticated
  using (bucket_id = 'gift-images' and public.is_member(public.storage_family(name)));
create policy gift_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'gift-images' and public.storage_owner(name) = auth.uid() and public.is_member(public.storage_family(name)));
create policy gift_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'gift-images' and public.storage_owner(name) = auth.uid());
