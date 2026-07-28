-- Schema per il companion D&D 5.5e.
-- Da eseguire una volta nel SQL Editor di Supabase (Database → SQL Editor → New query).
--
-- ponytail: un solo gruppo di gioco, quindi nessuna tabella `campaigns`.
-- Se un giorno servono più tavoli, si aggiunge campaign_id alle tabelle e si stringe la RLS.
--
-- ponytail: nessuno storico delle modifiche. Se servirà l'annulla su una scheda,
-- basta una tabella character_versions con uno snapshot jsonb per salvataggio.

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

-- PG o PNG/mostro. Un mostro è una scheda come le altre: riusa calcoli, PF e
-- Dadi Vita già scritti, invece di duplicare tutto in una tabella parallela.
-- `alter ... if not exists` perché il file deve restare rieseguibile su un
-- database che ha già i personaggi dentro.
alter table public.characters
  add column if not exists kind text not null default 'pg';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'characters_kind_check') then
    alter table public.characters
      add constraint characters_kind_check check (kind in ('pg', 'png'));
  end if;
end $$;

create index if not exists characters_kind_idx on public.characters (kind);

-- Combattimento in corso. Vive nel database e non nel browser del DM: i
-- giocatori devono vedere sul telefono di chi è il turno, e un ricaricamento
-- non deve azzerare l'iniziativa a metà scontro.
create table if not exists public.encounters (
  id         uuid primary key default gen_random_uuid(),
  name       text not null default 'Combattimento',
  -- Un solo scontro attivo alla volta: ci pensa l'indice parziale più sotto.
  active     boolean not null default true,
  round      int not null default 1,
  -- Posizione nel giro. -1 = ordine deciso ma turno non ancora iniziato.
  turn       int not null default -1,
  -- Combattenti in ordine di iniziativa. I PG puntano a characters.id, i mostri
  -- portano i propri numeri: uno scontro è una fotografia, non una vista.
  combatants jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users on delete set null,
  updated_at timestamptz not null default now()
);

create unique index if not exists encounters_one_active_idx
  on public.encounters (active) where active;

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

-- Note dei giocatori su un PNG. Diverse da `publicNotes` dentro la scheda, che
-- sono quello che il DM racconta: queste le scrive chi gioca, e ognuno decide se
-- tenerle per sé o darle al party.
--
-- `on delete cascade` su png_id: cancellato il PNG spariscono le sue note, invece
-- di restare appunti orfani su qualcuno che non esiste più.
create table if not exists public.png_notes (
  id         uuid primary key default gen_random_uuid(),
  png_id     uuid not null references public.characters on delete cascade,
  author_id  uuid not null references auth.users on delete cascade,
  body       text not null,
  -- Falso = la leggono solo l'autore e il DM. L'interfaccia lo dice con queste
  -- parole e non «privata», che sarebbe falso: il DM legge tutto.
  shared     boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists png_notes_png_idx on public.png_notes (png_id, created_at desc);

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
alter table public.encounters    enable row level security;
alter table public.png_notes     enable row level security;

-- members: il gruppo si vede tra sé; ognuno modifica solo il proprio nome.
drop policy if exists members_select on public.members;
create policy members_select on public.members
  for select using (public.is_member());

drop policy if exists members_update_self on public.members;
create policy members_update_self on public.members
  for update using (user_id = auth.uid())
  with check (user_id = auth.uid() and role = (select role from public.members where user_id = auth.uid()));

-- characters: le schede dei PG sono aperte a tutto il gruppo (scelta del tavolo:
-- ci si guarda le schede a vicenda). I PNG li vede solo il DM, altrimenti i
-- giocatori leggerebbero i PF dei mostri prima di colpirli.
drop policy if exists characters_select on public.characters;
create policy characters_select on public.characters
  for select using (public.is_member() and (kind = 'pg' or public.is_dm()));

-- Solo il DM crea PNG: un giocatore che si fabbricasse un mostro non potrebbe
-- nemmeno rileggerlo (la select sopra glielo nasconde), quindi meglio vietarlo qui.
drop policy if exists characters_insert on public.characters;
create policy characters_insert on public.characters
  for insert with check (
    public.is_member() and owner_id = auth.uid() and (kind = 'pg' or public.is_dm())
  );

-- Il `with check` impedisce a un giocatore di trasformare la propria scheda in
-- PNG e sparire dalla vista del gruppo.
drop policy if exists characters_update on public.characters;
create policy characters_update on public.characters
  for update using (owner_id = auth.uid() or public.is_dm())
  with check (kind = 'pg' or public.is_dm());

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

-- note sui PNG: ognuno legge le proprie e quelle condivise. Il DM legge tutte,
-- ed è una scelta del tavolo, non una svista: per questo l'interfaccia scrive
-- «solo io e il DM» invece di «privata», che sarebbe una bugia a chi la tocca.
drop policy if exists png_notes_select on public.png_notes;
create policy png_notes_select on public.png_notes
  for select using (
    public.is_member() and (author_id = auth.uid() or shared or public.is_dm())
  );

drop policy if exists png_notes_insert on public.png_notes;
create policy png_notes_insert on public.png_notes
  for insert with check (public.is_member() and author_id = auth.uid());

-- Nessuna politica di update: le note si aggiungono e si cancellano, come quelle
-- di sessione. Una nota modificabile può cambiare **dopo** che qualcuno l'ha
-- letta, e a un tavolo è una cosa che si nota.
drop policy if exists png_notes_delete on public.png_notes;
create policy png_notes_delete on public.png_notes
  for delete using (author_id = auth.uid() or public.is_dm());

-- combattimenti: tutti leggono (serve a sapere di chi è il turno), gestisce il DM.
drop policy if exists encounters_select on public.encounters;
create policy encounters_select on public.encounters
  for select using (public.is_member());

drop policy if exists encounters_write on public.encounters;
create policy encounters_write on public.encounters
  for all using (public.is_dm()) with check (public.is_dm());

-- L'iniziativa però la tira ogni giocatore al proprio posto, e con la policy qui
-- sopra il DM finirebbe a ricopiare cinque numeri dettati a voce. Questa funzione
-- è l'unica crepa nel muro: `security definer` per scavalcare la policy, con i
-- controlli fatti a mano qui dentro.
--
-- Solo prima del primo turno. A scontro iniziato riordinare la fila sposterebbe
-- il giro sotto i piedi di chi sta giocando, e a quel punto l'iniziativa è una
-- correzione che spetta al DM, che ha già il suo campo sul tabellone.
create or replace function public.set_own_initiative(p_character_id uuid, p_value int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.encounters%rowtype;
begin
  if not exists (
    select 1 from public.characters
    where id = p_character_id
      and public.is_member()
      and (owner_id = auth.uid() or public.is_dm())
  ) then
    raise exception 'Non è la tua scheda.' using errcode = '42501';
  end if;

  select * into e from public.encounters where active limit 1;
  if not found then
    raise exception 'Nessun combattimento in corso.' using errcode = 'P0002';
  end if;

  if e.turn >= 0 then
    raise exception 'Combattimento già iniziato: l''iniziativa la corregge il DM.'
      using errcode = 'P0001';
  end if;

  -- Stesso ordinamento di sortByInitiative in src/game/encounter.ts: iniziativa
  -- decrescente, poi il nome. Due dispositivi devono vedere la stessa fila.
  update public.encounters set
    combatants = coalesce((
      select jsonb_agg(x order by (x ->> 'initiative')::int desc, x ->> 'name')
      from (
        select case
                 when c ->> 'characterId' = p_character_id::text
                   then jsonb_set(c, '{initiative}', to_jsonb(greatest(-20, least(60, p_value))))
                 else c
               end as x
        from jsonb_array_elements(e.combatants) as c
      ) s
    ), '[]'::jsonb),
    updated_at = now()
  where id = e.id;
end $$;

revoke all on function public.set_own_initiative(uuid, int) from public;
grant execute on function public.set_own_initiative(uuid, int) to authenticated;

-- I PNG che il party ha incontrato, visti dai giocatori.
--
-- `characters_select` non si tocca: la riga di un PNG resta invisibile a chi non
-- è DM. Allentarla non era un'opzione — tutto il PNG vive in una sola colonna
-- jsonb, e la RLS lavora per righe, non per chiavi dentro un JSON: dare accesso
-- alla riga per mostrare un ritratto darebbe accesso a PF, CA e attacchi, che è
-- precisamente ciò che quella politica esiste per impedire.
--
-- Quindi la seconda crepa nel muro, come `set_own_initiative`: `security definer`
-- per scavalcare la RLS, e **cinque colonne elencate a mano**. PF e CA non escono
-- perché non c'è una riga che li nomini, non perché un filtro li scarti — un
-- filtro si allenta per sbaglio, una lista di colonne no.
--
-- `is_member()` dentro il corpo non è ridondante: `security definer` scavalca la
-- RLS, quindi senza quel controllo chiunque abbia la chiave anon potrebbe
-- chiamare la funzione.
create or replace function public.png_rivelati()
returns table (id uuid, name text, species text, portrait text, note_dm text)
language sql
stable
security definer
set search_path = public
as $$
  select c.id,
         coalesce(nullif(c.data ->> 'name', ''), c.name),
         c.data ->> 'species',
         c.data ->> 'portrait',
         c.data ->> 'publicNotes'
  from public.characters c
  where c.kind = 'png'
    and coalesce((c.data ->> 'revealed')::boolean, false)
    and public.is_member()
  order by coalesce(nullif(c.data ->> 'name', ''), c.name);
$$;

revoke all on function public.png_rivelati() from public;
grant execute on function public.png_rivelati() to authenticated;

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

-- Ritratti dei personaggi. Pubblico di proposito, al contrario dei manuali:
-- l'avatar sta in una lista che si ridisegna a ogni cambio di PF, e un URL
-- firmato cambia a ogni render, quindi il browser non potrebbe mai metterlo in
-- cache. Il percorso contiene due uuid: non si indovina.
-- 300 KB perché il browser riduce l'immagine a 512px prima di caricarla; oltre
-- quella soglia c'è un errore da qualche parte, non una foto grande.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ritratti', 'ritratti', true, 307200, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Nessuna politica di lettura: un bucket pubblico si serve da
-- /storage/v1/object/public/... senza autenticazione e senza passare dalla RLS.

-- Scrive chi è al tavolo, non solo il DM: il ritratto lo carica il giocatore.
-- Un file caricato è inerte finché una scheda non lo punta, e il puntarlo è già
-- protetto da characters_update (proprietario o DM).
drop policy if exists ritratti_write on storage.objects;
create policy ritratti_write on storage.objects
  for insert with check (bucket_id = 'ritratti' and public.is_member());

-- Nessuna politica di cancellazione, perché non si cancella niente: cambiare
-- ritratto lascia il vecchio file orfano. Sei personaggi per 50 KB l'uno contro
-- 1 GB di piano free — il codice per cancellare costa più dello spazio che
-- recupera. Se un giorno lo storage si stringe, si svuota a mano dalla dashboard.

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
  foreach t in array array['characters', 'session_notes', 'encounters'] loop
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
