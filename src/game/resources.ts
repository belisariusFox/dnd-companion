import type { Character } from "./character.ts";
import { abilityMod, abilityScore, hitDice, maxHp, pactMagic, spellSlots } from "./rules.ts";

/**
 * Consumo delle risorse durante il gioco: slot, usi dei privilegi, Dadi Vita,
 * tiri salvezza contro la morte.
 *
 * Funzioni pure che restituiscono una scheda nuova: il tiro del dado arriva da
 * fuori come parametro, così il recupero dei PF si può verificare senza dover
 * controllare il caso.
 */

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Spende o recupera uno slot di un livello. Non si può spendere più di quanti
 * se ne hanno né recuperarne di inesistenti.
 */
export function spendSlot(c: Character, level: number, delta: number): Character {
  const max = spellSlots(c)[level - 1] ?? 0;
  if (max === 0) return c;

  const used = clamp((c.spellSlotsUsed[level] ?? 0) + delta, 0, max);
  return { ...c, spellSlotsUsed: { ...c.spellSlotsUsed, [level]: used } };
}

/**
 * Spende o recupera uno slot della Magia del Patto.
 *
 * Sono separati dagli slot normali perché seguono un'altra regola: sono pochi,
 * tutti dello stesso livello, e tornano con il **riposo breve** invece che col
 * lungo. Tenerli nella stessa tabella li avrebbe fatti sparire al primo riposo
 * sbagliato.
 */
export function spendPactSlot(c: Character, delta: number): Character {
  const patto = pactMagic(c);
  if (!patto) return c;

  return { ...c, pactSlotsUsed: clamp((c.pactSlotsUsed ?? 0) + delta, 0, patto.slots) };
}

/** Usa o recupera un uso di un privilegio. I privilegi senza contatore non cambiano. */
export function spendFeatureUse(c: Character, featureId: string, delta: number): Character {
  return {
    ...c,
    features: c.features.map((f) =>
      f.id === featureId && f.uses
        ? { ...f, uses: { ...f.uses, used: clamp(f.uses.used + delta, 0, f.uses.max) } }
        : f,
    ),
  };
}

/**
 * Spende un Dado Vita e cura: dado tirato + modificatore di Costituzione, mai
 * meno di zero, mai oltre i PF massimi. Il tiro arriva da chi chiama.
 */
export function spendHitDie(
  c: Character,
  die: number,
  roll: number,
): { character: Character; healed: number } {
  const gruppo = hitDice(c).find((d) => d.die === die);
  if (!gruppo || gruppo.used >= gruppo.total) return { character: c, healed: 0 };

  const max = maxHp(c).value;
  const recupero = Math.max(0, roll + abilityMod(abilityScore(c, "cos")));
  const nuovi = Math.min(max, c.hp.current + recupero);

  return {
    character: {
      ...c,
      hp: { ...c.hp, current: nuovi },
      hitDiceUsed: { ...c.hitDiceUsed, [die]: gruppo.used + 1 },
    },
    healed: nuovi - c.hp.current,
  };
}

/** Recupera un Dado Vita speso, per rimediare a un tap sbagliato. */
export function restoreHitDie(c: Character, die: number): Character {
  const used = c.hitDiceUsed[die] ?? 0;
  if (used === 0) return c;
  return { ...c, hitDiceUsed: { ...c.hitDiceUsed, [die]: used - 1 } };
}

/**
 * Inizia (o interrompe, con `null`) una concentrazione.
 *
 * Il campo è uno solo perché la regola è una sola: lanciare un secondo
 * incantesimo da concentrazione fa cadere il primo. Sostituire il valore
 * *è* la regola, non una semplificazione.
 */
export function setConcentration(c: Character, spell: string | null): Character {
  const nome = spell?.trim();
  return { ...c, concentratingOn: nome ? nome : null };
}

/** Ispirazione Eroica: la dà il DM, la spende il giocatore. */
export function setInspiration(c: Character, value: boolean): Character {
  return { ...c, heroicInspiration: value };
}

export type DeathSaveKind = "successi" | "fallimenti";

/** Segna o cancella un tiro salvezza contro la morte. Tre per parte, non oltre. */
export function markDeathSave(c: Character, kind: DeathSaveKind, delta: number): Character {
  const key = kind === "successi" ? "successes" : "failures";
  return {
    ...c,
    deathSaves: { ...c.deathSaves, [key]: clamp(c.deathSaves[key] + delta, 0, 3) },
  };
}

export type DeathOutcome = "morto" | "stabile" | "in corso" | "non applicabile";

/**
 * Esito dei tiri contro la morte. Non decide niente al posto del tavolo: dice
 * come stanno le cose e lascia al DM la parola.
 */
export function deathOutcome(c: Character): DeathOutcome {
  if (c.deathSaves.failures >= 3) return "morto";
  if (c.deathSaves.successes >= 3) return "stabile";
  if (c.hp.current === 0) return "in corso";
  return "non applicabile";
}

/** Tornare in piedi azzera i tiri: restano solo finché si è a terra. */
export function clearDeathSaves(c: Character): Character {
  return { ...c, deathSaves: { successes: 0, failures: 0 } };
}

/**
 * Invariante: i tiri contro la morte esistono solo a 0 PF. Vale per qualsiasi
 * modifica, non solo per quella dei PF: curarsi con un Dado Vita o farsi curare
 * da un altro riporta in piedi allo stesso modo.
 */
export function syncDeathSaves(c: Character): Character {
  if (c.hp.current <= 0) return c;
  if (c.deathSaves.successes === 0 && c.deathSaves.failures === 0) return c;
  return clearDeathSaves(c);
}

/**
 * Invariante opposta alla precedente: a 0 PF si è privi di sensi, e chi è privo
 * di sensi non si concentra. Vale da qualunque parte arrivi il colpo, quindi sta
 * qui e non nel bottone dei PF.
 */
export function syncConcentration(c: Character): Character {
  if (c.hp.current > 0 || !c.concentratingOn) return c;
  return { ...c, concentratingOn: null };
}

/**
 * Le invarianti di stato, applicate a **ogni** scrittura sulla scheda.
 * Un solo punto d'ingresso: aggiungerne una qui la fa valere ovunque, invece di
 * ricordarsene in dodici azioni diverse.
 */
export function syncCharacter(c: Character): Character {
  return syncConcentration(syncDeathSaves(c));
}
