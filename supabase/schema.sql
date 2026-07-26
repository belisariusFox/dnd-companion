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

-- Manuali consultabili: il PDF sta nel bucket `manuali` (o altrove, se è un link),
-- qui restano titolo, indice e scarto delle pagine.
create table if not exists public.manuals (
  id           uuid primary key default gen_random_uuid(),
  title        text not null default 'Manuale',
  -- 'file': caricato nel bucket. 'link': PDF che vive altrove (Drive, sito, ecc.).
  kind         text not null default 'file' check (kind in ('file', 'link')),
  storage_path text,
  external_url text,
  -- Pagina del PDF = pagina stampata + scarto. Copertine e frontespizi slittano tutto.
  page_offset  int not null default 0,
  -- L'indice resta testo, una voce per riga ("Incantesimi 236"): lo interpreta
  -- src/lib/manual-index.ts, così si rilegge e si riscrive senza conversioni.
  toc          text not null default '',
  added_by     uuid references auth.users on delete set null,
  created_at   timestamptz not null default now(),
  constraint manuals_source check (
    (kind = 'file' and storage_path is not null) or (kind = 'link' and external_url is not null)
  )
);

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
alter table public.manuals       enable row level security;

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

-- manuali: il gruppo consulta, il DM decide cosa c'è sullo scaffale.
drop policy if exists manuals_select on public.manuals;
create policy manuals_select on public.manuals
  for select using (public.is_member());

drop policy if exists manuals_insert on public.manuals;
create policy manuals_insert on public.manuals
  for insert with check (public.is_dm());

drop policy if exists manuals_update on public.manuals;
create policy manuals_update on public.manuals
  for update using (public.is_dm());

drop policy if exists manuals_delete on public.manuals;
create policy manuals_delete on public.manuals
  for delete using (public.is_dm());

-- ---------------------------------------------------------------------------
-- Storage: bucket privato per i PDF
-- ---------------------------------------------------------------------------

-- Privato di proposito: i file si aprono solo con un URL firmato generato per
-- chi ha sessione. Un manuale acquistato non finisce a URL pubblico indovinabile.
-- 50 MB è il tetto per file del piano free: sopra quella soglia si aggiunge il
-- manuale come link invece che come caricamento.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('manuali', 'manuali', false, 52428800, array['application/pdf'])
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Se l'editor SQL rifiutasse queste tre politiche (progetti vecchi, permessi su
-- storage.objects), si creano dal pannello Storage → Policies con le stesse condizioni.
drop policy if exists manuali_read on storage.objects;
create policy manuali_read on storage.objects
  for select using (bucket_id = 'manuali' and public.is_member());

drop policy if exists manuali_write on storage.objects;
create policy manuali_write on storage.objects
  for insert with check (bucket_id = 'manuali' and public.is_dm());

drop policy if exists manuali_remove on storage.objects;
create policy manuali_remove on storage.objects
  for delete using (bucket_id = 'manuali' and public.is_dm());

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

-- `alter publication ... add table` non è ripetibile: sulla seconda esecuzione
-- fallisce e, siccome l'editor SQL manda tutto in una transazione, si porterebbe
-- dietro il resto del file. Questo blocco rende l'intero schema rieseguibile.
do $$
declare
  t text;
begin
  foreach t in array array['characters', 'session_notes'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Dopo il primo accesso, promuovi te stesso a DM (una volta sola):
--
--   update public.members set role = 'dm'
--   where user_id = (select id from auth.users where email = 'tua@email.it');
-- ---------------------------------------------------------------------------
