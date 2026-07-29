/**
 * Il codice invito che arriva da fuori: `pnpm check`.
 *
 * Un codice si copia da una chat o si detta a voce, quindi non arriva mai nella
 * forma in cui il database lo ha generato. Se la normalizzazione sbaglia, un
 * codice giusto viene rifiutato con «Codice non valido» e non c'è niente da
 * guardare per capire perché: guasto silenzioso, quindi vale un assert.
 */
import assert from "node:assert/strict";
import { ALFABETO_CODICE, LUNGHEZZA_CODICE, normalizzaCodice } from "./campagna.ts";

assert.equal(normalizzaCodice("  abc-def  "), "ABCDEF", "spazi e trattini via, minuscole su");
assert.equal(normalizzaCodice("ABCDEFGH"), "ABCDEF", "più lungo del dovuto: si taglia");
assert.equal(normalizzaCodice(""), "");

// Questi cinque caratteri non stanno nell'alfabeto, quindi in un codice non
// compaiono: chi li ha scritti ha sbagliato comunque, e buttarli è corretto.
assert.equal(normalizzaCodice("O0I1L"), "", "i caratteri esclusi non fanno parte di un codice");
for (const ch of "01ILO") {
  assert.ok(!ALFABETO_CODICE.includes(ch), `${ch} non va nell'alfabeto: si confonde a voce`);
}

assert.equal(LUNGHEZZA_CODICE, 6, "deve rimanere in sync con crea_campagna in supabase/schema.sql");

// L'alfabeto qui dev'essere identico a quello del database: niente 0, 1, I, L, O
// che si confondono a voce. Se qualcosa manca, i codici veri che la contengono
// vengono buttati via silenziosamente.
assert.equal(ALFABETO_CODICE, "ABCDEFGHJKMNPQRSTUVWXYZ23456789", "l'alfabeto deve rimanere completo e in sync col database");
for (const ch of "01ILO") {
  assert.ok(!ALFABETO_CODICE.includes(ch), `${ch} non va nell'alfabeto: si confonde a voce`);
}

// Idempotente: l'azione normalizza prima di mandare, e il database rifà
// upper(btrim()) per conto suo. Due passaggi non devono cambiare il risultato.
const c = normalizzaCodice("xy z-23 4k");
assert.equal(c, "XYZ234");
assert.equal(normalizzaCodice(c), c, "normalizzare due volte non cambia niente");

console.log("✓ codice invito ok");
