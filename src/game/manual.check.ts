/** Controllo dei dati di manuale: `pnpm check`. */
import assert from "node:assert/strict";
import { emptyCharacter, type Character } from "./character.ts";
import { BACKGROUNDS, CLASSES, SKILLS, SPECIES } from "./data.ts";
import { BACKGROUND_GRANTS, CLASS_FEATURES, SPECIES_TRAITS } from "./manual-data.generated.ts";
import { backgroundGrants, classGroups, fromBackground, speciesGroup } from "./manual.ts";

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

console.log("✓ dati di manuale ok");
