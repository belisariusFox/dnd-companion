/**
 * Rigenera i dati di manuale che l'app non può indovinare: `pnpm manuale:dati`.
 *
 * Cosa prende, e da dove: il wiki 2024 pubblica classi, specie e background come
 * pagine HTML con una struttura regolare. Da lì si estraggono **fatti** —
 * i nomi dei privilegi con il loro livello, i nomi dei tratti di specie, quali
 * caratteristiche e quali abilità dà un background — e nient'altro. Nessuna
 * descrizione, nessuna prosa: quella resta sul wiki e si apre col link.
 *
 * Perché non a memoria: il manuale in locale è una scansione senza testo, quindi
 * scrivere queste tabelle a mano vorrebbe dire fidarsi del ricordo su ~200 voci,
 * e una regola sbagliata al tavolo fa litigare. Qui ogni voce viene da una
 * pagina che si può riaprire e confrontare.
 *
 * Se una voce non si riconosce lo script **si ferma**: meglio nessun dato che un
 * dato inventato in silenzio.
 */

import { writeFile } from "node:fs/promises";
import { ARMORS, CLASSES, SKILLS, SPECIES, BACKGROUNDS } from "../src/game/data.ts";
import { CLASS_FEATURES } from "../src/game/srd-data.generated.ts";
import { wikiTerm } from "../src/lib/wiki.ts";

const WIKI = "http://dnd2024.wikidot.com";
const USCITA = new URL("../src/game/manual-data.generated.ts", import.meta.url);

/**
 * Background: chiave italiana → pagina del wiki. Sono i sedici del Manuale del
 * Giocatore 2024; ogni slug viene verificato contro l'elenco delle pagine, così
 * un nome sbagliato non passa inosservato.
 */
const BACKGROUND_EN: Record<string, string> = {
  accolito: "acolyte",
  artigiano: "artisan",
  ciarlatano: "charlatan",
  contadino: "farmer",
  criminale: "criminal",
  eremita: "hermit",
  guardia: "guard",
  guida: "guide",
  intrattenitore: "entertainer",
  marinaio: "sailor",
  mercante: "merchant",
  nobile: "noble",
  saggio: "sage",
  scriba: "scribe",
  soldato: "soldier",
  viandante: "wayfarer",
};

const ABILITY_EN: Record<string, string> = {
  strength: "for",
  dexterity: "des",
  constitution: "cos",
  intelligence: "int",
  wisdom: "sag",
  charisma: "car",
};

const SKILL_EN: Record<string, string> = {
  acrobatics: "acrobazia",
  "animal handling": "addestrareAnimali",
  arcana: "arcano",
  athletics: "atletica",
  deception: "inganno",
  history: "storia",
  insight: "intuizione",
  intimidation: "intimidire",
  investigation: "indagare",
  medicine: "medicina",
  nature: "natura",
  perception: "percezione",
  performance: "intrattenere",
  persuasion: "persuasione",
  religion: "religione",
  "sleight of hand": "rapiditaDiMano",
  stealth: "furtivita",
  survival: "sopravvivenza",
};

// Le due mappe devono coprire esattamente le tabelle dell'app: se un giorno si
// aggiunge un'abilità e qui non c'è, lo si scopre adesso e non a tavola.
for (const id of Object.values(SKILL_EN)) {
  if (!(id in SKILLS)) throw new Error(`abilità sconosciuta all'app: ${id}`);
}
if (Object.keys(SKILL_EN).length !== Object.keys(SKILLS).length) {
  throw new Error("SKILL_EN e SKILLS non hanno lo stesso numero di voci");
}

const testo = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#8217;|&rsquo;/g, "’")
    .replace(/\s+/g, " ")
    .trim();

async function pagina(percorso: string): Promise<string> {
  const res = await fetch(`${WIKI}/${percorso}`, {
    headers: { "user-agent": "dnd-custom/1.0 (dati di manuale)" },
  });
  if (!res.ok) throw new Error(`${percorso} → ${res.status}`);
  const html = await res.text();

  const inizio = html.indexOf('<div id="page-content">');
  if (inizio === -1) throw new Error(`${percorso}: corpo della pagina non trovato`);

  // Il corpo finisce dove comincia la coda della pagina, e la coda non è sempre
  // la stessa: le pagine senza tag (armor, per esempio) non hanno `page-tags`.
  const resto = html.slice(inizio);
  const chiusure = ['<div class="page-tags">', '<div class="page-info-break"', '<div class="page-options-container"']
    .map((s) => resto.indexOf(s))
    .filter((i) => i > 0);

  return chiusure.length > 0 ? resto.slice(0, Math.min(...chiusure)) : resto;
}

/** Coppie «etichetta: valore» in grassetto, come le usa il wiki per i dati secchi. */
function etichette(corpo: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of corpo.matchAll(/<strong>([^<]+?):<\/strong>([^<]*(?:<(?!strong|\/p)[^>]*>[^<]*)*)/g)) {
    out.set(testo(m[1]).toLowerCase(), testo(m[2]));
  }
  return out;
}

/** Nomi in grassetto che finiscono con un punto: sono i tratti, non le etichette. */
function nomiInGrassetto(corpo: string): string[] {
  return [...corpo.matchAll(/<strong>([^<]+?)\.<\/strong>/g)]
    .map((m) => testo(m[1]))
    .filter((n) => n && !n.endsWith(":"));
}

// I privilegi di classe non si prendono più da qui **quando l'SRD ce li ha**:
// l'SRD 5.2 (vedi scripts/srd-data.ts) è sotto CC BY 4.0 e porta anche il testo,
// mentre da wikidot si prendono solo i nomi e con provenienza incerta.
// `SPECIES_TRAITS` resta per lo stesso motivo per cui torna il blocco qui sotto:
// l'Aasimar non è nell'SRD e ripiega su questi.

// --- Privilegi delle classi che l'SRD non ha -------------------------------
//
// Non è un ritorno indietro sulla decisione sopra: quella vale per le dodici del
// PHB, che nell'SRD ci sono. L'Artificiere è Unearthed Arcana e nell'SRD non
// entrerà finché non esce su un manuale vero — o si prendono i nomi da wikidot,
// o quella classe resta senza privilegi. È il caso dell'Aasimar, non un'eccezione
// nuova.
//
// L'elenco non è scritto a mano: è la differenza fra le classi dell'app e quelle
// che l'SRD copre. Se un giorno l'Artificiere entra nell'SRD, questo blocco si
// svuota da solo; se domani si aggiunge un'altra classe UA, la prende senza che
// nessuno si ricordi di aggiornare una lista.

/** Tabella «Level | Proficiency Bonus | Class Features» di una pagina di classe. */
function privilegiDaTabella(corpo: string): { level: number; name: string }[] {
  const out: { level: number; name: string }[] = [];

  // `[\s\S]` e non `.` col flag `s`: il target di tsconfig.json è ES2017, dove
  // quel flag non esiste ancora. Le celle vanno a capo, quindi servire deve.
  for (const riga of corpo.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const celle = [...riga[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => testo(c[1]));
    // Esattamente tre: la tabella dei privilegi ha livello, bonus e nomi. Quella
    // degli slot comincia anch'essa con un numero di livello, ma ha dieci colonne
    // e senza questo controllo ci finirebbero dentro i suoi numeri come se fossero
    // nomi di privilegi.
    if (celle.length !== 3) continue;

    const level = Number(celle[0]);
    if (!Number.isInteger(level) || level < 1 || level > 20) continue;

    for (const name of celle[2].split(",").map((s) => s.trim())) {
      // I livelli senza privilegi il wiki li scrive «-».
      if (name && name !== "-") out.push({ level, name });
    }
  }

  return out;
}

const privilegiExtra: Record<string, { level: number; name: string }[]> = {};

for (const [id, { label }] of Object.entries(CLASSES)) {
  if (CLASS_FEATURES[id]) continue;

  const percorso = wikiTerm(label);
  if (!percorso) throw new Error(`nessuna pagina wiki per la classe ${id}`);

  const privilegi = privilegiDaTabella(await pagina(percorso));
  if (privilegi.length === 0) throw new Error(`${id}: nessun privilegio estratto`);

  privilegiExtra[id] = privilegi;
  console.log(`${id}: ${privilegi.length} privilegi (fuori SRD)`);
}

// --- Tratti di specie ------------------------------------------------------

const specie: Record<string, { tratti: string[]; taglia: string; velocita: string }> = {};

for (const [id, label] of Object.entries(SPECIES)) {
  const en = wikiTerm(label);
  if (!en) throw new Error(`nessuna pagina wiki per la specie ${id}`);

  const corpo = await pagina(en);
  const dati = etichette(corpo);
  const tratti = nomiInGrassetto(corpo);

  if (tratti.length === 0) throw new Error(`${id}: nessun tratto estratto`);
  specie[id] = {
    tratti,
    taglia: dati.get("size") ?? "",
    velocita: dati.get("speed") ?? "",
  };
  console.log(`${id}: ${tratti.length} tratti`);
}

// --- Background ------------------------------------------------------------

const background: Record<
  string,
  { caratteristiche: string[]; talento: string; abilita: string[]; strumento: string }
> = {};

for (const id of Object.keys(BACKGROUNDS)) {
  const en = BACKGROUND_EN[id];
  if (!en) throw new Error(`nessuna pagina wiki per il background ${id}`);

  const dati = etichette(await pagina(`background:${en}`));

  /** "Insight and Religion" / "Intelligence, Wisdom, Charisma" → voci singole. */
  const elenco = (v: string) =>
    v
      .split(/,| and /i)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

  const caratteristiche = elenco(dati.get("ability scores") ?? "").map((n) => {
    const a = ABILITY_EN[n];
    if (!a) throw new Error(`${id}: caratteristica non riconosciuta "${n}"`);
    return a;
  });

  const abilita = elenco(dati.get("skill proficiencies") ?? "").map((n) => {
    const s = SKILL_EN[n];
    if (!s) throw new Error(`${id}: abilità non riconosciuta "${n}"`);
    return s;
  });

  if (caratteristiche.length !== 3) {
    throw new Error(`${id}: attese 3 caratteristiche, trovate ${caratteristiche.length}`);
  }

  background[id] = {
    caratteristiche,
    talento: dati.get("feat") ?? "",
    abilita,
    strumento: dati.get("tool proficiency") ?? "",
  };
  console.log(`${id}: ${caratteristiche.join("/")} · ${abilita.join(", ")} · ${background[id].talento}`);
}

// --- Armature: peso, e verifica della tabella scritta a mano ---------------

/** Nome sul wiki → chiave in data.ts. */
const ARMOR_EN: Record<string, string> = {
  "padded armor": "imbottita",
  "leather armor": "cuoio",
  "studded leather armor": "cuoioBorchiato",
  "hide armor": "pelle",
  "chain shirt": "camicaDiMaglia",
  "scale mail": "cottaDiScaglie",
  breastplate: "corazzaDiPiastre",
  "half plate armor": "mezzaArmatura",
  "ring mail": "maglaDiAnelli",
  "chain mail": "cottaDiMaglia",
  "splint armor": "corazzaDiStrisce",
  "plate armor": "armaturaCompleta",
};

const pesi: Record<string, number> = {};
let pesoScudo = 0;

{
  const corpo = await pagina("armor");
  for (const t of corpo.match(/<table[\s\S]*?<\/table>/g) ?? []) {
    for (const riga of (t.match(/<tr>[\s\S]*?<\/tr>/g) ?? []).slice(1)) {
      const celle = [...riga.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((m) => testo(m[1]));
      const nome = (celle[0] ?? "").toLowerCase();
      const peso = Number((celle[4] ?? "").match(/([\d.]+)/)?.[1]);
      if (!Number.isFinite(peso)) continue;

      if (nome === "shield") {
        pesoScudo = peso;
        continue;
      }

      const id = ARMOR_EN[nome];
      if (!id) throw new Error(`armatura non riconosciuta: "${nome}"`);
      pesi[id] = peso;

      // La CA base è scritta a mano in data.ts: qui si controlla contro la fonte.
      const baseWiki = Number((celle[1] ?? "").match(/(\d+)/)?.[1]);
      const nostra = ARMORS[id as keyof typeof ARMORS]?.base;
      if (baseWiki !== nostra) {
        throw new Error(`${id}: CA base ${nostra} in data.ts, ${baseWiki} sul wiki`);
      }
    }
  }
}

for (const id of Object.keys(ARMORS)) {
  if (!(id in pesi)) throw new Error(`nessun peso per l'armatura ${id}`);
}
if (pesoScudo === 0) throw new Error("nessun peso per lo scudo");
console.log(`armature: ${Object.keys(pesi).length} pesi, CA base tutte verificate · scudo ${pesoScudo} lb`);

// --- Scrittura -------------------------------------------------------------

const j = (v: unknown) => JSON.stringify(v);

await writeFile(
  USCITA,
  `// Generato da scripts/manual-data.ts — non modificare a mano.
// Solo fatti presi dalle pagine di ${WIKI}: nomi dei tratti, cosa concede un
// background, pesi delle armature. Nessuna descrizione.
// I privilegi di classe stanno in srd-data.generated.ts, dall'SRD sotto CC BY:
// qui sotto ci sono solo quelli delle classi che l'SRD non copre.
// Rigenera con: pnpm manuale:dati

/**
 * Privilegi delle classi fuori dall'SRD, per livello. Solo i nomi: senza \`key\`
 * non c'è testo da mostrare, e il nome con il link al wiki vale più di niente.
 */
export const CLASS_FEATURES_EXTRA: Record<
  string,
  readonly { readonly level: number; readonly name: string }[]
> = {
${Object.entries(privilegiExtra)
  .map(
    ([id, f]) =>
      `  ${id}: [${f.map((x) => `{ level: ${x.level}, name: ${j(x.name)} }`).join(", ")}],`,
  )
  .join("\n")}
};

/** Tratti di specie, più taglia e velocità come li scrive il manuale. */
export const SPECIES_TRAITS: Record<
  string,
  { readonly tratti: readonly string[]; readonly taglia: string; readonly velocita: string }
> = {
${Object.entries(specie)
  .map(
    ([id, s]) =>
      `  ${id}: { tratti: [${s.tratti.map(j).join(", ")}], taglia: ${j(s.taglia)}, velocita: ${j(s.velocita)} },`,
  )
  .join("\n")}
};

/**
 * Cosa concede un background: le tre caratteristiche fra cui distribuire i punti
 * dell'origine (regola 2024: +2 e +1, oppure +1 a tutte tre), il talento, le
 * competenze in abilità e lo strumento.
 */
export const BACKGROUND_GRANTS: Record<
  string,
  {
    readonly caratteristiche: readonly string[];
    readonly talento: string;
    readonly abilita: readonly string[];
    readonly strumento: string;
  }
> = {
${Object.entries(background)
  .map(
    ([id, b]) =>
      `  ${id}: { caratteristiche: [${b.caratteristiche.map(j).join(", ")}], talento: ${j(b.talento)}, abilita: [${b.abilita.map(j).join(", ")}], strumento: ${j(b.strumento)} },`,
  )
  .join("\n")}
};

/** Peso in libbre delle armature, dalla tabella del manuale. Lo scudo a parte. */
export const ARMOR_WEIGHTS: Record<string, number> = {
${Object.entries(pesi)
  .map(([id, peso]) => `  ${id}: ${peso},`)
  .join("\n")}
};

export const SHIELD_WEIGHT = ${pesoScudo};
`,
  "utf8",
);

console.log(
  `\nscritto src/game/manual-data.generated.ts — ${Object.keys(specie).length} specie, ${Object.keys(background).length} background`,
);
