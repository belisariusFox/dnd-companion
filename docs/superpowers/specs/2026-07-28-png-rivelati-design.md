# PNG rivelati ai giocatori

Il DM decide quali PNG il party ha incontrato. Per quelli, i giocatori vedono
ritratto, nome, specie e le note che il DM ha reso pubbliche — e nient'altro.

## Il nodo

Oggi un giocatore non può leggere la riga di un PNG:

```sql
create policy characters_select on public.characters
  for select using (public.is_member() and (kind = 'pg' or public.is_dm()));
```

E il problema **non si risolve allentando la politica**: tutto il PNG vive in una
sola colonna `data` di tipo jsonb, e la RLS lavora per righe, non per chiavi
dentro un JSON. Dare accesso alla riga per mostrare un ritratto darebbe accesso a
punti ferita, classe armatura e attacchi. Per l'oste è indifferente; per il
capitano dei banditi no — sapere che ha 52 PF esatti toglie tensione a uno
scontro, ed è precisamente ciò che quella politica esiste per impedire.

## 1. Una crepa controllata

Una funzione `security definer`, come `set_own_initiative`, che il progetto ha già
e che il suo commento chiama «l'unica crepa nel muro».

```sql
create or replace function public.png_rivelati()
returns table (id uuid, name text, species text, portrait text, note_dm text)
language sql
stable
security definer
set search_path = public
as $$
  select c.id,
         coalesce(nullif(c.data->>'name', ''), c.name),
         c.data->>'species',
         c.data->>'portrait',
         c.data->>'publicNotes'
  from public.characters c
  where c.kind = 'png'
    and coalesce((c.data->>'revealed')::boolean, false)
    and public.is_member();
$$;

revoke all on function public.png_rivelati() from public;
grant execute on function public.png_rivelati() to authenticated;
```

**Cinque colonne attraversano il confine, elencate a mano.** PF, CA e attacchi non
escono perché non c'è una riga che li nomini, non perché un filtro li scarti. La
differenza conta: un filtro si allenta per sbaglio, una lista di colonne no.

`characters_select` **non si tocca**: la riga resta invisibile ai giocatori, e
l'unica cosa che esce è ciò che questa funzione nomina.

Il `public.is_member()` dentro la funzione non è ridondante: `security definer`
scavalca la RLS, quindi senza quel controllo chiunque avesse la chiave anon
potrebbe chiamare la funzione. È lo stesso motivo per cui `set_own_initiative`
ricontrolla i permessi a mano dentro il corpo.

## 2. Due campi sulla scheda

```ts
/** Il party ha incontrato questo PNG: lo elenca /incontrati. Solo per i PNG. */
revealed?: boolean;

/**
 * Quello che il party sa di lui. Distinto da `notes`, che resta del DM:
 * «l'oste della Rana Zoppa, ci ha dato la chiave del retro» è pubblico,
 * «in realtà lavora per la Gilda» no.
 */
publicNotes?: string;
```

Due campi separati e non uno con un flag, perché servono **contemporaneamente**
sullo stesso PNG.

Entrambi validati in `hydrateCharacter`: `characters.data` è jsonb non fidato.

**Dove si toccano:**

- `revealed` — un interruttore accanto a «narrativo» in `/png`, stesso meccanismo
  di `Narrativo`, già scritto.
- `publicNotes` — un campo nella sezione «Personaggio» del form di modifica,
  **mostrato solo per i PNG**. `SheetForm` guadagna una prop `kind`: su una scheda
  di giocatore un campo «note pubbliche» sarebbe peggio che inutile, farebbe
  credere che le proprie note siano condivise.

## 3. La pagina `/incontrati`

Per tutti, DM compreso. Ritratto, nome, specie e note pubbliche di ogni PNG
rivelato.

**Nessun link alla scheda**: la scheda è la riga vera e quella resta chiusa. Un
link che porta a un 404 o a un rimbalzo è peggio di nessun link.

Senza PNG rivelati, la pagina dice che il party non ha ancora incontrato nessuno —
non una lista vuota senza spiegazione.

I dati arrivano da `listPngRivelati()` in `src/lib/data.ts`, che chiama la
funzione con `supabase.rpc("png_rivelati")`. Non passa da `hydrateCharacter`:
non è una scheda, sono cinque campi.

## 4. Cosa non entra qui

**Le note dei giocatori con autore e flag di condivisione sono la spec B**: una
tabella `png_notes` con `author_id`, `body`, `shared`, e la sua RLS — «leggi le
tue e quelle condivise, scrivi solo le tue». Ha senso solo dopo che i giocatori
vedono i PNG, ed è lì che nasce il riferimento a chi ha scritto cosa, perché è lì
che c'è una colonna a dirlo.

Nessuna notifica quando un PNG viene rivelato. Nessuna cronologia di chi è stato
rivelato quando.

## 5. Check

In `parse.check.ts`, sui due campi nuovi:

- `revealed: true` sopravvive; `"si"`, `1`, `{}` diventano `false` — `bool()`
  accetta solo `true`;
- `publicNotes` passa come stringa e viene tagliato come gli altri testi liberi;
- una scheda senza i campi resta valida: quelle di prima non li hanno.

Il resto si verifica nel browser e con una query: dopo aver rivelato un PNG,
`select * from png_rivelati()` deve restituirlo con cinque colonne e **senza** PF
né CA — che è il controllo che conta, perché è l'unica cosa che un giocatore
riceve.
