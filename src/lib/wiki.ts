// Import relativo, non `@/`: questo modulo gira anche sotto `pnpm check`, dove
// Node risolve i percorsi da sé e l'alias di TypeScript non esiste.
import { CLASSES, SPECIES, type ClassId, type SpeciesId } from "../game/data.ts";
import { normalize } from "./manual-index.ts";

/**
 * Collegamenti al wiki di D&D 2024.
 *
 * Solo link, nessuna copia: il wiki ospita in buona parte testo dei manuali, che
 * non finisce nel nostro database. Gli indirizzi sono prevedibili
 * (`/spell:fireball`, `/feat:alert`), quindi da un nome si costruisce la pagina
 * esatta; quando il nome non basta ci pensa la ricerca sull'indice locale, in
 * wiki-pages.ts, invece di un motore esterno.
 *
 * Il wiki è in inglese. Le poche traduzioni qui sotto coprono il vocabolario che
 * l'app già mostra in italiano (classi e specie) e nient'altro: quattrocento
 * incantesimi tradotti a mano sarebbero manutenzione infinita, e per quelli la
 * ricerca sull'indice basta.
 */

/**
 * Il wiki 2024, che sostituisce dnd5e.wikidot.com: quello è fermo alle regole
 * 2014 e l'app è tutta 2024.
 *
 * `http` e non `https` perché è quello che il sito serve davvero: da https
 * rimanda qui con un 301. Scrivere https vorrebbe dire un salto in più a ogni
 * apertura.
 */
export const WIKI = "http://dnd2024.wikidot.com";

/**
 * I mostri stanno altrove: nessuno dei due wiki wikidot ha un bestiario
 * (`/monster:goblin` risponde 404 su entrambi, era un collegamento rotto).
 * Open5e pubblica gli avversari dell'SRD con indirizzi altrettanto prevedibili.
 */
export const OPEN5E = "https://open5e.com";

export const WIKI_CATEGORIES = {
  qualsiasi: { label: "Qualsiasi", prefix: null, lista: null },
  incantesimo: { label: "Incantesimo", prefix: "spell:", lista: "spells" },
  talento: { label: "Talento", prefix: "feat:", lista: "feats" },
  oggetto: { label: "Oggetto magico", prefix: "magic-item:", lista: "magic-item:all" },
  mostro: { label: "Mostro", prefix: null, lista: null },
} as const;

export type WikiCategory = keyof typeof WIKI_CATEGORIES;

/**
 * Chiavi stabili → percorso della pagina sul wiki. L'italiano si ricava dalle
 * etichette in data.ts.
 *
 * Per le classi del PHB il percorso **è** il nome inglese. Due eccezioni:
 *
 * - l'Artificiere sta fra le Unearthed Arcana, e la sua pagina è
 *   `ua:class-artificer`. Da qui l'alias più sotto: senza, «artificer» digitato
 *   in inglese non troverebbe niente;
 * - il Pugilist è di terze parti e sul wiki **non c'è**: `null`, e chi legge
 *   `wikiTerm` sa che per questa classe non c'è pagina da aprire. Il suo testo è
 *   in casa, in `pugilist-testo.ts`.
 */
const CLASS_EN: Record<ClassId, string | null> = {
  artificiere: "ua:class-artificer",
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

/** Nome inglese → classe, quando il percorso della pagina non è il nome. */
const ALIAS_EN: Record<string, ClassId> = { artificer: "artificiere" };

const SPECIES_EN: Record<SpeciesId, string> = {
  aasimar: "aasimar",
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

/**
 * Termine cercato → percorso sul wiki. Costruita dalle tabelle di gioco, così le
 * etichette italiane non sono scritte due volte.
 *
 * Le condizioni non ci sono più: il wiki 2024 non ha una pagina delle condizioni
 * (nemmeno il vecchio ce l'ha ancora) e il vecchio indirizzo `/conditions`
 * rispondeva 404. Meglio niente che un link rotto.
 */
const TERM_PATHS: Record<string, string> = (() => {
  const map: Record<string, string> = {};

  for (const [id, en] of Object.entries(CLASS_EN)) {
    // `null` = classe senza pagina sul wiki (il Pugilist). Registrarla porterebbe
    // a un indirizzo che risponde 404: meglio che `wikiTerm` dica di no.
    if (!en) continue;
    map[normalize(CLASSES[id as ClassId].label)] = en;
    map[normalize(en)] = en;
  }
  for (const [id, en] of Object.entries(SPECIES_EN)) {
    map[normalize(SPECIES[id as SpeciesId])] = en;
    map[normalize(en)] = en;
  }

  // Nomi inglesi che non coincidono col percorso della pagina: il ciclo qui sopra
  // ha registrato «ua:class-artificer» come termine di ricerca, che non digiterà
  // mai nessuno.
  for (const [en, id] of Object.entries(ALIAS_EN)) {
    const percorso = CLASS_EN[id];
    if (percorso) map[normalize(en)] = percorso;
  }

  return map;
})();

/** Percorso del wiki per un termine noto in italiano o in inglese, altrimenti `null`. */
export function wikiTerm(name: string): string | null {
  return TERM_PATHS[normalize(name)] ?? null;
}

/** "Palla di Fuoco" → "palla-di-fuoco". Accenti via, il resto diventa trattini. */
export function slug(name: string): string {
  return normalize(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Elenco completo di una categoria: una pagina vera, da sfogliare quando non si
 * sa cosa cercare. Non è una ricerca e non è un motore esterno.
 */
export function wikiList(category: WikiCategory): string {
  if (category === "mostro") return `${OPEN5E}/monsters`;
  const { lista } = WIKI_CATEGORIES[category];
  return lista ? `${WIKI}/${lista}` : WIKI;
}

/**
 * Indirizzo da aprire per un nome. Nell'ordine: i mostri vanno su Open5e, un
 * termine noto porta alla sua pagina, una categoria costruisce l'indirizzo
 * esatto, e senza niente di tutto questo si apre l'elenco di quella categoria —
 * una pagina del wiki, non i risultati di un motore di ricerca.
 */
export function wikiUrl(query: string, category: WikiCategory = "qualsiasi"): string {
  const clean = query.trim();
  if (!clean) return WIKI;

  const s = slug(clean);
  if (category === "mostro") return s ? `${OPEN5E}/monsters/${s}` : WIKI;

  const known = wikiTerm(clean);
  if (known) return `${WIKI}/${known}`;

  const { prefix } = WIKI_CATEGORIES[category];
  if (prefix && s) return `${WIKI}/${prefix}${s}`;

  return wikiList(category);
}

/**
 * Ricerca dentro l'app, non fuori: la scheda manda qui i nomi che non sanno di
 * che tipo sono (i privilegi di classe, per esempio, che sul wiki non hanno una
 * pagina propria). Si arriva alla nostra ricerca con il termine già scritto.
 */
export function wikiSearchPath(query: string): string {
  return `/manuali?cerca=${encodeURIComponent(query.trim())}`;
}
