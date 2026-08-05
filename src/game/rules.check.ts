/**
 * Controllo delle regole. Nessun framework: `pnpm check`.
 * Se un calcolo si rompe, questo file fallisce con la riga esatta.
 */
import assert from "node:assert/strict";
import { classInfo, emptyCharacter, groupFeatures, type Character, type Feature } from "./character.ts";
import {
  abilityMod,
  abilityScore,
  armorClass,
  carriedWeight,
  carryCapacity,
  casterLevel,
  concentrationDC,
  hitDice,
  initiative,
  longRest,
  maxHp,
  pactMagic,
  passivePerception,
  proficiencyBonus,
  saveBonus,
  shortRest,
  skillBonus,
  spellAttackBonus,
  spellSaveDC,
  spellSlots,
  spellcastingAbility,
  wornGear,
} from "./rules.ts";

function make(patch: Partial<Character>): Character {
  return { ...emptyCharacter("test"), ...patch };
}

// Modificatori
assert.equal(abilityMod(1), -5);
assert.equal(abilityMod(8), -1);
assert.equal(abilityMod(10), 0);
assert.equal(abilityMod(15), 2);
assert.equal(abilityMod(20), 5);

// Bonus di competenza
const atLevel = (n: number) => proficiencyBonus(make({ classes: [{ classId: "guerriero", level: n }] }));
assert.equal(atLevel(1), 2);
assert.equal(atLevel(4), 2);
assert.equal(atLevel(5), 3);
assert.equal(atLevel(17), 6);
assert.equal(atLevel(20), 6);

// CA: armatura media limita la Destrezza a +2
const paladino = make({
  classes: [{ classId: "paladino", level: 5 }],
  abilities: { for: 16, des: 18, cos: 14, int: 10, sag: 12, car: 16 },
  armor: "mezzaArmatura",
});
assert.equal(armorClass(paladino).value, 17, "15 base + 2 (DES limitata)");
assert.equal(armorClass({ ...paladino, shield: true }).value, 19);

// CA: armatura pesante ignora del tutto la Destrezza
assert.equal(armorClass({ ...paladino, armor: "armaturaCompleta" }).value, 18);
// E lo dice in modo leggibile: la pesante non «limita» la Destrezza, la esclude.
assert.match(
  armorClass({ ...paladino, armor: "armaturaCompleta" }).breakdown.join(" "),
  /DES non si applica/,
);
assert.match(
  armorClass(paladino).breakdown.join(" "),
  /DES limitata a \+2/,
  "la media invece la limita davvero",
);

// CA: Difesa senza Armatura del Barbaro
const barbaro = make({
  classes: [{ classId: "barbaro", level: 3 }],
  abilities: { for: 16, des: 16, cos: 16, int: 8, sag: 12, car: 10 },
  unarmoredDefense: "barbaro",
});
assert.equal(armorClass(barbaro).value, 16, "10 + 3 DES + 3 COS");

// CA: il Monaco perde la Difesa senza Armatura se impugna uno scudo
const monaco = make({
  classes: [{ classId: "monaco", level: 3 }],
  abilities: { for: 12, des: 16, cos: 12, int: 10, sag: 16, car: 10 },
  unarmoredDefense: "monaco",
});
assert.equal(armorClass(monaco).value, 16, "10 + 3 DES + 3 SAG");
assert.equal(armorClass({ ...monaco, shield: true }).value, 15, "10 + 3 DES + 2 scudo");

// CA: caratteristica scelta dal giocatore al posto della Destrezza (Iron Chin
// del Pugilist: armatura leggera più Costituzione).
const pugilistCa = make({
  classes: [{ classId: "fuori-manuale", level: 1, custom: { label: "Pugilist", hitDie: 8, saves: [], caster: "none", spellcastingAbility: null } }],
  abilities: { for: 17, des: 13, cos: 15, int: 8, sag: 12, car: 10 },
  armor: "cuoio",
  acAbility: "cos",
});
assert.equal(armorClass(pugilistCa).value, 13, "Cuoio 11 + 2 COS, la Destrezza non entra");
assert.ok(armorClass(pugilistCa).breakdown.join(" ").includes("COS"), "la derivazione nomina la caratteristica usata");

// Il limite dell'armatura vale sulla caratteristica scelta, non solo sulla Destrezza.
assert.equal(
  armorClass({ ...pugilistCa, armor: "mezzaArmatura", abilities: { ...pugilistCa.abilities, cos: 20 } }).value,
  17,
  "media: 15 + 2, COS +5 limitata a +2",
);

// Difesa senza Armatura nella forma nuova: il Monaco la perde con lo scudo, il Barbaro no.
const nuovoMonaco = make({
  abilities: { for: 12, des: 16, cos: 12, int: 10, sag: 16, car: 10 },
  acExtraAbility: "sag",
  acExtraNoShield: true,
});
assert.equal(armorClass(nuovoMonaco).value, 16, "10 + 3 DES + 3 SAG");
assert.equal(armorClass({ ...nuovoMonaco, shield: true }).value, 15, "con scudo: 10 + 3 DES + 2");

const nuovoBarbaro = make({
  abilities: { for: 16, des: 16, cos: 16, int: 8, sag: 12, car: 10 },
  acExtraAbility: "cos",
  acExtraNoShield: false,
});
assert.equal(armorClass({ ...nuovoBarbaro, shield: true }).value, 18, "il Barbaro tiene la COS con lo scudo");

// Override manuale: vince sul calcolo, ma il calcolo resta leggibile
const forzato = armorClass({ ...paladino, overrides: { ca: 21 } });
assert.equal(forzato.value, 21);
assert.equal(forzato.computed, 17);
assert.equal(forzato.overridden, true);

// PF massimi, classe singola: d10 pieno + 4 livelli da 6 + COS×5
const guerriero5 = make({
  classes: [{ classId: "guerriero", level: 5 }],
  abilities: { for: 16, des: 12, cos: 14, int: 10, sag: 10, car: 10 },
});
assert.equal(maxHp(guerriero5).value, 44);

// PF massimi, multiclasse: solo la prima classe prende il dado pieno
const multi = make({
  classes: [
    { classId: "guerriero", level: 3 },
    { classId: "mago", level: 2 },
  ],
  abilities: { for: 14, des: 14, cos: 12, int: 16, sag: 10, car: 10 },
});
assert.equal(maxHp(multi).value, 35, "10 + 12 guerriero, 8 mago, +5 COS");

// --- Classi fuori manuale: i calcoli le trattano come le ufficiali ---------

// Pugilist (terze parti): d8, tiri salvezza Forza e Costituzione, nessuna magia.
const pugilistClass = {
  label: "Pugilist",
  hitDie: 8,
  saves: ["for", "cos"] as const,
  caster: "none" as const,
  spellcastingAbility: null,
};

const pugilist = make({
  classes: [{ classId: "fuori-manuale", level: 3, custom: pugilistClass }],
  abilities: { for: 17, des: 13, cos: 15, int: 8, sag: 12, car: 10 },
  saves: { for: 1, des: 0, cos: 1, int: 0, sag: 0, car: 0 },
});

assert.equal(classInfo(pugilist.classes[0]).label, "Pugilist");
assert.equal(maxHp(pugilist).value, 8 + 5 + 5 + 2 * 3, "d8 pieno + 2 livelli da 5 + COS×3");
assert.deepEqual(hitDice(pugilist), [{ die: 8, total: 3, used: 0 }]);
assert.equal(saveBonus(pugilist, "for").value, 3 + 2, "+3 FOR +2 competenza");
assert.deepEqual(spellSlots(pugilist), new Array(9).fill(0), "nessuno slot");
assert.equal(spellSaveDC(pugilist).value, 0, "niente magia, niente CD");

// Multiclasse fra ufficiale e fuori manuale: il dado pieno va alla prima classe.
const misto = make({
  classes: [
    { classId: "fuori-manuale", level: 2, custom: pugilistClass },
    { classId: "mago", level: 3 },
  ],
  abilities: { for: 14, des: 12, cos: 12, int: 16, sag: 10, car: 10 },
});
assert.equal(maxHp(misto).value, 8 + 5 + 12 + 5, "8+5 Pugilist, 3×4 Mago, +1 COS × 5 livelli");
assert.equal(casterLevel(misto), 3, "solo i livelli da Mago contano per gli slot");
assert.equal(spellcastingAbility(misto), "int");

// Una classe sconosciuta senza dati propri non fa esplodere i calcoli.
const rotta = make({ classes: [{ classId: "sparita", level: 4 }] });
assert.equal(classInfo(rotta.classes[0]).label, "Classe sconosciuta");
assert.equal(maxHp(rotta).value, 8 + 5 * 3, "ricade sul d8 invece di lanciare un errore");

// Livello da incantatore: mezzi per eccesso, terzi per difetto (PHB 2024)
const casterOf = (classes: Character["classes"]) => casterLevel(make({ classes }));
assert.equal(casterOf([{ classId: "paladino", level: 1 }]), 1);
assert.equal(casterOf([{ classId: "paladino", level: 5 }]), 3);
assert.equal(casterOf([{ classId: "ranger", level: 3 }]), 2);
assert.equal(casterOf([{ classId: "mago", level: 5 }]), 5);
assert.equal(
  casterOf([{ classId: "guerriero", level: 6, casterOverride: "third" }]),
  2,
  "Cavaliere Mistico 6 → 2",
);
assert.equal(
  casterOf([
    { classId: "mago", level: 3 },
    { classId: "paladino", level: 4 },
  ]),
  5,
  "3 pieni + ceil(4/2)",
);

// Slot: Paladino 5 usa la riga 3 della tabella
assert.deepEqual(spellSlots(make({ classes: [{ classId: "paladino", level: 5 }] })).slice(0, 3), [4, 2, 0]);

// Artificiere: la tabella del wiki (UA 17.12.2024), copiata riga per riga.
//
// Non è zelo. L'Artificiere è l'unico mezzo lanciatore con slot già al livello 1,
// e lo ottiene di riflesso dall'arrotondamento per eccesso invece che da una
// regola scritta apposta: se un giorno qualcuno «correggesse» `casterLevel` in
// `Math.floor`, Paladino e Ranger continuerebbero a sembrare giusti e solo
// l'Artificiere si svuoterebbe. Venti righe di dati costano meno di quel giro.
const SLOT_ARTIFICIERE: readonly (readonly number[])[] = [
  [2, 0, 0, 0, 0], // 1
  [2, 0, 0, 0, 0], // 2
  [3, 0, 0, 0, 0], // 3
  [3, 0, 0, 0, 0], // 4
  [4, 2, 0, 0, 0], // 5
  [4, 2, 0, 0, 0], // 6
  [4, 3, 0, 0, 0], // 7
  [4, 3, 0, 0, 0], // 8
  [4, 3, 2, 0, 0], // 9
  [4, 3, 2, 0, 0], // 10
  [4, 3, 3, 0, 0], // 11
  [4, 3, 3, 0, 0], // 12
  [4, 3, 3, 1, 0], // 13
  [4, 3, 3, 1, 0], // 14
  [4, 3, 3, 2, 0], // 15
  [4, 3, 3, 2, 0], // 16
  [4, 3, 3, 3, 1], // 17
  [4, 3, 3, 3, 1], // 18
  [4, 3, 3, 3, 2], // 19
  [4, 3, 3, 3, 2], // 20
];
for (const [i, attesi] of SLOT_ARTIFICIERE.entries()) {
  assert.deepEqual(
    spellSlots(make({ classes: [{ classId: "artificiere", level: i + 1 }] })).slice(0, 5),
    attesi,
    `Artificiere ${i + 1}`,
  );
}
assert.equal(maxHp(make({ classes: [{ classId: "artificiere", level: 5 }] })).value, 8 + 4 * 5, "d8");
assert.deepEqual(classInfo({ classId: "artificiere", level: 1 }).saves, ["cos", "int"]);
assert.deepEqual(spellSlots(make({ classes: [{ classId: "barbaro", level: 5 }] })), new Array(9).fill(0));

// Magia del Patto, separata dagli slot
const warlock = make({ classes: [{ classId: "warlock", level: 7 }] });
assert.deepEqual(pactMagic(warlock), { slots: 2, level: 4 });
assert.equal(pactMagic(guerriero5), null);

// La progressione «patto» vale anche per una classe fuori manuale: il form la
// offre, quindi cercare il nome "warlock" la lascerebbe senza slot.
const pattoHomebrew = make({
  classes: [
    {
      classId: "fuori-manuale",
      level: 3,
      custom: {
        label: "Occultista di casa",
        hitDie: 8,
        saves: ["sag", "car"],
        caster: "pact",
        spellcastingAbility: "car",
      },
    },
  ],
});
assert.deepEqual(pactMagic(pattoHomebrew), { slots: 2, level: 2 }, "livello 3: 2 slot di 2°");

// CD e attacco con incantesimi
const mago5 = make({
  classes: [{ classId: "mago", level: 5 }],
  abilities: { for: 8, des: 14, cos: 12, int: 18, sag: 12, car: 10 },
});
assert.equal(spellSaveDC(mago5).value, 15, "8 + 3 competenza + 4 INT");
assert.equal(spellAttackBonus(mago5).value, 7);

// Abilità: competenza e maestria
const ladro = make({
  classes: [{ classId: "ladro", level: 5 }],
  abilities: { for: 10, des: 18, cos: 12, int: 14, sag: 12, car: 14 },
  skills: { furtivita: 2, acrobazia: 1, storia: 0 },
});
assert.equal(skillBonus(ladro, "furtivita").value, 10, "+4 DES + 6 maestria");
assert.equal(skillBonus(ladro, "acrobazia").value, 7, "+4 DES + 3 competenza");
assert.equal(skillBonus(ladro, "storia").value, 2, "solo +2 INT");

// Tiri salvezza competenti
assert.equal(saveBonus(ladro, "des").value, 0 + 4, "il Ladro parte senza competenza in questo mock");
const ladroTS = { ...ladro, saves: { ...ladro.saves, des: 1 as const } };
assert.equal(saveBonus(ladroTS, "des").value, 7);

// Percezione passiva
const percettivo = make({
  abilities: { for: 10, des: 10, cos: 10, int: 10, sag: 16, car: 10 },
  skills: { percezione: 1 },
  classes: [{ classId: "chierico", level: 5 }],
});
assert.equal(passivePerception(percettivo).value, 16, "10 + 3 SAG + 3 competenza");

// Esaurimento: −2 ai tiri di d20 per livello (2024)
const stanco = { ...percettivo, exhaustion: 2 };
assert.equal(skillBonus(stanco, "percezione").value, 6 - 4);
assert.equal(saveBonus(stanco, "sag").value, 3 - 4);
assert.equal(initiative(stanco).value, -4);

// Capacità di carico
assert.equal(carryCapacity(make({ abilities: { for: 15, des: 10, cos: 10, int: 10, sag: 10, car: 10 } })).value, 225);

// --- L'armatura indossata è equipaggiamento e pesa ------------------------

assert.deepEqual(wornGear(make({})), [], "senza armatura né scudo non si porta niente addosso");

const inArmatura = make({ armor: "cottaDiMaglia", shield: true });
assert.deepEqual(
  wornGear(inArmatura).map((g) => [g.name, g.weight]),
  [["Cotta di Maglia", 55], ["Scudo", 6]],
  "pesi dalla tabella del manuale",
);

// Il peso trasportato li conta: prima l'armatura non pesava niente, e una Cotta
// di Maglia da 55 libbre è la metà del carico di un personaggio medio.
assert.equal(carriedWeight(make({})), 0);
assert.equal(carriedWeight(inArmatura), 61, "55 armatura + 6 scudo");
assert.equal(
  carriedWeight({ ...inArmatura, inventory: [{ id: "x", name: "Corda", qty: 2, weight: 10 }] }),
  81,
  "61 addosso + 20 nello zaino",
);

// Solo scudo, senza armatura.
assert.deepEqual(wornGear(make({ shield: true })).map((g) => g.name), ["Scudo"]);

// Riposo lungo: PF pieni, metà dei Dadi Vita, slot ripristinati, esaurimento −1
const provato: Character = {
  ...guerriero5,
  hp: { current: 3, temp: 5 },
  hitDiceUsed: { 10: 5 },
  spellSlotsUsed: { 1: 2 },
  exhaustion: 2,
};
const riposato = longRest(provato);
assert.equal(riposato.hp.current, 44);
assert.equal(riposato.hp.temp, 0);
assert.equal(riposato.hitDiceUsed[10], 3, "5 usati − 2 recuperati (metà di 5)");
assert.deepEqual(riposato.spellSlotsUsed, {});
assert.equal(riposato.exhaustion, 1);

// --- Riposo breve: la regola che distingue il Warlock ---------------------

const warlockStanco = make({
  classes: [{ classId: "warlock", level: 7 }],
  abilities: { for: 8, des: 14, cos: 14, int: 10, sag: 12, car: 18 },
  hp: { current: 12, temp: 0 },
  spellSlotsUsed: { 1: 2 },
  pactSlotsUsed: 2,
  hitDiceUsed: { 8: 3 },
  features: [
    { id: "b", name: "Da riposo breve", uses: { max: 2, used: 2, recharge: "breve" } },
    { id: "l", name: "Da riposo lungo", uses: { max: 1, used: 1, recharge: "lungo" } },
    { id: "n", name: "Una volta sola", uses: { max: 1, used: 1, recharge: "nessuno" } },
  ],
});

const breve = shortRest(warlockStanco);
assert.equal(breve.pactSlotsUsed, 0, "gli slot del patto tornano col riposo breve");
assert.equal(breve.features[0].uses?.used, 0, "capacità da riposo breve recuperate");
assert.equal(breve.features[1].uses?.used, 1, "quelle da riposo lungo restano spese");
assert.equal(breve.features[2].uses?.used, 1, "quelle senza recupero non tornano mai");

// Il riposo breve non regala niente d'altro: i PF si recuperano spendendo Dadi
// Vita, uno alla volta, e gli slot normali aspettano il riposo lungo.
assert.equal(breve.hp.current, 12, "i PF non salgono da soli");
assert.deepEqual(breve.spellSlotsUsed, { 1: 2 }, "gli slot normali non tornano");
assert.deepEqual(breve.hitDiceUsed, { 8: 3 }, "i Dadi Vita non tornano");

// Il riposo lungo invece rimette a posto anche il patto e le capacità da lungo.
const lungo = longRest(warlockStanco);
assert.equal(lungo.pactSlotsUsed, 0);
assert.equal(lungo.features[1].uses?.used, 0);
assert.equal(lungo.features[2].uses?.used, 1, "«nessuno» non torna nemmeno col lungo");

// --- Concentrazione -------------------------------------------------------

// La metà arrotondata per difetto sotto i 20 danni resta sotto 10: è il caso in
// cui al tavolo si sbaglia, perché si dimentica il minimo.
assert.equal(concentrationDC(0), 10);
assert.equal(concentrationDC(9), 10, "metà di 9 è 4: vince il minimo");
assert.equal(concentrationDC(20), 10, "esattamente 10, non 11");
assert.equal(concentrationDC(21), 10, "metà di 21 arrotonda per difetto");
assert.equal(concentrationDC(22), 11);
assert.equal(concentrationDC(45), 22);

// Otto ore di sonno chiudono la concentrazione; un'ora di riposo breve no.
const concentrato = { ...warlockStanco, concentratingOn: "Vincolo Arcano" };
assert.equal(longRest(concentrato).concentratingOn, null);
assert.equal(shortRest(concentrato).concentratingOn, "Vincolo Arcano");

// --- Privilegi raggruppati per provenienza --------------------------------

const priv = (name: string, source?: string): Feature => ({ id: name, name, ...(source ? { source } : {}) });

const gruppi = groupFeatures([
  priv("Maestria nelle Armi"),
  priv("Ira", "Classe"),
  priv("Soffio del Drago", "Specie"),
  priv("Robusto", "Talento"),
  priv("Occhio Attento", "Background"),
  priv("Cintura dei Giganti", "Oggetto"),
  priv("Zampata", "Manuale della casa"),
  priv("Furia Berserker", "Sottoclasse"),
  priv("Difesa senza Armatura", "Classe"),
]);

// Le origini standard vengono nell'ordine del manuale, non alfabetico.
assert.deepEqual(
  gruppi.map((g) => g.source),
  ["Classe", "Sottoclasse", "Specie", "Background", "Talento", "Oggetto", "Manuale della casa", "Altro"],
);

// Le voci della stessa origine restano insieme e nell'ordine della scheda.
assert.deepEqual(
  gruppi[0].features.map((f) => f.name),
  ["Ira", "Difesa senza Armatura"],
);
assert.deepEqual(gruppi[7].features.map((f) => f.name), ["Maestria nelle Armi"], "senza origine va in coda");

// Un'origine scritta con spazi intorno è la stessa origine, non un gruppo nuovo.
assert.equal(groupFeatures([priv("A", "Classe"), priv("B", " Classe ")]).length, 1);

// Nessun privilegio: nessun gruppo, non un gruppo vuoto.
assert.deepEqual(groupFeatures([]), []);

// Ogni privilegio finisce in un gruppo e in uno solo.
const molti = Array.from({ length: 12 }, (_, i) => priv(`P${i}`, i % 3 === 0 ? "Talento" : undefined));
assert.equal(
  groupFeatures(molti).reduce((n, g) => n + g.features.length, 0),
  12,
  "nessuna voce persa nel raggruppamento",
);

// --- I punti dell'ASI entrano nei punteggi --------------------------------

const conPuntiAsi = make({
  classes: [{ classId: "mago", level: 8 }],
  abilities: { for: 10, des: 12, cos: 12, int: 15, sag: 10, car: 10 },
  originBoosts: { int: 2, sag: 1 },
  asi: [
    { classId: "mago", level: 4, boosts: { int: 2 } },
    { classId: "mago", level: 8, boosts: { des: 1, cos: 1 } },
  ],
});
assert.equal(abilityScore(conPuntiAsi, "int"), 19, "15 base + 2 origine + 2 ASI");
assert.equal(abilityScore(conPuntiAsi, "des"), 13, "12 + 1 dal secondo ASI");
assert.equal(abilityScore(conPuntiAsi, "for"), 10, "chi non riceve punti non si muove");
// I derivati seguono: 19 dà +4, dove 15 dava +2.
assert.equal(saveBonus(conPuntiAsi, "int").value, 4, "senza competenza è il solo modificatore");
assert.equal(
  saveBonus({ ...conPuntiAsi, saves: { ...conPuntiAsi.saves, int: 1 } }, "int").value,
  4 + 3,
  "con la competenza, +4 INT e +3 di bonus",
);

// Un ASI col talento invece dei punti non tocca i punteggi.
assert.equal(
  abilityScore({ ...conPuntiAsi, asi: [{ classId: "mago", level: 4, feat: "Grappler" }] }, "int"),
  17,
  "15 + 2 origine: il talento non dà punti",
);

// Somma quello che c'è scritto, anche se quel livello non spetta: quale ASI
// spetti lo decide `asiSlots` in manual.ts, e portarlo qui legherebbe rules.ts
// ai 23 KB dell'SRD.
assert.equal(
  abilityScore(make({ classes: [{ classId: "mago", level: 2 }], asi: [{ classId: "mago", level: 4, boosts: { int: 2 } }] }), "int"),
  12,
  "10 base + 2: rules.ts non giudica, somma",
);

console.log("✓ regole ok");
