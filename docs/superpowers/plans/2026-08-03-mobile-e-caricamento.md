# Peso sul telefono e feedback di caricamento — piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** togliere 117 KB di dati generati dal caricamento iniziale di `/manuali` e `/combattimento`, e dare a ogni navigazione uno scheletro immediato al posto dello schermo fermo.

**Architecture:** tre tagli indipendenti, nessuno dei quali tocca regole, schema o query. (1) Tre `loading.tsx` che condividono un componente `Scheletro`, così `<Link>` ha un confine da prefetchare su rotte dinamiche. (2) `WIKI_PAGES` caricato con `import()` al primo tasto, copiando `use-testo-srd.ts`. (3) Il pannello bestiario estratto e montato con `next/dynamic` solo nel ramo del DM.

**Tech Stack:** Next.js 16.2.12 (App Router, Turbopack), React 19.2.4, Tailwind 4, TypeScript.

**Spec:** `docs/superpowers/specs/2026-08-03-mobile-e-caricamento-design.md`

## Global Constraints

- **Node 22.18+.** La shell parte su Node 18 e `next build` si rifiuta con «Node.js version ">=20.9.0" is required». Prima di **ogni** comando `pnpm` in questo piano: `source ~/.nvm/nvm.sh && nvm use`.
- **Interfaccia e commenti in italiano.** Vale per il codice nuovo come per quello esistente.
- **DESIGN.md, sezione Motion:** mai animare proprietà di layout, solo `transform` e `opacity`. `animate-pulse` di Tailwind rispetta il vincolo; `animate-bounce` e simili no.
- **Non si tocca** `src/game/**` (regole), `supabase/schema.sql`, né alcuna query in `src/lib/data.ts`. `pnpm check` deve restare verde e identico a prima.
- **`pnpm check` non copre niente di questo piano.** Verifica logica pura; qui si sposta *dove* il codice viene importato. Serve come guardia di non-regressione, non come prova.
- Un commit per task, in italiano, prefisso `perf:` o `feat:`.

## Perché non `unstable_instant`

`node_modules/next/dist/docs/01-app/02-guides/instant-navigation.md` propone `export const unstable_instant = { prefetch: 'static' }` per garantire navigazioni istantanee. **Non si adotta.** Richiede `cacheComponents: true` e `use cache` sulle funzioni di lettura, ma qui ogni riga è filtrata per utente dalla RLS e dipende dai cookie di sessione: non c'è niente da mettere in una shell statica. La guida è inoltre `version: draft`. `loading.tsx` da solo dà il confine di prefetch che manca, che è il problema vero.

## Struttura dei file

| File | Responsabilità | Task |
|---|---|---|
| `src/components/scheletro.tsx` | crea — `Barra` e `Scheletro`, markup e basta, nessun `"use client"` | 1 |
| `src/app/loading.tsx` | crea — scheletro di `/`, ereditato da `/scheda/*`, `/png`, `/incontrati` | 1 |
| `src/app/manuali/loading.tsx` | crea — scheletro di `/manuali` e `/manuali/[id]` | 1 |
| `src/app/combattimento/loading.tsx` | crea — scheletro di `/combattimento` | 1 |
| `src/components/use-ricerca-wiki.ts` | crea — hook che importa `wiki-pages` a richiesta | 2 |
| `src/components/wiki-search.tsx` | modifica — usa l'hook, mostra «cerco…» | 2 |
| `src/components/bestiario-add.tsx` | crea — `CercaBestiario` estratto, export default | 3 |
| `src/components/encounter-board.tsx` | modifica — `dynamic()` al posto del componente locale | 3 |

I task sono indipendenti e si possono fermare a metà: il 2 e il 3 non dipendono dal 1, e nessuno dei due dipende dall'altro.

---

### Task 1: Scheletro e `loading.tsx`

**Files:**
- Create: `src/components/scheletro.tsx`
- Create: `src/app/loading.tsx`
- Create: `src/app/manuali/loading.tsx`
- Create: `src/app/combattimento/loading.tsx`

**Interfaces:**
- Consumes: niente da altri task.
- Produces: `Barra({ className?: string })` e `Scheletro({ titolo: string, larghezza?: string, righe?: number })`, entrambe esportate da `@/components/scheletro`. Nessun altro task le usa.

- [ ] **Step 1: Scrivere `src/components/scheletro.tsx`**

```tsx
/**
 * Lo scheletro che si vede durante una navigazione.
 *
 * Non è un rettangolo grigio al posto di tutto: l'intestazione di ogni pagina
 * (link indietro, titolo) è **statica**, quindi qui si disegna quella vera. Quando
 * i dati arrivano, quella parte dello schermo non si muove — che è la differenza
 * fra una pagina che si riempie e una che si ricarica.
 *
 * Niente `"use client"`: è markup, non ha stato né eventi.
 */

export function Barra({ className = "" }: { className?: string }) {
  return <span className={`block rounded bg-rule ${className}`} />;
}

export function Scheletro({
  titolo,
  larghezza = "max-w-4xl",
  righe = 5,
}: {
  titolo: string;
  /** La stessa `max-w-*` della pagina vera, o il contenuto salterebbe di larghezza all'arrivo. */
  larghezza?: string;
  /** Cinque: la dimensione del gruppo, non un numero tondo scelto a caso. */
  righe?: number;
}) {
  return (
    <main className={`mx-auto w-full ${larghezza} px-4 pt-6 pb-16 sm:px-6`}>
      <header className="mb-6 border-b-2 border-ink pb-4">
        <span className="label-caps">← Party</span>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">{titolo}</h1>
      </header>

      {/* `animate-pulse` sulla lista e non su ogni barra: una sola animazione
          invece di quindici, e le righe pulsano insieme invece di sembrare
          quindici cose che caricano per conto loro.

          `aria-hidden`: uno screen reader non deve leggere caselle vuote. Il
          titolo qui sopra è vero, ed è l'unica informazione che c'è davvero. */}
      <ul className="flex animate-pulse flex-col" aria-hidden>
        {Array.from({ length: righe }, (_, i) => (
          <li key={i} className="flex items-center gap-3 border-b border-rule py-3">
            <Barra className="size-10 shrink-0 rounded-full" />
            <Barra className="h-4 w-40 max-w-[45%]" />
            <Barra className="ml-auto h-4 w-16" />
          </li>
        ))}
      </ul>
    </main>
  );
}
```

- [ ] **Step 2: Scrivere i tre `loading.tsx`**

`src/app/loading.tsx` — la pagina vera usa `max-w-4xl` (`src/app/page.tsx:33`):

```tsx
import { Scheletro } from "@/components/scheletro";

/**
 * Vale per `/` e, per eredità, per ogni rotta che non ha un `loading.tsx` suo:
 * `/scheda/*`, `/png`, `/incontrati`. Quelle mostrano «Party» come titolo per un
 * attimo prima di diventare sé stesse — il prezzo di partire da un file solo. Se
 * una stona, si aggiunge il suo `loading.tsx`: cinque righe, senza toccare altro.
 */
export default function Loading() {
  return <Scheletro titolo="Party" larghezza="max-w-4xl" />;
}
```

`src/app/manuali/loading.tsx` — `max-w-4xl` (`src/app/manuali/page.tsx:24`):

```tsx
import { Scheletro } from "@/components/scheletro";

/** Copre `/manuali` e `/manuali/[id]`, che non ha un `loading.tsx` suo. */
export default function Loading() {
  return <Scheletro titolo="Manuali" larghezza="max-w-4xl" righe={4} />;
}
```

`src/app/combattimento/loading.tsx` — `max-w-3xl` (`src/app/combattimento/page.tsx:33`):

```tsx
import { Scheletro } from "@/components/scheletro";

/**
 * Il titolo vero è il nome dello scontro quando ce n'è uno in corso, e non si sa
 * prima di aver letto il database. «Combattimento» è il ripiego onesto: è quello
 * che dice la pagina quando scontri non ce ne sono.
 */
export default function Loading() {
  return <Scheletro titolo="Combattimento" larghezza="max-w-3xl" righe={6} />;
}
```

- [ ] **Step 3: Typecheck e lint**

```bash
source ~/.nvm/nvm.sh && nvm use && pnpm build && pnpm lint
```

Atteso: build verde. Nell'elenco delle rotte non cambia niente — `loading.tsx` non è una rotta.

- [ ] **Step 4: Guardare lo scheletro davvero, col throttling**

Il rischio vero non è che il file non compili: è che lo scheletro non compaia mai (pagine troppo veloci in locale) o che l'intestazione **salti** all'arrivo dei dati, che è peggio di nessuno scheletro.

```bash
source ~/.nvm/nvm.sh && nvm use && pnpm dev
```

Nel browser, DevTools → Network → throttling **Slow 4G**, e da `/` cliccare «Manuali», «Combattimento», «Incontrati»:

- lo scheletro compare **subito** al click, non dopo un attimo di schermo fermo;
- l'intestazione dello scheletro e quella della pagina vera stanno **nello stesso posto**: il titolo non si sposta né cambia larghezza quando i dati arrivano;
- in `/combattimento` con uno scontro in corso, muovendo i PF da un altro dispositivo, la pagina **non** torna scheletro (`router.refresh()` è un aggiornamento morbido, non una navigazione).

Se il titolo salta: la `larghezza` passata non è quella della pagina vera. Confrontare la `max-w-*` sul `<main>`.

- [ ] **Step 5: Verificare `prefers-reduced-motion`**

macOS: Impostazioni di Sistema → Accessibilità → Schermo → **Riduci movimento**. Ricaricare, rinavigare: lo scheletro c'è e **non pulsa**. La regola sta già in `src/app/globals.css:81` e vale per `animate-pulse` senza aggiungere niente — questo passo serve a confermarlo, non a scriverla.

- [ ] **Step 6: Commit**

```bash
git add src/components/scheletro.tsx src/app/loading.tsx src/app/manuali/loading.tsx src/app/combattimento/loading.tsx
git commit -m "feat: scheletro di caricamento sulle rotte principali"
```

---

### Task 2: I 66 KB del wiki al primo tasto

**Files:**
- Create: `src/components/use-ricerca-wiki.ts`
- Modify: `src/components/wiki-search.tsx:3-6` (import), `:21-24` (stato), `:39-70` (rami di risultato)

**Interfaces:**
- Consumes: `cercaWiki(query: string, limite?: number): WikiHit[]` e il tipo `WikiHit` da `@/lib/wiki-pages`, entrambi già esistenti e **non modificati** da questo piano.
- Produces: `useCercaWiki(attiva: boolean): Cerca | null` da `@/components/use-ricerca-wiki`, dove `Cerca = (query: string, limite?: number) => WikiHit[]`. Nessun altro task la usa.

- [ ] **Step 1: Misurare il prima**

```bash
source ~/.nvm/nvm.sh && nvm use && pnpm build && grep -rl "spell:animate-dead" .next/static/chunks | xargs ls -lh
```

Atteso oggi: **un** chunk da ~66 KB. Annotare nome e dimensione: servono nel messaggio di commit.

- [ ] **Step 2: Scrivere `src/components/use-ricerca-wiki.ts`**

```ts
"use client";

import { useEffect, useState } from "react";
import type { WikiHit } from "@/lib/wiki-pages";

type Cerca = (query: string, limite?: number) => WikiHit[];

/**
 * La ricerca del wiki, caricata solo quando qualcuno cerca davvero.
 *
 * Gemella di `use-testo-srd.ts`, per la stessa ragione e con la stessa forma.
 * `wiki-pages.ts` pesa 66 KB **e** costruisce il suo `INDICE` al momento
 * dell'import: 1323 `normalize()` sul thread principale. Con un import normale
 * quel conto lo paga chiunque apra `/manuali`, che nel caso normale la apre per
 * toccare un PDF e non per cercare sul wiki.
 *
 * `import type { WikiHit }` deve restare **`import type`**: un import di tipo si
 * cancella in compilazione e non lega niente a runtime. Toglierlo — per esempio
 * riscrivendolo come import normale mentre si aggiunge un altro tipo —
 * rimetterebbe i 66 KB nel bundle di partenza senza che niente segnali l'errore.
 */
export function useCercaWiki(attiva: boolean): Cerca | null {
  const [cerca, setCerca] = useState<Cerca | null>(null);

  useEffect(() => {
    if (!attiva || cerca) return;
    let vivo = true;
    void import("@/lib/wiki-pages").then((m) => {
      // `useState` chiama le funzioni che riceve, quindi una funzione va messa
      // dentro un'altra funzione o React la esegue invece di salvarla.
      if (vivo) setCerca(() => m.cercaWiki);
    });
    return () => {
      vivo = false;
    };
  }, [attiva, cerca]);

  return cerca;
}
```

- [ ] **Step 3: Cambiare gli import in `wiki-search.tsx`**

Righe 3-6, da:

```tsx
import { useMemo, useState } from "react";
import { Field, inputClass } from "@/components/ui";
import { WIKI_CATEGORIES, wikiList, wikiUrl } from "@/lib/wiki";
import { cercaWiki } from "@/lib/wiki-pages";
```

a:

```tsx
import { useMemo, useState } from "react";
import { Field, inputClass } from "@/components/ui";
import { useCercaWiki } from "@/components/use-ricerca-wiki";
import { WIKI_CATEGORIES, wikiList, wikiUrl } from "@/lib/wiki";
```

- [ ] **Step 4: Cambiare lo stato in `wiki-search.tsx`**

Righe 21-24, da:

```tsx
  const [query, setQuery] = useState(iniziale);

  const voci = useMemo(() => cercaWiki(query), [query]);
  const cercando = query.trim().length >= 2;
```

a:

```tsx
  const [query, setQuery] = useState(iniziale);

  // La soglia è la stessa sotto cui `cercaWiki` torna comunque vuoto: il modulo
  // parte esattamente quando servirebbe, non prima.
  const cercando = query.trim().length >= 2;
  const cerca = useCercaWiki(cercando);
  const voci = useMemo(() => (cerca ? cerca(query) : []), [cerca, query]);
```

L'ordine conta: `cercando` ora si calcola **prima** di essere usata da `useCercaWiki`.

- [ ] **Step 5: Aggiungere lo stato «cerco…» e correggere il ramo «nessuna pagina»**

Questo è il passo che non è cosmetico. Fra il primo tasto e l'arrivo del chunk `voci` è vuoto: col codice di oggi comparirebbe «Nessuna pagina con questo nome», che in quel momento è **falso**.

Riga 39, il ramo dei risultati resta com'è. Subito dopo la sua chiusura (riga 55) si inserisce:

```tsx
      {cercando && !cerca ? (
        <p className="animate-pulse text-[0.9375rem] text-ink-muted">cerco…</p>
      ) : null}
```

e la condizione del ramo «nessuna pagina» (riga 57) passa da:

```tsx
      {cercando && voci.length === 0 ? (
```

a:

```tsx
      {cercando && cerca && voci.length === 0 ? (
```

Il `<p>` di riepilogo alle righe 72-76 non si tocca: quando `cerca` è `null`, `voci.length` è 0 e mostra già il testo di spiegazione, che va bene anche durante l'attesa.

- [ ] **Step 6: Typecheck, lint, e che le regole non si siano mosse**

```bash
source ~/.nvm/nvm.sh && nvm use && pnpm build && pnpm lint && pnpm check
```

Atteso: tutto verde. `pnpm check` esercita `cercaWiki` in `src/lib/wiki.check.ts` importandola direttamente, quindi **deve** continuare a passare: se fallisce, il modulo è stato modificato, e questo task non doveva toccarlo.

- [ ] **Step 7: Misurare il dopo**

```bash
grep -rl "spell:animate-dead" .next/static/chunks | xargs ls -lh
```

Il chunk deve **esistere ancora** con la stessa dimensione: non è stato rimpicciolito, è stato staccato. La prova che sia staccato si fa nel passo dopo.

- [ ] **Step 8: Guardare la rete, che è la prova vera**

```bash
source ~/.nvm/nvm.sh && nvm use && pnpm dev
```

DevTools → Network, filtro **JS**, throttling Slow 4G, poi aprire `/manuali` a freddo (ricarica forzata):

- fra gli script della pagina **non** c'è il chunk del wiki (nessuna richiesta contiene `WIKI_PAGES`; si riconosce dal peso, ~66 KB, di gran lunga il più grosso);
- si digita `fir`: parte **in quel momento** una richiesta JS nuova;
- durante quell'attesa si legge «cerco…» e **non** «Nessuna pagina con questo nome»;
- ad arrivo avvenuto compare «Fire Bolt» prima di «Wall of Fire» (la graduatoria di `cercaWiki` è intatta);
- si cancella e si riscrive: nessuna richiesta nuova, il modulo è in memoria.

Poi il caso che si dimentica: aprire `/manuali?cerca=fireball`, cioè l'atterraggio dai chip della scheda. `iniziale` è già oltre i due caratteri, quindi `cercando` è `true` al primo render: il chunk deve partire da solo e i risultati comparire senza toccare niente.

- [ ] **Step 9: Commit**

```bash
git add src/components/use-ricerca-wiki.ts src/components/wiki-search.tsx
git commit -m "perf: l'indice del wiki (66 KB) si carica al primo tasto, non all'apertura di /manuali"
```

---

### Task 3: I 51 KB del bestiario fuori dal telefono del giocatore

**Files:**
- Create: `src/components/bestiario-add.tsx`
- Modify: `src/components/encounter-board.tsx` — rimuovere `CercaBestiario` (righe 210-282) e i suoi import (riga 14), aggiungere `dynamic`, cambiare l'uso a riga 172

**Interfaces:**
- Consumes: `cercaCreatura`, `gradoSfida` da `@/game/bestiario.ts`; `aggiungiCreatura` da `@/app/actions`; `inputClass` da `@/components/ui`. Tutti esistenti, nessuno modificato.
- Produces: `src/components/bestiario-add.tsx` con **export default** di un componente che prende `{ encounterId: string }`. Il default serve a `dynamic()`, che altrimenti vuole un `.then(m => m.X)`.

- [ ] **Step 1: Misurare il prima**

```bash
source ~/.nvm/nvm.sh && nvm use && pnpm build && grep -rl "srd-2024_skeleton" .next/static/chunks | xargs ls -lh
```

Atteso oggi: **un** chunk da ~51 KB, che contiene le creature **insieme** al codice del tabellone. Annotare nome e dimensione.

- [ ] **Step 2: Creare `src/components/bestiario-add.tsx`**

Il contenuto è `CercaBestiario` spostato di peso da `encounter-board.tsx:210-282`, rinominato e reso default. Il commento originale si conserva, con due righe aggiunte sul perché ora sta in un file suo.

```tsx
"use client";

import { useState, useTransition } from "react";
import { aggiungiCreatura } from "@/app/actions";
import { inputClass } from "@/components/ui";
import { cercaCreatura, gradoSfida } from "@/game/bestiario.ts";

/**
 * Ricerca fra le 331 creature dell'SRD, dentro lo scontro.
 *
 * L'indice pesa 27 KB e sta nel bundle: la ricerca è istantanea e non fa un giro
 * al server per ogni lettera. I blocchi completi — azioni, resistenze, tiri
 * salvezza — sarebbero altri 1300 KB e non hanno dove stare in `Combatant`:
 * per quelli c'è il link a Open5e sulla riga del combattente.
 *
 * Al server va la **chiave**, non i numeri: `aggiungiCreatura` li rilegge dalla
 * tabella, così un client che mandasse un goblin da 500 PF non verrebbe creduto.
 *
 * **Sta in un file suo, con export default, perché `encounter-board.tsx` lo carica
 * con `next/dynamic`.** Questo pannello è del DM, e il DM sta sul laptop: dentro
 * il tabellone le creature finivano nello stesso chunk, e arrivavano sul telefono
 * di ogni giocatore che apriva `/combattimento` per non usarle mai. `dynamic()`
 * vuole un default export, ed è l'unico componente del progetto che lo usa.
 */
export default function BestiarioAdd({ encounterId }: { encounterId: string }) {
  const [query, setQuery] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [inCorso, avvia] = useTransition();

  const risultati = cercaCreatura(query);

  const aggiungi = (chiave: string) => {
    setErrore(null);
    avvia(async () => {
      const esito = await aggiungiCreatura(encounterId, chiave);
      if (esito.errore) return setErrore(esito.errore);
      setQuery("");
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className="label-caps">Aggiungi dal bestiario</span>
        <input
          value={query}
          onChange={(ev) => setQuery(ev.target.value)}
          placeholder="goblin, orso, drago…"
          autoComplete="off"
          disabled={inCorso}
          className={inputClass}
        />
      </label>

      {risultati.length > 0 ? (
        <ul className="flex flex-col rounded-md bg-paper-sunken p-1">
          {risultati.map((c) => (
            <li key={c.key}>
              <button
                type="button"
                onClick={() => aggiungi(c.key)}
                disabled={inCorso}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-2 text-left transition-colors duration-150 hover:bg-paper disabled:opacity-50"
              >
                <span className="min-w-0 truncate text-[0.9375rem] font-semibold">{c.name}</span>
                <span className="num shrink-0 text-[0.8125rem] text-ink-muted tabular-nums">
                  CA {c.ac} · PF {c.hp} · GS {gradoSfida(c.cr)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : query.trim().length >= 2 ? (
        <p className="text-[0.8125rem] text-ink-muted">
          Nessuna creatura con questo nome. I nomi sono in inglese, come sul manuale.
        </p>
      ) : null}

      {errore ? (
        <p role="alert" className="text-[0.875rem] text-danger">
          {errore}
        </p>
      ) : null}
    </div>
  );
}
```

- [ ] **Step 3: Togliere il vecchio da `encounter-board.tsx`**

Cancellare per intero la funzione `CercaBestiario` (righe 210-282, dal commento `/** Ricerca fra le 331 creature…` fino alla sua ultima graffa).

Alla riga 14, togliere l'import che ora non serve più a questo file:

```tsx
import { cercaCreatura, gradoSfida } from "@/game/bestiario.ts";
```

`aggiungiCreatura` va tolta anche dalla lista di import da `@/app/actions` alle righe 4-12, **ma solo se nessun'altra parte del file la usa** — verificare con `grep -n aggiungiCreatura src/components/encounter-board.tsx` dopo la cancellazione. Se il grep non torna niente, va tolta; `pnpm lint` lo segnalerebbe comunque.

- [ ] **Step 4: Aggiungere il caricamento dinamico**

In cima a `encounter-board.tsx`, dopo gli altri import:

```tsx
import dynamic from "next/dynamic";
```

e sotto gli import, prima del componente:

```tsx
/**
 * Il pannello del bestiario si scarica quando compare, non quando compare la
 * pagina. Si monta solo nel ramo `canControl`, quindi sul telefono di un
 * giocatore l'`import()` non viene mai valutato e i 51 KB non arrivano **mai**.
 *
 * `ssr: false` non è comodità: il pannello è interattivo e non ha niente da
 * mostrare prima dell'idratazione, quindi renderizzarlo sul server vorrebbe dire
 * spedire markup solo per riattaccarlo subito dopo.
 */
const BestiarioAdd = dynamic(() => import("@/components/bestiario-add"), {
  ssr: false,
  loading: () => <p className="label-caps animate-pulse">bestiario…</p>,
});
```

E alla riga 172, `<CercaBestiario encounterId={e.id} />` diventa:

```tsx
            <BestiarioAdd encounterId={e.id} />
```

- [ ] **Step 5: Typecheck, lint, regole**

```bash
source ~/.nvm/nvm.sh && nvm use && pnpm build && pnpm lint && pnpm check
```

Atteso: tutto verde. Se `pnpm build` dice «`ssr: false` is not allowed with `next/dynamic` in Server Components», il `"use client"` in cima a `encounter-board.tsx` è stato perso durante la modifica: `dynamic` con `ssr: false` vale solo nei componenti client.

- [ ] **Step 6: Misurare il dopo**

```bash
grep -rl "srd-2024_skeleton" .next/static/chunks | xargs ls -lh
```

Il chunk deve esserci ancora, e ora deve contenere **solo** le creature: non più il codice del tabellone. Controprova che la separazione sia avvenuta:

```bash
grep -l "Aggiungi dal bestiario" .next/static/chunks/*.js
grep -l "Turno successivo" .next/static/chunks/*.js
```

Devono stampare **due file diversi**. Se stampano lo stesso file, il `dynamic()` non ha separato niente — quasi sempre perché `bestiario-add.tsx` è rimasto importato anche staticamente da qualche parte.

- [ ] **Step 7: Provarlo con due account, che è l'unico modo di provarlo**

```bash
source ~/.nvm/nvm.sh && nvm use && pnpm dev
```

Serve un account **DM** e uno **giocatore** nella stessa campagna, e uno scontro in corso.

Da giocatore, su `/combattimento` con DevTools → Network filtro JS:
- il chunk del bestiario **non compare mai**, nemmeno scorrendo o aspettando;
- il tabellone si vede tutto: iniziativa, PF, chi è di turno.

Da DM, sulla stessa pagina:
- all'apertura del ramo dei comandi si legge «bestiario…» per un istante e parte la richiesta del chunk;
- si digita `gobl` e compaiono le creature;
- si clicca «Goblin Warrior» e il combattente entra nello scontro con CA e PF letti dal server;
- il telefono del giocatore vede comparire la riga nuova (il realtime su `encounters` continua a funzionare: questo task non l'ha toccato).

- [ ] **Step 8: Commit**

```bash
git add src/components/bestiario-add.tsx src/components/encounter-board.tsx
git commit -m "perf: il bestiario (51 KB) non arriva più sul telefono dei giocatori"
```

---

## Cosa resta fuori, e va detto

- ~~**Debounce del `router.refresh()` in `src/components/realtime.tsx`.**~~ Era fuori piano, poi misurato e fatto in coda. La causa non era «ogni tocco di PF»: la scrittura è già sotto debounce in `hp-track.tsx:26`. Il caso vero è `riposoLungoParty` (`actions.ts:823`), che aggiorna le schede in un ciclo — sei PG, sei eventi ravvicinati, sei giri RSC su ogni dispositivo. Misurato sul build di produzione: sei `router.refresh()` diretti fanno sei giri RSC (Next non li unisce), sei eventi con la pausa ne fanno uno.
- **`unstable_instant` e `cacheComponents`.** Motivo in cima a questo piano.
- **`/login`, `/scheda/[id]/crea`, `/scheda/[id]/modifica`.** Ereditano lo scheletro «Party» dal `loading.tsx` root. Se al tavolo stona, sono cinque righe per rotta.
- **`srd-text.generated.ts` (93 KB).** Già caricato a richiesta da `use-testo-srd.ts` — è il modello che questo piano copia, non un problema aperto.
