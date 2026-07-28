# Note dei giocatori sui PNG

Ognuno si segna cosa ricorda di un PNG, e decide se tenerlo per sé o darlo al
party. Ogni nota dice chi l'ha scritta e quando.

## Cosa c'è già

`/incontrati` mostra i PNG che il DM ha rivelato, con ritratto, nome, specie e le
note che il DM ha reso pubbliche (`publicNotes`). Queste sono un'altra cosa: le
scrivono i **giocatori**, e ognuno decide chi le legge.

Il precedente da seguire è `session_notes`: autore, corpo, data, con «tutti
leggono, ognuno scrive le proprie, cancella le proprie o il DM».

## 1. Il DM legge tutto, e l'etichetta deve dirlo

Scelta del tavolo: una nota non condivisa la vede comunque il DM.

**Conseguenza sull'interfaccia, non un dettaglio**: l'interruttore non può dire
«privata», perché sarebbe falso. Le due voci sono

> ○ solo io e il DM   ●   tutto il party

Più lunghe, ma vere. Un giocatore che scrive «questo tizio non mi convince» deve
sapere che il DM lo legge; scoprirlo dopo farebbe del flag un danno invece di un
servizio.

## 2. La tabella

```sql
create table if not exists public.png_notes (
  id         uuid primary key default gen_random_uuid(),
  png_id     uuid not null references public.characters on delete cascade,
  author_id  uuid not null references auth.users on delete cascade,
  body       text not null,
  shared     boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists png_notes_png_idx on public.png_notes (png_id, created_at desc);
```

`on delete cascade` su `png_id`: cancellato il PNG spariscono le sue note, invece
di restare appunti orfani su qualcuno che non esiste più.

## 3. La RLS, dove vive la regola

```sql
alter table public.png_notes enable row level security;

drop policy if exists png_notes_select on public.png_notes;
create policy png_notes_select on public.png_notes
  for select using (
    public.is_member() and (author_id = auth.uid() or shared or public.is_dm())
  );

drop policy if exists png_notes_insert on public.png_notes;
create policy png_notes_insert on public.png_notes
  for insert with check (public.is_member() and author_id = auth.uid());

drop policy if exists png_notes_delete on public.png_notes;
create policy png_notes_delete on public.png_notes
  for delete using (author_id = auth.uid() or public.is_dm());
```

La scelta del §1 sta tutta in `or public.is_dm()` della prima politica. Il resto
ricalca `session_notes`.

**Nessuna politica di `update`.** Le note si aggiungono e si cancellano, come
`session_notes`. Non è pigrizia: una nota modificabile può cambiare *dopo* che
qualcuno l'ha letta, e a un tavolo è una cosa che si nota. Chi sbaglia cancella e
riscrive, e la data lo dice.

## 4. L'attribuzione

`author_id` punta a `auth.users`, non a `members`, quindi Supabase non costruisce
la join da sé. Si leggono i membri a parte con una `listMembers()` e si associa il
nome nel componente: il gruppo è di cinque persone, è una query, e non costringe a
inventare una chiave esterna per un problema che non c'è.

Ogni nota mostra **chi** e **quando**.

## 5. Dove stanno

Sotto ogni PNG in `/incontrati`, dove il PNG già si vede: le note stanno con la
persona a cui si riferiscono, non in un elenco separato da incrociare.

Ogni PNG ha un campo per aggiungerne una, con l'interruttore del §1 accanto.
Ognuno vede il bottone per cancellare **solo sulle proprie** — e il DM su tutte,
com'è nella RLS.

## 6. Cosa non si fa

Modifica (§3). Note sui PG. Notifiche quando qualcuno condivide. Un controllo che
il PNG sia rivelato al momento della scrittura: servirebbe un'altra funzione
`security definer`, e per aggirarlo un giocatore dovrebbe indovinare l'uuid di un
PNG che non ha mai visto.

## 7. Verifica

**Non c'è logica pura nuova**, quindi non c'è un file `*.check.ts` da aggiungere:
la regola sta nella RLS e il resto è raggruppare per `png_id` e associare un nome.
Dirlo esplicitamente serve a non far cercare un check che non esiste.

Quello che va verificato, e come:

- nel browser: una nota compare col nome di chi l'ha scritta e la data; il bottone
  per cancellare c'è solo sulle proprie; l'interruttore cambia chi la vede;
- con una query, che è il controllo che conta perché la regola è nella RLS —
  entrando come **giocatore** (non come DM), `select * from png_notes` deve
  restituire le proprie e le condivise, e **non** quelle non condivise di un altro
  giocatore.
