/**
 * Andata e ritorno del percorso di una mappa, e la riduzione delle misure:
 * `pnpm check`.
 *
 * Stessa ragione di portrait.check.ts: `percorsoMappa()` scrive la forma e
 * `mappaPath()` la riconosce, e se una delle due cambia da sola le mappe nuove
 * vengono scartate in lettura senza un errore da nessuna parte — il riquadro
 * resta vuoto e non si capisce perché.
 *
 * `urlMappa()` non è qui: legge la variabile d'ambiente, che in `pnpm check` non
 * esiste. È concatenazione di stringhe, e la sua verifica è che la mappa si veda.
 */
import assert from "node:assert/strict";
import { LATO_MAX, mappaPath, misureRidotte, percorsoMappa } from "./mappe.ts";

const percorso = percorsoMappa();

assert.equal(mappaPath(percorso), percorso, "quello che scriviamo, lo rileggiamo");
assert.ok(percorso.endsWith(".webp"));
assert.notEqual(percorsoMappa(), percorsoMappa(), "un file nuovo a ogni caricamento");

// La lista bianca esiste per queste righe: la stringa finisce in un <img> che
// guarda tutto il tavolo.
for (const cattivo of [
  "../../etc/passwd",
  "3f2b1c8a-0d4e-4f6a-9b1e-7c5d2a8f0b31/../fuori.webp",
  "3f2b1c8a-0d4e-4f6a-9b1e-7c5d2a8f0b31/mappa.svg",
  "https://altrove.example/mappa.webp",
  "",
  null,
  42,
]) {
  assert.equal(mappaPath(cattivo), null, `${String(cattivo)} non è un percorso di mappa`);
}

// --- Riduzione --------------------------------------------------------------

// Il lato lungo arriva al tetto, il rapporto resta quello di prima. Le misure
// sono intere: un canvas non ha mezzo pixel.
const larga = misureRidotte(6000, 4000);
assert.deepEqual(larga, { larghezza: LATO_MAX, altezza: Math.round(LATO_MAX / 1.5) });
assert.ok(Number.isInteger(larga.altezza), "misure intere: un canvas non ha mezzo pixel");
assert.ok(Math.abs(larga.larghezza / larga.altezza - 6000 / 4000) < 0.001, "il rapporto tiene");

const alta = misureRidotte(4000, 6000);
assert.deepEqual(alta, { larghezza: Math.round(LATO_MAX / 1.5), altezza: LATO_MAX });

// Una mappa già piccola non si ingrandisce: sgranarla non la rende leggibile,
// e il file crescerebbe per niente.
assert.deepEqual(misureRidotte(800, 600), { larghezza: 800, altezza: 600 });

// Un lato non si azzera mai: un canvas largo zero non è un'immagine.
assert.deepEqual(misureRidotte(10000, 1), { larghezza: LATO_MAX, altezza: 1 });

// Misure assurde (immagine illeggibile, campo vuoto) tornano zero invece di NaN,
// così chi chiama può accorgersene con un `if` invece che con un canvas rotto.
assert.deepEqual(misureRidotte(0, 100), { larghezza: 0, altezza: 0 });
assert.deepEqual(misureRidotte(Number.NaN, 100), { larghezza: 0, altezza: 0 });

console.log("✓ mappe ok");
