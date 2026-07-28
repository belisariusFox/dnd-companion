/**
 * Controllo del bestiario: `pnpm check`.
 *
 * I numeri sono quelli misurati sull'API: se cambiano, è cambiata la fonte, e va
 * guardato invece che adeguato.
 */
import assert from "node:assert/strict";
import { CREATURE } from "./bestiario.generated.ts";
import { cercaCreatura, gradoSfida } from "./bestiario.ts";

assert.equal(CREATURE.length, 331, "331 creature nell'SRD 2024");

// Una creatura senza numeri usabili nello scontro è peggio di una assente: non si
// capirebbe se è un dato mancante o un mostro di carta. Lo script si ferma prima,
// questo è il controllo che il file generato non sia stato toccato a mano.
for (const c of CREATURE) {
  assert.ok(c.name.trim().length > 0, `creatura senza nome: ${c.key}`);
  assert.ok(c.ac > 0, `${c.name}: CA ${c.ac}`);
  assert.ok(c.hp > 0, `${c.name}: PF ${c.hp}`);
  assert.ok(c.cr >= 0 && c.cr <= 30, `${c.name}: grado di sfida ${c.cr} fuori scala`);
  assert.ok(Number.isFinite(c.init), `${c.name}: bonus iniziativa non numerico`);
}

// --- Ricerca --------------------------------------------------------------

const goblin = cercaCreatura("goblin");
assert.ok(goblin.length > 0, "«goblin» deve trovare qualcosa");
assert.ok(
  goblin.every((c) => c.name.toLowerCase().includes("goblin")),
  "tutti i risultati contengono il termine",
);

// L'esatto viene prima: chi scrive tutto il nome vuole quello, non un omonimo più
// lungo che comincia uguale.
const esatto = cercaCreatura("goblin boss");
assert.equal(esatto[0]?.name, "Goblin Boss", "il nome esatto è il primo risultato");

// Una lettera sola non cerca: 331 creature contengono una «a».
assert.deepEqual(cercaCreatura("a"), [], "meno di due lettere: niente");
assert.deepEqual(cercaCreatura(""), [], "vuoto: niente");
assert.deepEqual(cercaCreatura("   "), [], "spazi: niente");

// Niente di trovato è una lista vuota, non un errore.
assert.deepEqual(cercaCreatura("tarrasque di cartone"), []);

// Il taglio esiste: sotto un campo di ricerca ci stanno otto righe, non trecento.
assert.ok(cercaCreatura("dragon").length <= 8, "al massimo otto risultati");
assert.equal(cercaCreatura("dragon", 3).length, 3, "il limite si può stringere");

// Maiuscole e spazi attorno non contano.
assert.deepEqual(
  cercaCreatura("  GOBLIN BOSS  ").map((c) => c.key),
  cercaCreatura("goblin boss").map((c) => c.key),
);

// --- Grado di sfida -------------------------------------------------------

// Sotto l'1 il manuale usa le frazioni: «GS 0.125» a un tavolo non vuol dire nulla.
assert.equal(gradoSfida(0.125), "1/8");
assert.equal(gradoSfida(0.25), "1/4");
assert.equal(gradoSfida(0.5), "1/2");
assert.equal(gradoSfida(0), "0");
assert.equal(gradoSfida(1), "1");
assert.equal(gradoSfida(10), "10");
assert.equal(gradoSfida(30), "30");

// Ogni creatura in tabella si formatta senza produrre decimali a schermo.
for (const c of CREATURE) {
  assert.doesNotMatch(gradoSfida(c.cr), /\./, `${c.name}: grado di sfida con la virgola`);
}

console.log("✓ bestiario ok");
