/**
 * Controllo del lettore di indici. Nessun framework: `pnpm check`.
 * Qui non ci sono regole di gioco, ma il parsing sbagliato di una riga manda
 * il lettore alla pagina sbagliata, e a tavola non si scopre in tempo.
 */
import assert from "node:assert/strict";
import { parseToc, pdfPage, searchToc } from "./manual-index.ts";

// Riga semplice, con e senza puntini di guida
assert.deepEqual(parseToc("Incantesimi 236")[0], {
  line: 0,
  title: "Incantesimi",
  aliases: [],
  page: 236,
  depth: 0,
  parent: null,
});
assert.equal(parseToc("Palla di Fuoco ......... 271")[0].title, "Palla di Fuoco");
assert.equal(parseToc("Palla di Fuoco ......... 271")[0].page, 271);
assert.equal(parseToc("Tiri Salvezza — p. 12")[0].title, "Tiri Salvezza");
assert.equal(parseToc("Tiri Salvezza — p. 12")[0].page, 12);

// Rientro: due spazi un livello, il genitore arriva dalla voce sopra
const albero = parseToc(["Incantesimi 236", "  Palla di Fuoco 271", "    Danni 272"].join("\n"));
assert.deepEqual(
  albero.map((e) => [e.title, e.depth, e.parent]),
  [
    ["Incantesimi", 0, null],
    ["Palla di Fuoco", 1, "Incantesimi"],
    ["Danni", 2, "Palla di Fuoco"],
  ],
);

// Tornando a livello 0 il genitore vecchio non resta appiccicato
const risalita = parseToc(["Incantesimi 236", "  Palla di Fuoco 271", "Equipaggiamento 214"].join("\n"));
assert.equal(risalita[2].parent, null);

// Righe vuote ignorate, intestazione senza pagina ammessa
const misto = parseToc(["Parte prima", "", "  Creare un personaggio 29"].join("\n"));
assert.equal(misto.length, 2);
assert.equal(misto[0].page, null);
assert.equal(misto[1].page, 29);

// Marcatori di elenco e tabulazioni
assert.equal(parseToc("- Furtività 178")[0].title, "Furtività");
assert.equal(parseToc("\tArmature 217")[0].depth, 1);

// Scarto: pagina del PDF = pagina stampata + scarto, mai sotto 1
assert.equal(pdfPage(236, 12), 248);
assert.equal(pdfPage(236, 0), 236);
assert.equal(pdfPage(2, -10), 1);

// Ricerca: senza accenti, in qualsiasi ordine, anche sul titolo del genitore
const indice = parseToc(
  ["Incantesimi 236", "  Palla di Fuoco 271", "Abilità 11", "  Furtività 178", "Appendice"].join("\n"),
);
assert.deepEqual(
  searchToc(indice, "palla fuoco").map((e) => e.title),
  ["Palla di Fuoco"],
);
assert.deepEqual(
  searchToc(indice, "FUOCO palla").map((e) => e.title),
  ["Palla di Fuoco"],
);
assert.deepEqual(
  searchToc(indice, "furtivita").map((e) => e.title),
  ["Furtività"],
);
assert.deepEqual(
  searchToc(indice, "incantesimi").map((e) => e.title),
  ["Incantesimi", "Palla di Fuoco"],
  "il genitore trascina con sé le voci figlie",
);
// Ricerca vuota: l'indice intero, intestazioni comprese
assert.equal(searchToc(indice, "  ").length, 5);
// Ricerca attiva: fuori le voci che non portano a una pagina
assert.equal(
  searchToc(indice, "appendice").length,
  0,
  "un'intestazione senza pagina non è un risultato utile",
);

// --- Alias: manuale in inglese, ricerca in italiano ------------------------

const bilingue = parseToc(
  [
    "Spells                        236",
    "  Fireball | Palla di Fuoco   271",
    "  Magic Missile | Dardo Incantato | Dardi   284",
  ].join("\n"),
);

assert.equal(bilingue[1].title, "Fireball", "il titolo resta quello del manuale");
assert.deepEqual(bilingue[1].aliases, ["Palla di Fuoco"]);
assert.equal(bilingue[1].page, 271, "la pagina non finisce nell'alias");
assert.deepEqual(bilingue[2].aliases, ["Dardo Incantato", "Dardi"], "più alias sulla stessa riga");

// Si trova in entrambe le lingue, e l'accento non conta.
assert.deepEqual(
  searchToc(bilingue, "palla fuoco").map((e) => e.title),
  ["Fireball"],
);
assert.deepEqual(
  searchToc(bilingue, "fireball").map((e) => e.title),
  ["Fireball"],
);
assert.deepEqual(
  searchToc(bilingue, "dardo").map((e) => e.title),
  ["Magic Missile"],
);

// Riga senza barra: nessun alias, non undefined.
assert.deepEqual(parseToc("Spells 236")[0].aliases, []);

// Barra senza niente dopo: non produce un alias vuoto.
assert.deepEqual(parseToc("Spells |   236")[0].aliases, []);
assert.equal(parseToc("Spells |   236")[0].page, 236);

console.log("✓ indice ok");
