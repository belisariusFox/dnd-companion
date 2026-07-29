# Campagne: più tavoli nello stesso database

Oggi `is_member()` significa «esiste una riga in `members`», e da lì discende tutto:
sei dentro il gruppo o sei fuori, e il gruppo è uno solo. Serve poter dare il
software a un altro DM senza che veda niente di questo tavolo.

## 1. Il modello: una campagna a testa

Una persona sta in **una** campagna. Non è una limitazione da aggirare più tardi:
è la scelta che tiene tutto il resto semplice. `my_campaign()` resta uno scalare,
quindi non servono selettore di campagna, `campaign_id` nell'URL, cookie di
contesto, né pagine da riscrivere. Le schermate restano quelle di oggi.

Il prezzo: non puoi essere DM qui e giocatore al tavolo dell'amico. Se un giorno
servisse davvero, è un progetto suo, non una riga in più — la RLS smetterebbe di
essere leggibile a occhio, ed è la cosa che ci difende.

**Chi crea una campagna ne è il DM. Chi entra con un codice è un giocatore.**
L'iscrizione pubblica resta disattivata: gli account li invita chi amministra il
progetto Supabase. Il codice sceglie il tavolo, non apre la porta.

## 2. Lo schema

```sql
create table if not exists public.campaigns (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Campagna',
  -- Sei caratteri, alfabeto senza ambigui: si detta a voce.
  invite_code text not null unique,
  created_by  uuid references auth.users on delete set null,
  created_at  timestamptz not null default now()
);
```

`members` guadagna `campaign_id` **nullable**: null è uno stato vero e utile,
«ha un account, non ha ancora un tavolo». È lo stato in cui si trova l'altro DM
subito dopo il primo accesso.

```sql
alter table public.members
  add column if not exists campaign_id uuid references public.campaigns on delete set null;
```

Le cinque tabelle dei dati — `characters`, `encounters`, `manuals`,
`session_notes`, `png_notes` — guadagnano `campaign_id uuid not null` con
`on delete cascade`.

`png_notes` avrebbe potuto ricavare la campagna da `png_id → characters`, ed è
denormalizzazione tenerla anche lì. Si tiene lo stesso: la policy diventa una
condizione invece di una join, e una policy che si legge in una riga è una policy
che si controlla a occhio.

Un solo helper nuovo:

```sql
create or replace function public.my_campaign()
returns uuid language sql stable security definer set search_path = public
as $$ select campaign_id from public.members where user_id = auth.uid(); $$;
```

## 3. Il default che azzera il diff applicativo

```sql
alter table public.characters alter column campaign_id set default public.my_campaign();
```

Un default può chiamare una funzione. Quindi i cinque `.insert()` in
`src/app/actions.ts` **non si toccano**: la campagna la mette il database.

**Attenzione all'ordine, o la migrazione fallisce.** `add column ... not null
default public.my_campaign()` in un colpo solo non funziona: `my_campaign()` è
`stable`, quindi Postgres valuta il default **una volta sola** e lo usa per tutte
le righe esistenti — e la migrazione gira nel SQL Editor, dove `auth.uid()` è
null. Risultato: null in una colonna `not null`, errore.

L'ordine giusto è tre passi separati, per ognuna delle cinque tabelle:

1. `add column campaign_id uuid` (nullable, senza default)
2. `update ... set campaign_id = <id della campagna esistente>`
3. `alter column campaign_id set default public.my_campaign()`, poi `set not null`,
   poi la chiave esterna

## 4. La RLS

**La regola, prima delle policy:** il predicato di campagna va in AND su **ogni
policy di ogni comando**, non solo sulle `select`.

`characters_update` oggi è `using (owner_id = auth.uid() or public.is_dm())`. La
policy di select non protegge l'update, e `is_dm()` da solo dice «sono un DM»,
non «sono il DM di questo tavolo»: senza il predicato, il DM dell'altra campagna
può riscrivere schede che non può nemmeno vedere.

`is_dm()` invece non cambia. Una persona ha una riga sola in `members`, quindi
`is_dm() and campaign_id = public.my_campaign()` dice già la cosa giusta.

`is_member()` sopravvive solo dove non c'è una colonna da confrontare. Dove c'è,
`campaign_id = public.my_campaign()` la sostituisce ed è più stretto: se
`my_campaign()` è null il confronto vale NULL, quindi falso. **Chi non ha
campagna vede zero righe ovunque per costruzione, non perché un filtro lo
escluda** — e un filtro si può allentare per sbaglio.

### campaigns

```sql
alter table public.campaigns enable row level security;

create policy campaigns_select on public.campaigns
  for select using (id = public.my_campaign());
```

Nessuna policy di insert, update o delete: una campagna nasce solo dalla funzione
del §5. Il codice invito lo vede tutto il tavolo e va bene — chi è già dentro non
guadagna niente a leggerlo, e senza un account non serve comunque a nulla.

### members

```sql
create policy members_select on public.members
  for select using (user_id = auth.uid() or campaign_id = public.my_campaign());
```

`or user_id = auth.uid()` non è di comodo, è obbligatorio: con il solo confronto
di campagna, chi non ha ancora un tavolo non leggerebbe **nemmeno la propria
riga**, `currentMember()` tornerebbe null e la schermata d'ingresso non
comparirebbe mai. Il caso limite è esattamente il primo accesso dell'altro DM.

```sql
create policy members_update_self on public.members
  for update using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and role = (select role from public.members where user_id = auth.uid())
    and campaign_id is not distinct from public.my_campaign()
  );
```

La riga sul `campaign_id` è nuova: senza, questa policy — che esiste per far
cambiare a ciascuno il proprio nome — lascerebbe anche cambiarsi tavolo con una
`update` diretta. `is not distinct from` e non `=` perché deve valere anche
quando entrambi sono null, cioè per chi sta modificando il proprio nome prima di
entrare in una campagna.

### characters

```sql
create policy characters_select on public.characters
  for select using (campaign_id = public.my_campaign() and (kind = 'pg' or public.is_dm()));

create policy characters_insert on public.characters
  for insert with check (
    campaign_id = public.my_campaign() and owner_id = auth.uid() and (kind = 'pg' or public.is_dm())
  );

create policy characters_update on public.characters
  for update using (campaign_id = public.my_campaign() and (owner_id = auth.uid() or public.is_dm()))
  with check (campaign_id = public.my_campaign() and (kind = 'pg' or public.is_dm()));

create policy characters_delete on public.characters
  for delete using (campaign_id = public.my_campaign() and (owner_id = auth.uid() or public.is_dm()));
```

Il `campaign_id` nel `with check` dell'update fa un secondo lavoro: impedisce di
spostare una scheda in un'altra campagna.

### session_notes, png_notes, encounters, manuals

Stessa sostituzione, con il predicato aggiunto anche dove prima non c'era nulla
(le `delete` che si reggevano sul solo `author_id`, la `encounters_write` che si
reggeva sul solo `is_dm()`).

```sql
create policy encounters_write on public.encounters
  for all using (public.is_dm() and campaign_id = public.my_campaign())
  with check (public.is_dm() and campaign_id = public.my_campaign());
```

`manuals_update` oggi non ha `with check`: gliene serve uno, o un DM potrebbe
spostare un manuale nella campagna di un altro.

## 5. Le funzioni `security definer`

Sono quattro, e vanno guardate una per una: **`security definer` scavalca la
RLS**, quindi lì dentro il predicato di campagna esiste solo se lo si scrive a
mano.

### Le due esistenti, da correggere

`set_own_initiative` in due punti — il controllo sulla scheda
(`public.is_member()` → `campaign_id = public.my_campaign()`) e la ricerca dello
scontro:

```sql
select * into e from public.encounters
 where active and campaign_id = public.my_campaign() limit 1;
```

`png_rivelati()`: `and public.is_member()` → `and c.campaign_id = public.my_campaign()`.
Non è una condizione in più, è la stessa resa più stretta — `is_member()` era la
guardia contro chi ha solo la chiave anon, e la campagna la comprende.

### Le due nuove

```sql
-- Ritorna il codice: è l'unica cosa che il DM deve fare subito dopo.
create or replace function public.crea_campagna(p_nome text)
returns text language plpgsql security definer set search_path = public
as $$
declare
  -- Niente 0/O e 1/I/L: un codice si detta a voce.
  alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_nome text := nullif(btrim(p_nome), '');
  v_codice text;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Serve una sessione.' using errcode = '42501'; end if;
  if v_nome is null then raise exception 'Serve un nome.' using errcode = 'P0001'; end if;

  -- Senza questo controllo un secondo `crea` porterebbe via il DM al primo
  -- tavolo, e le sue righe resterebbero dietro invisibili a chiunque, lui compreso.
  if exists (select 1 from members where user_id = auth.uid() and campaign_id is not null) then
    raise exception 'Sei già in una campagna.' using errcode = 'P0001';
  end if;

  loop
    select string_agg(substr(alfabeto, 1 + floor(random() * length(alfabeto))::int, 1), '')
      into v_codice from generate_series(1, 6);
    exit when not exists (select 1 from campaigns where invite_code = v_codice);
  end loop;

  insert into campaigns (name, invite_code, created_by)
  values (left(v_nome, 60), v_codice, auth.uid()) returning id into v_id;

  update members set campaign_id = v_id, role = 'dm' where user_id = auth.uid();
  if not found then raise exception 'Account senza riga in members.' using errcode = 'P0002'; end if;

  return v_codice;
end $$;

create or replace function public.entra_campagna(p_codice text)
returns text language plpgsql security definer set search_path = public
as $$
declare camp public.campaigns%rowtype;
begin
  if auth.uid() is null then raise exception 'Serve una sessione.' using errcode = '42501'; end if;
  if exists (select 1 from members where user_id = auth.uid() and campaign_id is not null) then
    raise exception 'Sei già in una campagna.' using errcode = 'P0001';
  end if;

  select * into camp from campaigns where invite_code = upper(btrim(p_codice));
  if not found then raise exception 'Codice non valido.' using errcode = 'P0002'; end if;

  -- Il ruolo è scritto qui, non passato da fuori: chi entra col codice è un giocatore.
  update members set campaign_id = camp.id, role = 'player' where user_id = auth.uid();
  return camp.name;
end $$;

revoke all on function public.my_campaign(), public.crea_campagna(text), public.entra_campagna(text) from public;
grant execute on function public.my_campaign(), public.crea_campagna(text), public.entra_campagna(text) to authenticated;
```

`crea_campagna` deve essere `security definer` per un motivo preciso:
`members_update_self` vieta di cambiarsi il ruolo, e fa bene. Senza questa
funzione nessuno potrebbe mai diventare DM.

`entra_campagna` lo deve essere per un motivo diverso: la riga di un tavolo di
cui non fai parte è invisibile, quindi senza scavalcare la RLS non potresti
nemmeno **cercare** il codice.

Il `raise` annulla anche la `insert` già eseguita: la funzione è una transazione.

**Il tetto, dichiarato.** Il codice è 31⁶ ≈ 887 milioni e non ha limite di
tentativi. Regge perché l'iscrizione pubblica è chiusa: per provare a indovinare
serve già un account invitato. Se un giorno si aprono le iscrizioni, quel numero
diventa l'unica difesa e serve un limite — va scritto come commento `ponytail:`
sulla funzione, dove lo troverà chi apre il signup.

`handle_new_user` non cambia: continua a creare la riga in `members` con
`campaign_id` null, che è esattamente lo stato «registrato, nessun tavolo».

## 6. L'indice dello scontro

```sql
drop index if exists public.encounters_one_active_idx;
create unique index encounters_one_active_idx
  on public.encounters (campaign_id) where active;
```

Oggi è `unique (active) where active`: **uno scontro attivo al mondo**. Con un
tavolo solo era la regola giusta; con due, il primo che apre un combattimento
blocca tutti gli altri, e l'errore salterebbe fuori in partita.

## 7. Lo storage

`manuali_read` oggi è `bucket_id = 'manuali' and public.is_member()`. Con un
tavolo solo non era niente; con due significa che l'altro DM può fare `.list()`
sul bucket e scaricarsi i PDF di questo. Diventa:

```sql
create policy manuali_read on storage.objects
  for select using (
    bucket_id = 'manuali'
    and exists (
      select 1 from public.manuals m
      where m.storage_path = storage.objects.name
        and m.campaign_id = public.my_campaign()
    )
  );
```

**Nessun percorso da cambiare e nessun file da spostare.** Mettere il
`campaign_id` nel path sarebbe stato più diretto da leggere, ma avrebbe imposto
di spostare i file già caricati con l'API di storage — una migrazione manuale
fuori dal file SQL, che è il tipo di passo che si dimentica.

`manuali_write` resta `is_dm()`: l'upload (`src/components/manual-add.tsx`)
scrive il file prima che la riga in `manuals` esista, quindi un `exists` qui
rifiuterebbe ogni caricamento. `manuali_remove` invece si stringe alla
campagna:

```sql
create policy manuali_remove on storage.objects
  for delete using (
    bucket_id = 'manuali' and public.is_dm()
    and exists (
      select 1 from public.manuals m
      where m.storage_path = storage.objects.name
        and m.campaign_id = public.my_campaign()
    )
  );
```

Funziona esattamente perché l'ordine di `eliminaManuale` è invertito: cancella
**prima il file e poi la riga**. Con l'ordine opposto — riga cancellata prima
del file — l'`exists` qui sopra non avrebbe mai trovato niente al momento della
`remove()`, e la policy sarebbe dovuta restare larga come `manuali_write`. Con
l'ordine attuale la riga esiste ancora quando lo storage cancella il file:
l'`exists` combacia nel percorso legittimo, e il DM di un'altra campagna —
privo di una riga `manuals` che punti a questo percorso — non passa la policy
nemmeno indovinando `<uuid>/<slug>.pdf`. Il tetto che prima restava accettato
(quel DM poteva cancellare indovinando il percorso) si chiude qui.

C'è anche una seconda ragione, indipendente dalla policy di delete, per cui
l'ordine è quello e non il contrario: la Storage API cancella con
`delete ... returning`, che in Postgres applica anche le policy di select
(`manuali_read`). Con la riga già sparita, `manuali_read` non troverebbe più
niente da far combaciare e il PDF resterebbe nel bucket senza che nessuno se ne
accorga.

Il residuo che rimane: un file caricato la cui riga `manuals` non è mai stata
creata (upload riuscito, insert fallito) non è più cancellabile da qui — ma è
già invisibile e non elencabile via `manuali_read`, quindi si ripulisce dal
pannello Storage di Supabase o non si ripulisce affatto.

`ritratti_write` non cambia: bucket pubblico, percorso con due uuid, e fra
campagne non cambia nulla rispetto a oggi.

## 8. La migrazione

Un blocco in fondo a `supabase/schema.sql`, da eseguire una volta:

1. `insert into campaigns (name, invite_code, created_by)` per il tavolo attuale
2. `update members set campaign_id = <id>` — non tutti: solo chi ha lasciato una
   traccia nel database (una scheda posseduta, una nota d'autore, un manuale
   aggiunto, uno scontro creato), più il `created_by` della campagna. Ruoli
   invariati. Chi ha un account e nient'altro — un ospite invitato per provare
   il software — resta fuori, e ci entra dopo con il codice invito
3. `update <tabella> set campaign_id = <id>` per le cinque tabelle
4. default, `not null` e chiave esterna (§3)

Va scritto in modo che rieseguirlo non crei una seconda campagna: `where not
exists (select 1 from campaigns)` come guardia, coerente con il resto del file
che è già rieseguibile.

## 9. L'app

La navigazione vive tutta in `src/app/page.tsx`. Quindi il controllo sta lì e
basta: se `member.campaign_id` è null, al posto del party compare **Crea
campagna** / **Entra con un codice**. Non serve un gate altrove — senza campagna
non c'è un link da cliccare, e le altre pagine sarebbero comunque vuote per RLS.

Un gate nel `proxy.ts` costerebbe una query in più su ogni richiesta, incluse le
RSC, per un caso che capita una volta per persona.

Il resto:

- `currentMember()` seleziona anche `campaign_id`
- una lettura di `campaigns` per mostrare nome e codice invito nell'intestazione
  del DM
- due server action, `creaCampagna` ed `entraInCampagna`, che chiamano le due rpc
  e traducono gli `errcode` in messaggi
- un componente per la schermata d'ingresso

Nessun URL nuovo, nessun selettore, nessun cookie.

## 10. Cosa non si fa

Uscire da una campagna, cambiarla, stare in due, rigenerare il codice,
rinominare o cancellare una campagna, un elenco delle campagne, ruoli oltre
`dm`/`player`.

In particolare **niente «esci dalla campagna»**: con l'iscrizione chiusa ci si
finisce solo digitando un codice valido, che per sbaglio non capita, e si
corregge con una riga di SQL. Diventa da fare quando servirà passare da un tavolo
all'altro davvero — e a quel punto la domanda vera è il §1, non un bottone.

## 11. Verifica

**Nessuna logica pura nuova, quindi nessun file `*.check.ts` da aggiungere**: la
regola sta tutta nella RLS. Vale scriverlo, per non far cercare un check che non
esiste.

Quello che conta si verifica in SQL, entrando **come l'altro DM** e non come
questo:

- `select count(*) from characters;` → solo le sue
- `select count(*) from members;` → solo il suo tavolo
- `select * from storage.objects where bucket_id = 'manuali';` → zero righe
- aprire uno scontro mentre l'altro tavolo ne ha già uno attivo → deve
  funzionare. È il test dell'indice del §6, ed è quello che salterebbe fuori solo
  in partita.
- `select public.crea_campagna('Seconda');` da un account che ha già una campagna
  → deve dare «Sei già in una campagna.»
- `update members set campaign_id = '<uuid della campagna altrui>' where user_id = auth.uid();`
  → deve toccare zero righe (§4, `members_update_self`)
