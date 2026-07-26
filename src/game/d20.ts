import type { Character } from "./character.ts";
import { markDeathSave } from "./resources.ts";
import { exhaustionPenalty } from "./rules.ts";

/**
 * I dadi si tirano a mano, sul tavolo. Qui si dichiara il numero uscito e
 * l'app fa i conti: somma i bonus e applica le regole su 1 e 20, che sono la
 * parte che al tavolo si dimentica.
 */

export type RollKind = "attacco" | "salvezza" | "abilita" | "morte";

/** CD fissa dei tiri salvezza contro la morte. */
export const DEATH_SAVE_DC = 10;

export type RollResult = {
  /** Il numero uscito sul dado, prima dei bonus. */
  natural: number;
  bonus: number;
  total: number;
  kind: RollKind;
  /** 20 naturale in attacco: colpisce sempre e i dadi di danno raddoppiano. */
  critical: boolean;
  /** 1 naturale in attacco: manca sempre, qualunque sia il bonus. */
  fumble: boolean;
  /** Esito in italiano, da mostrare così com'è. */
  note: string;
};

/** Un d20 va da 1 a 20: un valore fuori scala è un errore di battitura, non un tiro. */
export function isValidD20(natural: number): boolean {
  return Number.isInteger(natural) && natural >= 1 && natural <= 20;
}

export function resolveRoll(kind: RollKind, natural: number, bonus: number): RollResult {
  const total = natural + bonus;
  const critical = natural === 20;
  const fumble = natural === 1;

  return { natural, bonus, total, kind, critical, fumble, note: note(kind, natural, total) };
}

function note(kind: RollKind, natural: number, total: number): string {
  if (kind === "attacco") {
    if (natural === 20) return "Colpo critico: colpisce e i dadi di danno raddoppiano.";
    if (natural === 1) return "Fallimento critico: manca, qualunque sia il bonus.";
    return `Colpisce se ${total} raggiunge la CA del bersaglio.`;
  }

  if (kind === "morte") {
    if (natural === 20) return "Venti naturale: torna a 1 punto ferita e riprende i sensi.";
    if (natural === 1) return "Uno naturale: conta come due fallimenti.";
    return total >= DEATH_SAVE_DC
      ? `${total}: successo, ne serve un altro.`
      : `${total}: fallimento.`;
  }

  // Su prove e tiri salvezza il 20 e l'1 non hanno effetti speciali nelle regole
  // 2024: si confronta il totale con la CD, e basta.
  return `Riesce se ${total} raggiunge la CD.`;
}

export type DeathRollEffect = {
  character: Character;
  result: RollResult;
  /** Vero quando il 20 naturale ha riportato il personaggio in piedi. */
  revived: boolean;
};

/**
 * Applica un tiro salvezza contro la morte alla scheda.
 *
 * Le tre regole che al tavolo sfuggono: il 20 naturale riporta a 1 PF, l'1
 * naturale vale due fallimenti, e l'esaurimento penalizza anche questo tiro
 * perché è comunque una prova di d20.
 */
export function applyDeathRoll(c: Character, natural: number): DeathRollEffect {
  const result = resolveRoll("morte", natural, -exhaustionPenalty(c));

  if (natural === 20) {
    return {
      character: { ...c, hp: { ...c.hp, current: 1 }, deathSaves: { successes: 0, failures: 0 } },
      result,
      revived: true,
    };
  }

  if (natural === 1) {
    return { character: markDeathSave(markDeathSave(c, "fallimenti", 1), "fallimenti", 1), result, revived: false };
  }

  const riuscito = result.total >= DEATH_SAVE_DC;
  return {
    character: markDeathSave(c, riuscito ? "successi" : "fallimenti", 1),
    result,
    revived: false,
  };
}
