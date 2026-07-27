# Ritratto del personaggio

Un riquadro immagine per ogni PG, riempibile con una foto o con un disegno fatto
nell'app. La stessa immagine diventa un avatar tondo nella lista del party, dove
compare anche il nome del giocatore.

## Perché

Al tavolo la lista party è la schermata che il DM tiene aperta. Cinque righe di
testo si assomigliano tutte: l'occhio cerca una faccia. E il nome del giocatore
risponde alla domanda vera («di chi è questa scheda»), che il nome del
personaggio non risponde — i PG cambiano, Gargantua no.

## Cosa esiste già

- `Character.playerName` c'è, è modificabile dal form (`sheet-form.tsx:66`) e la
  scheda lo stampa (`character-sheet.tsx:146`). **Manca solo nella lista party.**
- Il caricamento diretto dal browser al bucket è già scritto in
  `manual-add.tsx`: il file va nello storage dal client, e alla server action
  arriva solo il percorso. Un ritratto riusa lo schema identico.
- `src/lib/storage.ts` è il precedente per «costanti del bucket in un file loro».
- `ui.tsx` non ha `"use client"`: un avatar messo lì resta renderizzabile dal
  server, senza trascinare la lista party in un bundle client.

---

## 1. Dove vive l'immagine

Bucket nuovo `ritratti`, **pubblico**, mime ristretto a `image/webp`, tetto
300 KB per file.

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ritratti', 'ritratti', true, 307200, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Scrive chi è al tavolo. Un file caricato è inerte finché una scheda non lo
-- punta, e il puntarlo è già protetto da characters_update.
drop policy if exists ritratti_write on storage.objects;
create policy ritratti_write on storage.objects
  for insert with check (bucket_id = 'ritratti' and public.is_member());
```

Nessuna politica di lettura: un bucket pubblico si serve da
`/storage/v1/object/public/…` senza autenticazione e senza passare dalla RLS.

Nessuna politica di cancellazione, perché **non si cancella niente** (vedi §5).

Percorso: `<id-personaggio>/<uuid>.webp`. La cartella per personaggio rende il
bucket leggibile a occhio nella dashboard di Supabase e lascia la porta aperta a
una policy per proprietario, se un giorno servisse.

### Il campo nella scheda

```ts
/**
 * Ritratto: **percorso** dentro il bucket `ritratti`, non un URL.
 * L'indirizzo lo compone urlRitratto() in src/lib/portrait.ts.
 */
portrait?: string | null;
```

Il percorso e non l'URL, per due motivi. Quello che conta: `characters.data` è
jsonb non fidato, e un URL intero salvato lì dentro farebbe scaricare al browser
di tutto il tavolo un host scelto da chi ha scritto in quel campo — una scheda
diventerebbe un vettore per tracciare gli altri giocatori. `hydrateCharacter`
valida la forma del percorso e scarta tutto il resto. Quello secondario: il
bucket può diventare privato domani senza migrare i dati.

```ts
// src/game/parse.ts
const RITRATTO = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/;
export const portraitPath = (v: unknown): string | null =>
  typeof v === "string" && RITRATTO.test(v) ? v : null;
```

Da agganciare in `hydrateCharacter` come riga esplicita
(`portrait: portraitPath(c.portrait)`): lo spread `...c` da solo lo lascerebbe
passare senza controlli.

---

## 2. Un percorso, due produttori

Foto e disegno producono la stessa cosa — un `Blob`. Quindi una sola catena, e
il disegno non è un secondo sistema:

```
Blob ─→ aQuadrato() ─→ upload nel bucket ─→ salvaRitratto(id, percorso)
        ritaglio quadrato
        al centro, 512px, webp q0.85
```

`aQuadrato` (`createImageBitmap` + canvas + `toBlob`) porta i 4 MB della foto di
un telefono a ~50 KB. Il guadagno non è solo la banda: **un file solo serve sia
l'avatar da 40px sia il riquadro della scheda**, quindi non esiste una pipeline
di miniature da mantenere. Il ritaglio è quadrato e centrato, non schiacciato:
un `object-cover` nel CSS sistema l'inquadratura a schermo, ma il file salvato
deve essere già quadrato o il ritratto esce deformato altrove (PDF, stampa).

Il controllo di dimensione resta anche dopo la riduzione: se un'immagine
patologica supera i 300 KB, l'errore lo dice invece di farlo dire allo storage
in inglese. Stesso trattamento di `spiega()` in `manual-add.tsx`.

---

## 3. Il disegno

`<canvas>` 512×512 dentro un `<dialog>` nativo: `showModal()` regala Esc, il
focus trap e lo sfondo inerte senza una libreria e senza gestire lo stato di
apertura a mano.

Comandi: 5 colori (nero, rosso, blu, verde, ocra), gomma, annulla, pulisci
tutto. Il dialog si chiude con **Conferma** — che è il momento in cui parte
`toBlob` e la catena di §2 — oppure con Esc, che butta il disegno senza salvare.

**La gomma dipinge col colore della carta** invece di usare
`globalCompositeOperation = 'destination-out'`. Nessuna trasparenza nel webp,
nessun secondo percorso di codice: una gomma è un tratto come gli altri, con un
colore diverso. Il disegno resta su fondo chiaro anche in tema scuro, come una
foto dentro una cornice.

**Annulla tiene i tratti, non i pixel.** Uno stack di `ImageData` costerebbe
1 MB per passo (512×512×4 byte) e su un telefono è memoria buttata. Invece:

```ts
type Tratto = { colore: string; spessore: number; punti: { x: number; y: number }[] };
```

Una lista di tratti, e `ridisegna()` che riempie il fondo e li ripercorre.
`annulla` fa `tratti.pop()` e ridisegna; `pulisci` svuota la lista. `ridisegna`
serve comunque per l'annulla, quindi la lista di tratti non è codice in più
rispetto allo stack di pixel: è meno codice e meno memoria.

Il tratto in corso si disegna direttamente sul canvas mentre il dito si muove, e
finisce nella lista al `pointerup`.

---

## 4. Dove si vede

### Riquadro nella scheda (in lettura, non nel form)

Il ritratto ha la sua azione, `salvaRitratto(characterId, percorso)`, costruita
sul `mutateCharacter` che già esiste — come `impostaConcentrazione` e
`impostaIspirazione`. Conseguenza voluta: si cambia il ritratto dalla scheda
normale, si vede subito, senza entrare in modifica e senza premere Salva.

Chi può scriverlo lo decide la RLS su `characters` (proprietario o DM), non il
componente. Il componente nasconde i bottoni a chi non può, con la stessa
condizione `canEdit` già usata nella lista party.

L'azione controlla che il percorso stia nella cartella del personaggio giusto
(`percorso.startsWith(id + "/")`). Una riga, e la cartella diventa autoritativa:
senza, una scheda potrebbe puntare al file nella cartella di un'altra — innocuo,
ma è il tipo di stranezza che poi costa mezz'ora a capire.

Il riquadro sta nel blocco Identità, dove c'è già `Giocatore`. Senza ritratto è
un segnaposto cliccabile, non uno spazio vuoto.

`character-sheet.tsx` serve anche i PNG, quindi **i mostri prendono il ritratto
gratis**: nessuna condizione sul `kind`, e il DM può disegnare la faccia del
mostro invece di descriverla.

### Avatar nella lista party

`size-10`, `rounded-full`, `object-cover`, `<img>` semplice.

**Non `next/image`**: ottimizzerebbe un webp da 512px che abbiamo già ridotto
noi, e pretenderebbe `images.remotePatterns` per l'host Supabase in
`next.config.ts`. Due costi per zero guadagno.

Senza ritratto: l'iniziale del nome del personaggio su `bg-paper-sunken`, così
la riga non cambia altezza tra chi ce l'ha e chi no.

Sopra il nome del PG, il nome del giocatore in `label-caps`:

```
┌────┐  GARGANTUA
│ GR │  Grog
└────┘  Nanico · Barbaro 5 · liv. 5
```

Sopra e non in coda alla seconda riga: quella riga ha `truncate`, e su telefono
il nome del giocatore sarebbe il primo a sparire.

---

## 5. Cosa non si fa, e quando aggiungerlo

**Non si cancella niente.** Cambiare ritratto lascia il vecchio file orfano nel
bucket. Sei personaggi, qualche cambio a testa, 50 KB l'uno, contro 1 GB di
piano free: il codice per cancellare (più una politica di delete, più il caso
del file già sparito) costa più dello spazio che recupera. Da aggiungere se un
giorno lo storage si avvicina al limite — si svuota a mano dalla dashboard.

Restano fuori: ritaglio interattivo (zoom e trascina), disegno sopra la foto,
spessori di tratto multipli, miniature di più dimensioni, ritratto dentro il PDF
ufficiale. Nessuno di questi blocca gli altri: si aggiungono dopo senza toccare
quello che c'è.

---

## 6. File toccati

| File | Cosa |
|---|---|
| `supabase/schema.sql` | bucket `ritratti` + politica di insert |
| `src/game/character.ts` | campo `portrait` |
| `src/game/parse.ts` | `portraitPath()`, agganciato in `hydrateCharacter` |
| `src/game/parse.check.ts` | i check di §7 |
| `src/lib/portrait.ts` (nuovo) | costanti bucket, `percorsoRitratto`, `urlRitratto` |
| `src/components/portrait.tsx` (nuovo) | riquadro, `<dialog>` del disegno, `aQuadrato` |
| `src/components/ui.tsx` | `Avatar` (senza `"use client"`, resta lato server) |
| `src/app/actions.ts` | `salvaRitratto` |
| `src/app/page.tsx` | avatar + nome giocatore nella riga |
| `src/components/character-sheet.tsx` | riquadro nel blocco Identità |

`aQuadrato` sta nel componente e non in `src/lib/portrait.ts` perché tocca il
DOM: `portrait.ts` deve restare importabile dal server, come `storage.ts`.

## 7. Check

In `src/game/parse.check.ts`, sul validatore — che è il punto dove passano dati
non fidati:

- un percorso valido sopravvive;
- un URL intero (`https://…/x.webp`) viene scartato → `null`;
- una traversata (`../altro/x.webp`) viene scartata;
- un'estensione diversa (`.svg`, che sarebbe eseguibile in un `<img>`) viene
  scartata;
- `hydrateCharacter` con `portrait` malformato restituisce comunque una scheda
  usabile, senza lanciare.

`percorsoRitratto()` produce un percorso che `portraitPath()` accetta: i due
sono l'andata e il ritorno della stessa forma e devono restare d'accordo.
