/**
 * Ordine di iniziativa e giro dei turni.
 *
 * Vive nel database perché i giocatori devono vedere sul telefono di chi è il
 * turno, e perché un ricaricamento a metà scontro non deve azzerare l'ordine.
 * Qui dentro solo funzioni pure: nessun Supabase, nessun React, così `pnpm check`
 * verifica il giro dei turni senza far girare l'app.
 */

export type Combatant = {
  id: string;
  name: string;
  initiative: number;
  kind: "pg" | "png";
  /** Presente se il combattente è una scheda: i suoi PF stanno lì, non qui. */
  characterId?: string;
  /** Per i mostri improvvisati, che non hanno una scheda dietro. */
  hp?: number;
  maxHp?: number;
  ac?: number;
};

export type Encounter = {
  id: string;
  name: string;
  active: boolean;
  round: number;
  /** Posizione nel giro. -1 = ordine deciso, turno non ancora iniziato. */
  turn: number;
  combatants: Combatant[];
};

export const NOT_STARTED = -1;

/**
 * Iniziativa decrescente. A pari punteggio decide il nome, non l'ordine di
 * inserimento: serve che due dispositivi mostrino la stessa fila.
 */
export function sortByInitiative(combatants: Combatant[]): Combatant[] {
  return [...combatants].sort(
    (a, b) => b.initiative - a.initiative || a.name.localeCompare(b.name, "it"),
  );
}

export function activeCombatant(e: Encounter): Combatant | null {
  if (e.turn < 0 || e.turn >= e.combatants.length) return null;
  return e.combatants[e.turn];
}

/**
 * Come sta messo *un* personaggio nello scontro in corso.
 *
 * Lo scontro è una lista, ma dalla sua scheda il giocatore ha una sola domanda:
 * tocca a me? Questa la risponde in un colpo, e resta una funzione pura così il
 * banner e la barra in basso leggono lo stesso verdetto.
 */
export type TurnStatus = {
  round: number;
  /** Falso finché il DM non fa partire il primo turno: è la finestra per dichiarare l'iniziativa. */
  started: boolean;
  mine: boolean;
  /** Il prossimo della fila: serve a prepararsi, non a fare qualcosa. */
  next: boolean;
  /** Nome di chi sta giocando adesso. */
  current: string | null;
  initiative: number;
};

/** `null` se non c'è scontro o se questo personaggio non è in fila. */
export function turnStatus(e: Encounter | null, characterId: string): TurnStatus | null {
  if (!e) return null;

  const index = e.combatants.findIndex((c) => c.characterId === characterId);
  if (index === -1) return null;

  const n = e.combatants.length;
  const started = e.turn >= 0 && e.turn < n;

  return {
    round: e.round,
    started,
    mine: started && e.turn === index,
    next: started && n > 1 && (e.turn + 1) % n === index,
    current: started ? e.combatants[e.turn].name : null,
    initiative: e.combatants[index].initiative,
  };
}

/** Turno successivo. Alla fine della fila ricomincia e il round avanza. */
export function advance(e: Encounter): { turn: number; round: number } {
  const n = e.combatants.length;
  if (n === 0) return { turn: NOT_STARTED, round: e.round };
  if (e.turn < 0) return { turn: 0, round: e.round };
  if (e.turn + 1 >= n) return { turn: 0, round: e.round + 1 };
  return { turn: e.turn + 1, round: e.round };
}

/**
 * Turno precedente, per rimediare a un "avanti" di troppo. Indietro dal primo
 * torna in fondo al round prima; dal primo round si torna a "non iniziato".
 */
export function rewind(e: Encounter): { turn: number; round: number } {
  const n = e.combatants.length;
  if (n === 0) return { turn: NOT_STARTED, round: e.round };
  if (e.turn <= 0) {
    if (e.round > 1) return { turn: n - 1, round: e.round - 1 };
    return { turn: NOT_STARTED, round: 1 };
  }
  return { turn: e.turn - 1, round: e.round };
}

/**
 * Chi esce dallo scontro sposta la fila: se cade prima del turno corrente, o è
 * il turno corrente stesso, l'indice va corretto o si finisce a saltare qualcuno.
 */
export function removeCombatant(e: Encounter, combatantId: string): {
  combatants: Combatant[];
  turn: number;
} {
  const index = e.combatants.findIndex((c) => c.id === combatantId);
  if (index === -1) return { combatants: e.combatants, turn: e.turn };

  const combatants = e.combatants.filter((c) => c.id !== combatantId);
  if (combatants.length === 0) return { combatants, turn: NOT_STARTED };
  if (e.turn < 0) return { combatants, turn: e.turn };

  // Tolto prima del turno corrente: tutti scalano di uno.
  if (index < e.turn) return { combatants, turn: e.turn - 1 };
  // Tolto proprio il combattente di turno: il posto è ora di chi lo seguiva,
  // e se era l'ultimo si riparte dalla testa.
  if (index === e.turn) return { combatants, turn: e.turn >= combatants.length ? 0 : e.turn };
  return { combatants, turn: e.turn };
}

const MAX_COMBATANTS = 60;

const str = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const int = (v: unknown, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
};
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** I combattenti arrivano da `jsonb`: forma non garantita, si ricostruisce voce per voce. */
export function parseCombatants(raw: unknown): Combatant[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .slice(0, MAX_COMBATANTS)
    .filter((r): r is Record<string, unknown> => typeof r === "object" && r !== null)
    .map((r) => {
      const name = str(r.name);
      if (!name) return null;
      const characterId = str(r.characterId, 64);
      const kind = r.kind === "png" ? "png" : "pg";

      return {
        id: str(r.id, 64) || crypto.randomUUID(),
        name,
        initiative: clamp(int(r.initiative, 0), -20, 60),
        kind,
        ...(characterId ? { characterId } : {}),
        ...(r.hp !== undefined ? { hp: Math.max(0, int(r.hp, 0)) } : {}),
        ...(r.maxHp !== undefined ? { maxHp: Math.max(0, int(r.maxHp, 0)) } : {}),
        ...(r.ac !== undefined ? { ac: clamp(int(r.ac, 10), 0, 40) } : {}),
      } satisfies Combatant;
    })
    .filter((c): c is Combatant => c !== null);
}
