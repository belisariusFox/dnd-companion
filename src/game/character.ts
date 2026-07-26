import type { Ability, ArmorId, ClassId, CurrencyId, SkillId } from "./data.ts";

/** Livello di competenza in una prova: nessuna, competente, esperto (raddoppia il BC). */
export type Proficiency = 0 | 1 | 2;

export type ClassLevel = {
  classId: ClassId;
  level: number;
  subclass?: string;
  /** Sovrascrive la progressione da lanciatore della classe (es. Cavaliere Mistico → "third"). */
  casterOverride?: "third" | null;
};

export type InventoryItem = {
  id: string;
  name: string;
  qty: number;
  /** Peso unitario in libbre. */
  weight?: number;
  equipped?: boolean;
  notes?: string;
};

export type Attack = {
  id: string;
  name: string;
  ability: Ability;
  proficient: boolean;
  /** Bonus magico o situazionale, sommato ad attacco e danni. */
  bonus?: number;
  damage?: string;
  damageType?: string;
  notes?: string;
};

export type Spell = {
  id: string;
  name: string;
  level: number;
  prepared?: boolean;
  concentration?: boolean;
  ritual?: boolean;
  notes?: string;
};

/** Quando tornano gli usi di una capacità. */
export type Recharge = "breve" | "lungo" | "nessuno";

export type Feature = {
  id: string;
  name: string;
  source?: string;
  /** Usi limitati: consumo e recupero. */
  uses?: { max: number; used: number; recharge: Recharge };
  notes?: string;
};

/**
 * Chiavi dei valori derivati che si possono forzare a mano.
 * Il valore calcolato resta visibile accanto all'override.
 */
export type DerivedKey =
  | "ca"
  | "iniziativa"
  | "pfMax"
  | "velocita"
  | "percezionePassiva"
  | "cdIncantesimi"
  | "attaccoIncantesimi"
  | "capacitaCarico"
  | `ts.${Ability}`
  | `skill.${SkillId}`;

export type Character = {
  id: string;
  name: string;

  // Identità
  species?: string;
  background?: string;
  alignment?: string;
  xp?: number;
  playerName?: string;

  classes: ClassLevel[];

  abilities: Record<Ability, number>;
  saves: Record<Ability, Proficiency>;
  skills: Partial<Record<SkillId, Proficiency>>;

  // Difesa e stato
  armor?: ArmorId | null;
  shield?: boolean;
  /** CA aggiuntiva da incantesimi, oggetti, capacità (Difesa senza Armatura ecc.). */
  acBonus?: number;
  /** Formula alternativa alla CA base, es. Difesa senza Armatura del Barbaro (10 + DES + COS). */
  unarmoredDefense?: "barbaro" | "monaco" | null;

  hp: { current: number; temp: number; rolledMax?: number };
  hitDiceUsed: Partial<Record<number, number>>;
  deathSaves: { successes: number; failures: number };
  conditions: string[];
  exhaustion: number;

  baseSpeed: number;

  // Competenze
  proficiencies: { armi: string[]; armature: string[]; strumenti: string[]; lingue: string[] };

  // Roba
  inventory: InventoryItem[];
  currency: Partial<Record<CurrencyId, number>>;
  attacks: Attack[];

  // Magia
  spells: Spell[];
  spellSlotsUsed: Partial<Record<number, number>>;
  pactSlotsUsed?: number;

  features: Feature[];

  // Testo libero
  personality?: string;
  ideals?: string;
  bonds?: string;
  flaws?: string;
  backstory?: string;
  allies?: string;
  notes?: string;

  overrides: Partial<Record<DerivedKey, number>>;
};

export function emptyCharacter(id: string, name = "Nuovo personaggio"): Character {
  return {
    id,
    name,
    classes: [{ classId: "guerriero", level: 1 }],
    abilities: { for: 10, des: 10, cos: 10, int: 10, sag: 10, car: 10 },
    saves: { for: 0, des: 0, cos: 0, int: 0, sag: 0, car: 0 },
    skills: {},
    shield: false,
    hp: { current: 0, temp: 0 },
    hitDiceUsed: {},
    deathSaves: { successes: 0, failures: 0 },
    conditions: [],
    exhaustion: 0,
    baseSpeed: 9,
    proficiencies: { armi: [], armature: [], strumenti: [], lingue: ["Comune"] },
    inventory: [],
    currency: {},
    attacks: [],
    spells: [],
    spellSlotsUsed: {},
    features: [],
    overrides: {},
  };
}
