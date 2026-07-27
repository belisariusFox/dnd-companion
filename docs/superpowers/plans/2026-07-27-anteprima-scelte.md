# Anteprima delle scelte in creazione — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Scegliendo classe, specie o background nel form di modifica si vede subito cosa quella scelta concede — nomi, livelli e il testo del privilegio — senza salvare.

**Architecture:** Il contenuto arriva dall'SRD 5.2 (CC BY 4.0, Wizards of the Coast) via Open5e, estratto una volta da uno script fail-loud in due file generati: nomi e livelli (~8 KB, importati normalmente) e testo (~90 KB, in un modulo suo). La scheda in lettura è un componente **server** e importa il testo direttamente, senza costo per il browser; il form è **client** e lo carica con un `import()` dinamico al primo pannello aperto. Un solo renderer, estratto da `DalManuale`, serve entrambi.

**Tech Stack:** TypeScript, Next.js 16 App Router, React 19, Tailwind 4, `fetch` nativo. Zero dipendenze nuove.

**Spec:** `docs/superpowers/specs/2026-07-27-anteprima-scelte-design.md`

## Global Constraints

- **Italiano** per nomi di funzioni/variabili nuove, commenti e testo dell'interfaccia. Il contenuto SRD resta **in inglese** (nomi e testo): è la fonte, ed è coerente con quello che l'app mostra già.
- **Nessuna dipendenza nuova.** Niente renderer markdown, niente libreria HTTP.
- **Import relativi con estensione `.ts`** in ogni modulo raggiunto da `pnpm check` (`src/game/**`, `src/lib/**`, `scripts/**`): Node esegue il TypeScript senza risolvere l'alias `@/`. Nei componenti React `@/` va bene.
- **Nessun framework di test.** La verifica del codice puro sono `assert` di `node:assert/strict` in un `*.check.ts` elencato in `src/check.ts`. La UI si verifica nel browser.
- **Node 22.18+.** Se `pnpm check` dà `node: bad option`, sei su Node 18: `nvm use`.
- **I file `*.generated.ts` non si modificano a mano.** Si rigenerano col loro comando.
- **CC BY 4.0 richiede l'attribuzione**: la riga del Task 3 non è decorativa, è la condizione della licenza. Non rimuoverla né abbreviarla togliendo licenza o link.
- **`git push` e merge solo su richiesta esplicita di Luca.** Commit locali per task: sì.

## Dati misurati (non stimare di nuovo)

Rilevati dall'API il 2026-07-27, `document__key=srd-2024`:

| Cosa | Valore |
|---|---|
| Classi restituite | 24 (12 base + 12 sottoclassi) |
| Specie restituite | 9 (manca l'Aasimar) |
| Voci di privilegio, livelli espansi | 220 |
| Tratti di specie | 33 |
| Chiavi in `SRD_TEXT` | 205 |
| **Peso del testo** | **90,3 KB** → va in un modulo separato |
| Peso di nomi + livelli | ~8 KB → import normale |
| Barbaro: voci fino al 20 / fino al 5 | **23 / 10** |

Non paginato con `limit=100` (nessun `next`), ma lo script lo controlla comunque.

## Struttura dei file

| File | Responsabilità |
|---|---|
| `scripts/srd-data.ts` (nuovo) | scarica, verifica, scrive i due file generati, stampa i pesi |
| `src/game/srd-data.generated.ts` (nuovo) | nomi, livelli, chiavi, taglia, velocità — leggero |
| `src/game/srd-text.generated.ts` (nuovo) | solo `SRD_TEXT` — pesante, caricabile a parte |
| `src/game/manual.ts` | tipo `ManualItem`, funzioni per chiave, ripiego per l'Aasimar |
| `src/game/manual.check.ts` | i check del Task 2 |
| `src/game/manual-data.generated.ts` | perde `CLASS_FEATURES`, **tiene** `SPECIES_TRAITS` (ripiego Aasimar) |
| `scripts/manual-data.ts` | smette di produrre `CLASS_FEATURES` |
| `src/components/ui.tsx` | `ElencoManuale`, `TestoSrd`, `CreditiSrd` |
| `src/components/character-sheet.tsx` | **solo** la riga dei crediti: `DalManuale` non si tocca |
| `src/components/class-rows.tsx` | pannello della classe, `import()` dinamico |
| `src/components/sheet-form.tsx` | pannelli di specie e background |
| `package.json` | script `srd:dati` |

---

### Task 1: Lo script e i due file generati

**Files:**
- Create: `scripts/srd-data.ts`
- Create: `src/game/srd-data.generated.ts` (prodotto dallo script)
- Create: `src/game/srd-text.generated.ts` (prodotto dallo script)
- Modify: `package.json` (riga in `scripts`)

**Interfaces:**
- Produces: da `src/game/srd-data.generated.ts` —
  `CLASS_FEATURES: Record<string, { level: number; name: string; key: string }[]>`,
  `SPECIES_SRD: Record<string, { tratti: { name: string; key: string }[]; taglia: string; velocita: string }>`.
  Da `src/game/srd-text.generated.ts` — `SRD_TEXT: Record<string, string>`.
  Il nome `SPECIES_SRD` e non `SPECIES_TRAITS` perché quest'ultimo resta esportato da `manual-data.generated.ts` come ripiego per l'Aasimar: due nomi diversi per due fonti diverse.

- [ ] **Step 1: Aggiungi il comando**

In `package.json`, dentro `scripts`, dopo `"manuale:dati"`:

```json
    "srd:dati": "node --disable-warning=ExperimentalWarning --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/srd-data.ts"
```

- [ ] **Step 2: Scrivi lo script**

Crea `scripts/srd-data.ts`. Nota le quattro trappole già trovate nei dati veri, tutte commentate nel codice: `gained_at` disordinato, `gained_at` vuoto, `type` nullable, e le tabelle markdown in due privilegi legittimi.

```ts
/**
 * Contenuto di gioco dall'SRD 5.2, via Open5e: `pnpm srd:dati`.
 *
 * Fonte: System Reference Document 5.2, © Wizards of the Coast, su licenza
 * CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Estratti non
 * modificati. È il motivo per cui il testo può stare nell'app: non è un uso
 * privato tollerato, è un permesso esplicito.
 *
 * Non si prende la prosa da wikidot: là il testo ha provenienza mescolata (SRD,
 * editoriale del wiki, manuale completo) e non si saprebbe cosa attribuire.
 *
 * Come tutti gli script di estrazione di questo progetto: **fallisce urlando**.
 * Meglio un errore in console che una tabella di dati inventati che nessuno
 * ricontrolla.
 */
import { writeFileSync } from "node:fs";
import { CLASSES, SPECIES } from "../src/game/data.ts";

const API = "https://api.open5e.com/v2";
const DOC = "srd-2024";

/** Mappa scritta a mano: chiavi dell'app → chiavi dell'SRD. */
const CLASSI: Record<string, string> = {
  barbaro: "barbarian",
  bardo: "bard",
  chierico: "cleric",
  druido: "druid",
  guerriero: "fighter",
  ladro: "rogue",
  mago: "wizard",
  monaco: "monk",
  paladino: "paladin",
  ranger: "ranger",
  stregone: "sorcerer",
  warlock: "warlock",
};

/**
 * L'Aasimar non è nell'SRD 5.2: mappato a `null` di proposito, così l'assenza è
 * dichiarata qui invece di arrivare come un controllo che fallisce. I suoi tratti
 * restano quelli da wikidot, senza testo (vedi speciesTraits in manual.ts).
 */
const SPECIE: Record<string, string | null> = {
  aasimar: null,
  dragonide: "dragonborn",
  nano: "dwarf",
  elfo: "elf",
  gnomo: "gnome",
  golia: "goliath",
  halfling: "halfling",
  umano: "human",
  orco: "orc",
  tiefling: "tiefling",
};

type GainedAt = { level: number; detail: string | null };
type ApiFeature = { key: string; name: string; desc: string; gained_at: GainedAt[] };
type ApiClass = { key: string; name: string; subclass_of: unknown; features: ApiFeature[] };
type ApiTrait = { name: string; desc: string; type: string | null; order: number };
type ApiSpecies = { key: string; name: string; traits: ApiTrait[] };

async function scarica<T>(percorso: string): Promise<T[]> {
  const url = `${API}/${percorso}/?document__key=${DOC}&limit=100`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} → ${res.status}`);

  const body = (await res.json()) as { count: number; next: string | null; results: T[] };
  // Se un giorno l'SRD cresce e la paginazione scatta, perdere metà delle classi
  // in silenzio sarebbe il guasto peggiore: meglio fermarsi.
  if (body.next) throw new Error(`${percorso}: risposta paginata (count ${body.count}), alza il limite`);
  if (body.results.length === 0) throw new Error(`${percorso}: zero risultati`);
  return body.results;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const testo: Record<string, string> = {};

// --- Classi ---------------------------------------------------------------

const classi: Record<string, { level: number; name: string; key: string }[]> = {};
const apiClassi = await scarica<ApiClass>("classes");
// Solo le classi base: le sottoclassi arrivano nella stessa risposta (12 + 12)
// ma `subclass` nella scheda è testo libero e non si prova ad abbinarle.
const perChiave = new Map(apiClassi.filter((c) => !c.subclass_of).map((c) => [c.key, c]));

for (const id of Object.keys(CLASSES)) {
  if (!(id in CLASSI)) throw new Error(`classe ${id} in data.ts non è mappata all'SRD`);
}

for (const [id, srd] of Object.entries(CLASSI)) {
  const c = perChiave.get(`${DOC}_${srd}`);
  if (!c) {
    throw new Error(`classe ${id}: manca ${DOC}_${srd} fra le ${perChiave.size} classi base ricevute`);
  }

  const voci: { level: number; name: string; key: string }[] = [];

  for (const f of c.features) {
    if (!f.name?.trim()) throw new Error(`${c.key}: privilegio senza nome (${f.key})`);
    if (!Array.isArray(f.gained_at)) throw new Error(`${c.key}/${f.key}: gained_at non è un array`);

    // `gained_at` vuoto = colonna della tabella di progressione, non un
    // privilegio: Rage Damage, il numero di Rages, il Proficiency Bonus, e i
    // "Core Traits" (che sono una tabella markdown con abilità a scelta ed
    // equipaggiamento iniziale — materiale per la spec delle scelte guidate,
    // non per questa). Da 3 a 16 voci per classe finiscono qui.
    if (f.gained_at.length === 0) continue;

    if (!f.desc?.trim()) throw new Error(`${c.key}/${f.key}: privilegio senza testo`);

    testo[f.key] = f.desc.trim();

    for (const g of f.gained_at) {
      if (!Number.isInteger(g.level) || g.level < 1 || g.level > 20) {
        throw new Error(`${c.key}/${f.key}: livello fuori scala ${g.level}`);
      }
      voci.push({ level: g.level, name: f.name.trim(), key: f.key });
    }
  }

  if (voci.length === 0) throw new Error(`classe ${id}: nessun privilegio estratto`);

  // `gained_at` arriva disordinato — l'Ability Score Improvement del Barbaro
  // torna come [12, 16, 4, 8]. Senza questo il pannello elencherebbe i livelli
  // a caso, e sembrerebbe un bug dei dati.
  voci.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "en"));
  classi[id] = voci;
}

// --- Specie ---------------------------------------------------------------

const specie: Record<
  string,
  { tratti: { name: string; key: string }[]; taglia: string; velocita: string }
> = {};
const apiSpecie = await scarica<ApiSpecies>("species");
const speciePerChiave = new Map(apiSpecie.map((s) => [s.key, s]));

for (const id of Object.keys(SPECIES)) {
  if (!(id in SPECIE)) {
    throw new Error(`specie ${id} in data.ts non è mappata (usa null se non è nell'SRD)`);
  }
}

for (const [id, srd] of Object.entries(SPECIE)) {
  if (srd === null) continue; // Aasimar: assenza dichiarata sopra.

  const s = speciePerChiave.get(`${DOC}_${srd}`);
  if (!s) throw new Error(`specie ${id}: manca ${DOC}_${srd} fra le ${speciePerChiave.size} ricevute`);

  // `type` è nullable, e i tre valori hanno significati diversi: "SIZE" e
  // "SPEED" sono dati di scheda travestiti da tratti, null è un tratto vero.
  const taglia = s.traits.find((t) => t.type === "SIZE")?.desc?.trim() ?? "";
  const velocita = s.traits.find((t) => t.type === "SPEED")?.desc?.trim() ?? "";
  if (!taglia) throw new Error(`specie ${id}: nessun tratto SIZE`);
  if (!velocita) throw new Error(`specie ${id}: nessun tratto SPEED`);

  const tratti = s.traits
    .filter((t) => t.type === null)
    .sort((a, b) => a.order - b.order)
    .map((t) => {
      if (!t.name?.trim()) throw new Error(`specie ${id}: tratto senza nome`);
      if (!t.desc?.trim()) throw new Error(`specie ${id}/${t.name}: tratto senza testo`);
      // I tratti di specie non hanno una chiave propria nell'API: se la
      // costruisce, con lo stesso prefisso delle classi per non collidere.
      const key = `${s.key}_${slug(t.name)}`;
      testo[key] = t.desc.trim();
      return { name: t.name.trim(), key };
    });

  if (tratti.length === 0) throw new Error(`specie ${id}: nessun tratto`);
  specie[id] = { tratti, taglia, velocita };
}

// --- Scrittura ------------------------------------------------------------

const j = (s: string) => JSON.stringify(s);

const CREDITI = `/**
 * FILE GENERATO da scripts/srd-data.ts — non modificare a mano.
 * Rigenera con: pnpm srd:dati
 *
 * Contenuto di gioco da System Reference Document 5.2,
 * © Wizards of the Coast, su licenza CC BY 4.0
 * (https://creativecommons.org/licenses/by/4.0/).
 * Estratti non modificati. Via Open5e (https://open5e.com).
 */`;

writeFileSync(
  "src/game/srd-data.generated.ts",
  `${CREDITI}

/** Un privilegio a un livello. \`key\` trova il testo in SRD_TEXT. */
export const CLASS_FEATURES: Record<
  string,
  readonly { readonly level: number; readonly name: string; readonly key: string }[]
> = {
${Object.entries(classi)
  .map(
    ([id, voci]) =>
      `  ${id}: [\n${voci
        .map((v) => `    { level: ${v.level}, name: ${j(v.name)}, key: ${j(v.key)} },`)
        .join("\n")}\n  ],`,
  )
  .join("\n")}
};

/** Tratti di specie dall'SRD. L'Aasimar non c'è: ripiego in manual.ts. */
export const SPECIES_SRD: Record<
  string,
  {
    readonly tratti: readonly { readonly name: string; readonly key: string }[];
    readonly taglia: string;
    readonly velocita: string;
  }
> = {
${Object.entries(specie)
  .map(
    ([id, s]) =>
      `  ${id}: {\n    tratti: [\n${s.tratti
        .map((t) => `      { name: ${j(t.name)}, key: ${j(t.key)} },`)
        .join("\n")}\n    ],\n    taglia: ${j(s.taglia)},\n    velocita: ${j(s.velocita)},\n  },`,
  )
  .join("\n")}
};
`,
  "utf8",
);

writeFileSync(
  "src/game/srd-text.generated.ts",
  `${CREDITI}

/**
 * Testo di ogni privilegio e tratto, per chiave.
 *
 * Sta in un file suo e non accanto ai nomi perché pesa ~90 KB: la scheda in
 * lettura è un componente server e lo importa direttamente (il browser riceve
 * solo l'HTML dei privilegi che il personaggio ha davvero), mentre il form è
 * client e lo carica con un import() dinamico al primo pannello aperto.
 * Tenerli separati è ciò che rende possibili entrambe le cose.
 */
export const SRD_TEXT: Record<string, string> = {
${Object.entries(testo)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([k, v]) => `  ${j(k)}: ${j(v)},`)
  .join("\n")}
};
`,
  "utf8",
);

const kb = (s: string) => (Buffer.byteLength(s, "utf8") / 1024).toFixed(1);
const voci = Object.values(classi).reduce((n, v) => n + v.length, 0);
const tratti = Object.values(specie).reduce((n, s) => n + s.tratti.length, 0);

console.log(`scritti src/game/srd-data.generated.ts e srd-text.generated.ts`);
console.log(`  ${Object.keys(classi).length} classi, ${voci} voci di privilegio`);
console.log(`  ${Object.keys(specie).length} specie, ${tratti} tratti`);
console.log(`  SRD_TEXT: ${Object.keys(testo).length} chiavi, ${kb(JSON.stringify(testo))} KB`);
```

- [ ] **Step 3: Esegui**

```bash
pnpm srd:dati
```

Atteso, con i numeri del §*Dati misurati*:

```
  12 classi, 220 voci di privilegio
  9 specie, 33 tratti
  SRD_TEXT: 205 chiavi, 90.3 KB
```

Se un numero è diverso, l'SRD su Open5e è cambiato: **non aggiustare il piano, fermati e dillo.** Se lo script lancia, il messaggio dice quale classe o specie e perché — quello è il suo lavoro.

- [ ] **Step 4: Controlla i due file a occhio**

```bash
head -20 src/game/srd-data.generated.ts && grep -c "level:" src/game/srd-data.generated.ts && grep -n "barbaro:" -A 4 src/game/srd-data.generated.ts
```

Atteso: l'intestazione con i crediti CC BY in cima a entrambi i file, 220 righe `level:`, e il Barbaro che parte da `level: 1`. Se il primo livello del Barbaro non è 1, l'ordinamento non ha funzionato.

- [ ] **Step 5: Tipi, lint, commit**

```bash
pnpm lint && npx tsc --noEmit
git add package.json scripts/srd-data.ts src/game/srd-data.generated.ts src/game/srd-text.generated.ts
git commit -m "feat: estrazione del contenuto SRD 5.2 da Open5e"
```

---

### Task 2: `manual.ts` per chiave, col ripiego per l'Aasimar

**Files:**
- Modify: `src/game/manual.ts`
- Modify: `src/game/manual.check.ts`
- Modify: `scripts/manual-data.ts` (smette di produrre `CLASS_FEATURES`)
- Modify: `src/game/manual-data.generated.ts` (rigenerato, perde `CLASS_FEATURES`)

**Interfaces:**
- Consumes: `CLASS_FEATURES`, `SPECIES_SRD` (Task 1); `SRD_TEXT` (Task 1); `SPECIES_TRAITS`, `BACKGROUND_GRANTS` (già esistenti).
- Produces: da `src/game/manual.ts` —
  `export type ManualItem = { name: string; level?: number; key?: string }`,
  `classFeatures(classId: string, level: number): ManualItem[]`,
  `speciesTraits(speciesId: string): { tratti: ManualItem[]; taglia: string; velocita: string } | null`,
  `backgroundOf(backgroundId: string): BackgroundGrants | null`.
  `ManualGroup.items` diventa `ManualItem[]`.

- [ ] **Step 1: Scrivi i check che devono fallire**

In `src/game/manual.check.ts`, aggiungi gli import e questo blocco in coda, prima del `console.log` finale:

```ts
// --- Dati SRD per chiave --------------------------------------------------

// I numeri sono quelli misurati sull'API, non a occhio: se cambiano, è cambiata
// la fonte, e va guardato invece che adeguato.
assert.equal(classFeatures("barbaro", 5).length, 10, "Barbaro 5: 10 voci");
assert.equal(classFeatures("barbaro", 20).length, 23, "Barbaro 20: 23 voci");
assert.equal(classFeatures("barbaro", 99).length, 23, "oltre il 20 non aggiunge niente");
assert.deepEqual(classFeatures("barbaro", 0), [], "livello 0: niente, non un errore");
assert.deepEqual(classFeatures("necromante", 5), [], "classe inventata: lista vuota");

// I livelli devono salire: gained_at arriva disordinato dall'API ([12,16,4,8])
// e senza l'ordinamento nello script il pannello sarebbe illeggibile.
const barb = classFeatures("barbaro", 20);
for (let i = 1; i < barb.length; i++) {
  assert.ok(
    (barb[i].level ?? 0) >= (barb[i - 1].level ?? 0),
    `livelli non ordinati alla posizione ${i}`,
  );
}

// Ogni voce ha una chiave, e ogni chiave ha testo non vuoto: un testo vuoto è un
// <details> che si apre sul nulla, e va scoperto qui e non a tavola.
for (const id of Object.keys(CLASSES)) {
  const voci = classFeatures(id, 20);
  assert.ok(voci.length > 0, `${id}: nessun privilegio`);
  for (const v of voci) {
    assert.ok(v.key, `${id}/${v.name}: voce senza chiave`);
    assert.ok(SRD_TEXT[v.key!]?.trim(), `${id}/${v.name}: chiave ${v.key} senza testo`);
  }
}

// Specie: le nove dell'SRD hanno testo, taglia e velocità.
const drago = speciesTraits("dragonide");
assert.ok(drago, "il Dragonide c'è");
assert.equal(drago!.tratti.length, 5);
assert.deepEqual(
  drago!.tratti.map((t) => t.name),
  ["Draconic Ancestry", "Breath Weapon", "Damage Resistance", "Darkvision", "Draconic Flight"],
  "tratti nell'ordine del manuale",
);
assert.ok(drago!.taglia.includes("Medium"));
assert.ok(drago!.velocita.includes("30"));
assert.ok(SRD_TEXT[drago!.tratti[0].key!]?.trim(), "i tratti di specie hanno testo");

// L'Aasimar non è nell'SRD: ripiega sui nomi da wikidot, **senza** testo. È il
// caso dichiarato nella spec, quindi è un assert e non una scoperta.
const aasimar = speciesTraits("aasimar");
assert.ok(aasimar, "l'Aasimar non sparisce");
assert.ok(aasimar!.tratti.length > 0, "l'Aasimar tiene i nomi dei tratti");
assert.equal(aasimar!.tratti[0].key, undefined, "senza chiave: non ha testo SRD");

assert.equal(speciesTraits("marziano"), null, "specie inventata: null");

// Background: invariati, vengono da wikidot e coprono tutti 16.
const accolito = backgroundOf("accolito");
assert.ok(accolito, "l'Accolito c'è");
assert.deepEqual(accolito!.skills, ["intuizione", "religione"]);
assert.equal(accolito!.abilities.length, 3, "tre caratteristiche per i punti d'origine");
assert.equal(accolito!.label, "Accolito", "l'etichetta la mette backgroundOf");
assert.equal(backgroundOf("astronauta"), null);
```

E in testa al file aggiungi agli import:

```ts
import { classFeatures, speciesTraits, backgroundOf } from "./manual.ts";
import { SRD_TEXT } from "./srd-text.generated.ts";
```

(`CLASSES` e le funzioni basate su `Character` sono già importate: non duplicare gli import esistenti, aggiungi solo i nomi nuovi.)

- [ ] **Step 2: Esegui e verifica che fallisca**

```bash
pnpm check
```

Atteso: fallisce con `does not provide an export named 'classFeatures'`.

- [ ] **Step 3: Riscrivi la testa di `manual.ts`**

Sostituisci gli import e aggiungi il tipo e le tre funzioni. In `src/game/manual.ts`, gli import diventano:

```ts
import { classInfo, type Character } from "./character.ts";
import { BACKGROUNDS, SKILLS, SPECIES, type Ability, type SkillId } from "./data.ts";
import { BACKGROUND_GRANTS, SPECIES_TRAITS } from "./manual-data.generated.ts";
import { CLASS_FEATURES, SPECIES_SRD } from "./srd-data.generated.ts";
```

E subito dopo le mappe per etichetta, il tipo condiviso:

```ts
/**
 * Una voce da mostrare: un nome, il livello quando ce l'ha, e la chiave del
 * testo quando esiste.
 *
 * `key` è **opzionale** e non per pigrizia: i benefici di un background e i
 * tratti dell'Aasimar non hanno testo SRD, e devono passare per lo stesso
 * renderer di quelli che ce l'hanno.
 */
export type ManualItem = { name: string; level?: number; key?: string };
```

- [ ] **Step 4: Scrivi le tre funzioni per chiave**

In `src/game/manual.ts`, prima di `classGroups`:

```ts
/**
 * Privilegi di una classe fino a un livello, per chiave dell'app.
 *
 * Esiste in questa forma perché il form ha già la chiave dal `<select>`: le
 * funzioni basate su `Character` fanno il giro etichetta → chiave, che lì
 * sarebbe al contrario e costringerebbe a costruire un `Character` finto.
 */
export function classFeatures(classId: string, level: number): ManualItem[] {
  return (CLASS_FEATURES[classId] ?? [])
    .filter((f) => f.level <= level)
    .map((f) => ({ name: f.name, level: f.level, key: f.key }));
}

/**
 * Tratti di una specie, taglia e velocità.
 *
 * Prima l'SRD, che porta anche il testo. L'Aasimar non è nell'SRD 5.2 e ripiega
 * sui nomi estratti da wikidot: senza `key`, quindi senza testo, che è
 * esattamente come deve comportarsi — un nome e un link valgono più di niente.
 */
export function speciesTraits(
  speciesId: string,
): { tratti: ManualItem[]; taglia: string; velocita: string } | null {
  const srd = SPECIES_SRD[speciesId];
  if (srd) {
    return {
      tratti: srd.tratti.map((t) => ({ name: t.name, key: t.key })),
      taglia: srd.taglia,
      velocita: srd.velocita,
    };
  }

  const vecchio = SPECIES_TRAITS[speciesId];
  if (!vecchio || vecchio.tratti.length === 0) return null;
  return {
    tratti: vecchio.tratti.map((name) => ({ name })),
    taglia: vecchio.taglia,
    velocita: vecchio.velocita,
  };
}

/** Cosa dà un background, per chiave. L'etichetta la risolve da BACKGROUNDS. */
export function backgroundOf(backgroundId: string): BackgroundGrants | null {
  const dati = BACKGROUND_GRANTS[backgroundId];
  const label = BACKGROUNDS[backgroundId as keyof typeof BACKGROUNDS];
  if (!dati || !label) return null;

  return {
    label,
    abilities: dati.caratteristiche.filter((a): a is Ability =>
      ["for", "des", "cos", "int", "sag", "car"].includes(a),
    ),
    skills: dati.abilita.filter((s): s is SkillId => s in SKILLS),
    feat: dati.talento,
    tool: dati.strumento,
  };
}
```

- [ ] **Step 5: Fai delle vecchie funzioni degli involucri**

Nello stesso file, sostituisci i corpi di `classGroups`, `speciesGroup` e `backgroundGrants` così — stesso comportamento di prima, una fonte sola:

```ts
export function classGroups(c: Character): ManualGroup[] {
  return c.classes
    .map((cl) => {
      const label = classInfo(cl).label;
      return {
        source: `${label} ${cl.level}`,
        term: label,
        items: classFeatures(cl.classId, cl.level),
      };
    })
    .filter((g) => g.items.length > 0);
}

export function speciesGroup(c: Character): ManualGroup | null {
  if (!c.species) return null;
  const id = SPECIE_PER_ETICHETTA.get(c.species.toLowerCase());
  const dati = id ? speciesTraits(id) : null;
  if (!dati) return null;

  return { source: c.species, term: c.species, items: dati.tratti };
}

export function backgroundGrants(c: Character): BackgroundGrants | null {
  if (!c.background) return null;
  const id = BACKGROUND_PER_ETICHETTA.get(c.background.toLowerCase());
  return id ? backgroundOf(id) : null;
}
```

E in `ManualGroup`, il campo `items` diventa:

```ts
  /** Nomi, col livello quando ce l'hanno e la chiave del testo quando esiste. */
  items: ManualItem[];
```

- [ ] **Step 6: Togli `CLASS_FEATURES` dallo script wikidot**

In `scripts/manual-data.ts`, elimina la produzione di `CLASS_FEATURES`: le 12 classi ora vengono tutte dall'SRD, con provenienza tracciabile e col testo, quindi la versione wikidot è morta. **`SPECIES_TRAITS` resta**: è il ripiego dell'Aasimar.

Nel file, i punti esatti da rimuovere:

- la funzione che scarica e interpreta la tabella di progressione di una classe — è quella che lancia `${id}: tabella di progressione non trovata` (~riga 152) e `${id}: colonna dei privilegi non trovata` (~riga 162);
- il ciclo che la chiama e riempie `classi`, che termina con `classi[id] = voci;` (~riga 179);
- l'`export const CLASS_FEATURES` nel template di scrittura (~riga 316) con il `.map()` che lo popola;
- `${Object.keys(classi).length} classi, ` dentro il `console.log` finale;
- l'import di `CLASSES` da `data.ts` **se** dopo le rimozioni non è più usato — `tsc` lo dirà.

Poi rigenera:

```bash
pnpm manuale:dati
```

Atteso: lo script gira e `src/game/manual-data.generated.ts` non contiene più `CLASS_FEATURES`. Verifica:

```bash
grep -c "CLASS_FEATURES" src/game/manual-data.generated.ts
```

Atteso: `0`.

- [ ] **Step 7: Esegui i check**

```bash
pnpm check
```

Atteso: `✓ dati di manuale ok` e tutti gli altri. I check che coprono le funzioni basate su `Character` erano già lì: se passano, il refactor del Step 5 non ha cambiato comportamento — che è la cosa che poteva rompersi.

- [ ] **Step 8: Tipi, lint, commit**

```bash
pnpm lint && npx tsc --noEmit
git add src/game/manual.ts src/game/manual.check.ts scripts/manual-data.ts src/game/manual-data.generated.ts
git commit -m "feat: privilegi e tratti dall'SRD, con funzioni per chiave"
```

---

### Task 3: L'elenco apribile, il testo e i crediti

I pezzi che i pannelli del form useranno. **`DalManuale` nella scheda non si
tocca**: rende i nomi in riga separati da `·` di proposito — «sono nomi da
riconoscere, non da leggere» dice il commento — e quella densità è ciò che fa
entrare la scheda in 2 pagine di stampa. Un elenco verticale al suo posto la
riporterebbe a tre. Della scheda si cambia **una riga sola**, i crediti, perché da
ora i nomi dei privilegi vengono dall'SRD.

**Files:**
- Modify: `src/components/ui.tsx`
- Modify: `src/components/character-sheet.tsx` (solo la riga `<CreditiSrd />`)

**Interfaces:**
- Consumes: `ManualGroup`, `ManualItem` (Task 2).
- Produces: da `src/components/ui.tsx` —
  `ElencoManuale({ group, testoDi }: { group: ManualGroup; testoDi?: (key: string) => string | undefined })`,
  `TestoSrd({ desc }: { desc: string })`,
  `CreditiSrd()`.
  Il Task 4 e il 5 passano un `testoDi` che legge da un modulo caricato dinamicamente.

- [ ] **Step 1: Scrivi il renderer del testo**

In `src/components/ui.tsx`, in coda:

```tsx
/**
 * Il testo dell'SRD, che è markdown leggero.
 *
 * Nei dati veri compaiono solo due cose: paragrafi separati da riga vuota e
 * grassetto `**così**` per i sotto-effetti («**Forceful Blow.** Il bersaglio…»).
 * Quelle due si convertono in sei righe. Una libreria markdown per due sintassi
 * sarebbe una dipendenza per niente.
 *
 * Due privilegi su 205 contengono una tabella a pipe — Wild Shape del Druido e
 * Font of Magic dello Stregone. Non si costruisce un renderer di tabelle per
 * due voci: `whitespace-pre-line` tiene le righe a capo e restano leggibili.
 */
export function TestoSrd({ desc }: { desc: string }) {
  return (
    <div className="flex flex-col gap-2 font-prose text-[0.9375rem] leading-relaxed">
      {desc.split(/\n{2,}/).map((par, i) => (
        <p key={i} className="whitespace-pre-line">
          {par.split(/(\*\*[^*]+\*\*)/).map((pezzo, k) =>
            pezzo.startsWith("**") && pezzo.endsWith("**") ? (
              <strong key={k}>{pezzo.slice(2, -2)}</strong>
            ) : (
              pezzo
            ),
          )}
        </p>
      ))}
    </div>
  );
}

/**
 * L'attribuzione che CC BY 4.0 richiede: autore, titolo, licenza col link, e
 * l'indicazione che sono estratti non modificati. Non è decorazione, è la
 * condizione a cui il testo può stare qui.
 */
export function CreditiSrd() {
  return (
    <p className="mt-6 border-t border-rule pt-3 text-[0.75rem] text-ink-faint">
      Contenuto di gioco da <em>System Reference Document 5.2</em>, © Wizards of the Coast, su
      licenza{" "}
      <a
        href="https://creativecommons.org/licenses/by/4.0/"
        target="_blank"
        rel="noreferrer noopener"
        className="underline hover:text-accent"
      >
        CC BY 4.0
      </a>
      . Estratti non modificati.
    </p>
  );
}
```

- [ ] **Step 2: Scrivi `ElencoManuale`**

Sotto, nello stesso file:

```tsx
/**
 * Un gruppo di voci dal manuale, una per riga e apribili: intestazione, link al
 * wiki, elenco.
 *
 * Serve i pannelli del form, dove la domanda è «cosa sto scegliendo» e lo spazio
 * non è contato. La scheda in lettura ha il suo `DalManuale`, che gli stessi nomi
 * li mette in riga separati da `·`: là la densità serve la stampa, e non è una
 * duplicazione da unificare ma due risposte a due domande diverse.
 *
 * `testoDi` è una funzione e non una mappa perché in questo file non si può
 * importare `SRD_TEXT`: pesa ~90 KB e i chiamanti sono componenti client, che lo
 * caricano con un `import()` dinamico e passano la lettura qui. Senza `testoDi`
 * le voci restano righe semplici — il caso giusto per i benefici di un
 * background, che testo non ne hanno.
 */
export function ElencoManuale({
  group,
  testoDi,
}: {
  group: ManualGroup;
  testoDi?: (key: string) => string | undefined;
}) {
  return (
    <div className="avoid-break mb-3 last:mb-0">
      <p className="mb-1 flex items-center gap-2">
        <span className="text-[0.9375rem] font-semibold">{group.source}</span>
        <WikiLink name={group.term} />
      </p>
      <ul className="flex flex-col">
        {group.items.map((item, i) => {
          const desc = item.key ? testoDi?.(item.key) : undefined;
          const etichetta = (
            <>
              {item.level !== undefined ? (
                <span className="num mr-2 text-ink-faint tabular-nums">{item.level}</span>
              ) : null}
              {item.name}
            </>
          );

          // Senza testo resta una riga: un <details> che si apre sul nulla è
          // peggio di una voce che non si apre.
          if (!desc) {
            return (
              <li key={`${item.name}-${i}`} className="py-1 text-[0.9375rem]">
                {etichetta}
              </li>
            );
          }

          return (
            <li key={`${item.name}-${i}`}>
              <details className="border-b border-rule py-1 last:border-0">
                <summary className="cursor-pointer list-none text-[0.9375rem] marker:content-none">
                  <span className="mr-1 text-ink-faint">▸</span>
                  {etichetta}
                </summary>
                <div className="pt-2 pb-1 pl-5">
                  <TestoSrd desc={desc} />
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
```

Aggiungi `ManualGroup` agli import in testa a `ui.tsx`:

```tsx
import type { ManualGroup } from "@/game/manual.ts";
```

- [ ] **Step 3: Metti i crediti in fondo alla scheda**

**Non toccare `DalManuale`.** L'unica modifica a `character-sheet.tsx` è questa: subito prima della chiusura del contenitore principale (dopo l'ultima `</Section>`, prima di `<BarraAzioni>`):

```tsx
      <CreditiSrd />
```

Aggiungi `CreditiSrd` all'import esistente da `@/components/ui`.

I nomi dei privilegi che la scheda mostra vengono dall'SRD a partire dal Task 2, quindi l'attribuzione va anche qui — anche se il testo, nella scheda, non si vede.

- [ ] **Step 4: Verifica nel browser**

```bash
pnpm lint && npx tsc --noEmit
```

Il form richiede sessione. **Non inserire credenziali, nemmeno di prova**: crea una pagina temporanea in `src/app/auth/anteprima/page.tsx` — `/auth` è pubblico in `src/proxy.ts` — e cancellala prima del commit. Qui è un componente server, quindi può importare `SRD_TEXT` direttamente; nel form (Task 4 e 5) no.

```tsx
// TEMPORANEA: verifica di ElencoManuale senza sessione. Cancellare.
import { CreditiSrd, ElencoManuale } from "@/components/ui";
import { classFeatures } from "@/game/manual.ts";
import { SRD_TEXT } from "@/game/srd-text.generated.ts";

export default function P() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      <ElencoManuale
        group={{ source: "Barbaro 20", term: "Barbaro", items: classFeatures("barbaro", 20) }}
        testoDi={(k) => SRD_TEXT[k]}
      />
      <ElencoManuale
        group={{ source: "Druido 20", term: "Druido", items: classFeatures("druido", 20) }}
        testoDi={(k) => SRD_TEXT[k]}
      />
      {/* Senza testoDi: righe semplici, come sarà per l'Aasimar. */}
      <ElencoManuale
        group={{ source: "Senza testo", term: "Barbaro", items: classFeatures("barbaro", 5) }}
      />
      <CreditiSrd />
    </main>
  );
}
```

Da verificare:

1. Il Barbaro elenca 23 righe, la prima a livello `1`, ognuna con `▸`.
2. Aprendo `Reckless Attack` compare il testo inglese in paragrafi.
3. Aprendo `Brutal Strike` (livello 9), i sotto-effetti `Forceful Blow.` e `Hamstring Blow.` sono in **grassetto** — è la conversione di `**…**`.
4. Nel Druido, aprendo `Wild Shape`: è uno dei due privilegi con una tabella a pipe. Le righe devono restare separate e non collassare in un blocco unico — è ciò che verifica `whitespace-pre-line`.
5. Il terzo elenco, senza `testoDi`, mostra righe **senza** `▸` e non apribili.
6. In fondo, i crediti col link a CC BY. Nessun errore in `read_console_messages`.

- [ ] **Step 5: Cancella la pagina temporanea e commit**

```bash
rm -rf src/app/auth/anteprima
pnpm check && pnpm lint && npx tsc --noEmit && pnpm build
git add src/components/ui.tsx src/components/character-sheet.tsx
git commit -m "feat: elenco apribile col testo SRD, e attribuzione CC BY"
```

---

### Task 4: Il pannello della classe nel form

**Files:**
- Modify: `src/components/class-rows.tsx`

**Interfaces:**
- Consumes: `classFeatures` (Task 2); `ElencoManuale` (Task 3); `CLASSES` (esistente).
- Produces: niente per altre task.

- [ ] **Step 1: Scrivi il caricatore del testo**

`class-rows.tsx` è un componente **client**: importare `SRD_TEXT` normalmente metterebbe 90 KB nel bundle del browser. In `src/components/class-rows.tsx`, in coda al file:

```tsx
/**
 * Il testo dei privilegi, caricato solo quando serve.
 *
 * Sono ~90 KB: in un componente client un import normale li spedirebbe a
 * chiunque apra il form, anche a chi non tocca la classe. Con `import()` il
 * bundler li mette in un chunk suo e il browser lo scarica al primo pannello
 * aperto. Nessuna configurazione: è una funzione del linguaggio.
 *
 * Lo stato parte da `null` (non caricato) e diventa la mappa: finché è null le
 * voci restano righe semplici, che è già utile — i nomi si vedono subito.
 */
function useTestoSrd(attivo: boolean) {
  const [testo, setTesto] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    if (!attivo || testo) return;
    let vivo = true;
    void import("@/game/srd-text.generated.ts").then((m) => {
      if (vivo) setTesto(m.SRD_TEXT);
    });
    return () => {
      vivo = false;
    };
  }, [attivo, testo]);

  return testo;
}
```

Aggiungi `useEffect` all'import da `react` in testa al file.

- [ ] **Step 2: Scrivi il pannello**

Sotto, nello stesso file:

```tsx
/** Le progressioni da lanciatore, in italiano: `caster` è una chiave, non testo. */
const INCANTATORE: Record<string, string> = {
  none: "non incantatore",
  full: "incantatore pieno",
  half: "mezzo incantatore",
  third: "incantatore di un terzo",
  pact: "Magia del Patto",
};

/**
 * Cosa dà questa classe a questo livello. I numeri vengono da `CLASSES` in
 * data.ts — già in italiano e già verificati — e non dall'SRD, che li tiene
 * dentro una tabella markdown e li lascia vuoti sulle sottoclassi.
 */
function PannelloClasse({ classId, level }: { classId: string; level: number }) {
  const [tuttiLivelli, setTuttiLivelli] = useState(false);
  const testo = useTestoSrd(true);

  const dati = CLASSES[classId as ClassId];
  // Classe fuori manuale: l'SRD non la conosce e i suoi numeri li scrive il
  // giocatore in CustomClassFields. Assenza, non un pannello che dice "niente".
  if (!dati) return null;

  const voci = classFeatures(classId, tuttiLivelli ? 20 : level);
  if (voci.length === 0) return null;

  const numeri = [
    `d${dati.hitDie}`,
    dati.saves.length > 0 ? `TS ${dati.saves.map((s) => s.toUpperCase()).join(", ")}` : null,
    INCANTATORE[dati.caster],
  ]
    .filter(Boolean)
    .join(" · ");

  const totale = classFeatures(classId, 20).length;

  return (
    <div className="flex flex-col gap-2 rounded-md bg-paper-sunken p-3">
      <p className="label-caps">{numeri}</p>

      <ElencoManuale
        group={{ source: `${dati.label} ${level}`, term: dati.label, items: voci }}
        testoDi={testo ? (k) => testo[k] : undefined}
      />

      {totale > voci.length || tuttiLivelli ? (
        <button
          type="button"
          onClick={() => setTuttiLivelli((v) => !v)}
          className="label-caps self-start hover:text-accent"
        >
          {tuttiLivelli ? "◂ solo fino al livello " + level : `▸ mostra tutti i ${totale} livelli`}
        </button>
      ) : null}
    </div>
  );
}
```

Aggiungi agli import in testa a `class-rows.tsx`:

```tsx
import { ElencoManuale } from "@/components/ui";
import { classFeatures } from "@/game/manual.ts";
```

(`CLASSES` e `ClassId` sono già importati da `@/game/data.ts`.)

- [ ] **Step 3: Attaccalo alla riga**

In `ClassRows`, dentro `renderRow`, dopo il blocco `{fuoriManuale ? <CustomClassFields … /> : null}`:

```tsx
              {fuoriManuale ? null : <PannelloClasse classId={row.classId} level={row.level} />}
```

- [ ] **Step 4: Verifica nel browser**

```bash
pnpm lint && npx tsc --noEmit
```

Apri il form di modifica di una scheda. Se non hai sessione, usa la pagina temporanea sotto `src/app/auth/anteprima/` come nel Task 3, rendendo `<ClassRows classes={[{ classId: "barbaro", level: 5 }]} />`, e cancellala prima del commit.

Da verificare:

1. Con Barbaro 5 il pannello mostra `d12 · TS FOR, COS · non incantatore` e dieci voci.
2. Cambia il livello a 3 nel campo numerico: le voci scendono a **7** senza ricaricare la pagina.
3. Cambia la classe a Mago: il pannello diventa `d6 · TS INT, SAG · incantatore full` e le voci cambiano.
4. Premi «mostra tutti i 23 livelli»: compaiono le voci fino al 20, e il bottone diventa «solo fino al livello».
5. Scegli «Fuori manuale…»: il pannello **sparisce** e compare `CustomClassFields`.
6. In `read_network_requests`, filtrando per `chunk`, deve esserci una richiesta partita **all'apertura del form** per il modulo del testo. Poi apri una voce e verifica che il testo compaia.
7. Premi «Multiclasse»: due pannelli indipendenti, ognuno al proprio livello.

- [ ] **Step 5: Cancella la pagina temporanea e commit**

```bash
rm -rf src/app/auth/anteprima
pnpm lint && npx tsc --noEmit && pnpm build
git add src/components/class-rows.tsx
git commit -m "feat: pannello dei privilegi di classe nel form"
```

---

### Task 5: Specie e background nel form

**Files:**
- Modify: `src/components/sheet-form.tsx` (Identità, ~righe 60-105; blocco «Punti dell'origine», ~riga 135)

**Interfaces:**
- Consumes: `speciesTraits`, `backgroundOf` (Task 2); `ElencoManuale` (Task 3).
- Produces: niente.

- [ ] **Step 1: Metti la specie in stato**

In `src/components/sheet-form.tsx`, accanto allo stato del background che c'è già (~riga 51):

```tsx
  // La specie in stato come il background: il pannello dei tratti deve
  // aggiornarsi mentre si scegli, non dopo il salvataggio.
  const [specie, setSpecie] = useState(keyOf(SPECIES, c.species));
```

E il `<select>` della specie (~riga 68) passa da `defaultValue` a controllato:

```tsx
            <select
              id="specie"
              name="specie"
              value={specie}
              onChange={(e) => setSpecie(e.target.value)}
              className={inputClass}
            >
```

- [ ] **Step 2: Scrivi i due pannelli**

In coda a `sheet-form.tsx`:

```tsx
/**
 * I tratti della specie scelta. Il testo si carica a parte come nel pannello
 * della classe: questo file è client e SRD_TEXT pesa ~90 KB.
 */
function PannelloSpecie({ speciesId }: { speciesId: string }) {
  const [testo, setTesto] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    if (!speciesId || testo) return;
    let vivo = true;
    void import("@/game/srd-text.generated.ts").then((m) => {
      if (vivo) setTesto(m.SRD_TEXT);
    });
    return () => {
      vivo = false;
    };
  }, [speciesId, testo]);

  if (!speciesId) return null;
  const dati = speciesTraits(speciesId);
  if (!dati) return null;

  const label = SPECIES[speciesId as keyof typeof SPECIES] ?? speciesId;

  return (
    <div className="flex flex-col gap-2 rounded-md bg-paper-sunken p-3">
      <p className="label-caps">
        {dati.taglia} · {dati.velocita}
      </p>
      <ElencoManuale
        group={{ source: label, term: label, items: dati.tratti }}
        testoDi={testo ? (k) => testo[k] : undefined}
      />
    </div>
  );
}

/**
 * Cosa concede il background, oltre ai punti d'origine che il blocco accanto
 * fa già distribuire. Sono dati che il form aveva già in mano — `origine`
 * contiene `abilita`, `strumento` e `talento` — e non leggeva.
 */
function ConcessioniOrigine({ backgroundId }: { backgroundId: string }) {
  const dati = backgroundId ? backgroundOf(backgroundId) : null;
  if (!dati) return null;

  const righe = [
    dati.skills.length > 0
      ? { label: "Competenze", value: dati.skills.map((s) => SKILLS[s].label).join(", ") }
      : null,
    dati.tool ? { label: "Strumento", value: dati.tool } : null,
    dati.feat ? { label: "Talento", value: dati.feat } : null,
  ].filter((r): r is { label: string; value: string } => r !== null);

  if (righe.length === 0) return null;

  return (
    <dl className="mt-2 flex flex-col gap-1 border-t border-rule pt-2">
      {righe.map((r) => (
        <div key={r.label} className="flex flex-wrap gap-x-2">
          <dt className="label-caps">{r.label}</dt>
          <dd className="text-[0.9375rem]">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}
```

Aggiungi agli import in testa a `sheet-form.tsx`:

```tsx
import { useActionState, useEffect, useState } from "react";
import { ElencoManuale } from "@/components/ui";
import { backgroundOf, originBoostsError, speciesTraits, type OriginBoosts } from "@/game/manual.ts";
```

(`SKILLS` e `SPECIES` sono già importati da `@/game/data.ts`; `originBoostsError` e `OriginBoosts` erano già importati da `manual.ts`, aggiungi solo i nomi nuovi allo stesso import.)

- [ ] **Step 3: Attaccali**

Il pannello della specie va dopo la griglia della sezione «Identità», subito prima della chiusura di quella `</Section>`:

```tsx
        <PannelloSpecie speciesId={specie} />
```

Le concessioni dell'origine vanno **dentro** il blocco «Punti dell'origine» esistente, nel ramo in cui `origine` c'è — subito dopo il paragrafo che spiega i tre punti e prima della griglia dei tre campi:

```tsx
              <ConcessioniOrigine backgroundId={background} />
```

- [ ] **Step 4: Verifica nel browser**

```bash
pnpm lint && npx tsc --noEmit
```

Nel form di modifica:

1. Scegli **Dragonide**: compare `Medium (about 5–7 feet tall) · 30 feet` e cinque tratti; apri `Breath Weapon` e leggi il testo.
2. Scegli **Aasimar**: i tratti compaiono come righe **non apribili** (l'SRD non lo copre) e la taglia/velocità restano quelle da wikidot. Nessun `▸` che si apre sul vuoto.
3. Svuota la specie (`—`): il pannello sparisce.
4. Scegli il background **Accolito**: nel blocco dei punti d'origine compaiono `Competenze: Intuizione, Religione`, `Strumento: Calligrapher's Supplies`, `Talento: Magic Initiate (Cleric)`, e i tre campi INT/SAG/CAR restano quelli di prima.
5. Cambia background a **Soldato**: competenze e talento cambiano, e cambiano anche le tre caratteristiche dei punti — il comportamento che c'era già non si è rotto.
6. Salva e riapri: la specie scelta è quella giusta. È il controllo che il passaggio da `defaultValue` a `value` non ha rotto l'invio del form.

- [ ] **Step 5: Gate completo e commit**

```bash
pnpm check && pnpm lint && npx tsc --noEmit && pnpm build
git add src/components/sheet-form.tsx
git commit -m "feat: pannelli di specie e background nel form"
```

---

## Verifica finale, con Luca

1. **Il bundle.** In `pnpm build`, guardare che la pagina `/scheda/[id]/modifica` non sia cresciuta di ~90 KB: il testo deve stare in un chunk separato. Se è dentro, l'`import()` non ha funzionato ed è il punto da sistemare.
2. **La scheda in lettura non deve essere cambiata affatto**, né a schermo né in stampa: `DalManuale` è intatto e l'unica aggiunta è la riga dei crediti. Vale la pena stampare una scheda e ricontare le pagine: devono restare **2**.
3. **Il testo apribile anche nella scheda** resta la cosa che il QA aveva chiesto in origine, e non è in questo piano. Il nodo è la stampa: `globals.css` ha `details::details-content { content-visibility: visible; }` di proposito, per non nascondere contenuto sulla carta, quindi lì i `<details>` si aprirebbero tutti e la scheda passerebbe a tre pagine. Si risolve con una regola di stampa che li tenga chiusi — ma è una decisione da prendere guardando una scheda stampata, quindi una spec sua.
