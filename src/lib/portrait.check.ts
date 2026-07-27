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
 * non esiste. È concatenazione di stringhe e la sua verifica è che l'immagine si
 * veda nel browser.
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
