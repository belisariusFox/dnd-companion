// Import relativi, non `@/`: questo modulo gira anche sotto `pnpm check`.
import { normalize } from "./manual-index.ts";
import { WIKI, wikiTerm } from "./wiki.ts";
import { WIKI_PAGES } from "./wiki-pages.generated.ts";

/**
 * Ricerca fra le pagine del wiki 2024, sull'elenco che il wiki pubblica di sé.
 *
 * Prima si passava da un motore esterno con `site:dnd5e.wikidot.com`, perché la
 * ricerca interna del wiki risponde "Search is temporarily unavailable" (vale
 * anche per il wiki 2024: verificato). Un motore esterno però porta a una pagina
 * di risultati altrui, non alla regola, e sceglie lui cosa mostrare.
 *
 * Con l'elenco in locale la ricerca risponde mentre si digita e ogni riga è già
 * l'indirizzo esatto della pagina. Niente terze parti, niente rete.
 */

/** Come si chiama, in italiano, il tipo di pagina dietro un prefisso. */
const TIPI: Record<string, string> = {
  spell: "incantesimo",
  "magic-item": "oggetto magico",
  feat: "talento",
  background: "background",
  species: "specie",
  equipment: "equipaggiamento",
  spells: "lista incantesimi",
  class: "classe",
};

/** Le sottopagine di classe (`wizard:evocation`) sono tutte "classe". */
const CLASSI = new Set([
  "artificer",
  "barbarian",
  "bard",
  "cleric",
  "druid",
  "fighter",
  "monk",
  "paladin",
  "ranger",
  "rogue",
  "sorcerer",
  "warlock",
  "wizard",
]);

export function tipoPagina(percorso: string): string {
  const i = percorso.indexOf(":");
  const prefisso = i === -1 ? "" : percorso.slice(0, i);
  if (!prefisso) return CLASSI.has(percorso) ? "classe" : "pagina";

  // `spell:wizard` non è un incantesimo che si chiama Wizard: è la lista degli
  // incantesimi del Mago, messa dal wiki sotto il prefisso sbagliato.
  if (prefisso === "spell" && CLASSI.has(percorso.slice(i + 1))) return "lista incantesimi";
  // Le sottopagine di classe dicono di quale classe sono: "Abjuration" da solo
  // non fa capire che è una scuola del Mago.
  if (CLASSI.has(prefisso)) return prefisso;
  return TIPI[prefisso] ?? "pagina";
}

export type WikiHit = {
  titolo: string;
  percorso: string;
  tipo: string;
  url: string;
};

/**
 * Indice pronto per la ricerca: titolo normalizzato una volta sola, non a ogni
 * tasto premuto. Milletrecento voci per trentacinque tasti sarebbero
 * quarantacinquemila `normalize` inutili.
 */
const INDICE: readonly { chiave: string; percorsoChiave: string; hit: WikiHit }[] = WIKI_PAGES.map(
  ([percorso, titolo]) => ({
    chiave: normalize(titolo),
    // Il percorso entra nella ricerca come ultima spiaggia: chi cerca "wizard"
    // deve trovare anche `wizard:abjuration`, che di titolo fa solo "Abjuration".
    percorsoChiave: normalize(percorso.replace(/[:-]+/g, " ")),
    hit: { titolo, percorso, tipo: tipoPagina(percorso), url: `${WIKI}/${percorso}` },
  }),
);

/**
 * Voci che corrispondono, in ordine di utilità: titolo esatto, titoli che
 * iniziano così, titoli che contengono il termine, e infine i percorsi. Chi
 * scrive "fire" vuole "Fire Bolt" prima di "Wall of Fire".
 */
export function cercaWiki(query: string, limite = 8): WikiHit[] {
  // L'italiano che l'app mostra (classi, specie) diventa il nome inglese del wiki.
  const q = normalize(wikiTerm(query) ?? query);
  if (q.length < 2) return [];

  const esatti: WikiHit[] = [];
  const inizio: WikiHit[] = [];
  const dentro: WikiHit[] = [];
  const viaPercorso: WikiHit[] = [];

  for (const { chiave, percorsoChiave, hit } of INDICE) {
    if (chiave === q) esatti.push(hit);
    else if (chiave.startsWith(q)) inizio.push(hit);
    else if (chiave.includes(q)) dentro.push(hit);
    else if (percorsoChiave.includes(q)) viaPercorso.push(hit);
  }

  // Il wiki tiene qualche pagina doppia (un indirizzo corto e uno lungo per la
  // stessa cosa): due righe identiche in una lista di otto sono uno spreco.
  const visti = new Set<string>();
  return [...esatti, ...inizio, ...dentro, ...viaPercorso]
    .filter((h) => {
      const chiave = `${normalize(h.titolo)}|${h.tipo}`;
      if (visti.has(chiave)) return false;
      visti.add(chiave);
      return true;
    })
    .slice(0, limite);
}
