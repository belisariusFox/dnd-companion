import {
  ARMORS,
  DEX_CAP_BY_ARMOR_TYPE,
  EXHAUSTION_D20_PENALTY_PER_LEVEL,
  PACT_MAGIC,
  SHIELD_BONUS,
  SKILLS,
  SPELL_SLOTS,
  type Ability,
  type SkillId,
} from "./data.ts";
import { classInfo, type Character, type DerivedKey } from "./character.ts";
import { ARMOR_WEIGHTS, SHIELD_WEIGHT } from "./manual-data.generated.ts";

/**
 * Valore derivato: sempre calcolato, sempre forzabile a mano.
 * `computed` resta visibile anche quando `overridden` è true, così si vede cosa dicono le regole.
 */
export type Derived = {
  value: number;
  computed: number;
  overridden: boolean;
  breakdown: string[];
};

function derive(c: Character, key: DerivedKey, computed: number, breakdown: string[]): Derived {
  const override = c.overrides[key];
  return {
    value: override ?? computed,
    computed,
    overridden: override !== undefined,
    breakdown,
  };
}

const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

export function abilityMod(score: number): number {
  return Math.floor((score - 10) / 2);
}

/**
 * Punteggio di caratteristica come conta al tavolo: base più i punti
 * dell'origine.
 *
 * `c.abilities` tiene il punteggio **base**. Ogni calcolo passa da qui e non
 * legge più `c.abilities` direttamente: era l'unico modo di aggiungere i punti
 * del background senza dimenticarsene in una delle dodici formule che li usano.
 */
export function abilityScore(c: Character, a: Ability): number {
  // Somma quello che c'è scritto, senza chiedersi se quei livelli di ASI
  // esistano davvero: **quale** ASI spetta lo deriva `asiSlots` in manual.ts, e
  // portare quella domanda qui costringerebbe rules.ts a dipendere dai dati del
  // manuale — 23 KB dell'SRD in ogni pagina che calcola un modificatore.
  const asi = (c.asi ?? []).reduce((n, s) => n + (s.boosts?.[a] ?? 0), 0);
  return c.abilities[a] + (c.originBoosts?.[a] ?? 0) + asi;
}

export function totalLevel(c: Character): number {
  return c.classes.reduce((sum, cl) => sum + cl.level, 0);
}

export function proficiencyBonus(c: Character): number {
  return 2 + Math.floor((totalLevel(c) - 1) / 4);
}

/** Penalità ai tiri di d20 dai livelli di esaurimento (2024: -2 per livello). */
export function exhaustionPenalty(c: Character): number {
  return c.exhaustion * EXHAUSTION_D20_PENALTY_PER_LEVEL;
}

/**
 * Quali caratteristiche entrano nella Classe Armatura.
 *
 * `primary` sostituisce la Destrezza: serve a capacità come Iron Chin del
 * Pugilist, che usa la Costituzione sopra un'armatura leggera.
 * `extra` è la seconda caratteristica delle Difese senza Armatura, e vale solo
 * a torso nudo. Le schede vecchie portano ancora `unarmoredDefense`: si legge
 * quella finché non vengono risalvate.
 */
export function acAbilities(c: Character): {
  primary: Ability;
  extra: Ability | null;
  extraNoShield: boolean;
} {
  if (c.acAbility || c.acExtraAbility !== undefined) {
    return {
      primary: c.acAbility ?? "des",
      extra: c.acExtraAbility ?? null,
      extraNoShield: c.acExtraNoShield ?? false,
    };
  }
  if (c.unarmoredDefense === "barbaro") return { primary: "des", extra: "cos", extraNoShield: false };
  if (c.unarmoredDefense === "monaco") return { primary: "des", extra: "sag", extraNoShield: true };
  return { primary: "des", extra: null, extraNoShield: false };
}

export function armorClass(c: Character): Derived {
  const { primary, extra, extraNoShield } = acAbilities(c);
  const primaryMod = abilityMod(abilityScore(c, primary));
  const nome = primary.toUpperCase();
  const parts: string[] = [];
  let base: number;

  const armor = c.armor ? ARMORS[c.armor] : null;

  if (armor) {
    // Il limite dell'armatura vale sulla caratteristica che sta usando, qualunque sia.
    const cap = DEX_CAP_BY_ARMOR_TYPE[armor.type];
    const applied = cap === null ? primaryMod : Math.min(primaryMod, cap);
    base = armor.base + applied;
    parts.push(`${armor.base} ${armor.label}`);
    if (applied !== 0) parts.push(`${sign(applied)} ${nome}`);
    // L'armatura pesante non limita la caratteristica: la esclude. «Limitata a
    // +0» è vero ma si legge male proprio nella riga che deve spiegare la CA.
    if (cap === 0) parts.push(`(${nome} non si applica)`);
    else if (cap !== null && primaryMod > cap) parts.push(`(${nome} limitata a +${cap})`);
  } else {
    base = 10 + primaryMod;
    parts.push("10 base", `${sign(primaryMod)} ${nome}`);

    // La Difesa senza Armatura del Monaco decade con lo scudo, quella del Barbaro no.
    if (extra && !(extraNoShield && c.shield)) {
      const extraMod = abilityMod(abilityScore(c, extra));
      base += extraMod;
      parts.push(`${sign(extraMod)} ${extra.toUpperCase()}`);
    }
  }

  if (c.shield) {
    base += SHIELD_BONUS;
    parts.push(`+${SHIELD_BONUS} scudo`);
  }
  if (c.acBonus) {
    base += c.acBonus;
    parts.push(`${sign(c.acBonus)} bonus`);
  }

  return derive(c, "ca", base, parts);
}

export function initiative(c: Character): Derived {
  const dex = abilityMod(abilityScore(c, "des"));
  const pen = exhaustionPenalty(c);
  const parts = [`${sign(dex)} DES`];
  if (pen) parts.push(`−${pen} esaurimento`);
  return derive(c, "iniziativa", dex - pen, parts);
}

export function saveBonus(c: Character, ability: Ability): Derived {
  const mod = abilityMod(abilityScore(c, ability));
  const prof = c.saves[ability] ?? 0;
  const pb = proficiencyBonus(c) * prof;
  const pen = exhaustionPenalty(c);
  const parts = [`${sign(mod)} ${ability.toUpperCase()}`];
  if (pb) parts.push(`+${pb} competenza`);
  if (pen) parts.push(`−${pen} esaurimento`);
  return derive(c, `ts.${ability}`, mod + pb - pen, parts);
}

export function skillBonus(c: Character, skill: SkillId): Derived {
  const ability = SKILLS[skill].ability;
  const mod = abilityMod(abilityScore(c, ability));
  const prof = c.skills[skill] ?? 0;
  const pb = proficiencyBonus(c) * prof;
  const pen = exhaustionPenalty(c);
  const parts = [`${sign(mod)} ${ability.toUpperCase()}`];
  if (prof === 1) parts.push(`+${pb} competenza`);
  if (prof === 2) parts.push(`+${pb} maestria`);
  if (pen) parts.push(`−${pen} esaurimento`);
  return derive(c, `skill.${skill}`, mod + pb - pen, parts);
}

export function passivePerception(c: Character): Derived {
  const perception = skillBonus(c, "percezione");
  return derive(c, "percezionePassiva", 10 + perception.value, [
    "10 base",
    `${sign(perception.value)} Percezione`,
  ]);
}

/** Classe che determina l'attributo da incantatore: la prima con progressione magica. */
function castingClass(c: Character) {
  return c.classes.find((cl) => classInfo(cl).spellcastingAbility !== null) ?? null;
}

export function spellcastingAbility(c: Character): Ability | null {
  const cl = castingClass(c);
  return cl ? classInfo(cl).spellcastingAbility : null;
}

export function spellSaveDC(c: Character): Derived {
  const ability = spellcastingAbility(c);
  if (!ability) return derive(c, "cdIncantesimi", 0, ["nessun incantatore"]);
  const mod = abilityMod(abilityScore(c, ability));
  const pb = proficiencyBonus(c);
  return derive(c, "cdIncantesimi", 8 + pb + mod, [
    "8 base",
    `+${pb} competenza`,
    `${sign(mod)} ${ability.toUpperCase()}`,
  ]);
}

export function spellAttackBonus(c: Character): Derived {
  const ability = spellcastingAbility(c);
  if (!ability) return derive(c, "attaccoIncantesimi", 0, ["nessun incantatore"]);
  const mod = abilityMod(abilityScore(c, ability));
  const pb = proficiencyBonus(c);
  return derive(c, "attaccoIncantesimi", pb + mod, [
    `+${pb} competenza`,
    `${sign(mod)} ${ability.toUpperCase()}`,
  ]);
}

/**
 * PF massimi: 1° livello dado pieno, livelli successivi valore fisso (dado/2 + 1).
 * Il modificatore di Costituzione si applica a ogni livello, anche nel multiclasse.
 */
export function maxHp(c: Character): Derived {
  const con = abilityMod(abilityScore(c, "cos"));
  const level = totalLevel(c);
  if (level === 0) return derive(c, "pfMax", 0, []);

  let total = 0;
  const parts: string[] = [];
  let firstClassDone = false;

  for (const cl of c.classes) {
    const die = classInfo(cl).hitDie;
    const perLevel = die / 2 + 1;
    if (!firstClassDone) {
      total += die + perLevel * (cl.level - 1);
      parts.push(`${die} (1° liv. ${classInfo(cl).label})`);
      if (cl.level > 1) parts.push(`+${perLevel * (cl.level - 1)} (${cl.level - 1}× ${perLevel})`);
      firstClassDone = true;
    } else {
      total += perLevel * cl.level;
      parts.push(`+${perLevel * cl.level} (${classInfo(cl).label} ${cl.level}× ${perLevel})`);
    }
  }

  total += con * level;
  parts.push(`${sign(con * level)} COS × ${level} liv.`);

  const rolled = c.hp.rolledMax;
  if (rolled !== undefined) {
    return derive(c, "pfMax", rolled + con * level, [`${rolled} tirati`, `${sign(con * level)} COS × ${level} liv.`]);
  }
  return derive(c, "pfMax", total, parts);
}

/** Dadi Vita disponibili, raggruppati per taglia. */
export function hitDice(c: Character): { die: number; total: number; used: number }[] {
  const byDie = new Map<number, number>();
  for (const cl of c.classes) {
    const die = classInfo(cl).hitDie;
    byDie.set(die, (byDie.get(die) ?? 0) + cl.level);
  }
  return [...byDie.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([die, total]) => ({ die, total, used: c.hitDiceUsed[die] ?? 0 }));
}

/**
 * Livello da incantatore per gli slot (PHB 2024, tabella Multiclasse):
 * livelli pieni interi, mezzi lanciatori arrotondati per ECCESSO, terzi per difetto.
 */
export function casterLevel(c: Character): number {
  let full = 0;
  let half = 0;
  let third = 0;

  for (const cl of c.classes) {
    const kind = cl.casterOverride ?? classInfo(cl).caster;
    if (kind === "full") full += cl.level;
    else if (kind === "half") half += cl.level;
    else if (kind === "third") third += cl.level;
  }

  return full + Math.ceil(half / 2) + Math.floor(third / 3);
}

/** Slot massimi per livello di incantesimo (indice 0 = 1° livello). */
export function spellSlots(c: Character): number[] {
  const lvl = casterLevel(c);
  if (lvl < 1) return new Array(9).fill(0);
  return [...SPELL_SLOTS[Math.min(lvl, 20) - 1]];
}

/** Magia del Patto, separata dagli slot normali. */
export function pactMagic(c: Character): { slots: number; level: number } | null {
  // Non `classId === "warlock"`: la progressione «patto» si può scegliere anche
  // per una classe fuori manuale, e cercare il nome la lascerebbe senza slot.
  const livelli = c.classes
    .filter((cl) => classInfo(cl).caster === "pact")
    .reduce((sum, cl) => sum + cl.level, 0);

  if (livelli === 0) return null;
  const [slots, level] = PACT_MAGIC[Math.min(livelli, 20) - 1];
  return { slots, level };
}

/** Capacità di carico in libbre: Forza × 15. */
export function carryCapacity(c: Character): Derived {
  const str = abilityScore(c, "for");
  return derive(c, "capacitaCarico", str * 15, [`${str} FOR × 15`]);
}

/**
 * Armatura e scudo come voci d'equipaggiamento.
 *
 * Stanno in campi propri, non nell'inventario, perché entrano nella CA — ma sono
 * roba che si porta addosso: pesano, e in un elenco dell'equipaggiamento uno se
 * le aspetta. I pesi vengono dalla tabella del manuale.
 */
export function wornGear(c: Character): { name: string; weight: number }[] {
  const out: { name: string; weight: number }[] = [];

  const armor = c.armor ? ARMORS[c.armor] : null;
  if (armor && c.armor) out.push({ name: armor.label, weight: ARMOR_WEIGHTS[c.armor] ?? 0 });
  if (c.shield) out.push({ name: "Scudo", weight: SHIELD_WEIGHT });

  return out;
}

/** Peso trasportato: inventario **più** l'armatura indossata, che pesa come il resto. */
export function carriedWeight(c: Character): number {
  const zaino = c.inventory.reduce((sum, it) => sum + (it.weight ?? 0) * it.qty, 0);
  return zaino + wornGear(c).reduce((sum, g) => sum + g.weight, 0);
}

/** Bonus di attacco per un'arma o attacco naturale. */
export function attackBonus(c: Character, attack: Character["attacks"][number]): number {
  const mod = abilityMod(abilityScore(c, attack.ability));
  const pb = attack.proficient ? proficiencyBonus(c) : 0;
  return mod + pb + (attack.bonus ?? 0) - exhaustionPenalty(c);
}

/**
 * CD del tiro salvezza su Costituzione per non perdere la concentrazione:
 * 10, oppure metà dei danni subiti se è di più. È il conto che al tavolo si
 * sbaglia sempre, perché con un colpo da 9 la metà arrotondata resta sotto 10.
 */
export function concentrationDC(damage: number): number {
  return Math.max(10, Math.floor(Math.max(0, damage) / 2));
}

/** Riposo lungo: PF pieni, metà dei Dadi Vita recuperati, slot pieni, esaurimento −1. */
export function longRest(c: Character): Character {
  const dice = hitDice(c);
  const recovered: Record<number, number> = {};
  for (const d of dice) {
    recovered[d.die] = Math.max(0, d.used - Math.max(1, Math.floor(d.total / 2)));
  }
  return {
    ...c,
    hp: { ...c.hp, current: maxHp(c).value, temp: 0 },
    hitDiceUsed: recovered,
    spellSlotsUsed: {},
    pactSlotsUsed: 0,
    deathSaves: { successes: 0, failures: 0 },
    // Otto ore di sonno chiudono qualsiasi concentrazione. Il riposo breve no:
    // esistono incantesimi da concentrazione che durano più di un'ora.
    concentratingOn: null,
    exhaustion: Math.max(0, c.exhaustion - 1),
    features: c.features.map((f) =>
      f.uses && f.uses.recharge !== "nessuno" ? { ...f, uses: { ...f.uses, used: 0 } } : f,
    ),
  };
}

/** Riposo breve: slot del patto e capacità "a riposo breve" tornano; i PF no (servono i Dadi Vita). */
export function shortRest(c: Character): Character {
  return {
    ...c,
    pactSlotsUsed: 0,
    features: c.features.map((f) =>
      f.uses && f.uses.recharge === "breve" ? { ...f, uses: { ...f.uses, used: 0 } } : f,
    ),
  };
}
