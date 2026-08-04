/**
 * Contenuto di gioco dall'SRD 5.2, via Open5e: `pnpm srd:dati`.
 *
 * Fonte: System Reference Document 5.2, © Wizards of the Coast, su licenza
 * CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Estratti non
 * modificati. È il motivo per cui questo testo può stare nell'app: non è un uso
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

/**
 * Mappa scritta a mano: chiavi dell'app → chiavi dell'SRD.
 *
 * `null` dove la classe nell'SRD non c'è, come per l'Aasimar più sotto:
 * l'Artificiere è Unearthed Arcana e il Pugilist è di terze parti. Dichiararlo
 * qui invece di lasciar fallire il controllo serve a distinguere «manca un
 * dato» da «quel dato non esiste», che sono due bug diversi.
 */
const CLASSI: Record<string, string | null> = {
  artificiere: null,
  pugilist: null,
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
 * restano quelli da wikidot, senza testo (vedi `speciesTraits` in manual.ts).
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
type ApiClass = {
  key: string;
  name: string;
  /** Presente solo sulle sottoclassi: è la classe a cui appartengono. */
  subclass_of: { key: string; name: string } | null;
  features: ApiFeature[];
};
type ApiTrait = { name: string; desc: string; type: string | null; order: number };
type ApiSpecies = { key: string; name: string; traits: ApiTrait[] };
type ApiCreature = {
  key: string;
  name: string;
  armor_class: number;
  hit_points: number;
  challenge_rating: number;
  initiative_bonus: number | null;
};

async function scarica<T>(percorso: string, limite = 100): Promise<T[]> {
  const url = `${API}/${percorso}/?document__key=${DOC}&limit=${limite}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} → ${res.status}`);

  const body = (await res.json()) as { count: number; next: string | null; results: T[] };
  // Se un giorno l'SRD cresce e la paginazione scatta, perdere metà delle classi
  // in silenzio sarebbe il guasto peggiore: meglio fermarsi.
  if (body.next) {
    throw new Error(`${percorso}: risposta paginata (count ${body.count}), alza il limite`);
  }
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
// Le sottoclassi arrivano nella stessa risposta (12 + 12), distinte da
// `subclass_of`. Si separano qui: le basi popolano CLASS_FEATURES, le altre
// SUBCLASSES più sotto.
const perChiave = new Map(apiClassi.filter((c) => !c.subclass_of).map((c) => [c.key, c]));

for (const id of Object.keys(CLASSES)) {
  if (!(id in CLASSI)) throw new Error(`classe ${id} in data.ts non è mappata all'SRD`);
}

for (const [id, srd] of Object.entries(CLASSI)) {
  if (srd === null) continue; // Artificiere e Pugilist: assenza dichiarata sopra.

  const c = perChiave.get(`${DOC}_${srd}`);
  if (!c) {
    throw new Error(
      `classe ${id}: manca ${DOC}_${srd} fra le ${perChiave.size} classi base ricevute`,
    );
  }

  const voci: { level: number; name: string; key: string }[] = [];

  for (const f of c.features) {
    if (!f.name?.trim()) throw new Error(`${c.key}: privilegio senza nome (${f.key})`);
    if (!Array.isArray(f.gained_at)) throw new Error(`${c.key}/${f.key}: gained_at non è un array`);

    // `gained_at` vuoto = colonna della tabella di progressione, non un
    // privilegio: Rage Damage, il numero di Rages, il Proficiency Bonus, e i
    // "Core Traits" (che sono una tabella markdown con le abilità a scelta e
    // l'equipaggiamento iniziale — materiale per la spec delle scelte guidate,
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
  // a caso, e sembrerebbe un guasto dei dati.
  voci.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "en"));
  classi[id] = voci;
}

// --- Sottoclassi ----------------------------------------------------------
//
// L'SRD ne dà **una per classe** (il PHB ne ha quattro): Path of the Berserker,
// College of Lore, Life Domain… Le altre restano fuori, e la scheda continua ad
// accettarle come testo libero — un nome scritto a mano vale più di un elenco
// che si ferma alla prima.
//
// I loro privilegi hanno la stessa forma di quelli di classe, con i livelli
// assoluti (3, 6, 10, 14…), quindi passano per lo stesso filtro e lo stesso
// renderer: non c'è un secondo concetto da inventare.

/** Chiave SRD della classe base → chiave dell'app. */
const idPerChiaveSrd = new Map(
  Object.entries(CLASSI)
    .filter((e): e is [string, string] => e[1] !== null)
    .map(([id, srd]) => [`${DOC}_${srd}`, id]),
);

const sottoclassi: Record<string, { key: string; name: string }[]> = {};
const privilegiSottoclasse: Record<string, { level: number; name: string; key: string }[]> = {};

for (const s of apiClassi) {
  if (!s.subclass_of) continue;

  const idClasse = idPerChiaveSrd.get(s.subclass_of.key);
  // Una sottoclasse di una classe che l'app non ha non è un errore: è il caso
  // che si presenterà il giorno in cui l'SRD aggiunge una classe nuova.
  if (!idClasse) continue;

  if (!s.name?.trim()) throw new Error(`${s.key}: sottoclasse senza nome`);

  const voci: { level: number; name: string; key: string }[] = [];
  for (const f of s.features) {
    if (!f.name?.trim()) throw new Error(`${s.key}: privilegio senza nome (${f.key})`);
    if (!Array.isArray(f.gained_at) || f.gained_at.length === 0) continue;
    if (!f.desc?.trim()) throw new Error(`${s.key}/${f.key}: privilegio senza testo`);

    testo[f.key] = f.desc.trim();
    for (const g of f.gained_at) {
      if (!Number.isInteger(g.level) || g.level < 1 || g.level > 20) {
        throw new Error(`${s.key}/${f.key}: livello fuori scala ${g.level}`);
      }
      voci.push({ level: g.level, name: f.name.trim(), key: f.key });
    }
  }

  if (voci.length === 0) throw new Error(`sottoclasse ${s.key}: nessun privilegio estratto`);

  // Stesso ordinamento dei privilegi di classe: `gained_at` arriva disordinato.
  voci.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "en"));

  privilegiSottoclasse[s.key] = voci;
  (sottoclassi[idClasse] ??= []).push({ key: s.key, name: s.name.trim() });
}

for (const voci of Object.values(sottoclassi)) {
  voci.sort((a, b) => a.name.localeCompare(b.name, "en"));
}

if (Object.keys(sottoclassi).length === 0) {
  throw new Error("nessuna sottoclasse estratta: `subclass_of` è cambiato?");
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
  if (!s) {
    throw new Error(`specie ${id}: manca ${DOC}_${srd} fra le ${speciePerChiave.size} ricevute`);
  }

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

// --- Creature -------------------------------------------------------------

// Solo i numeri che servono a metterle nello scontro. Azioni, resistenze e tiri
// salvezza sarebbero altri 1300 KB e non avrebbero dove stare: `Combatant` tiene
// nome, iniziativa, PF e CA, e allargarlo è un'altra spec. Per «cosa fa» c'è il
// link a Open5e che wikiUrl produce già per i mostri.
const creature: {
  key: string;
  name: string;
  ac: number;
  hp: number;
  cr: number;
  init: number;
}[] = [];

// 331 creature: senza alzare il limite `scarica` ne prenderebbe 100 e il
// controllo su `next` fermerebbe tutto — giusto, ma meglio chiederne abbastanza.
for (const c of await scarica<ApiCreature>("creatures", 500)) {
  if (!c.name?.trim()) throw new Error(`creatura senza nome (${c.key})`);
  if (!Number.isFinite(c.armor_class)) throw new Error(`${c.key}: armor_class non numerica`);
  if (!Number.isFinite(c.hit_points)) throw new Error(`${c.key}: hit_points non numerici`);
  if (!Number.isFinite(c.challenge_rating)) {
    throw new Error(`${c.key}: challenge_rating non numerico`);
  }
  // Una creatura con CA o PF a zero nello scontro è peggio di una assente: non si
  // capirebbe se è un dato mancante o un mostro di carta.
  if (c.armor_class <= 0 || c.hit_points <= 0) {
    throw new Error(`${c.key}: CA ${c.armor_class}, PF ${c.hit_points} — numeri non usabili`);
  }

  creature.push({
    key: c.key,
    name: c.name.trim(),
    ac: c.armor_class,
    hp: c.hit_points,
    cr: c.challenge_rating,
    // `initiative_bonus` può mancare: zero è un ripiego onesto, e il DM lo corregge
    // dal tabellone come già fa per gli altri.
    init: Number.isFinite(c.initiative_bonus) ? (c.initiative_bonus as number) : 0,
  });
}

if (creature.length === 0) throw new Error("nessuna creatura estratta");
creature.sort((a, b) => a.name.localeCompare(b.name, "en"));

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

/**
 * Sottoclassi che l'SRD copre, per classe dell'app. Una ciascuna: il PHB ne ha
 * quattro, e le altre restano testo libero sulla scheda.
 */
export const SUBCLASSES: Record<
  string,
  readonly { readonly key: string; readonly name: string }[]
> = {
${Object.entries(sottoclassi)
  .map(
    ([id, voci]) =>
      `  ${id}: [${voci.map((v) => `{ key: ${j(v.key)}, name: ${j(v.name)} }`).join(", ")}],`,
  )
  .join("\n")}
};

/** Privilegi di una sottoclasse, per la sua chiave. Stessa forma di CLASS_FEATURES. */
export const SUBCLASS_FEATURES: Record<
  string,
  readonly { readonly level: number; readonly name: string; readonly key: string }[]
> = {
${Object.entries(privilegiSottoclasse)
  .map(
    ([key, voci]) =>
      `  ${j(key)}: [\n${voci
        .map((v) => `    { level: ${v.level}, name: ${j(v.name)}, key: ${j(v.key)} },`)
        .join("\n")}\n  ],`,
  )
  .join("\n")}
};

/** Tratti di specie dall'SRD. L'Aasimar non c'è: il ripiego sta in manual.ts. */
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
 * solo l'HTML di ciò che serve), mentre il form è client e lo carica con un
 * import() dinamico al primo pannello aperto. Tenerli separati è ciò che rende
 * possibili entrambe le cose.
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

writeFileSync(
  "src/game/bestiario.generated.ts",
  `${CREDITI}

/**
 * Le creature dell'SRD, coi soli numeri che servono a metterle in uno scontro.
 *
 * \`key\` è quella di Open5e: serve a costruire il link al blocco completo, e a
 * ritrovare la creatura se un giorno si vorranno anche azioni e resistenze.
 * \`cr\` è il grado di sfida come numero — 0.125 è 1/8 — e va formattato prima di
 * mostrarlo: ci pensa gradoSfida() in src/game/bestiario.ts.
 */
export const CREATURE: readonly {
  readonly key: string;
  readonly name: string;
  readonly ac: number;
  readonly hp: number;
  readonly cr: number;
  readonly init: number;
}[] = [
${creature
  .map(
    (c) =>
      `  { key: ${j(c.key)}, name: ${j(c.name)}, ac: ${c.ac}, hp: ${c.hp}, cr: ${c.cr}, init: ${c.init} },`,
  )
  .join("\n")}
];
`,
  "utf8",
);

const voci = Object.values(classi).reduce((n, v) => n + v.length, 0);
const tratti = Object.values(specie).reduce((n, s) => n + s.tratti.length, 0);
const kbTesto = (Buffer.byteLength(JSON.stringify(testo), "utf8") / 1024).toFixed(1);

console.log("scritti src/game/srd-data.generated.ts e srd-text.generated.ts");
console.log(`  ${Object.keys(classi).length} classi, ${voci} voci di privilegio`);
console.log(`  ${Object.keys(specie).length} specie, ${tratti} tratti`);
console.log(`  SRD_TEXT: ${Object.keys(testo).length} chiavi, ${kbTesto} KB`);
console.log(
  `scritto src/game/bestiario.generated.ts — ${creature.length} creature, ${(
    Buffer.byteLength(JSON.stringify(creature), "utf8") / 1024
  ).toFixed(1)} KB`,
);
