-- Schema per il companion D&D 5.5e.
-- Da eseguire una volta nel SQL Editor di Supabase (Database → SQL Editor → New query).
--
-- ponytail: un solo gruppo di gioco, quindi nessuna tabella `campaigns`.
-- Se un giorno servono più tavoli, si aggiunge campaign_id alle due tabelle e si stringe la RLS.

-- ---------------------------------------------------------------------------
-- Tabelle
-- ---------------------------------------------------------------------------

-- Chi fa parte del gruppo, e con quale ruolo.
create table if not exists public.members (
  user_id      uuid primary key references auth.users on delete cascade,
  display_name text not null default '',
  role         text not null default 'player' check (role in ('dm', 'player')),
  created_at   timestamptz not null default now()
);

-- La scheda vive come JSON: la forma sta in src/game/character.ts, non nel database.
-- Nessuna query attraversa i campi interni (sono 5-6 personaggi), quindi normalizzare
-- in 12 tabelle sarebbe costo puro.
create table if not exists public.characters (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users on delete cascade,
  name       text not null default 'Nuovo personaggio',
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists characters_owner_idx on public.characters (owner_id);

-- Note di sessione: append-only, condivise con tutto il gruppo.
create table if not exists public.session_notes (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid not null references auth.users on delete cascade,
  body       text not null,
  created_at timestamptz not null default now()
);

create index if not exists session_notes_created_idx on public.session_notes (created_at desc);

-- ---------------------------------------------------------------------------
-- Helper: security definer per non innescare ricorsione della RLS su `members`
-- ---------------------------------------------------------------------------

create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.members where user_id = auth.uid());
$$;

create or replace function public.is_dm()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.members where user_id = auth.uid() and role = 'dm');
$$;

-- ---------------------------------------------------------------------------
-- RLS: fuori dal gruppo non si vede nulla, nemmeno con la chiave anon
-- ---------------------------------------------------------------------------

alter table public.members       enable row level security;
alter table public.characters    enable row level security;
alter table public.session_notes enable row level security;

-- members: il gruppo si vede tra sé; ognuno modifica solo il proprio nome.
drop policy if exists members_select on public.members;
create policy members_select on public.members
  for select using (public.is_member());

drop policy if exists members_update_self on public.members;
create policy members_update_self on public.members
  for update using (user_id = auth.uid())
  with check (user_id = auth.uid() and role = (select role from public.members where user_id = auth.uid()));

-- characters: tutto il gruppo legge (serve alla vista DM), scrivono proprietario e DM.
drop policy if exists characters_select on public.characters;
create policy characters_select on public.characters
  for select using (public.is_member());

drop policy if exists characters_insert on public.characters;
create policy characters_insert on public.characters
  for insert with check (public.is_member() and owner_id = auth.uid());

drop policy if exists characters_update on public.characters;
create policy characters_update on public.characters
  for update using (owner_id = auth.uid() or public.is_dm());

drop policy if exists characters_delete on public.characters;
create policy characters_delete on public.characters
  for delete using (owner_id = auth.uid() or public.is_dm());

-- note: tutti leggono e scrivono, ognuno cancella le proprie (il DM tutte).
drop policy if exists notes_select on public.session_notes;
create policy notes_select on public.session_notes
  for select using (public.is_member());

drop policy if exists notes_insert on public.session_notes;
create policy notes_insert on public.session_notes
  for insert with check (public.is_member() and author_id = auth.uid());

drop policy if exists notes_delete on public.session_notes;
create policy notes_delete on public.session_notes
  for delete using (author_id = auth.uid() or public.is_dm());

-- ---------------------------------------------------------------------------
-- Trigger
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists characters_touch on public.characters;
create trigger characters_touch
  before update on public.characters
  for each row execute function public.touch_updated_at();

-- Chi viene invitato dalla dashboard entra nel gruppo come giocatore.
-- L'iscrizione pubblica va DISATTIVATA in Authentication → Sign In / Providers,
-- altrimenti chiunque conosca la chiave anon si crea un account (vedrebbe zero
-- dati grazie alla RLS, ma tanto vale non farlo entrare).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.members (user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Realtime: il DM cambia i PF, il telefono del giocatore lo vede subito
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.characters;
alter publication supabase_realtime add table public.session_notes;

-- ---------------------------------------------------------------------------
-- Dopo il primo accesso, promuovi te stesso a DM (una volta sola):
--
--   update public.members set role = 'dm'
--   where user_id = (select id from auth.users where email = 'tua@email.it');
-- ---------------------------------------------------------------------------
