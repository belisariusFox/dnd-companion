/** Controllo del consumo delle risorse: `pnpm check`. */
import assert from "node:assert/strict";
import { emptyCharacter, type Character } from "./character.ts";
import {
  clearDeathSaves,
  deathOutcome,
  markDeathSave,
  restoreHitDie,
  setConcentration,
  setInspiration,
  spendHitDie,
  syncCharacter,
  syncDeathSaves,
  spendSlot,
  spendPactSlot,
  spendFeatureUse,
} from "./resources.ts";
import { maxHp, spellSlots } from "./rules.ts";

function make(patch: Partial<Character>): Character {
  return { ...emptyCharacter("test"), ...patch };
}

// --- Slot incantesimo -----------------------------------------------------

// Chierico 5: 4 slot di 1°, 3 di 2°, 2 di 3°.
const chierico = make({
  classes: [{ classId: "chierico", level: 5 }],
  abilities: { for: 10, des: 10, cos: 12, int: 10, sag: 16, car: 10 },
});
assert.deepEqual(spellSlots(chierico).slice(0, 3), [4, 3, 2], "premessa della prova");

assert.equal(spendSlot(chierico, 1, 1).spellSlotsUsed[1], 1);
assert.equal(spendSlot(spendSlot(chierico, 1, 1), 1, 1).spellSlotsUsed[1], 2);

// Non si spende oltre il disponibile.
let esaurito = chierico;
for (let i = 0; i < 10; i++) esaurito = spendSlot(esaurito, 1, 1);
assert.equal(esaurito.spellSlotsUsed[1], 4, "quattro slot, non dieci");

// Non si recupera sotto zero.
assert.equal(spendSlot(chierico, 2, -1).spellSlotsUsed[2], 0);

// Un livello che il personaggio non ha non si tocca.
assert.deepEqual(spendSlot(chierico, 9, 1).spellSlotsUsed, {}, "9° livello: nessuno slot da spendere");

// Un non incantatore non ha slot da consumare.
const barbaro = make({ classes: [{ classId: "barbaro", level: 5 }] });
assert.deepEqual(spendSlot(barbaro, 1, 1).spellSlotsUsed, {});

// --- Magia del Patto ------------------------------------------------------

// Warlock 7: due slot, tutti di 4° livello.
const warlock = make({
  classes: [{ classId: "warlock", level: 7 }],
  abilities: { for: 8, des: 14, cos: 14, int: 10, sag: 12, car: 18 },
});

assert.equal(spendPactSlot(warlock, 1).pactSlotsUsed, 1);
assert.equal(spendPactSlot(spendPactSlot(warlock, 1), 1).pactSlotsUsed, 2);

// Non oltre i due disponibili, e non sotto zero.
let patto = warlock;
for (let i = 0; i < 5; i++) patto = spendPactSlot(patto, 1);
assert.equal(patto.pactSlotsUsed, 2, "due slot, non cinque");
assert.equal(spendPactSlot(warlock, -1).pactSlotsUsed, 0);

// Gli slot del patto non toccano quelli normali, e viceversa.
assert.deepEqual(spendPactSlot(warlock, 1).spellSlotsUsed, {}, "tabelle separate");

// Chi non è Warlock non ha slot del patto da spendere.
assert.equal(spendPactSlot(chierico, 1).pactSlotsUsed, undefined);

// --- Usi dei privilegi ----------------------------------------------------

const conUsi = make({
  features: [
    { id: "f1", name: "Canalizzare Divinità", uses: { max: 2, used: 0, recharge: "breve" } },
    { id: "f2", name: "Vista nel Buio" },
  ],
});

assert.equal(spendFeatureUse(conUsi, "f1", 1).features[0].uses?.used, 1);
assert.equal(spendFeatureUse(spendFeatureUse(spendFeatureUse(conUsi, "f1", 1), "f1", 1), "f1", 1).features[0].uses?.used, 2, "non oltre il massimo");
assert.equal(spendFeatureUse(conUsi, "f1", -1).features[0].uses?.used, 0, "non sotto zero");
assert.equal(spendFeatureUse(conUsi, "f2", 1).features[1].uses, undefined, "senza contatore non cambia");
assert.equal(spendFeatureUse(conUsi, "inesistente", 1).features[0].uses?.used, 0);

// --- Dadi Vita ------------------------------------------------------------

// Guerriero 5, COS 14 (+2): 5 dadi da d10, PF massimi 44.
const ferito = make({
  classes: [{ classId: "guerriero", level: 5 }],
  abilities: { for: 16, des: 12, cos: 14, int: 10, sag: 10, car: 10 },
  hp: { current: 10, temp: 0 },
});
assert.equal(maxHp(ferito).value, 44, "premessa della prova");

const speso = spendHitDie(ferito, 10, 6);
assert.equal(speso.healed, 8, "6 tirati + 2 COS");
assert.equal(speso.character.hp.current, 18);
assert.equal(speso.character.hitDiceUsed[10], 1);

// La cura non supera i PF massimi, e `healed` dice quanto è servito davvero.
const quasiPieno = { ...ferito, hp: { current: 42, temp: 0 } };
const eccesso = spendHitDie(quasiPieno, 10, 10);
assert.equal(eccesso.character.hp.current, 44);
assert.equal(eccesso.healed, 2, "i punti oltre il massimo non si contano");

// Costituzione negativa non toglie PF.
const debole = make({
  classes: [{ classId: "mago", level: 3 }],
  abilities: { for: 8, des: 10, cos: 6, int: 16, sag: 10, car: 10 },
  hp: { current: 4, temp: 0 },
});
const conMalus = spendHitDie(debole, 6, 1);
assert.equal(conMalus.healed, 0, "1 tirato − 2 COS non cura, ma non ferisce");
assert.equal(conMalus.character.hp.current, 4);

// Dadi esauriti: niente cura e nessun dado in negativo.
const senzaDadi = { ...ferito, hitDiceUsed: { 10: 5 } };
const vuoto = spendHitDie(senzaDadi, 10, 8);
assert.equal(vuoto.healed, 0);
assert.equal(vuoto.character.hitDiceUsed[10], 5);

// Taglia di dado che il personaggio non ha.
assert.equal(spendHitDie(ferito, 12, 8).healed, 0);

// Recupero di un dado speso.
assert.equal(restoreHitDie(speso.character, 10).hitDiceUsed[10], 0);
assert.equal(restoreHitDie(ferito, 10).hitDiceUsed[10], undefined, "niente da recuperare");

// --- Tiri salvezza contro la morte ----------------------------------------

const aTerra = make({ hp: { current: 0, temp: 0 } });
assert.equal(deathOutcome(aTerra), "in corso");
assert.equal(deathOutcome(make({ hp: { current: 5, temp: 0 } })), "non applicabile");

let segnato = aTerra;
for (let i = 0; i < 5; i++) segnato = markDeathSave(segnato, "fallimenti", 1);
assert.equal(segnato.deathSaves.failures, 3, "tre e non oltre");
assert.equal(deathOutcome(segnato), "morto");

let stabile = aTerra;
for (let i = 0; i < 3; i++) stabile = markDeathSave(stabile, "successi", 1);
assert.equal(deathOutcome(stabile), "stabile");

// Il fallimento pesa più del successo: tre fallimenti restano "morto".
const entrambi = markDeathSave(markDeathSave(stabile, "fallimenti", 1), "fallimenti", 1);
assert.equal(deathOutcome(markDeathSave(entrambi, "fallimenti", 1)), "morto");

// Si cancella un segno messo per sbaglio.
assert.equal(markDeathSave(stabile, "successi", -1).deathSaves.successes, 2);
assert.equal(markDeathSave(aTerra, "successi", -1).deathSaves.successes, 0);

// Tornare in piedi azzera i segni.
assert.deepEqual(clearDeathSaves(segnato).deathSaves, { successes: 0, failures: 0 });

// L'invariante vale per qualunque modifica, non solo per quella dei PF: se la
// scheda finisce sopra zero, i segni non restano appesi.
const curatoConDado = spendHitDie({ ...segnato, hp: { current: 0, temp: 0 } }, 10, 6);
assert.equal(curatoConDado.character.hp.current > 0, true, "premessa: il dado cura");
assert.deepEqual(
  syncDeathSaves(curatoConDado.character).deathSaves,
  { successes: 0, failures: 0 },
  "curato con un Dado Vita: non è più a terra",
);

// A zero PF i segni restano dove sono.
assert.deepEqual(syncDeathSaves(segnato).deathSaves, { successes: 0, failures: 3 });

// Senza segni la scheda torna identica, senza oggetti nuovi per niente.
const sano = make({ hp: { current: 20, temp: 0 } });
assert.equal(syncDeathSaves(sano), sano, "niente da sistemare, nessuna copia");

// --- Concentrazione -------------------------------------------------------

const concentrato = setConcentration(sano, "Nube Mortale");
assert.equal(concentrato.concentratingOn, "Nube Mortale");

// La regola è che il secondo incantesimo fa cadere il primo: il campo è uno solo.
assert.equal(setConcentration(concentrato, "Vincolo Arcano").concentratingOn, "Vincolo Arcano");
assert.equal(setConcentration(concentrato, null).concentratingOn, null);
assert.equal(setConcentration(concentrato, "   ").concentratingOn, null, "solo spazi = niente");

// A zero PF si è privi di sensi: la concentrazione cade da sola, chiunque abbia
// tolto i punti ferita.
assert.equal(
  syncCharacter({ ...concentrato, hp: { current: 0, temp: 0 } }).concentratingOn,
  null,
  "a terra non ci si concentra",
);
assert.equal(syncCharacter(concentrato).concentratingOn, "Nube Mortale", "in piedi resta");

// Le due invarianti convivono: curato torna in piedi e mantiene ciò che teneva.
const rialzato = syncCharacter({ ...concentrato, deathSaves: { successes: 1, failures: 2 } });
assert.deepEqual(rialzato.deathSaves, { successes: 0, failures: 0 });
assert.equal(rialzato.concentratingOn, "Nube Mortale");

// --- Ispirazione Eroica ---------------------------------------------------

assert.equal(setInspiration(sano, true).heroicInspiration, true);
assert.equal(setInspiration(setInspiration(sano, true), false).heroicInspiration, false);

console.log("✓ risorse ok");
