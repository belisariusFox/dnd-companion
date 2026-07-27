/** Controllo dei dati di manuale: `pnpm check`. */
import assert from "node:assert/strict";
import { emptyCharacter, type Character } from "./character.ts";
import { BACKGROUNDS, CLASSES, SKILLS, SPECIES } from "./data.ts";
import { BACKGROUND_GRANTS, CLASS_FEATURES, SPECIES_TRAITS } from "./manual-data.generated.ts";
import {
  backgroundGrants,
  classGroups,
  cleanOriginBoosts,
  fromBackground,
  originBoostsError,
  speciesGroup,
} from "./manual.ts";
import { abilityScore, saveBonus, skillBonus } from "./rules.ts";

const make = (patch: Partial<Character>): Character => ({ ...emptyCharacter("test"), ...patch });

// --- Copertura: i dati generati devono coprire le tabelle dell'app ---------

for (const id of Object.keys(CLASSES)) {
  assert.ok(CLASS_FEATURES[id]?.length, `nessun privilegio per la classe ${id}`);
}
for (const id of Object.keys(SPECIES)) {
  assert.ok(SPECIES_TRAITS[id]?.tratti.length, `nessun tratto per la specie ${id}`);
}
for (const id of Object.keys(BACKGROUNDS)) {
  const b = BACKGROUND_GRANTS[id];
  assert.ok(b, `nessun dato per il background ${id}`);
  // La regola 2024 dà tre caratteristiche fra cui distribuire, sempre.
  assert.equal(b.caratteristiche.length, 3, `${id}: attese 3 caratteristiche`);
  assert.ok(b.abilita.length > 0, `${id}: nessuna abilità`);
  for (const s of b.abilita) assert.ok(s in SKILLS, `${id}: abilità sconosciuta ${s}`);
}

// Ogni privilegio sta fra il 1° e il 20° livello: un livello fuori scala
// vorrebbe dire che la tabella è stata letta male.
for (const [id, voci] of Object.entries(CLASS_FEATURES)) {
  for (const [livello, nome] of voci) {
    assert.ok(livello >= 1 && livello <= 20, `${id}: livello ${livello} fuori scala`);
    assert.ok(nome.trim().length > 0, `${id}: nome vuoto al livello ${livello}`);
  }
}

// --- Privilegi fino al livello raggiunto ----------------------------------

const guerriero3 = make({ classes: [{ classId: "guerriero", level: 3 }] });
const gruppi = classGroups(guerriero3);
assert.equal(gruppi.length, 1);
assert.equal(gruppi[0].source, "Guerriero 3");
assert.equal(gruppi[0].term, "Guerriero");
assert.ok(
  gruppi[0].items.every((i) => (i.level ?? 0) <= 3),
  "un privilegio oltre il livello del personaggio",
);
assert.ok(
  gruppi[0].items.some((i) => i.name === "Second Wind" && i.level === 1),
  "premessa: il Guerriero ha Second Wind al 1°",
);
assert.equal(
  gruppi[0].items.some((i) => i.name === "Extra Attack"),
  false,
  "Extra Attack è del 5°: a livello 3 non c'è",
);

// Salire di livello allunga l'elenco senza toccare la scheda.
const guerriero5 = make({ classes: [{ classId: "guerriero", level: 5 }] });
assert.ok(classGroups(guerriero5)[0].items.some((i) => i.name === "Extra Attack"));

// Multiclasse: due elenchi, ognuno fermo al proprio livello.
const misto = make({
  classes: [
    { classId: "guerriero", level: 2 },
    { classId: "mago", level: 3 },
  ],
});
assert.equal(classGroups(misto).length, 2);
assert.deepEqual(
  classGroups(misto).map((g) => g.source),
  ["Guerriero 2", "Mago 3"],
);

// Classe fuori manuale: nessun dato, nessun gruppo inventato.
const pugilist = make({
  classes: [
    {
      classId: "pugilist",
      level: 3,
      custom: { label: "Pugilist", hitDie: 8, saves: [], caster: "none", spellcastingAbility: null },
    },
  ],
});
assert.deepEqual(classGroups(pugilist), []);

// --- Tratti di specie -----------------------------------------------------

// La scheda salva l'etichetta, non la chiave: la strada inversa deve funzionare.
const dragonide = make({ species: "Dragonide" });
const specie = speciesGroup(dragonide);
assert.ok(specie, "il Dragonide deve avere dei tratti");
assert.ok(specie.items.some((i) => i.name === "Breath Weapon"), "soffio");
assert.ok(specie.items.some((i) => i.name === "Draconic Flight"), "volo");
assert.ok(specie.items.every((i) => i.level === undefined), "i tratti non hanno livello");

// La scurovisione c'è dove deve esserci.
assert.ok(speciesGroup(make({ species: "Nano" }))?.items.some((i) => i.name === "Darkvision"));

assert.equal(speciesGroup(make({})), null, "senza specie nessun gruppo");
assert.equal(speciesGroup(make({ species: "Inventata" })), null, "specie sconosciuta: niente");

// --- Background -----------------------------------------------------------

const accolito = make({ background: "Accolito" });
const b = backgroundGrants(accolito);
assert.ok(b);
assert.deepEqual(b.abilities, ["int", "sag", "car"]);
assert.deepEqual(b.skills, ["intuizione", "religione"]);
assert.ok(b.feat.includes("Magic Initiate"));

assert.equal(fromBackground(accolito, "religione"), true);
assert.equal(fromBackground(accolito, "atletica"), false);
assert.equal(fromBackground(make({}), "religione"), false, "senza background niente arriva da lì");

assert.equal(backgroundGrants(make({ background: "Inventato" })), null);

// --- Punti dell'origine ---------------------------------------------------

// Accolito: solo INT, SAG, CAR.
assert.equal(originBoostsError(accolito, {}), null, "non compilato non è un errore");
assert.equal(originBoostsError(accolito, { int: 2, sag: 1 }), null, "+2 e +1: valido");
assert.equal(originBoostsError(accolito, { int: 1, sag: 1, car: 1 }), null, "+1 a tutte tre: valido");

assert.match(originBoostsError(accolito, { for: 2, int: 1 }) ?? "", /non permette/, "FOR non è dell'Accolito");
assert.match(originBoostsError(accolito, { int: 1 }) ?? "", /3 in tutto/, "un punto solo non basta");
assert.match(originBoostsError(accolito, { int: 2, sag: 2 }) ?? "", /3 in tutto/, "quattro punti sono troppi");
assert.match(
  originBoostsError(accolito, { int: 3 }) ?? "",
  /forme ammesse/,
  "+3 su una sola non è una forma ammessa",
);
assert.match(
  originBoostsError(make({}), { int: 2, sag: 1 }) ?? "",
  /background/,
  "senza background non si sa da dove vengano",
);

// La pulizia scarta ciò che non regge, senza lamentarsi.
assert.deepEqual(cleanOriginBoosts(accolito, { int: 2, sag: 1, for: 2 }), { int: 2, sag: 1 });
assert.deepEqual(cleanOriginBoosts(accolito, { int: 9 }), {}, "un valore fuori scala sparisce");
assert.deepEqual(cleanOriginBoosts(make({}), { int: 2 }), {}, "senza background niente punti");

// --- I punti entrano nei calcoli ------------------------------------------

const base = make({
  background: "Accolito",
  abilities: { for: 10, des: 10, cos: 10, int: 14, sag: 12, car: 10 },
});
const conPunti = { ...base, originBoosts: { int: 2, sag: 1 } };

assert.equal(abilityScore(base, "int"), 14, "senza punti il punteggio è quello base");
assert.equal(abilityScore(conPunti, "int"), 16, "14 + 2 dell'origine");
assert.equal(abilityScore(conPunti, "sag"), 13, "12 + 1");
assert.equal(abilityScore(conPunti, "for"), 10, "le altre non si toccano");

// E i modificatori derivati seguono: 16 dà +3, 14 dava +2.
assert.equal(saveBonus(base, "int").value, 2);
assert.equal(saveBonus(conPunti, "int").value, 3, "il tiro salvezza sente i punti dell'origine");
assert.equal(skillBonus(conPunti, "arcano").value, 3, "e così le abilità");

// Le schede vecchie non hanno il campo: per loro non cambia niente.
assert.equal(abilityScore(make({ abilities: { for: 16, des: 10, cos: 10, int: 10, sag: 10, car: 10 } }), "for"), 16);

console.log("✓ dati di manuale ok");
