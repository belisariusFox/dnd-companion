# Ritratto del personaggio — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ogni PG ha un ritratto — foto caricata o disegno fatto nell'app — che compare nella scheda e come avatar tondo nella lista party, dove appare anche il nome del giocatore.

**Architecture:** Foto e disegno producono la stessa cosa, un `Blob`, quindi esiste una sola catena: `Blob → ritaglio quadrato 512px webp → upload nel bucket → server action che salva il percorso`. Nella scheda si salva **il percorso**, non l'URL, perché `characters.data` è jsonb non fidato. L'immagine ridotta a 512px serve sia il riquadro della scheda sia l'avatar da 40px, quindi non esiste pipeline di miniature.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind 4, Supabase Storage (bucket pubblico), `<canvas>` + pointer events, `<dialog>` nativo. Zero dipendenze nuove.

**Spec:** `docs/superpowers/specs/2026-07-27-ritratto-personaggio-design.md`

## Global Constraints

- **Italiano** per nomi di funzioni/variabili nuove, commenti e testo a schermo, come tutto il resto del codice.
- **Nessuna dipendenza nuova.** Il disegno è canvas + pointer events, il modale è `<dialog>` nativo.
- **Import relativi con estensione `.ts`** in ogni modulo raggiunto da `pnpm check` (`src/check.ts` e ciò che importa): Node esegue il TypeScript senza risolvere l'alias `@/`. Nei componenti React `@/` va bene.
- **Nessun framework di test.** La verifica del codice puro sono `assert` di `node:assert/strict` in un file `*.check.ts` elencato in `src/check.ts`. La UI si verifica nel browser.
- **Cancella con `node --run` niente:** i comandi sono `pnpm check`, `pnpm lint`, `npx tsc --noEmit`, `pnpm build`.
- **Node 22.18+** (`nvm use` se `pnpm check` dà `node: bad option`).
- **`portrait` contiene un percorso** `<uuid>/<uuid>.webp`, mai un URL. Nessuna task deve salvare un URL in quel campo.
- **`git push` e merge solo su richiesta esplicita di Luca.** I commit locali per task vanno bene.

---

### Task 1: Il campo `portrait` e il suo validatore

Il pezzo che tocca dati non fidati, quindi va per primo e con gli assert davanti.

**Files:**
- Modify: `src/game/character.ts` (dopo `playerName`, ~riga 172)
- Modify: `src/game/parse.ts` (nuovo export + una riga in `hydrateCharacter`, ~riga 244)
- Test: `src/game/parse.check.ts` (in coda, prima del `console.log` finale)

**Interfaces:**
- Produces: `portraitPath(v: unknown): string | null` da `src/game/parse.ts`; campo `Character.portrait?: string | null`.

- [ ] **Step 1: Scrivi gli assert che devono fallire**

In `src/game/parse.check.ts`, aggiungi `portraitPath` all'import esistente da `./parse.ts`, poi inserisci questo blocco **prima** della riga `console.log("✓ validatori ok");`:

```ts
// --- Ritratto -------------------------------------------------------------
// `characters.data` è jsonb non fidato e questo percorso finisce dentro un
// <img> visto da tutto il tavolo: i casi che contano sono quelli sbagliati.

const RITRATTO_OK =
  "3f2b1c8a-0d4e-4f6a-9b1e-7c5d2a8f0b31/a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d.webp";
assert.equal(portraitPath(RITRATTO_OK), RITRATTO_OK, "un percorso valido passa intatto");

// Il caso che conta davvero: un URL intero farebbe contattare al browser di
// ogni giocatore un host scelto da chi ha scritto nel campo.
assert.equal(portraitPath("https://tracker.example/x.webp"), null);
assert.equal(portraitPath("//tracker.example/x.webp"), null);
assert.equal(portraitPath("data:image/webp;base64,AAAA"), null);

// Traversata fuori dalla cartella del personaggio.
assert.equal(portraitPath("../altro/x.webp"), null);
assert.equal(
  portraitPath("3f2b1c8a-0d4e-4f6a-9b1e-7c5d2a8f0b31/../../etc/x.webp"),
  null,
);

// Estensione diversa: un .svg in un <img> esegue script.
assert.equal(
  portraitPath("3f2b1c8a-0d4e-4f6a-9b1e-7c5d2a8f0b31/a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d.svg"),
  null,
);

// Forma giusta ma incompleta.
assert.equal(portraitPath("a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d.webp"), null, "manca la cartella");
assert.equal(portraitPath(""), null);

// Non stringhe: arrivano dal database, non da un form.
assert.equal(portraitPath(undefined), null);
assert.equal(portraitPath(null), null);
assert.equal(portraitPath(42), null);
assert.equal(portraitPath({ path: RITRATTO_OK }), null);

// hydrateCharacter non deve cadere su un ritratto malformato: una scheda con un
// percorso sbagliato resta usabile, semplicemente senza faccia.
assert.equal(hydrateCharacter({ portrait: "https://tracker.example/x.webp" }, "id-4").portrait, null);
assert.equal(hydrateCharacter({ portrait: RITRATTO_OK }, "id-4").portrait, RITRATTO_OK);
assert.equal(hydrateCharacter({}, "id-4").portrait, null, "assente = niente ritratto, non undefined");
```

- [ ] **Step 2: Esegui e verifica che fallisca**

```bash
pnpm check
```

Atteso: fallisce alla compilazione con `portraitPath` non esportato da `./parse.ts`. Se invece dà `node: bad option`, sei su Node 18: `nvm use` e ripeti.

- [ ] **Step 3: Aggiungi il campo al modello**

In `src/game/character.ts`, dentro `type Character`, subito dopo `playerName?: string;`:

```ts
  /**
   * Ritratto del personaggio: **percorso** dentro il bucket `ritratti`, mai un
   * URL intero. L'indirizzo lo compone `urlRitratto()` in src/lib/portrait.ts.
   * Il perché del percorso invece dell'URL sta sul validatore, in parse.ts.
   */
  portrait?: string | null;
```

- [ ] **Step 4: Scrivi il validatore**

In `src/game/parse.ts`, accanto agli altri validatori di campo (dopo `const rowId = …`, ~riga 38):

```ts
/**
 * Percorso di un ritratto, validato: `<uuid>/<uuid>.webp` e nient'altro.
 *
 * Nella scheda si salva il percorso e non l'URL per questo motivo qui.
 * `characters.data` è jsonb: ci arriva quello che c'era scritto nel database, e
 * quel valore finisce nell'attributo `src` di un <img> che vede tutto il tavolo.
 * Un URL intero salvato lì dentro trasformerebbe la lista party in un modo per
 * far contattare a ogni giocatore un host scelto da altri. La lista bianca
 * chiude anche `..` (uscire dalla cartella) e le estensioni diverse da .webp
 * (un .svg dentro un <img> esegue script).
 */
const RITRATTO = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/;

export const portraitPath = (v: unknown): string | null =>
  typeof v === "string" && RITRATTO.test(v) ? v : null;
```

- [ ] **Step 5: Aggancialo a `hydrateCharacter`**

In `hydrateCharacter`, dentro l'oggetto restituito, accanto alle altre righe esplicite (per esempio dopo `originBoosts: …`):

```ts
    // Riga esplicita e non lasciata allo spread `...c`: è l'unico punto dove il
    // percorso viene controllato prima di finire in un <img>.
    portrait: portraitPath(c.portrait),
```

- [ ] **Step 6: Esegui e verifica che passi**

```bash
pnpm check
```

Atteso: `✓ validatori ok` e nessun assert rotto.

- [ ] **Step 7: Controlla tipi e lint**

```bash
pnpm lint && npx tsc --noEmit
```

Atteso: pulito. Se `tsc` si lamenta di rotte inesistenti sotto `.next/types`, sono avanzi: `rm -rf .next/types` e ripeti.

- [ ] **Step 8: Commit**

```bash
git add src/game/character.ts src/game/parse.ts src/game/parse.check.ts
git commit -m "feat: campo portrait sulla scheda, con validatore del percorso"
```

---

### Task 2: Costanti del bucket e indirizzo pubblico

**Files:**
- Create: `src/lib/portrait.ts`
- Create: `src/lib/portrait.check.ts`
- Modify: `src/check.ts` (una riga in coda alla lista)

**Interfaces:**
- Consumes: `portraitPath` da Task 1.
- Produces: da `src/lib/portrait.ts` — `BUCKET_RITRATTI: string`, `LATO: number` (512), `LIMITE_KB: number` (300), `percorsoRitratto(characterId: string): string`, `urlRitratto(percorso: string): string`.

- [ ] **Step 1: Scrivi il check che deve fallire**

Crea `src/lib/portrait.check.ts`:

```ts
/**
 * Andata e ritorno del percorso di un ritratto: `pnpm check`.
 *
 * `percorsoRitratto()` scrive la forma, `portraitPath()` la riconosce, e stanno
 * in due file diversi — uno lato storage, uno lato validazione. Se qualcuno
 * cambia estensione o cartella da una parte sola, i ritratti nuovi vengono
 * scartati in lettura e il riquadro resta vuoto senza un errore da nessuna
 * parte: un guasto silenzioso, quindi vale un assert.
 *
 * `urlRitratto()` non è qui: legge la variabile d'ambiente, che in `pnpm check`
 * non esiste. È concatenazione di stringhe e la sua verifica è che l'immagine
 * si veda nel browser.
 */
import assert from "node:assert/strict";
import { portraitPath } from "../game/parse.ts";
import { percorsoRitratto } from "./portrait.ts";

const ID = "3f2b1c8a-0d4e-4f6a-9b1e-7c5d2a8f0b31";
const percorso = percorsoRitratto(ID);

assert.equal(portraitPath(percorso), percorso, "quello che scriviamo, lo rileggiamo");
assert.ok(percorso.startsWith(`${ID}/`), "la cartella è il personaggio: lo controlla salvaRitratto");
assert.ok(percorso.endsWith(".webp"));

// Due chiamate non danno lo stesso file: sostituire un ritratto non deve
// sovrascrivere il precedente mentre un altro dispositivo lo sta ancora leggendo.
assert.notEqual(percorsoRitratto(ID), percorsoRitratto(ID));

console.log("✓ ritratto ok");
```

Aggiungi in coda a `src/check.ts`:

```ts
import "./lib/portrait.check.ts";
```

- [ ] **Step 2: Esegui e verifica che fallisca**

```bash
pnpm check
```

Atteso: fallisce perché `./portrait.ts` non esiste.

- [ ] **Step 3: Scrivi il modulo**

Crea `src/lib/portrait.ts`. **Import relativo con `.ts`**, perché questo file è raggiunto da `pnpm check`:

```ts
/**
 * Nomi e limiti del bucket dei ritratti, sul modello di storage.ts: le costanti
 * servono sia al server (comporre l'indirizzo) sia al browser (caricare il file).
 */
import { SUPABASE_URL } from "./env.ts";

/** Bucket **pubblico**: le politiche stanno in supabase/schema.sql. */
export const BUCKET_RITRATTI = "ritratti";

/**
 * Lato del quadrato salvato. Uno solo, non tre: 512px bastano al riquadro della
 * scheda, e sono il motivo per cui l'avatar da 40px non ha bisogno di una
 * miniatura sua. Un file, due usi, nessuna pipeline da mantenere.
 */
export const LATO = 512;

/** Un 512px in webp sta in ~50 KB: oltre i 300 c'è qualcosa che non torna. */
export const LIMITE_KB = 300;

/**
 * Una cartella per personaggio: il bucket si legge a occhio nella dashboard di
 * Supabase, e il nome del file è nuovo ogni volta perché sostituire un ritratto
 * non deve sovrascrivere quello che un altro dispositivo sta ancora scaricando.
 */
export const percorsoRitratto = (characterId: string) =>
  `${characterId}/${crypto.randomUUID()}.webp`;

/**
 * Indirizzo pubblico del file. Un bucket pubblico si serve senza autenticazione
 * e senza passare dalla RLS, quindi l'URL è stabile e il browser lo mette in
 * cache — che è tutto il motivo per cui il bucket è pubblico invece che firmato.
 */
export const urlRitratto = (percorso: string) =>
  `${SUPABASE_URL()}/storage/v1/object/public/${BUCKET_RITRATTI}/${percorso}`;
```

- [ ] **Step 4: Esegui e verifica che passi**

```bash
pnpm check
```

Atteso: `✓ ritratto ok` insieme al resto.

- [ ] **Step 5: Controlla tipi e lint, poi commit**

```bash
pnpm lint && npx tsc --noEmit
git add src/lib/portrait.ts src/lib/portrait.check.ts src/check.ts
git commit -m "feat: costanti e indirizzo del bucket ritratti"
```

---

### Task 3: Avatar e nome del giocatore nella lista party

Indipendente dal caricamento: senza nessun ritratto salvato si vede il ripiego con l'iniziale, e **il nome del giocatore arriva subito** — era metà della richiesta e non dipende da niente.

**Files:**
- Modify: `src/components/ui.tsx` (nuovo export `Avatar`)
- Modify: `src/app/page.tsx:80-94` (il `<Link>` della riga)

**Interfaces:**
- Consumes: `urlRitratto` da Task 2; `Character.portrait` da Task 1.
- Produces: `<Avatar name={string} portrait={string | null | undefined} />` da `src/components/ui.tsx`.

- [ ] **Step 1: Scrivi `Avatar`**

In `src/components/ui.tsx`, aggiungi `import { urlRitratto } from "@/lib/portrait";` in testa (qui l'alias va bene: questo file non passa da `pnpm check`), e in coda:

```tsx
/**
 * La faccia del personaggio, tonda, per le liste.
 *
 * Senza ritratto mostra l'iniziale invece di niente: così la riga non cambia
 * altezza tra chi ce l'ha e chi no, e la lista non balla quando il primo
 * giocatore carica la sua foto.
 *
 * `<img>` e non `next/image`: il file è già un webp da 512px ridotto nel
 * browser prima del caricamento, quindi non c'è niente da ottimizzare, e
 * next/image pretenderebbe `images.remotePatterns` per l'host di Supabase in
 * next.config.ts. Due costi per zero guadagno.
 *
 * `alt=""`: il nome del personaggio è scritto accanto, ripeterlo allo screen
 * reader è rumore.
 */
export function Avatar({ name, portrait }: { name: string; portrait?: string | null }) {
  if (!portrait) {
    return (
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-paper-sunken text-[1rem] font-semibold text-ink-muted"
      >
        {name.trim().charAt(0).toUpperCase() || "?"}
      </span>
    );
  }

  return (
    <img
      src={urlRitratto(portrait)}
      alt=""
      width={40}
      height={40}
      className="size-10 shrink-0 rounded-full object-cover"
    />
  );
}
```

- [ ] **Step 2: Usa `Avatar` e stampa il giocatore nella riga**

In `src/app/page.tsx`, aggiungi `Avatar` all'import esistente da `@/components/ui`, e sostituisci il `<Link>` delle righe 80-94 con:

```tsx
                  <Link
                    href={`/scheda/${row.id}`}
                    className="flex min-w-0 items-center gap-3 transition-colors duration-150 hover:text-accent"
                  >
                    <Avatar name={c.name} portrait={c.portrait} />
                    {/* `span` e non `p`: un <a> non può contenere paragrafi, e
                        qui dentro ce n'erano due. */}
                    <span className="min-w-0">
                      {/* Il nome del giocatore sopra quello del PG: risponde a
                          «di chi è questa scheda», che è la domanda del DM. In
                          coda alla riga sotto sarebbe il primo a essere tagliato
                          dal `truncate` su telefono. */}
                      {c.playerName ? (
                        <span className="label-caps block truncate">{c.playerName}</span>
                      ) : null}
                      <span className="block truncate text-[1.0625rem] font-semibold">{c.name}</span>
                      <span className="block truncate text-[0.8125rem] text-ink-muted">
                        {[
                          c.species,
                          c.classes.map((cl) => `${classInfo(cl).label} ${cl.level}`).join(" / "),
                          `liv. ${totalLevel(c)}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </Link>
```

- [ ] **Step 3: Verifica nel browser**

```bash
pnpm lint && npx tsc --noEmit
```

Poi apri l'anteprima e guarda la lista party:

- `preview_start` con `{name: "dev"}` (crea `.claude/launch.json` con `npm run dev` sulla porta 3000 se non c'è)
- `read_page` sulla pagina party

Atteso: ogni riga ha un cerchio con l'iniziale del nome del PG, e sopra il nome del personaggio compare in maiuscoletto il nome del giocatore per le schede che ce l'hanno. Nessun errore in `read_console_messages`.

- [ ] **Step 4: Verifica che la riga non si rompa sul telefono**

`resize_window` con `{preset: "mobile"}`, poi `computer {action: "screenshot"}`.

Atteso: l'avatar resta tondo (non ovale: `shrink-0` glielo impedisce), i tre testi si accorciano con i puntini e nessuno esce dal bordo. La pagina non scorre in orizzontale.

- [ ] **Step 5: Commit**

```bash
git add src/components/ui.tsx src/app/page.tsx
git commit -m "feat: avatar e nome del giocatore nella lista party"
```

---

### Task 4: Bucket `ritratti` nello schema

Questa task finisce con **un blocco SQL che deve eseguire Luca**: non ho le credenziali del database e non devo averle.

**Files:**
- Modify: `supabase/schema.sql` (nella sezione «Storage», dopo il bucket `manuali`)

- [ ] **Step 1: Aggiungi il bucket e la politica**

In `supabase/schema.sql`, dopo le politiche `manuali_*`:

```sql
-- Ritratti dei personaggi. Pubblico di proposito, al contrario dei manuali:
-- l'avatar sta in una lista che si ricarica a ogni cambio di PF, e un URL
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
-- ritratto lascia il vecchio file orfano. Sei personaggi per 50 KB contro 1 GB
-- di piano free — il codice per cancellare costa più dello spazio che recupera.
-- Se un giorno lo storage si stringe, si svuota a mano dalla dashboard.
```

- [ ] **Step 2: Verifica che il file resti rieseguibile**

Rileggi il blocco: `on conflict do update`, `drop policy if exists` prima di `create policy`. Nessun `alter publication`, nessun `create table` senza `if not exists`. Il file deve poter girare due volte di fila senza errori, come il resto dello schema.

- [ ] **Step 3: Commit e passa la palla**

```bash
git add supabase/schema.sql
git commit -m "feat: bucket ritratti nello schema"
```

Poi di' a Luca: incolla il blocco nuovo nel SQL Editor di Supabase (Database → SQL Editor → New query) ed eseguilo. Il resto del file può rigirare senza danni, ma bastano le righe nuove. **Le task 6 e 7 non funzionano prima di questo passaggio**: il caricamento risponderebbe `Bucket not found`.

---

### Task 5: L'azione `salvaRitratto`

**Files:**
- Modify: `src/app/actions.ts` (accanto a `impostaIspirazione`, ~riga 605)

**Interfaces:**
- Consumes: `portraitPath` da Task 1; `mutateCharacter` (già esistente, `actions.ts:493`).
- Produces: `salvaRitratto(id: string, percorso: string): Promise<{ errore?: string }>`.

- [ ] **Step 1: Scrivi l'azione**

In `src/app/actions.ts`, aggiungi `portraitPath` all'import esistente da `@/game/parse.ts` (o crealo se non c'è), poi accanto a `impostaIspirazione`:

```ts
/**
 * Ritratto: arriva il percorso di un file già caricato nel bucket, come per i
 * manuali. Una server action accetta 1 MB di corpo, quindi l'immagine viaggia
 * dal browser allo storage e qui passa solo la stringa.
 *
 * Ha un'azione sua invece di stare nel form di modifica, come le condizioni e
 * l'ispirazione: si cambia la faccia dalla scheda normale e si vede subito,
 * senza entrare in modifica e senza premere Salva. Chi può scrivere lo decide
 * la RLS su `characters`, non questo file.
 */
export async function salvaRitratto(id: string, percorso: string): Promise<{ errore?: string }> {
  // Due controlli, due motivi diversi. La forma, perché questa stringa finirà
  // in un <img> visto da tutto il tavolo (vedi portraitPath in parse.ts).
  if (!portraitPath(percorso)) return { errore: "Percorso del ritratto non valido." };

  // La cartella, perché senza questo una scheda potrebbe puntare al file nella
  // cartella di un'altra: innocuo, ma è il tipo di stranezza che dopo tre mesi
  // costa mezz'ora a capire.
  if (!percorso.startsWith(`${id}/`)) return { errore: "Percorso del ritratto non valido." };

  await mutateCharacter(id, (c) => ({ ...c, portrait: percorso }));
  return {};
}
```

- [ ] **Step 2: Controlla tipi e lint**

```bash
pnpm lint && npx tsc --noEmit
```

Atteso: pulito. Non c'è un assert da scrivere: `mutateCharacter` fa I/O e i due `if` sono già coperti dagli assert di Task 1 sul validatore. La verifica vera arriva a fine Task 7, quando il disegno percorre la catena intera.

- [ ] **Step 3: Commit**

```bash
git add src/app/actions.ts
git commit -m "feat: azione salvaRitratto"
```

---

### Task 6: Riquadro nella scheda e caricamento di una foto

**Files:**
- Create: `src/components/portrait.tsx`
- Modify: `src/components/character-sheet.tsx` (blocco intestazione, ~righe 112-119)

**Interfaces:**
- Consumes: `salvaRitratto` (Task 5); `BUCKET_RITRATTI`, `LATO`, `LIMITE_KB`, `percorsoRitratto`, `urlRitratto` (Task 2).
- Produces: `<Ritratto characterId={string} portrait={string | null | undefined} name={string} canEdit={boolean} />` e `aQuadrato(sorgente: Blob): Promise<Blob>` da `src/components/portrait.tsx`. Task 7 aggiunge il disegno **in questo stesso file** e riusa `carica()`.

- [ ] **Step 1: Scrivi il componente**

Crea `src/components/portrait.tsx`:

```tsx
"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { salvaRitratto } from "@/app/actions";
import { BUCKET_RITRATTI, LATO, LIMITE_KB, percorsoRitratto, urlRitratto } from "@/lib/portrait";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * Il ritratto del personaggio: una foto o un disegno.
 *
 * Foto e disegno producono la stessa cosa, un Blob, quindi qui c'è una sola
 * catena e non due sistemi: aQuadrato → upload → salvaRitratto. Il disegno
 * (Disegno, più sotto) si limita a produrre il Blob e chiamare `carica`.
 */

/**
 * Blob qualsiasi → quadrato di LATO px in webp.
 *
 * Il ritaglio è quadrato e al centro. A schermo basterebbe `object-cover`, ma il
 * file salvato deve essere già quadrato o il ritratto esce schiacciato dove il
 * CSS non arriva — il PDF, la stampa. Ridurre qui e non sul server porta i 4 MB
 * della foto di un telefono a ~50 KB, ed è il motivo per cui un file solo basta
 * al riquadro della scheda e all'avatar da 40px della lista.
 */
export async function aQuadrato(sorgente: Blob): Promise<Blob> {
  const img = await createImageBitmap(sorgente);
  const lato = Math.min(img.width, img.height);

  const canvas = document.createElement("canvas");
  canvas.width = LATO;
  canvas.height = LATO;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Il browser non dà un canvas: prova ad aggiornarlo.");

  ctx.drawImage(
    img,
    (img.width - lato) / 2,
    (img.height - lato) / 2,
    lato,
    lato,
    0,
    0,
    LATO,
    LATO,
  );
  img.close();

  return new Promise((risolvi, rifiuta) =>
    canvas.toBlob(
      (b) => (b ? risolvi(b) : rifiuta(new Error("Conversione dell'immagine fallita."))),
      "image/webp",
      0.85,
    ),
  );
}

export function Ritratto({
  characterId,
  portrait,
  name,
  canEdit,
}: {
  characterId: string;
  portrait?: string | null;
  name: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [fase, setFase] = useState<"fermo" | "preparo" | "carico">("fermo");
  const [errore, setErrore] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const inCorso = fase !== "fermo";

  /** L'unica strada verso il bucket: ci passano sia la foto sia il disegno. */
  async function carica(sorgente: Blob) {
    setErrore(null);
    setFase("preparo");

    try {
      const quadrato = await aQuadrato(sorgente);

      if (quadrato.size > LIMITE_KB * 1024) {
        setFase("fermo");
        return setErrore(`L'immagine resta troppo grande (${Math.round(quadrato.size / 1024)} KB).`);
      }

      setFase("carico");
      const percorso = percorsoRitratto(characterId);
      const { error } = await supabaseBrowser()
        .storage.from(BUCKET_RITRATTI)
        .upload(percorso, quadrato, { contentType: "image/webp", cacheControl: "3600" });

      if (error) {
        setFase("fermo");
        return setErrore(spiega(error.message));
      }

      const esito = await salvaRitratto(characterId, percorso);
      setFase("fermo");
      if (esito.errore) return setErrore(esito.errore);

      router.refresh();
    } catch (e) {
      setFase("fermo");
      setErrore(e instanceof Error ? e.message : "Immagine non leggibile.");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {portrait ? (
        <img
          src={urlRitratto(portrait)}
          alt={`Ritratto di ${name}`}
          width={LATO}
          height={LATO}
          className="size-32 rounded-md border border-rule object-cover sm:size-40"
        />
      ) : (
        <div className="label-caps flex size-32 items-center justify-center rounded-md border border-dashed border-rule-strong bg-paper-sunken text-center sm:size-40">
          nessun ritratto
        </div>
      )}

      {canEdit ? (
        <div className="flex flex-wrap gap-2" data-print="hide">
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const scelto = e.target.files?.[0];
              // Il campo si azzera così la stessa foto si può riprovare dopo un errore.
              e.target.value = "";
              if (scelto) void carica(scelto);
            }}
          />
          <Bottone onClick={() => file.current?.click()} disabled={inCorso}>
            {portrait ? "Cambia foto" : "Carica foto"}
          </Bottone>
        </div>
      ) : null}

      {inCorso ? (
        <p aria-live="polite" className="text-[0.8125rem] text-ink-muted">
          {fase === "preparo" ? "Riduco l'immagine…" : "Carico…"}
        </p>
      ) : null}

      {errore ? (
        <p role="alert" className="max-w-[24ch] text-[0.8125rem] text-danger">
          {errore}
        </p>
      ) : null}
    </div>
  );
}

function Bottone({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-50"
    >
      {children}
    </button>
  );
}

/** Gli errori dello storage arrivano in inglese e dicono poco: qui si dice cosa fare. */
function spiega(messaggio: string): string {
  if (/Bucket not found/i.test(messaggio)) {
    return "Il bucket dei ritratti non c'è ancora: il DM deve eseguire supabase/schema.sql.";
  }
  if (/row-level security|Unauthorized|403/i.test(messaggio)) {
    return "Non hai i permessi per cambiare questo ritratto.";
  }
  if (/mime|content type/i.test(messaggio)) return "Il bucket accetta solo webp.";
  return `Caricamento fallito: ${messaggio}`;
}
```

- [ ] **Step 2: Mettilo nella scheda**

In `src/components/character-sheet.tsx`, aggiungi `import { Ritratto } from "@/components/portrait";` in testa. Poi **sostituisci tutto il blocco delle righe 110-140** (dal commento su `flex-wrap` fino al `</div>` che chiude il gruppo dei bottoni, escluso il `<dl>` che segue) con questo, che è il risultato completo — un `div` scompensato in JSX ferma la compilazione, quindi meglio copiarlo intero che contarli:

```tsx
        {/* Il ritratto a sinistra, il resto dell'intestazione a destra.
            `flex-wrap` due volte per due motivi: fuori, perché al telefono il
            ritratto va a capo sopra il nome invece di stringerlo; dentro, perché
            i tre bottoni non stanno in riga accanto al nome e finivano sopra il
            titolo, fuori dallo schermo. */}
        <div className="flex flex-wrap items-start gap-4">
          <Ritratto characterId={id} portrait={c.portrait} name={c.name} canEdit={canEdit} />

          <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="label-caps">Scheda personaggio · D&amp;D 5.5e</p>
              <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">
                {c.name}
              </h1>
              <p className="mt-1 text-[0.9375rem] text-ink-muted">
                {[c.species, classLine, c.background].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2" data-print="hide">
              {/* Il modulo ufficiale compilato: `a` normale, non Link, perché è
                  un file da scaricare e non una pagina da navigare. */}
              <a
                href={`/scheda/${id}/pdf`}
                title="Il modulo ufficiale D&D 2024 compilato: intestazione, caratteristiche, CA, punti ferita, armi, privilegi e competenze."
                className="flex min-h-11 shrink-0 items-center rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
              >
                Modulo ufficiale
              </a>
              <PrintButton />
              {canEdit ? (
                <Link
                  href={`/scheda/${id}/modifica`}
                  className="flex min-h-11 shrink-0 items-center rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
                >
                  Modifica
                </Link>
              ) : null}
            </div>
          </div>
        </div>
```

Nessuna condizione sul `kind`: `character-sheet.tsx` serve anche i PNG, quindi **i mostri prendono il ritratto gratis** e il DM può disegnare la faccia del mostro invece di descriverla.

- [ ] **Step 3: Verifica la trasformazione dell'immagine nel browser**

```bash
pnpm lint && npx tsc --noEmit
```

Apri una scheda nell'anteprima, poi con `javascript_tool` verifica `aQuadrato` su un'immagine **non quadrata** generata al volo, che è il caso in cui il ritaglio può sbagliare:

```js
(async () => {
  const c = document.createElement("canvas");
  c.width = 900; c.height = 300;
  const x = c.getContext("2d");
  x.fillStyle = "#0f0"; x.fillRect(0, 0, 900, 300);
  x.fillStyle = "#f00"; x.fillRect(400, 100, 100, 100); // bollo al centro
  const src = await new Promise((r) => c.toBlob(r, "image/png"));
  const img = await createImageBitmap(src);
  const lato = Math.min(img.width, img.height);
  const out = document.createElement("canvas");
  out.width = 512; out.height = 512;
  const o = out.getContext("2d");
  o.drawImage(img, (img.width - lato) / 2, (img.height - lato) / 2, lato, lato, 0, 0, 512, 512);
  const blob = await new Promise((r) => out.toBlob(r, "image/webp", 0.85));
  const p = o.getImageData(256, 256, 1, 1).data;
  return { tipo: blob.type, kb: Math.round(blob.size / 1024), centro: [p[0], p[1], p[2]] };
})();
```

Atteso: `tipo: "image/webp"`, `kb` ben sotto 300, e `centro` rosso (`[255, 0, 0]`) — il bollo al centro dell'immagine larga resta al centro del quadrato, quindi il ritaglio è centrato e non parte da sinistra.

- [ ] **Step 4: Verifica il riquadro a schermo**

`read_page` sulla scheda, poi `computer {action: "screenshot"}`.

Atteso: a sinistra dell'intestazione c'è il quadrato tratteggiato «nessun ritratto» con il bottone «Carica foto»; il nome, la riga specie/classe e i bottoni Modulo/Stampa/Modifica restano dove erano. Su `{preset: "mobile"}` il riquadro va a capo sopra il nome invece di stringerlo.

Il caricamento della foto vero e proprio richiede il selettore di file del sistema, che dal browser non posso pilotare: **lo verifica la Task 7 percorrendo la stessa `carica()` con il disegno**, e poi Luca con una foto sua.

- [ ] **Step 5: Commit**

```bash
git add src/components/portrait.tsx src/components/character-sheet.tsx
git commit -m "feat: riquadro del ritratto nella scheda, con caricamento foto"
```

---

### Task 7: Disegno libero con annulla

**Files:**
- Modify: `src/components/portrait.tsx` (aggiunge `Disegno`, e un bottone dentro `Ritratto`)

**Interfaces:**
- Consumes: `carica()` e `Bottone` dentro `Ritratto` (Task 6); `LATO` (Task 2).
- Produces: niente per altre task — è la foglia.

- [ ] **Step 1: Scrivi il dialog del disegno**

In `src/components/portrait.tsx`, aggiungi in coda:

```tsx
const COLORI = ["#1a1a1a", "#b3261e", "#1e4fb3", "#1e7a3c", "#b3801e"] as const;
/** La gomma è un tratto come gli altri, col colore del fondo: vedi Disegno. */
const CARTA = "#f7f3ea";
const SPESSORE = 7;

type Punto = { x: number; y: number };
type Tratto = { colore: string; punti: Punto[] };

/**
 * Disegno a mano libera dentro un <dialog> nativo, che regala Esc, il focus
 * trap e lo sfondo inerte senza una libreria.
 *
 * Due scelte che tolgono codice invece di aggiungerlo:
 *
 * La gomma dipinge col colore della carta invece di usare
 * `globalCompositeOperation = "destination-out"`. Niente trasparenza nel webp,
 * niente secondo percorso di disegno: una gomma è un tratto con un colore
 * diverso. Il disegno resta su fondo chiaro anche in tema scuro, come una foto
 * dentro una cornice.
 *
 * L'annulla tiene i **tratti**, non i pixel. Uno stack di ImageData costerebbe
 * 1 MB per passo (512×512×4 byte) e su un telefono è memoria buttata; una lista
 * di tratti più `ridisegna()` costa meno codice, perché `ridisegna` serve
 * comunque per annullare.
 *
 * ponytail: `ridisegna` ripercorre tutti i tratti a ogni movimento del dito. Per
 * uno scarabocchio (decine di tratti) è impercettibile; se un giorno rallenta,
 * si tiene un canvas con i tratti chiusi e si ridisegna solo quello in corso.
 */
function Disegno({ onConferma }: { onConferma: (b: Blob) => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tratti = useRef<Tratto[]>([]);
  const corrente = useRef<Tratto | null>(null);
  const [colore, setColore] = useState<string>(COLORI[0]);
  // Serve solo a far riaccendere il bottone Annulla: i punti stanno nei ref,
  // altrimenti ogni movimento del dito farebbe un render.
  const [quanti, setQuanti] = useState(0);

  function ridisegna() {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = CARTA;
    ctx.fillRect(0, 0, LATO, LATO);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = SPESSORE;

    const tutti = corrente.current ? [...tratti.current, corrente.current] : tratti.current;
    for (const t of tutti) {
      const [primo, ...resto] = t.punti;
      if (!primo) continue;
      ctx.strokeStyle = t.colore;
      ctx.beginPath();
      ctx.moveTo(primo.x, primo.y);
      // Un tocco secco è un punto solo: con lineCap "round" un lineTo su se
      // stesso lascia un pallino, mentre senza non lascerebbe niente.
      if (resto.length === 0) ctx.lineTo(primo.x, primo.y);
      for (const p of resto) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  }

  /** Il canvas è 512×512 dentro ma più piccolo a schermo: le coordinate vanno scalate. */
  function punto(e: React.PointerEvent<HTMLCanvasElement>): Punto {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * LATO,
      y: ((e.clientY - r.top) / r.height) * LATO,
    };
  }

  function apri() {
    tratti.current = [];
    corrente.current = null;
    setQuanti(0);
    dialogo.current?.showModal();
    // Dopo showModal il canvas è misurabile e il contesto disponibile.
    ridisegna();
  }

  return (
    <>
      <Bottone onClick={apri}>Disegna</Bottone>

      <dialog
        ref={dialogo}
        className="m-auto max-w-[min(92vw,32rem)] rounded-md border border-rule-strong bg-paper p-4 backdrop:bg-black/50"
      >
        <p className="label-caps mb-2">Disegna il personaggio</p>

        <canvas
          ref={canvas}
          width={LATO}
          height={LATO}
          className="aspect-square w-full max-w-full touch-none rounded-md border border-rule"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            corrente.current = { colore, punti: [punto(e)] };
            ridisegna();
          }}
          onPointerMove={(e) => {
            if (!corrente.current) return;
            corrente.current.punti.push(punto(e));
            ridisegna();
          }}
          onPointerUp={() => {
            if (corrente.current) tratti.current.push(corrente.current);
            corrente.current = null;
            setQuanti(tratti.current.length);
          }}
        />

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {[...COLORI, CARTA].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColore(c)}
              aria-label={c === CARTA ? "Gomma" : `Colore ${c}`}
              aria-pressed={colore === c}
              style={{ background: c }}
              className={`size-9 rounded-full border-2 ${
                colore === c ? "border-accent" : "border-rule-strong"
              } ${c === CARTA ? "relative after:absolute after:inset-0 after:m-auto after:size-4 after:rounded-full after:border after:border-ink-faint" : ""}`}
            />
          ))}

          <Bottone
            onClick={() => {
              tratti.current.pop();
              setQuanti(tratti.current.length);
              ridisegna();
            }}
            disabled={quanti === 0}
          >
            Annulla
          </Bottone>

          <Bottone
            onClick={() => {
              tratti.current = [];
              setQuanti(0);
              ridisegna();
            }}
            disabled={quanti === 0}
          >
            Pulisci
          </Bottone>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              canvas.current?.toBlob(
                (b) => {
                  if (!b) return;
                  dialogo.current?.close();
                  onConferma(b);
                },
                "image/webp",
                0.85,
              )
            }
            disabled={quanti === 0}
            className="min-h-11 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
          >
            Conferma
          </button>
          <Bottone onClick={() => dialogo.current?.close()}>Chiudi</Bottone>
        </div>

        <p className="mt-2 text-[0.8125rem] text-ink-muted">
          Esc chiude senza salvare.
        </p>
      </dialog>
    </>
  );
}
```

- [ ] **Step 2: Aggiungi il bottone dentro `Ritratto`**

In `Ritratto`, nel `<div className="flex flex-wrap gap-2" data-print="hide">`, dopo il `<Bottone>` della foto:

```tsx
          <Disegno onConferma={(b) => void carica(b)} />
```

- [ ] **Step 3: Controlla tipi e lint**

```bash
pnpm lint && npx tsc --noEmit
```

- [ ] **Step 4: Verifica il disegno nel browser**

Apri una scheda tua nell'anteprima e premi «Disegna» (`find` → `computer {action: "left_click", ref}`).

Traccia due segni con `computer {action: "left_click_drag"}` da un angolo del canvas all'altro (due drag distinti, così ci sono due tratti in lista), poi:

1. `read_page` — atteso: il bottone «Annulla» non è più disabilitato.
2. Premi «Annulla», poi verifica con `javascript_tool` che un tratto sia scomparso leggendo un pixel dove passava il secondo segno:
   ```js
   (() => {
     const c = document.querySelector("dialog canvas");
     const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
     let scuri = 0;
     for (let i = 0; i < d.length; i += 4) if (d[i] < 100) scuri++;
     return { pixelDisegnati: scuri };
   })();
   ```
   Atteso: `pixelDisegnati` maggiore di zero dopo il primo tratto, e **più basso** dopo l'annulla che prima. Con zero tratti torna a 0 e il fondo è carta piena.
3. Premi «Conferma».

Atteso dopo Conferma: il dialog si chiude, compare «Riduco l'immagine…» poi «Carico…», e il riquadro mostra il disegno. `read_console_messages` senza errori. Questo passaggio verifica in un colpo la catena di Task 5 + 6 + 7: `toBlob → aQuadrato → upload → salvaRitratto`.

- [ ] **Step 5: Verifica che l'avatar della lista party si aggiorni**

Torna sulla lista party e fai `computer {action: "screenshot"}`.

Atteso: al posto dell'iniziale c'è il disegno, tondo e non ovale. Se resta l'iniziale, il campo `portrait` non è arrivato: controlla in `read_network_requests` che l'immagine non risponda 404 (percorso sbagliato in `urlRitratto`) o 400 (bucket non eseguito, Task 4).

- [ ] **Step 6: Verifica la stampa**

`javascript_tool` con `window.matchMedia("print")` non basta: usa `resize_window` e poi guarda che nel riquadro i bottoni abbiano `data-print="hide"` — il ritratto si stampa, i comandi no.

- [ ] **Step 7: Build e commit**

```bash
pnpm check && pnpm lint && npx tsc --noEmit && pnpm build
```

Atteso: tutto verde. `pnpm build` conta: gli errori di prerendering dei componenti client con `useRef`/`useState` non si vedono in `next dev`.

```bash
git add src/components/portrait.tsx
git commit -m "feat: disegno libero del ritratto, con annulla"
```

---

## Verifica finale, da fare con Luca

Cose che non posso verificare da qui e che vanno provate a mano:

1. **Caricamento di una foto vera** dal selettore di file, meglio da telefono: una foto da 4 MB deve arrivare nel bucket sotto i 100 KB.
2. **Un altro giocatore vede il ritratto**: il bucket è pubblico, quindi non serve sessione per l'immagine, ma la lista party sì.
3. **Un giocatore non può cambiare il ritratto di un altro**: i bottoni non compaiono (`canEdit`), e se anche comparissero `mutateCharacter` sbatte contro `characters_update`.
