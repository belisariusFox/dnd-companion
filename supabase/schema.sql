-- Schema per il companion D&D 5.5e.
-- Da eseguire una volta nel SQL Editor di Supabase (Database → SQL Editor → New query).
--
-- Più tavoli nello stesso database, uno per persona: la tenancy è `campaign_id`
-- confrontato con `my_campaign()`, in AND su ogni policy di ogni comando.
-- Stare in due campagne insieme non è previsto: `my_campaign()` ritorna un
-- singolo uuid scalare, e ogni policy del file lo confronta con `=`. Cambiarlo
-- vuol dire riscrivere ogni policy di questo file, non aggiungerne una — vedi
-- docs/superpowers/specs/2026-07-29-campagne-design.md.
--
-- ponytail: nessuno storico delle modifiche. Se servirà l'annulla su una scheda,
-- basta una tabella character_versions con uno snapshot jsonb per salvataggio.

-- ---------------------------------------------------------------------------
-- Tabelle
-- ---------------------------------------------------------------------------

-- Il tavolo. Chi la crea ne è il DM, chi entra col codice è un giocatore.
create table if not exists public.campaigns (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Campagna',
  -- Sei caratteri, alfabeto senza ambigui (niente 0/O, 1/I/L): si detta a voce.
  invite_code text not null unique,
  created_by  uuid references auth.users on delete set null,
  created_at  timestamptz not null default now()
);

-- Chi fa parte del gruppo, e con quale ruolo.
create table if not exists public.members (
  user_id      uuid primary key references auth.users on delete cascade,
  display_name text not null default '',
  role         text not null default 'player' check (role in ('dm', 'player')),
  created_at   timestamptz not null default now()
);

-- Nullable di proposito: null è uno stato vero e utile, «ha un account, non è
-- ancora a un tavolo». È lo stato in cui si trova un DM nuovo al primo accesso,
-- ed è quello che fa comparire la schermata d'ingresso su `/`.
alter table public.members
  add column if not exists campaign_id uuid references public.campaigns on delete set null;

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
--
-- `campaign_id` qui è denormalizzato: nessun vincolo lo lega a
-- `characters.campaign_id` attraverso `png_id`. Un client scritto a mano
-- potrebbe agganciare una nota della propria campagna a un `png_id` di
-- un'altra, se ne indovinasse l'uuid — la riga resterebbe inconsistente.
-- Non trapela niente (`png_rivelati()` non tocca le note, e `/incontrati`
-- filtra per i PNG che può vedere), ma è un'incoerenza nei dati, non solo
-- teorica.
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

-- Mappe condivise: il DM le carica, il tavolo le guarda. Il file sta nel bucket
-- `mappe`; qui restano titolo, misure e se il party la vede.
create table if not exists public.maps (
  id           uuid primary key default gen_random_uuid(),
  title        text not null default 'Mappa',
  storage_path text not null,
  -- Le misure del file caricato. Servono a riservare lo spazio nella pagina
  -- prima che l'immagine arrivi: senza, il diario salta mentre le mappe entrano
  -- una a una, e su un telefono si perde il punto in cui si stava leggendo.
  width        int not null default 0,
  height       int not null default 0,
  -- Vera di default: una mappa si carica per mostrarla. Nasconderla serve a
  -- togliere di mezzo quelle vecchie, **non** a tenere un segreto: il bucket è
  -- pubblico, e il perché sta scritto là sotto.
  visible      boolean not null default true,
  added_by     uuid references auth.users on delete set null,
  created_at   timestamptz not null default now()
);

create index if not exists maps_created_idx on public.maps (created_at desc);

-- Le quest, come le vede il tavolo: le scrive il DM, le legge tutto il gruppo.
--
-- Nessun campo «appunto del DM» qui dentro: la RLS lavora per righe, non per
-- colonne, quindi un campo privato in questa tabella sarebbe leggibile da
-- chiunque possa leggere la riga — la stessa ragione per cui i PNG hanno avuto
-- bisogno di `png_rivelati()`. Quello che il DM non racconta resta nelle note di
-- sessione, che sono già un posto.
create table if not exists public.quests (
  id         uuid primary key default gen_random_uuid(),
  title      text not null default 'Quest',
  -- Cosa sa il party. Testo lungo, letto e non consultato: nel diario esce in
  -- Literata come le note, non in cifre tabulari.
  body       text not null default '',
  -- Tre stati e non un booleano «fatta»: una quest fallita è un esito del gioco,
  -- e a fine campagna la differenza fra ciò che è andato storto e ciò che è
  -- ancora aperto è metà del resoconto.
  status     text not null default 'aperta' check (status in ('aperta', 'fatta', 'fallita')),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists quests_created_idx on public.quests (created_at desc);

-- Il party la vede o no. Come `maps.visible`, ma con una differenza che conta:
-- qui nascondere nasconde davvero. Una mappa vive in un bucket pubblico e
-- l'interruttore ne governa solo la comparsa nel diario; una quest è tutta in
-- questa riga, e la riga non esce — se ne occupa `quests_select`.
--
-- Vera di default, come le mappe: quasi sempre una quest si scrive perché il
-- party l'ha appena ricevuta. Chi la prepara in anticipo lo dice mentre la
-- scrive — l'interruttore sta nello stesso modulo — invece di doversi ricordare
-- di rivelare ogni incarico normale.
alter table public.quests
  add column if not exists visible boolean not null default true;

-- Quando lo **stato** è cambiato l'ultima volta, che non è `updated_at`.
--
-- Il diario scrive «Fatta il 12 giugno» accanto alle quest chiuse e le ordina
-- dall'ultima chiusa: con `updated_at` bastava correggere un refuso nel testo,
-- o nascondere la quest, per spostare quella data e far risalire in cima una
-- cosa finita tre mesi fa. Due domande diverse — «quand'è stata toccata» e
-- «quand'è finita» — vogliono due colonne.
-- Le quest che c'erano prima di questa colonna prendono `now()`, cioè la data in
-- cui viene eseguito questo file: una quest chiusa a giugno direbbe di essere
-- stata chiusa oggi. Si rimedia più sotto, nella sezione dei trigger, e lì c'è
-- scritto perché proprio lì.
alter table public.quests
  add column if not exists status_at timestamptz not null default now();

-- Il retroscena della quest: chi c'è dietro davvero, cosa succede se falliscono.
--
-- Una tabella a parte e non una colonna in `quests`, ed è tutta la questione:
-- la RLS lavora per righe, quindi una colonna «privata» in una riga che il
-- party legge sarebbe una bugia — il dato arriverebbe comunque al telefono dei
-- giocatori, solo non disegnato. Una **riga** separata invece si protegge per
-- davvero, e la politica qui sotto la tiene chiusa al solo DM.
--
-- `quest_id` è anche la chiave primaria: un appunto per quest, non un elenco.
-- È il gemello privato di `quests.body`, non un diario dentro il diario.
--
-- `on delete cascade`: cancellata la quest sparisce il suo retroscena, invece di
-- restare un appunto orfano su qualcosa che non esiste più.
create table if not exists public.quest_notes (
  quest_id   uuid primary key references public.quests on delete cascade,
  body       text not null default '',
  updated_at timestamptz not null default now()
);

-- Prima nullable e senza default: `set not null` e `set default` arrivano dopo
-- la migrazione, più sotto. Farlo in un colpo solo non funziona — `my_campaign()`
-- è `stable`, quindi Postgres valuterebbe il default UNA volta per riempire le
-- righe esistenti, e in questo editor `auth.uid()` è null: null in una colonna
-- not null, errore, e la transazione porta giù tutto il file.
do $$
declare t text;
begin
  foreach t in array array['characters', 'encounters', 'manuals', 'session_notes', 'png_notes', 'maps', 'quests', 'quest_notes'] loop
    execute format('alter table public.%I add column if not exists campaign_id uuid', t);
  end loop;
end $$;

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

-- La campagna di chi sta chiedendo, o null se non è ancora a un tavolo.
-- `security definer` per la stessa ragione di is_member(): legge `members`, che
-- ha la RLS, e senza questo si innescherebbe la ricorsione.
create or replace function public.my_campaign()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select campaign_id from public.members where user_id = auth.uid();
$$;

-- Il codice invito, in un posto solo: lo chiamano la migrazione e crea_campagna.
-- Niente 0, 1, I, L, O — un codice si detta a voce.
--
-- L'alfabeto è duplicato in src/lib/campagna.ts, che lo legge dal lato del
-- browser. Quella copia resta: sono due mondi, e non esiste un posto solo dove
-- possano stare tutti e due.
create or replace function public.genera_codice_invito()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_codice text;
begin
  loop
    select string_agg(substr(alfabeto, 1 + floor(random() * length(alfabeto))::int, 1), '')
      into v_codice from generate_series(1, 6);
    exit when not exists (select 1 from public.campaigns where invite_code = v_codice);
  end loop;
  return v_codice;
end $$;

-- Nessun grant: la chiamano solo la migrazione e crea_campagna, che gira come
-- proprietario. Da fuori non serve a niente.
revoke all on function public.genera_codice_invito() from public;

-- ---------------------------------------------------------------------------
-- Migrazione: il tavolo che c'era diventa la prima campagna
-- ---------------------------------------------------------------------------

-- Il tavolo che c'era diventa la prima campagna, e succede **una volta sola**.
--
-- La guardia è «esiste un dato da salvare», non «esiste un membro»: su un
-- database nuovo dove il proprietario si è già registrato ma non ha ancora
-- creato niente, creare una campagna d'ufficio ce lo chiuderebbe dentro da
-- giocatore, senza più poter aprire la sua.
do $$
declare
  v_id uuid;
  v_creata boolean := false;
  t text;
begin
  select id into v_id from public.campaigns order by created_at limit 1;

  if v_id is null and (
       exists (select 1 from public.characters)
    or exists (select 1 from public.encounters)
    or exists (select 1 from public.manuals)
    or exists (select 1 from public.session_notes)
    or exists (select 1 from public.png_notes)
  ) then
    insert into public.campaigns (name, invite_code, created_by)
    values (
      'La campagna',
      public.genera_codice_invito(),
      (select user_id from public.members where role = 'dm' order by created_at limit 1)
    )
    returning id into v_id;
    v_creata := true;
  end if;

  -- `if v_creata`, e non `if v_id is not null`: alla seconda esecuzione del file
  -- quella condizione sarebbe vera, e `where campaign_id is null` — che sembra
  -- una guardia — pescherebbe esattamente chi si è appena registrato e non ha
  -- ancora scelto un tavolo, mettendolo dentro questo. È il caso di ogni account
  -- nuovo, DM ospite compreso.
  if v_creata then
    -- Non «tutti i membri»: chi ha un account e nient'altro non è di questo
    -- tavolo — è qualcuno invitato per provare il software, e arruolarlo qui
    -- gli darebbe schede, PNG, note e manuali che non ha mai visto. Chi invece
    -- ha creato anche solo un personaggio, o scritto una nota, c'era.
    --
    -- `created_by` è sempre incluso: senza, se nessuno passasse il controllo la
    -- campagna resterebbe senza membri, e il codice invito è visibile solo a chi
    -- è già dentro — nessuno potrebbe più entrarci.
    update public.members m set campaign_id = v_id
     where m.campaign_id is null
       and (
            m.user_id = (select c.created_by from public.campaigns c where c.id = v_id)
         or exists (select 1 from public.characters    x where x.owner_id   = m.user_id)
         or exists (select 1 from public.session_notes x where x.author_id  = m.user_id)
         or exists (select 1 from public.png_notes     x where x.author_id  = m.user_id)
         or exists (select 1 from public.manuals       x where x.added_by   = m.user_id)
         or exists (select 1 from public.encounters    x where x.created_by = m.user_id)
       );

    -- `maps` e `quests` non sono in questa lista, e non è una dimenticanza:
    -- sono nate dopo le campagne, quindi una loro riga senza campagna non può
    -- esistere. Le liste qui dentro descrivono il tavolo che c'era **prima**.
    foreach t in array array['characters', 'encounters', 'manuals', 'session_notes', 'png_notes'] loop
      execute format('update public.%I set campaign_id = %L where campaign_id is null', t, v_id);
    end loop;
  end if;
end $$;

-- Ora che le righe hanno tutte una campagna: default, not null e chiave esterna.
do $$
declare t text;
begin
  foreach t in array array['characters', 'encounters', 'manuals', 'session_notes', 'png_notes', 'maps', 'quests', 'quest_notes'] loop
    -- Il default è quello che azzera il diff nelle server action: la campagna la
    -- mette il database, gli `insert` in src/app/actions.ts non la nominano.
    execute format('alter table public.%I alter column campaign_id set default public.my_campaign()', t);
    execute format('alter table public.%I alter column campaign_id set not null', t);

    if not exists (select 1 from pg_constraint where conname = t || '_campaign_fk') then
      execute format(
        'alter table public.%I add constraint %I foreign key (campaign_id) references public.campaigns on delete cascade',
        t, t || '_campaign_fk'
      );
    end if;
  end loop;
end $$;

-- Uno scontro attivo **per campagna**. Era `unique (active) where active`, cioè
-- uno scontro attivo al mondo: con due tavoli, il primo che apre un
-- combattimento bloccherebbe tutti gli altri, e l'errore salterebbe fuori in
-- partita. `drop index` perché cambia la definizione, non solo il nome.
drop index if exists public.encounters_one_active_idx;
create unique index if not exists encounters_one_active_idx
  on public.encounters (campaign_id) where active;

-- ---------------------------------------------------------------------------
-- RLS: fuori dal gruppo non si vede nulla, nemmeno con la chiave anon
-- ---------------------------------------------------------------------------

alter table public.campaigns     enable row level security;
alter table public.members       enable row level security;
alter table public.characters    enable row level security;
alter table public.session_notes enable row level security;
alter table public.manuals       enable row level security;
alter table public.encounters    enable row level security;
alter table public.png_notes     enable row level security;
alter table public.maps          enable row level security;
alter table public.quests        enable row level security;
alter table public.quest_notes   enable row level security;

-- Nessuna policy di insert, update o delete: una campagna nasce solo da
-- `crea_campagna()`. Il codice invito lo legge tutto il tavolo, e va bene: chi è
-- già dentro non ci guadagna niente, e senza un account non serve comunque.
drop policy if exists campaigns_select on public.campaigns;
create policy campaigns_select on public.campaigns
  for select using (id = public.my_campaign());

-- members: il gruppo si vede tra sé; ognuno modifica solo il proprio nome.
--
-- `or user_id = auth.uid()` non è comodità, è obbligatorio: con il solo
-- confronto di campagna, chi non ha ancora un tavolo non leggerebbe nemmeno la
-- propria riga, currentMember() tornerebbe null e la schermata d'ingresso non
-- comparirebbe mai — cioè si romperebbe proprio per l'unica persona che la usa.
drop policy if exists members_select on public.members;
create policy members_select on public.members
  for select using (user_id = auth.uid() or campaign_id = public.my_campaign());

-- Questa policy esiste per far cambiare a ciascuno il proprio nome. Senza la
-- riga sul campaign_id lascerebbe anche cambiarsi tavolo con una update diretta.
-- `is not distinct from` e non `=`: deve valere anche quando sono entrambi null,
-- cioè per chi si sistema il nome prima di entrare in una campagna.
drop policy if exists members_update_self on public.members;
create policy members_update_self on public.members
  for update using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and role = (select role from public.members where user_id = auth.uid())
    and campaign_id is not distinct from public.my_campaign()
  );

-- characters: le schede dei PG sono aperte a tutto il gruppo (scelta del tavolo:
-- ci si guarda le schede a vicenda). I PNG li vede solo il DM, altrimenti i
-- giocatori leggerebbero i PF dei mostri prima di colpirli.
drop policy if exists characters_select on public.characters;
create policy characters_select on public.characters
  for select using (campaign_id = public.my_campaign() and (kind = 'pg' or public.is_dm()));

-- Solo il DM crea PNG: un giocatore che si fabbricasse un mostro non potrebbe
-- nemmeno rileggerlo (la select sopra glielo nasconde), quindi meglio vietarlo qui.
--
-- `owner_id = auth.uid() or public.is_dm()`: un giocatore crea solo schede sue,
-- il DM può crearne una **già intestata a un altro**. Prima poteva solo crearla
-- propria, e allora era il DM a possedere la scheda del giocatore — che quindi
-- non poteva scriversela. Non è un potere nuovo: la politica di update qui sotto
-- gli lascia già cambiare il proprietario dopo, questo evita solo il secondo giro.
drop policy if exists characters_insert on public.characters;
create policy characters_insert on public.characters
  for insert with check (
    campaign_id = public.my_campaign()
    and (owner_id = auth.uid() or public.is_dm())
    and (kind = 'pg' or public.is_dm())
  );

-- Il `with check` impedisce a un giocatore di trasformare la propria scheda in
-- PNG e sparire dalla vista del gruppo. Il campaign_id fa un secondo lavoro
-- oltre a quello ovvio: impedisce di spostare una scheda nella campagna di un altro.
--
-- La terza riga è la regola «affidare una scheda lo fa il DM»: il `using` lascia
-- passare anche il proprietario, quindi senza di essa un giocatore potrebbe
-- scrivere l'uuid di un altro nel proprio `owner_id` e perdere la scheda con un
-- errore di battitura, senza che niente lo fermi.
drop policy if exists characters_update on public.characters;
create policy characters_update on public.characters
  for update using (campaign_id = public.my_campaign() and (owner_id = auth.uid() or public.is_dm()))
  with check (
    campaign_id = public.my_campaign()
    and (kind = 'pg' or public.is_dm())
    and (owner_id = auth.uid() or public.is_dm())
  );

drop policy if exists characters_delete on public.characters;
create policy characters_delete on public.characters
  for delete using (campaign_id = public.my_campaign() and (owner_id = auth.uid() or public.is_dm()));

-- note: tutti leggono e scrivono, ognuno cancella le proprie (il DM tutte).
drop policy if exists notes_select on public.session_notes;
create policy notes_select on public.session_notes
  for select using (campaign_id = public.my_campaign());

drop policy if exists notes_insert on public.session_notes;
create policy notes_insert on public.session_notes
  for insert with check (campaign_id = public.my_campaign() and author_id = auth.uid());

drop policy if exists notes_delete on public.session_notes;
create policy notes_delete on public.session_notes
  for delete using (campaign_id = public.my_campaign() and (author_id = auth.uid() or public.is_dm()));

-- note sui PNG: ognuno legge le proprie e quelle condivise. Il DM legge tutte,
-- ed è una scelta del tavolo, non una svista: per questo l'interfaccia scrive
-- «solo io e il DM» invece di «privata», che sarebbe una bugia a chi la tocca.
drop policy if exists png_notes_select on public.png_notes;
create policy png_notes_select on public.png_notes
  for select using (
    campaign_id = public.my_campaign() and (author_id = auth.uid() or shared or public.is_dm())
  );

drop policy if exists png_notes_insert on public.png_notes;
create policy png_notes_insert on public.png_notes
  for insert with check (campaign_id = public.my_campaign() and author_id = auth.uid());

-- Nessuna politica di update: le note si aggiungono e si cancellano, come quelle
-- di sessione. Una nota modificabile può cambiare **dopo** che qualcuno l'ha
-- letta, e a un tavolo è una cosa che si nota.
drop policy if exists png_notes_delete on public.png_notes;
create policy png_notes_delete on public.png_notes
  for delete using (campaign_id = public.my_campaign() and (author_id = auth.uid() or public.is_dm()));

-- combattimenti: tutti leggono (serve a sapere di chi è il turno), gestisce il DM.
drop policy if exists encounters_select on public.encounters;
create policy encounters_select on public.encounters
  for select using (campaign_id = public.my_campaign());

-- `is_dm()` da solo dice «sono un DM», non «sono il DM di questo tavolo».
drop policy if exists encounters_write on public.encounters;
create policy encounters_write on public.encounters
  for all using (public.is_dm() and campaign_id = public.my_campaign())
  with check (public.is_dm() and campaign_id = public.my_campaign());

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
      and campaign_id = public.my_campaign()
      and (owner_id = auth.uid() or public.is_dm())
  ) then
    raise exception 'Non è la tua scheda.' using errcode = '42501';
  end if;

  -- `security definer` scavalca la RLS, quindi senza questo la funzione
  -- pescherebbe lo scontro attivo di un altro tavolo.
  select * into e from public.encounters
   where active and campaign_id = public.my_campaign() limit 1;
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

-- Seconda crepa nello stesso muro, per la stessa ragione della prima: l'azione
-- bonus la spende il giocatore, e col solo DM a poter scrivere finirebbe lui a
-- spuntare sei caselle dettate a voce.
--
-- **Nessun controllo che sia il tuo turno**, al contrario dell'iniziativa: la
-- reazione si spende nel turno di un altro, ed è proprio il caso per cui questa
-- funzione esiste. Un giocatore che si segnasse l'azione fuori turno sbaglia il
-- suo promemoria, non le regole del tavolo.
create or replace function public.set_own_turn_use(
  p_character_id uuid, p_kind text, p_used boolean
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.encounters%rowtype;
begin
  -- Elencate qui e non filtrate: `jsonb_set` con una chiave arbitraria
  -- scriverebbe qualsiasi cosa dentro `usato`.
  if p_kind not in ('azione', 'bonus', 'reazione') then
    raise exception 'Uso sconosciuto.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.characters
    where id = p_character_id
      and campaign_id = public.my_campaign()
      and (owner_id = auth.uid() or public.is_dm())
  ) then
    raise exception 'Non è la tua scheda.' using errcode = '42501';
  end if;

  -- `security definer` scavalca la RLS: senza questo pescherebbe lo scontro
  -- attivo di un altro tavolo.
  select * into e from public.encounters
   where active and campaign_id = public.my_campaign() limit 1;
  if not found then
    raise exception 'Nessun combattimento in corso.' using errcode = 'P0002';
  end if;

  -- Stesso ordinamento di `set_own_initiative` e di sortByInitiative: senza,
  -- l'aggregazione rimescolerebbe la fila a ogni spunta.
  update public.encounters set
    combatants = coalesce((
      select jsonb_agg(
        case when c ->> 'characterId' = p_character_id::text
             then jsonb_set(c, array['usato', p_kind], to_jsonb(p_used), true)
             else c end
        order by (c ->> 'initiative')::int desc, c ->> 'name'
      )
      from jsonb_array_elements(e.combatants) as c
    ), '[]'::jsonb),
    updated_at = now()
  where id = e.id;
end $$;

revoke all on function public.set_own_turn_use(uuid, text, boolean) from public;
grant execute on function public.set_own_turn_use(uuid, text, boolean) to authenticated;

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
-- Il controllo sulla campagna dentro il corpo non è ridondante: `security
-- definer` scavalca la RLS, quindi senza un controllo chiunque abbia la chiave
-- anon potrebbe chiamare la funzione. Era `is_member()`: la campagna la
-- comprende, non è una condizione in più, è la stessa resa più stretta.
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
    and c.campaign_id = public.my_campaign()
  order by coalesce(nullif(c.data ->> 'name', ''), c.name);
$$;

revoke all on function public.png_rivelati() from public;
grant execute on function public.png_rivelati() to authenticated;

-- Crea il tavolo e ne fa DM chi lo crea.
--
-- `security definer` per un motivo preciso: `members_update_self` vieta di
-- cambiarsi il ruolo, ed è la policy che impedisce a un giocatore di
-- promuoversi. Senza questa funzione nessuno potrebbe mai diventare DM.
--
-- ponytail: il codice è 31^6 ≈ 887 milioni e non c'è limite di tentativi. Regge
-- perché l'iscrizione pubblica è chiusa: per provare a indovinare serve già un
-- account invitato. Chi apre le iscrizioni deve mettere un limite qui.
create or replace function public.crea_campagna(p_nome text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nome text := nullif(btrim(p_nome), '');
  v_id uuid;
  v_codice text;
begin
  if auth.uid() is null then
    raise exception 'Serve una sessione.' using errcode = '42501';
  end if;
  if v_nome is null then
    raise exception 'Serve un nome per la campagna.' using errcode = 'P0001';
  end if;

  -- Senza questo controllo un secondo `crea` porterebbe via il DM al primo
  -- tavolo, e le sue righe resterebbero dietro invisibili a chiunque, lui compreso.
  if exists (select 1 from public.members where user_id = auth.uid() and campaign_id is not null) then
    raise exception 'Sei già in una campagna.' using errcode = 'P0001';
  end if;

  insert into public.campaigns (name, invite_code, created_by)
  values (left(v_nome, 60), public.genera_codice_invito(), auth.uid())
  returning id, invite_code into v_id, v_codice;

  update public.members set campaign_id = v_id, role = 'dm' where user_id = auth.uid();
  if not found then
    raise exception 'Il tuo account non è configurato: rifai l''accesso.' using errcode = 'P0002';
  end if;

  -- Il raise qui sopra annulla anche la insert: la funzione è una transazione.
  return v_codice;
end $$;

-- Entra in un tavolo esistente, sempre da giocatore.
--
-- `security definer` per un motivo diverso da crea_campagna: la riga di una
-- campagna di cui non fai parte è invisibile, quindi senza scavalcare la RLS non
-- potresti nemmeno **cercare** il codice.
create or replace function public.entra_campagna(p_codice text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  camp public.campaigns%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Serve una sessione.' using errcode = '42501';
  end if;
  if exists (select 1 from public.members where user_id = auth.uid() and campaign_id is not null) then
    raise exception 'Sei già in una campagna.' using errcode = 'P0001';
  end if;

  select * into camp from public.campaigns where invite_code = upper(btrim(p_codice));
  if not found then
    raise exception 'Codice non valido.' using errcode = 'P0002';
  end if;

  -- Il ruolo è scritto qui, non passato da fuori: chi entra col codice è un giocatore.
  update public.members set campaign_id = camp.id, role = 'player' where user_id = auth.uid();
  if not found then
    raise exception 'Il tuo account non è configurato: rifai l''accesso.' using errcode = 'P0002';
  end if;

  return camp.name;
end $$;

-- A differenza di is_member() e is_dm(), my_campaign() qui viene revocata
-- all'anon: oggi è invisibile, perché src/proxy.ts rimanda ogni richiesta senza
-- sessione a /login. Il giorno in cui esistesse una rotta pubblica, una
-- richiesta non autenticata prenderebbe «permission denied for function
-- my_campaign()» invece di una lista vuota — non è un bug, è questa riga.
revoke all on function public.my_campaign(), public.crea_campagna(text), public.entra_campagna(text) from public;
grant execute on function public.my_campaign(), public.crea_campagna(text), public.entra_campagna(text) to authenticated;

-- manuali: il gruppo consulta, il DM decide cosa c'è sullo scaffale.
drop policy if exists manuals_select on public.manuals;
create policy manuals_select on public.manuals
  for select using (campaign_id = public.my_campaign());

drop policy if exists manuals_insert on public.manuals;
create policy manuals_insert on public.manuals
  for insert with check (public.is_dm() and campaign_id = public.my_campaign());

-- Il `with check` è nuovo: senza, un DM potrebbe spostare un manuale nella
-- campagna di un altro.
drop policy if exists manuals_update on public.manuals;
create policy manuals_update on public.manuals
  for update using (public.is_dm() and campaign_id = public.my_campaign())
  with check (public.is_dm() and campaign_id = public.my_campaign());

drop policy if exists manuals_delete on public.manuals;
create policy manuals_delete on public.manuals
  for delete using (public.is_dm() and campaign_id = public.my_campaign());

-- mappe: le guarda il tavolo, le appende il DM.
--
-- `visible or public.is_dm()` è la stessa forma di `revealed` sui PNG: il DM
-- prepara la mappa della sessione prossima senza metterla al muro. Con una
-- differenza che va detta e non lasciata intuire — la riga di un PNG nasconde
-- davvero i suoi numeri, questa nasconde solo la voce nel diario, perché il file
-- vive in un bucket pubblico. Il commento sul bucket lo ripete dove si carica.
drop policy if exists maps_select on public.maps;
create policy maps_select on public.maps
  for select using (campaign_id = public.my_campaign() and (visible or public.is_dm()));

drop policy if exists maps_insert on public.maps;
create policy maps_insert on public.maps
  for insert with check (public.is_dm() and campaign_id = public.my_campaign());

-- Il `with check`, qui come sui manuali, impedisce di spostare una mappa nella
-- campagna di un altro tavolo.
drop policy if exists maps_update on public.maps;
create policy maps_update on public.maps
  for update using (public.is_dm() and campaign_id = public.my_campaign())
  with check (public.is_dm() and campaign_id = public.my_campaign());

drop policy if exists maps_delete on public.maps;
create policy maps_delete on public.maps
  for delete using (public.is_dm() and campaign_id = public.my_campaign());

-- quest: le legge tutto il gruppo, le scrive il DM. Stessa forma dei manuali,
-- perché è la stessa regola — il tavolo consulta, il DM decide cosa c'è.
--
-- Nessuna eccezione alla `set_own_initiative`: una quest non è una casella che
-- il giocatore spunta al proprio posto, è il racconto di cosa è successo, e due
-- persone che lo riscrivono a vicenda è esattamente ciò che non deve succedere.
-- `visible or public.is_dm()`, come le mappe. Qui però nascondere è nascondere
-- sul serio: la quest è tutta in questa riga, e la riga non esce — al contrario
-- di una mappa, il cui file vive in un bucket pubblico.
drop policy if exists quests_select on public.quests;
create policy quests_select on public.quests
  for select using (campaign_id = public.my_campaign() and (visible or public.is_dm()));

drop policy if exists quests_insert on public.quests;
create policy quests_insert on public.quests
  for insert with check (public.is_dm() and campaign_id = public.my_campaign());

drop policy if exists quests_update on public.quests;
create policy quests_update on public.quests
  for update using (public.is_dm() and campaign_id = public.my_campaign())
  with check (public.is_dm() and campaign_id = public.my_campaign());

drop policy if exists quests_delete on public.quests;
create policy quests_delete on public.quests
  for delete using (public.is_dm() and campaign_id = public.my_campaign());

-- Il retroscena delle quest: tutta la tabella è del DM, in lettura e scrittura.
--
-- Una politica sola con `for all`, come `encounters_write`, e non quattro: qui
-- non c'è nessun caso in cui un comando debba comportarsi diversamente da un
-- altro — se non sei il DM di questo tavolo, questa tabella non esiste. Meno
-- righe da tenere d'accordo, e la regola si legge tutta in una volta.
--
-- È questa politica a rendere vera la frase scritta nell'interfaccia. Un campo
-- «privato» dentro `quests` non avrebbe potuto averla: la riga di una quest la
-- legge tutto il tavolo.
drop policy if exists quest_notes_dm on public.quest_notes;
create policy quest_notes_dm on public.quest_notes
  for all using (public.is_dm() and campaign_id = public.my_campaign())
  with check (public.is_dm() and campaign_id = public.my_campaign());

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
--
-- Niente campaign_id nel percorso: avrebbe imposto di spostare i file già
-- caricati con l'API di storage, cioè una migrazione manuale fuori da questo
-- file — il tipo di passo che si dimentica. La riga in `manuals` sa già a quale
-- campagna appartiene il file, e basta guardarla.
drop policy if exists manuali_read on storage.objects;
create policy manuali_read on storage.objects
  for select using (
    bucket_id = 'manuali'
    and exists (
      select 1 from public.manuals m
      where m.storage_path = storage.objects.name
        and m.campaign_id = public.my_campaign()
    )
  );

-- `manuali_remove` è ristretta alla campagna: l'`exists` cerca la riga in
-- `manuals` che punta a questo file **nella campagna di chi cancella**. Funziona
-- perché `eliminaManuale` (src/app/actions.ts) cancella prima il file dallo
-- storage e solo dopo la riga: al momento della `remove()` la riga esiste
-- ancora, l'`exists` combacia nel percorso legittimo, e il DM di un'altra
-- campagna — che non ha una riga `manuals` puntata su questo percorso — non
-- passa la policy nemmeno indovinando `<uuid>/<slug>.pdf`. Con l'ordine
-- opposto (riga cancellata prima del file) l'`exists` non avrebbe mai trovato
-- niente: è per questo che la policy è rimasta larga finché quell'ordine non è
-- cambiato.
--
-- `manuali_write` resta `is_dm()` secco, senza `exists`: l'upload in
-- src/components/manual-add.tsx:48-50 scrive il file **prima** che la riga in
-- `manuals` esista, quindi un `exists` qui rifiuterebbe ogni caricamento.
--
-- Residuo: un file caricato la cui riga `manuals` non è mai stata creata
-- (upload riuscito, insert fallito) resta nel bucket e non è più cancellabile
-- da qui — ma è già invisibile e non elencabile via `manuali_read`, quindi si
-- ripulisce dal pannello Storage di Supabase o non si ripulisce affatto.
--
-- ponytail: una futura "sostituisci il PDF" che aggiornasse `storage_path` e
-- solo dopo cancellasse il vecchio file fallirebbe questa policy — la riga
-- punterebbe già al nuovo percorso, quindi l'`exists` sul vecchio file non
-- troverebbe più niente. Chi la scrive deve saperlo prima, non scoprirlo da un
-- ticket.
drop policy if exists manuali_write on storage.objects;
create policy manuali_write on storage.objects
  for insert with check (bucket_id = 'manuali' and public.is_dm());

drop policy if exists manuali_remove on storage.objects;
create policy manuali_remove on storage.objects
  for delete using (
    bucket_id = 'manuali' and public.is_dm()
    and exists (
      select 1 from public.manuals m
      where m.storage_path = storage.objects.name
        and m.campaign_id = public.my_campaign()
    )
  );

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

-- Mappe della campagna. **Pubblico**, come i ritratti e per lo stesso motivo:
-- l'immagine sta in una pagina che il realtime fa rileggere a ogni quest che
-- cambia, e un URL firmato è diverso a ogni render — il telefono di ogni
-- giocatore riscaricherebbe la mappa intera ogni volta. Il percorso sono due
-- uuid, `<uuid>/<uuid>.webp`: non si indovina.
--
-- Il prezzo sta scritto qui perché non lo si scopra dopo: **nascondere una mappa
-- la toglie dal diario, non dal web.** Chi ha già l'indirizzo continua ad
-- aprirla. La mappa che il party non deve vedere non si carica.
--
-- 5 MB per file: il browser porta il lato lungo a 2560px e converte in webp
-- prima di caricare (src/components/mappe.tsx), quindi una mappa vera sta in
-- poche centinaia di KB. Sopra quella soglia c'è un errore, non una mappa
-- grande.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mappe', 'mappe', true, 5242880, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Nessuna politica di lettura, come per i ritratti: un bucket pubblico si serve
-- da /storage/v1/object/public/... senza passare dalla RLS.

drop policy if exists mappe_write on storage.objects;
create policy mappe_write on storage.objects
  for insert with check (bucket_id = 'mappe' and public.is_dm());

-- Ristretta alla campagna come `manuali_remove`, e con lo stesso vincolo
-- sull'ordine: `eliminaMappa` cancella prima il file e poi la riga, perché è la
-- riga in `maps` a dire di quale tavolo è quel file. Invertire l'ordine
-- lascerebbe l'`exists` senza niente da trovare, e il file nel bucket per
-- sempre.
drop policy if exists mappe_remove on storage.objects;
create policy mappe_remove on storage.objects
  for delete using (
    bucket_id = 'mappe' and public.is_dm()
    and exists (
      select 1 from public.maps m
      where m.storage_path = storage.objects.name
        and m.campaign_id = public.my_campaign()
    )
  );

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

-- Le quest hanno il loro trigger e non `touch_updated_at`, perché devono tenere
-- due date: `updated_at` a ogni modifica, `status_at` **solo** quando cambia lo
-- stato. È quest'ultima che il diario mostra («Fatta il 12 giugno») e per cui
-- ordina le chiuse — con una sola colonna, correggere un refuso avrebbe
-- rinfrescato la data di una quest finita mesi prima.
create or replace function public.touch_quest()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  -- `is distinct from` e non `<>`: regge anche i null, e qui non passa mai il
  -- caso in cui un update tocca il testo lasciando lo stato dov'era.
  new.status_at = case
                    when new.status is distinct from old.status then now()
                    else old.status_at
                  end;
  return new;
end;
$$;

drop trigger if exists quests_touch on public.quests;

-- Le quest che esistevano prima della colonna `status_at` hanno preso `now()`,
-- cioè la data di questa esecuzione: direbbero di essere state chiuse oggi.
-- `updated_at` è la miglior data che abbiamo per loro, e va riportata.
--
-- **Questa riga sta esattamente qui, fra il `drop` e il `create`, e non lassù
-- accanto alla colonna**: il trigger — quello vecchio come quello nuovo —
-- riscrive `updated_at` a ogni update, e quello nuovo rimetterebbe pure
-- `status_at` al valore di prima. Fatta qui, non c'è nessun trigger di mezzo:
-- la scrittura passa così com'è.
--
-- La condizione è anche la guardia che rende la riga rieseguibile. Dopo il
-- trigger `status_at` non può più superare `updated_at`, perché ogni update
-- scrive `updated_at = now()` e per `status_at` o lo stesso istante o un valore
-- più vecchio: `>` è vero solo per le righe migrate, e solo la prima volta.
update public.quests set status_at = updated_at where status_at > updated_at;

create trigger quests_touch
  before update on public.quests
  for each row execute function public.touch_quest();

drop trigger if exists quest_notes_touch on public.quest_notes;
create trigger quest_notes_touch
  before update on public.quest_notes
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
  foreach t in array array['characters', 'session_notes', 'encounters', 'quests', 'maps'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Dopo il primo accesso non serve nessuna query: apri la campagna dall'app,
-- e chi la crea ne è il DM. Il codice invito compare nell'intestazione del party.
-- ---------------------------------------------------------------------------
