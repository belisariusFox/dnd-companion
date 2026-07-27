/**
 * Controllo dell'array standard: `pnpm check`.
 *
 * Qui arrivano scelte da sei select, quindi i casi che contano sono quelli a
 * metà: doppioni e caselle vuote. Un'assegnazione mezza scritta nella scheda
 * darebbe un personaggio con caratteristiche a caso.
 */
import assert from "node:assert/strict";
import {
  ARRAY_STANDARD,
  arrayStandardError,
  punteggiBase,
  valoriLiberi,
  type Assegnazione,
} from "./array-standard.ts";
import { ABILITIES } from "./data.ts";
import { hydrateCharacter } from "./parse.ts";
import { abilityScore } from "./rules.ts";

// I sei valori del manuale, in ordine.
assert.deepEqual([...ARRAY_STANDARD], [15, 14, 13, 12, 10, 8]);
assert.equal(ARRAY_STANDARD.length, ABILITIES.length, "un valore per caratteristica");

const completa: Assegnazione = { for: 15, des: 14, cos: 13, int: 12, sag: 10, car: 8 };

// --- Validazione ----------------------------------------------------------

assert.equal(arrayStandardError(completa), null, "completa e senza doppioni: valida");

// Vuota è valida: al passo 3 l'array è facoltativo e chi ha punteggi tirati a
// mano passa avanti senza toccarli.
assert.equal(arrayStandardError({}), null, "vuota: valida, non obbligatoria");

// Il doppione nomina il valore: «un valore è ripetuto» costringerebbe a ricontare.
const doppione = arrayStandardError({ for: 15, des: 15, cos: 13, int: 12, sag: 10, car: 8 });
assert.match(doppione ?? "", /15/, "il messaggio dice quale valore è ripetuto");
assert.match(doppione ?? "", /una volta sola/);

// Incompleta: dice quante mancano, al singolare e al plurale.
assert.match(
  arrayStandardError({ for: 15, des: 14, cos: 13, int: 12, sag: 10 }) ?? "",
  /Manca una/,
  "una sola mancante va al singolare",
);
assert.match(arrayStandardError({ for: 15, des: 14 }) ?? "", /Mancano 4/);

// Un valore che non è dell'array: rifiutato prima di tutto il resto.
assert.match(arrayStandardError({ for: 18 }) ?? "", /18 non è/);
assert.match(arrayStandardError({ for: 9 }) ?? "", /9 non è/);

// --- Valori liberi --------------------------------------------------------

assert.deepEqual(valoriLiberi({}), [15, 14, 13, 12, 10, 8], "niente assegnato: tutti liberi");
assert.deepEqual(valoriLiberi(completa), [], "tutto assegnato: nessuno libero");
assert.deepEqual(valoriLiberi({ for: 15, cos: 10 }), [14, 13, 12, 8], "restano nell'ordine");

// --- Da assegnazione a punteggi -------------------------------------------

// Mezza assegnazione non deve poter finire nella scheda.
assert.equal(punteggiBase({}), null, "vuota non produce punteggi");
assert.equal(punteggiBase({ for: 15, des: 14 }), null, "incompleta non produce punteggi");
assert.equal(
  punteggiBase({ for: 15, des: 15, cos: 13, int: 12, sag: 10, car: 8 }),
  null,
  "con un doppione non produce punteggi",
);

const base = punteggiBase(completa);
assert.ok(base, "completa produce i punteggi");
assert.deepEqual(base, { for: 15, des: 14, cos: 13, int: 12, sag: 10, car: 8 });

// Il punto dove il passo 3 incontra il modello: `hydrateCharacter` deve
// accettare questi punteggi senza modificarli.
const scheda = hydrateCharacter({ abilities: base }, "id-array");
assert.deepEqual(scheda.abilities, base, "la scheda li accetta intatti");

// E sono il punteggio **base**: i punti dell'origine si sommano sopra, non
// dentro. È il motivo per cui il passo dei punteggi viene prima del background.
const conOrigine = hydrateCharacter(
  { abilities: base, background: "Accolito", originBoosts: { int: 2, sag: 1 } },
  "id-array-2",
);
assert.equal(conOrigine.abilities.int, 12, "la casella base non viene toccata");
assert.equal(abilityScore(conOrigine, "int"), 14, "12 base + 2 dell'origine");
assert.equal(abilityScore(conOrigine, "sag"), 11, "10 base + 1");
assert.equal(abilityScore(conOrigine, "for"), 15, "le altre restano quelle dell'array");

console.log("✓ array standard ok");
