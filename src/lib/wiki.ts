// Import relativo, non `@/`: questo modulo gira anche sotto `pnpm check`, dove
// Node risolve i percorsi da sé e l'alias di TypeScript non esiste.
import { CLASSES, CONDITIONS, SPECIES, type ClassId, type SpeciesId } from "../game/data.ts";
import { normalize } from "./manual-index.ts";

/**
 * Collegamenti al wiki dnd5e.wikidot.com.
 *
 * Solo link, nessuna copia: il wiki ospita in buona parte testo dei manuali, che
 * non finisce nel nostro database. Gli indirizzi sono prevedibili
 * (`/spell:fireball`, `/monster:goblin`), quindi da un nome si costruisce la
 * pagina esatta; quando il nome non basta si passa alla ricerca del sito.
 *
 * Il wiki è in inglese. Le poche traduzioni qui sotto coprono il vocabolario che
 * l'app già mostra in italiano (classi, specie, condizioni) e nient'altro: una
 * tabella di quattrocento incantesimi tradotti sarebbe una manutenzione infinita,
 * e per quelli basta la ricerca del sito.
 */

const BASE = "https://dnd5e.wikidot.com";

export const WIKI_CATEGORIES = {
  qualsiasi: { label: "Qualsiasi", prefix: null },
  incantesimo: { label: "Incantesimo", prefix: "spell:" },
  mostro: { label: "Mostro", prefix: "monster:" },
  talento: { label: "Talento", prefix: "feat:" },
} as const;

export type WikiCategory = keyof typeof WIKI_CATEGORIES;

/** Chiavi stabili → nome inglese sul wiki. L'italiano si ricava dalle etichette in data.ts. */
const CLASS_EN: Record<ClassId, string> = {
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
 * Le condizioni stanno tutte su una pagina sola, non una per condizione.
 */
const TERM_PATHS: Record<string, string> = (() => {
  const map: Record<string, string> = {};

  for (const [id, en] of Object.entries(CLASS_EN)) {
    map[normalize(CLASSES[id as ClassId].label)] = en;
    map[normalize(en)] = en;
  }
  for (const [id, en] of Object.entries(SPECIES_EN)) {
    map[normalize(SPECIES[id as SpeciesId])] = en;
    map[normalize(en)] = en;
  }
  for (const cond of CONDITIONS) {
    map[normalize(cond)] = "conditions";
  }

  return map;
})();

/** "Palla di Fuoco" → "palla-di-fuoco". Accenti via, il resto diventa trattini. */
export function slug(name: string): string {
  return normalize(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Ripiego: ricerca esterna limitata al dominio del wiki.
 *
 * La ricerca interna del wiki è guasta e risponde "Search is temporarily
 * unavailable, we are working to bring it online!", quindi non ci si può
 * appoggiare. Un motore esterno con `site:` non dipende da loro.
 */
function searchUrl(query: string): string {
  return `https://duckduckgo.com/?q=${encodeURIComponent(`site:dnd5e.wikidot.com ${query}`)}`;
}

/**
 * Indirizzo da aprire per una ricerca. Tre casi, in ordine:
 * un termine noto porta alla sua pagina, una categoria costruisce lo slug,
 * altrimenti si passa alla ricerca esterna, che tollera le imprecisioni.
 */
export function wikiUrl(query: string, category: WikiCategory = "qualsiasi"): string {
  const clean = query.trim();
  if (!clean) return BASE;

  const known = TERM_PATHS[normalize(clean)];
  if (known) return `${BASE}/${known}`;

  const prefix = WIKI_CATEGORIES[category].prefix;
  const s = slug(clean);
  if (prefix && s) return `${BASE}/${prefix}${s}`;

  return searchUrl(clean);
}
