# Peso sul telefono e feedback di caricamento

Due lamentele distinte, con due cause distinte: `/manuali` e `/combattimento`
scaricano decine di kilobyte di dati che nessuno ha ancora chiesto, e ogni
navigazione lascia lo schermo fermo finché Supabase non risponde.

Non si tocca nessuna regola, nessuno schema, nessuna query. Si sposta il confine
fra quello che parte subito e quello che parte quando serve.

## Cosa c'è già

Il pattern giusto è in casa da prima: `src/components/use-testo-srd.ts` carica i
~90 KB di `srd-text.generated.ts` con un `import()` dentro un `useEffect`, e il
suo commento spiega già perché — «in un componente client un import normale lo
spedirebbe a chiunque apra il form». Quel ragionamento non era stato applicato
agli altri due blocchi di dati generati.

Gli stati di attesa delle *azioni* ci sono e funzionano: `useActionState`,
`useTransition` e `useFormStatus` sono usati in una ventina di componenti. Manca
lo stato di attesa della *navigazione*, che è un'altra cosa e in App Router si
scrive in un file solo.

## 1. Il peso, misurato

`pnpm build`, chunk client non compressi:

| Chunk | Peso | Cosa contiene | Chi se lo prende |
|---|---|---|---|
| `2q6xy9bwz53iw.js` | 66.0 KB | `WIKI_PAGES` | chiunque apra `/manuali` |
| `3gjlngyitd76r.js` | 51.2 KB | `CREATURE` + codice del tabellone | chiunque apra `/combattimento` |

Il numero da tenere d'occhio non è solo il download. `src/lib/wiki-pages.ts`
costruisce `INDICE` **al momento dell'import**: 1323 `normalize()` sul thread
principale prima che la pagina sia utilizzabile. Su un telefono da tavolo quel
lavoro si sente, e serve a una ricerca che in quel momento nessuno ha aperto.

Per il bestiario c'è un fatto in più: il pannello che lo usa è del DM
(`canControl` in `encounter-board.tsx`), e il DM sta sul laptop. Oggi i 51 KB
arrivano lo stesso sul telefono del giocatore, che non avrà mai un bottone per
usarli.

## 2. La ricerca del wiki: i dati al primo tasto

Nuovo file `src/components/use-ricerca-wiki.ts`, gemello dichiarato di
`use-testo-srd.ts` — stessa forma, stesso commento sul perché.

```ts
"use client";

import { useEffect, useState } from "react";
import type { WikiHit } from "@/lib/wiki-pages";

type Cerca = (query: string, limite?: number) => WikiHit[];

export function useCercaWiki(attiva: boolean): Cerca | null {
  const [cerca, setCerca] = useState<Cerca | null>(null);

  useEffect(() => {
    if (!attiva || cerca) return;
    let vivo = true;
    void import("@/lib/wiki-pages").then((m) => {
      if (vivo) setCerca(() => m.cercaWiki);
    });
    return () => {
      vivo = false;
    };
  }, [attiva, cerca]);

  return cerca;
}
```

`attiva` invece di caricare sempre: il modulo parte quando la query raggiunge i
due caratteri, cioè la stessa soglia sotto la quale `cercaWiki` torna comunque
un array vuoto. Caricarlo prima significherebbe pagare l'indice per chi apre
`/manuali` solo per aprire un PDF, che è il caso normale.

`import type { WikiHit }` deve restare **`import type`**. Un import di tipo si
cancella in compilazione e non lega niente a runtime; togliere quella parola —
per esempio riscrivendolo come import normale mentre si aggiunge un altro tipo —
rimetterebbe i 66 KB nel bundle di partenza senza che niente segnali l'errore.

`setCerca(() => m.cercaWiki)`: `useState` chiama le funzioni che riceve, quindi
una funzione va messa dentro un'altra funzione o React la esegue invece di
salvarla. È il tipo di riga che sembra un refuso sei mesi dopo.

In `src/components/wiki-search.tsx` cade l'import statico di `cercaWiki` e
`voci` diventa:

```ts
const cercando = query.trim().length >= 2;
const cerca = useCercaWiki(cercando);
const voci = useMemo(() => (cerca ? cerca(query) : []), [cerca, query]);
```

Il `useMemo` resta: dipende da `query`, non dal caricamento, e serve ancora a non
rifare la ricerca su ogni render.

**Lo stato intermedio va mostrato.** Fra il primo tasto e l'arrivo del chunk
passa un attimo, e senza niente sullo schermo sembrerebbe che la ricerca non
trovi nulla — cioè il messaggio «Nessuna pagina con questo nome» apparirebbe
falso. Quindi: se `cercando && !cerca`, una riga «cerco…» con `animate-pulse`;
il ramo «nessuna pagina» scatta solo quando `cerca` è arrivata e ha risposto
vuoto.

## 3. Il bestiario: fuori dal telefono del giocatore

Il blocco «Aggiungi dal bestiario» esce da `encounter-board.tsx` (il taglio è
già netto: parte dalla riga 240 ed è autosufficiente) e va in
`src/components/bestiario-add.tsx`, con il suo `cercaCreatura`, il suo
`gradoSfida` e il suo `useTransition`. **Export default**, che è la forma che
`dynamic()` si aspetta senza doversi scrivere un `.then(m => m.X)`; è l'unico
componente del progetto che lo usa, e questa riga dice perché.

In `encounter-board.tsx`:

```ts
const BestiarioAdd = dynamic(() => import("@/components/bestiario-add"), {
  ssr: false,
  loading: () => <p className="label-caps animate-pulse">bestiario…</p>,
});
```

e si monta solo dentro il ramo `canControl`, dov'è già oggi.

`ssr: false` non è un dettaglio di comodo: il pannello è interattivo e non ha
niente da mostrare prima dell'idratazione, quindi renderizzarlo sul server
significherebbe solo spedire markup che poi va riattaccato.

Risultato: sul telefono del giocatore i 51 KB non arrivano **mai**, perché il
ramo che li importa non viene mai valutato. Sul laptop del DM arrivano quando
apre il pannello.

## 4. Lo scheletro delle pagine

Tutte le pagine hanno la stessa impalcatura, e non per caso:

```
<main className="mx-auto w-full max-w-{3,4}xl px-4 pt-6 pb-16 sm:px-6">
  <header className="mb-6 border-b-2 border-ink pb-4">
    ← Party  /  <h1>Titolo</h1>
  </header>
  … righe con border-b border-rule
```

E i titoli sono **statici**: «Party», «Manuali», «Incontrati», «Combattimento»
non dipendono da nessuna query. Quindi lo scheletro non disegna un rettangolo
grigio al posto dell'intestazione: disegna l'intestazione **vera**. Quando i dati
arrivano, quella parte dello schermo non si muove — che è la differenza fra una
pagina che si riempie e una pagina che si ricarica.

Nuovo file `src/components/scheletro.tsx`, senza `"use client"`: è markup e
basta.

```tsx
export function Barra({ className = "" }: { className?: string }) {
  return <span className={`block rounded bg-rule ${className}`} />;
}

export function Scheletro({
  titolo,
  larghezza = "max-w-4xl",
  righe = 5,
}: {
  titolo: string;
  larghezza?: string;
  righe?: number;
}) {
  return (
    <main className={`mx-auto w-full ${larghezza} px-4 pt-6 pb-16 sm:px-6`}>
      <header className="mb-6 border-b-2 border-ink pb-4">
        <span className="label-caps">← Party</span>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">
          {titolo}
        </h1>
      </header>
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

`animate-pulse` sta sulla `<ul>` e non su ogni barra: una sola animazione invece
di quindici, e le righe pulsano insieme invece di sembrare quindici cose che
caricano per conto loro.

`aria-hidden` sulla lista: uno screen reader non deve leggere quindici caselle
vuote. Il titolo sopra è vero e resta leggibile, ed è l'unica informazione che
c'è davvero.

`righe` conta le righe finte: cinque, che è la dimensione del gruppo, non un
numero tondo scelto a caso. Ogni riga è un `border-b border-rule py-3` con dentro
due o tre `<Barra>` di larghezze diverse — un blocco tutto uguale legge come un
guasto, non come un caricamento.

L'animazione è `animate-pulse` di Tailwind. Anima solo `opacity`, che è quello
che DESIGN.md concede («solo `transform` e `opacity`»), e `globals.css` la
disattiva già sotto `prefers-reduced-motion` insieme a tutto il resto. Nessun
CSS nuovo, nessuna dipendenza.

## 5. Dove vanno i `loading.tsx`

Un `loading.tsx` copre il suo segmento e tutti i figli che non ne hanno uno
proprio. Se ne scrivono quattro, non uno per rotta:

| File | Copre | Titolo |
|---|---|---|
| `src/app/loading.tsx` | `/`, e per eredità `/scheda/*`, `/png`, `/incontrati` | «Party» |
| `src/app/manuali/loading.tsx` | `/manuali`, `/manuali/[id]` | «Manuali» |
| `src/app/combattimento/loading.tsx` | `/combattimento` | «Combattimento» |

più `scheletro.tsx`. Ognuno è cinque righe: importa `Scheletro` e gli passa
titolo, larghezza e numero di righe.

Le rotte che ereditano dal file root mostrano «Party» come titolo per un attimo
prima di diventare sé stesse. È il compromesso di partire da un file solo:
il feedback c'è ovunque subito, e se una rotta stona si aggiunge il suo
`loading.tsx` — cinque righe, senza toccare nient'altro.

**`router.refresh()` non fa scattare `loading.tsx`.** È un aggiornamento
morbido, non una navigazione. Vale la pena scriverlo qui perché è la prima paura
ragionevole: durante uno scontro `src/components/realtime.tsx` chiama
`router.refresh()` a ogni cambiamento, e se ogni chiamata sostituisse la pagina
con lo scheletro i telefoni lampeggerebbero a ogni tocco di PF. Non succede.

## 6. Cosa non si fa

- **Ricerca sul server.** Sarebbe 0 KB sul telefono per sempre, ma un
  round-trip per tasto. `wiki-search.tsx` promette nel suo commento «si digita e
  le voci compaiono subito, senza rete», e al tavolo con una linea scarsa la
  versione server sarebbe più lenta di quella di oggi. Il chunk si scarica una
  volta, la ricerca poi è istantanea per sempre.
- **Debounce del `router.refresh()` in `realtime.tsx`.** È un problema vero — in
  uno scontro ogni tocco di PF rifà l'albero RSC su tutti i dispositivi — ma è un
  sintomo diverso da quelli lamentati, e va misurato prima di essere curato.
- **Toccare `wiki-pages.ts` o `bestiario.ts`.** La ricerca e l'indice restano
  identici. Cambia solo *quando* il modulo viene importato.
- **Skeleton su misura per ogni rotta.** Tre bastano; il quarto si scrive quando
  una rotta lo chiede.
- **`/login`.** È una form, non ha niente da caricare.

## 7. Verifica

**Nessuna logica pura nuova**, quindi nessun `*.check.ts` da aggiungere: si
sposta *dove* il codice viene importato, non cosa calcola. `pnpm check` deve
continuare a passare identico — se cambia qualcosa lì, il refactor ha toccato
qualcosa che non doveva.

Il peso si misura, non si stima. Prima e dopo:

```bash
pnpm build && grep -rl "spell:animate-dead\|srd-2024_skeleton" .next/static/chunks | xargs ls -lh
```

Prima: due chunk da 66.0 KB e 51.2 KB. Dopo, il criterio è che quei dati stiano
in chunk **separati** da quelli caricati all'apertura della rotta — cioè che
esistano ancora, ma non nella lista degli script della pagina.

Nel browser, con la scheda Network aperta e il throttling su «Slow 4G» (che è la
condizione vera del tavolo, non un capriccio):

- `/manuali` a freddo non scarica il chunk del wiki; si digita «fir» e il chunk
  parte in quel momento; nel frattempo si vede «cerco…» e **non** «Nessuna
  pagina con questo nome»;
- `/combattimento` da un account **giocatore** non scarica mai il chunk del
  bestiario, nemmeno con uno scontro in corso;
- lo stesso da account DM lo scarica all'apertura del pannello;
- ogni navigazione mostra lo scheletro con l'intestazione già giusta, e quando i
  dati arrivano l'intestazione **non si sposta**;
- con `prefers-reduced-motion: reduce` attivo nel sistema, lo scheletro c'è ma
  non pulsa.
