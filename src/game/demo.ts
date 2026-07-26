import { emptyCharacter, type Character } from "./character.ts";

/** Personaggio di prova finché non c'è il database. Serve a vedere la scheda con dentro dei numeri veri. */
export const demoCharacter: Character = {
  ...emptyCharacter("demo", "Bruenna Martelforgia"),
  species: "Nano",
  background: "Accolito",
  alignment: "Legale Buono",
  playerName: "Luca",
  xp: 6500,
  classes: [{ classId: "paladino", level: 5, subclass: "Giuramento di Devozione" }],
  abilities: { for: 16, des: 10, cos: 16, int: 8, sag: 12, car: 16 },
  saves: { for: 0, des: 0, cos: 0, int: 0, sag: 1, car: 1 },
  skills: { atletica: 1, intuizione: 1, persuasione: 2, religione: 1 },
  armor: "cottaDiMaglia",
  shield: true,
  hp: { current: 31, temp: 0 },
  hitDiceUsed: { 10: 1 },
  conditions: ["Avvelenato"],
  exhaustion: 0,
  baseSpeed: 9,
  proficiencies: {
    armi: ["Armi semplici", "Armi da guerra"],
    armature: ["Tutte le armature", "Scudi"],
    strumenti: ["Attrezzi da fabbro"],
    lingue: ["Comune", "Nanico"],
  },
  attacks: [
    { id: "a1", name: "Martello da guerra", ability: "for", proficient: true, damage: "1d8+3", damageType: "contundente" },
    { id: "a2", name: "Giavellotto", ability: "for", proficient: true, damage: "1d6+3", damageType: "perforante" },
  ],
  spells: [
    { id: "s1", name: "Punizione Divina", level: 1, prepared: true },
    { id: "s2", name: "Comando", level: 1, prepared: true },
    { id: "s3", name: "Ristorare Inferiore", level: 2, prepared: true },
  ],
  spellSlotsUsed: { 1: 2 },
  currency: { po: 42, pa: 15 },
  inventory: [
    { id: "i1", name: "Cotta di maglia", qty: 1, weight: 55, equipped: true },
    { id: "i2", name: "Scudo", qty: 1, weight: 6, equipped: true },
    { id: "i3", name: "Zaino", qty: 1, weight: 5 },
    { id: "i4", name: "Razioni (giorni)", qty: 10, weight: 2 },
  ],
  features: [
    { id: "f1", name: "Imposizione delle Mani", uses: { max: 25, used: 5, recharge: "lungo" } },
    { id: "f2", name: "Canalizzare Divinità", uses: { max: 2, used: 1, recharge: "breve" } },
  ],
  personality: "Parla poco, e quando lo fa è per chiudere una discussione.",
  ideals: "Il giuramento viene prima della persona.",
  bonds: "Deve la vita alla compagnia mercenaria che l'ha raccolta.",
  flaws: "Non perdona chi rompe la parola data, nemmeno una volta.",
  overrides: {},
};
