/** Controllo dei tiri dichiarati a mano: `pnpm check`. */
import assert from "node:assert/strict";
import { emptyCharacter, type Character } from "./character.ts";
import { DEATH_SAVE_DC, applyDeathRoll, isValidD20, resolveRoll } from "./d20.ts";
import { deathOutcome } from "./resources.ts";

function make(patch: Partial<Character>): Character {
  return { ...emptyCharacter("test"), ...patch };
}

// --- Cosa è un d20 --------------------------------------------------------

assert.equal(isValidD20(1), true);
assert.equal(isValidD20(20), true);
assert.equal(isValidD20(0), false);
assert.equal(isValidD20(21), false);
assert.equal(isValidD20(-3), false);
assert.equal(isValidD20(12.5), false, "mezzo dado non esiste");
assert.equal(isValidD20(Number.NaN), false);

// --- Somma dei bonus ------------------------------------------------------

assert.equal(resolveRoll("attacco", 14, 7).total, 21);
assert.equal(resolveRoll("attacco", 14, -2).total, 12, "i malus si sommano come i bonus");
assert.equal(resolveRoll("abilita", 3, 5).total, 8);

// --- Attacco: 20 e 1 ------------------------------------------------------

const critico = resolveRoll("attacco", 20, 7);
assert.equal(critico.critical, true);
assert.equal(critico.fumble, false);
assert.ok(critico.note.includes("raddoppiano"), "il critico dice cosa fare dei danni");

const mancato = resolveRoll("attacco", 1, 12);
assert.equal(mancato.fumble, true);
assert.equal(mancato.total, 13, "il totale si calcola comunque");
assert.ok(mancato.note.includes("manca"), "con un 1 il bonus alto non salva");

// Un tiro normale non è né critico né fallito.
const normale = resolveRoll("attacco", 11, 5);
assert.equal(normale.critical, false);
assert.equal(normale.fumble, false);

// Su prove e tiri salvezza il 20 non è un critico: nelle regole 2024 non esiste.
assert.ok(!resolveRoll("salvezza", 20, 3).note.includes("critico"));
assert.ok(!resolveRoll("abilita", 1, 3).note.includes("critico"));

// --- Tiri salvezza contro la morte ----------------------------------------

const aTerra = make({ hp: { current: 0, temp: 0 } });

// Successo: totale a CD o sopra.
const successo = applyDeathRoll(aTerra, 12);
assert.equal(successo.character.deathSaves.successes, 1);
assert.equal(successo.character.deathSaves.failures, 0);
assert.equal(successo.revived, false);

// Il confine: 10 esatto passa, 9 no.
assert.equal(applyDeathRoll(aTerra, DEATH_SAVE_DC).character.deathSaves.successes, 1);
assert.equal(applyDeathRoll(aTerra, DEATH_SAVE_DC - 1).character.deathSaves.failures, 1);

// 20 naturale: torna a 1 PF, segni azzerati.
const risvegliato = applyDeathRoll(aTerra, 20);
assert.equal(risvegliato.character.hp.current, 1);
assert.deepEqual(risvegliato.character.deathSaves, { successes: 0, failures: 0 });
assert.equal(risvegliato.revived, true);
assert.equal(deathOutcome(risvegliato.character), "non applicabile", "non è più a terra");

// 1 naturale: due fallimenti in un colpo.
const doppio = applyDeathRoll(aTerra, 1);
assert.equal(doppio.character.deathSaves.failures, 2);

// Due volte l'1 fanno quattro fallimenti, ma il limite resta tre: morto.
const dueVolte = applyDeathRoll(doppio.character, 1);
assert.equal(dueVolte.character.deathSaves.failures, 3);
assert.equal(deathOutcome(dueVolte.character), "morto");

// Un solo 1 dopo un fallimento normale chiude la partita.
const giaUno = applyDeathRoll(aTerra, 5);
assert.equal(giaUno.character.deathSaves.failures, 1);
assert.equal(deathOutcome(applyDeathRoll(giaUno.character, 1).character), "morto");

// Tre successi: stabile.
let stabile = aTerra;
for (let i = 0; i < 3; i++) stabile = applyDeathRoll(stabile, 15).character;
assert.equal(deathOutcome(stabile), "stabile");

// L'esaurimento penalizza anche questo tiro: è comunque una prova di d20.
const stanco = make({ hp: { current: 0, temp: 0 }, exhaustion: 2 });
const conMalus = applyDeathRoll(stanco, 11);
assert.equal(conMalus.result.bonus, -4, "due livelli di esaurimento, −2 ciascuno");
assert.equal(conMalus.result.total, 7);
assert.equal(conMalus.character.deathSaves.failures, 1, "11 diventa 7 e fallisce");

// Ma il 20 naturale vince sull'esaurimento: non si confronta con la CD.
assert.equal(applyDeathRoll(stanco, 20).character.hp.current, 1);

console.log("✓ tiri ok");
