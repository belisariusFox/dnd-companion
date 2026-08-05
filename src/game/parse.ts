import {
  emptyCharacter,
  type AsiScelta,
  type Attack,
  type Character,
  type ClassLevel,
  type CustomClass,
  type Feature,
  type InventoryItem,
  type Recharge,
  type Spell,
} from "./character.ts";
import { ABILITIES, CLASSES, DAMAGE_TYPES, type Ability, type CasterKind } from "./data.ts";

/**
 * Ricostruzione delle liste della scheda da dati non fidati.
 *
 * Il form manda ogni lista come JSON in un campo nascosto, quindi qui arriva
 * roba che potrebbe avere qualsiasi forma: tipi sbagliati, campi mancanti,
 * numeri fuori scala, voci in eccesso. Ogni voce viene ricostruita campo per
 * campo e scartata se non ha almeno un nome.
 *
 * Modulo puro, senza FormData e senza React: così `pnpm check` lo verifica.
 */

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const int = (v: unknown, fallback = 0) => {
  const x = Number(v);
  return Number.isFinite(x) ? Math.trunc(x) : fallback;
};

export const bool = (v: unknown) => v === true;

const rowId = (v: unknown) =>
  typeof v === "string" && v.length > 0 && v.length <= 64 ? v : crypto.randomUUID();

/**
 * Percorso di un ritratto, validato: `<uuid>/<uuid>.webp` e nient'altro.
 *
 * Nella scheda si salva il percorso e non l'URL per il motivo che sta qui.
 * `characters.data` è jsonb: ci arriva quello che c'era scritto nel database, e
 * quel valore finisce nell'attributo `src` di un <img> che vede tutto il tavolo.
 * Un URL intero salvato lì dentro trasformerebbe la lista party in un modo per
 * far contattare a ogni giocatore un host scelto da altri. La lista bianca
 * chiude anche `..` (uscire dalla cartella del personaggio) e le estensioni
 * diverse da .webp: un .svg dentro un <img> esegue script.
 */
const RITRATTO = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/;

export const portraitPath = (v: unknown): string | null =>
  typeof v === "string" && RITRATTO.test(v) ? v : null;

/** Nessuna scheda ha 200 voci per lista: il limite tiene a freno il payload. */
const MAX_ROWS = 200;

function rows(raw: unknown): Record<string, unknown>[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, MAX_ROWS)
    .filter((r): r is Record<string, unknown> => typeof r === "object" && r !== null);
}

function mapRows<T>(raw: unknown, validate: (r: Record<string, unknown>) => T | null): T[] {
  return rows(raw)
    .map(validate)
    .filter((x): x is T => x !== null);
}

const CASTERS: readonly CasterKind[] = ["full", "half", "third", "pact", "none"];

/**
 * Classe fuori manuale. Va ricostruita come tutto il resto: qui arrivano i
 * numeri che poi finiscono nei calcoli dei PF e degli slot, quindi un dado vita
 * inventato o una progressione sconosciuta non devono passare.
 */
function parseCustomClass(raw: unknown): CustomClass | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;

  const label = str(r.label, 60);
  if (!label) return null;

  const caster = str(r.caster, 10) as CasterKind;
  const ability = str(r.spellcastingAbility, 10);

  return {
    label,
    // Le taglie di dado vita esistenti: un d7 non è un dado vita.
    hitDie: [6, 8, 10, 12].includes(int(r.hitDie, 8)) ? int(r.hitDie, 8) : 8,
    saves: Array.isArray(r.saves)
      ? (r.saves.map(String).filter((s) => (ABILITIES as readonly string[]).includes(s)) as Ability[])
      : [],
    caster: CASTERS.includes(caster) ? caster : "none",
    spellcastingAbility: (ABILITIES as readonly string[]).includes(ability)
      ? (ability as Ability)
      : null,
  };
}

/**
 * Le scelte degli ASI come arrivano dal database.
 *
 * Non si controlla che quei livelli **spettino** davvero: quello lo sa
 * `asiSlots`, che vive in manual.ts insieme ai dati del manuale, e tirarlo qui
 * dentro farebbe dipendere il parser da 23 KB di SRD. Una voce per un livello
 * che il personaggio non ha resta salvata e semplicemente non si vede: se poi
 * quel livello arriva, ritorna con i suoi punti — che è meglio di cancellarla
 * mentre qualcuno sta ancora compilando.
 *
 * Qui si controlla la **forma**: caratteristiche vere, valori 1 o 2, livelli
 * nella scala, e una voce sola per classe e livello.
 */
export function parseAsi(raw: unknown): AsiScelta[] {
  if (!Array.isArray(raw)) return [];

  const visti = new Set<string>();
  const out: AsiScelta[] = [];

  for (const r of raw.slice(0, 40)) {
    if (typeof r !== "object" || r === null) continue;
    const v = r as Record<string, unknown>;

    const classId = str(v.classId, 64);
    const level = int(v.level, 0);
    if (!classId || level < 1 || level > 20) continue;

    // Due voci per lo stesso ASI sarebbero due volte gli stessi punti.
    const chiave = `${classId}:${level}`;
    if (visti.has(chiave)) continue;
    visti.add(chiave);

    const boosts: Partial<Record<Ability, number>> = {};
    const grezzi = typeof v.boosts === "object" && v.boosts !== null ? (v.boosts as Record<string, unknown>) : {};
    for (const a of ABILITIES) {
      const n = grezzi[a];
      if (n === 1 || n === 2) boosts[a] = n;
    }

    const feat = str(v.feat, 120);

    // Una voce vuota non è una scelta: non occupa spazio nel database.
    if (Object.keys(boosts).length === 0 && !feat) continue;

    out.push({
      classId,
      level,
      ...(Object.keys(boosts).length > 0 ? { boosts } : {}),
      ...(feat ? { feat } : {}),
    });
  }

  return out;
}

export function parseClasses(raw: unknown): ClassLevel[] {
  return mapRows<ClassLevel>(raw, (r) => {
    const classId = str(r.classId, 40);
    if (!classId) return null;

    const subclass = str(r.subclass, 80);
    const level = clamp(int(r.level, 1), 1, 20);

    // Classe ufficiale: i suoi numeri stanno in data.ts, non nella scheda.
    if (classId in CLASSES) {
      return { classId, level, ...(subclass ? { subclass } : {}) };
    }

    // Fuori manuale: senza i propri numeri la riga non serve a niente e i
    // calcoli userebbero valori inventati.
    const custom = parseCustomClass(r.custom);
    if (!custom) return null;

    return { classId, level, custom, ...(subclass ? { subclass } : {}) };
  });
}

export function parseInventory(raw: unknown): InventoryItem[] {
  return mapRows<InventoryItem>(raw, (r) => {
    const name = str(r.name, 120);
    if (!name) return null;
    return {
      id: rowId(r.id),
      name,
      qty: clamp(int(r.qty, 1), 0, 9999),
      weight: clamp(Number(r.weight) || 0, 0, 9999),
      equipped: bool(r.equipped),
    };
  });
}

export function parseAttacks(raw: unknown): Attack[] {
  return mapRows<Attack>(raw, (r) => {
    const name = str(r.name, 120);
    if (!name) return null;
    const ability = str(r.ability, 10);
    const damageType = str(r.damageType, 40);
    return {
      id: rowId(r.id),
      name,
      ability: (ABILITIES as readonly string[]).includes(ability)
        ? (ability as Attack["ability"])
        : "for",
      proficient: bool(r.proficient),
      bonus: clamp(int(r.bonus, 0), -20, 20),
      damage: str(r.damage, 40),
      ...((DAMAGE_TYPES as readonly string[]).includes(damageType) ? { damageType } : {}),
    };
  });
}

export function parseSpells(raw: unknown): Spell[] {
  return mapRows<Spell>(raw, (r) => {
    const name = str(r.name, 120);
    if (!name) return null;
    const notes = str(r.notes, 4000);
    return {
      id: rowId(r.id),
      name,
      level: clamp(int(r.level, 1), 0, 9),
      prepared: bool(r.prepared),
      concentration: bool(r.concentration),
      ritual: bool(r.ritual),
      ...(notes ? { notes } : {}),
    };
  });
}

const RECHARGES: readonly Recharge[] = ["breve", "lungo", "nessuno"];

export function parseFeatures(raw: unknown): Feature[] {
  return mapRows<Feature>(raw, (r) => {
    const name = str(r.name, 120);
    if (!name) return null;
    const source = str(r.source, 80);
    // Il testo del privilegio: scritto dal giocatore, non estratto dal manuale.
    // Prima veniva scartato qui, quindi non si salvava mai.
    const notes = str(r.notes, 4000);
    const uses = r.uses as Record<string, unknown> | undefined;
    const max = uses ? clamp(int(uses.max, 0), 0, 999) : 0;
    const recharge = str(uses?.recharge, 20) as Recharge;

    return {
      id: rowId(r.id),
      name,
      ...(source ? { source } : {}),
      ...(notes ? { notes } : {}),
      ...(max > 0
        ? {
            uses: {
              max,
              used: clamp(int(uses?.used, 0), 0, max),
              recharge: RECHARGES.includes(recharge) ? recharge : "lungo",
            },
          }
        : {}),
    };
  });
}

/**
 * Ricostruisce una scheda letta dal database.
 *
 * La colonna `data` è `jsonb not null default '{}'::jsonb`: una riga può essere
 * più vecchia del codice, o essere stata inserita fuori dall'app e non contenere
 * niente. L'interfaccia però dereferenzia sempre `c.classes`, `c.conditions`,
 * `c.hp`: un contenitore mancante non dà un valore sbagliato, fa cadere l'intera
 * pagina — e con la vista party fa cadere la pagina *di tutti*, non solo la
 * scheda difettosa.
 *
 * Le liste passano dai validatori qui sopra; i contenitori mancanti prendono il
 * valore di una scheda nuova. Nessuna correzione viene riscritta nel database:
 * questa funzione serve a leggere, il salvataggio resta di `salvaModifiche`.
 */
export function hydrateCharacter(raw: unknown, id: string, name = "Senza nome"): Character {
  const base = emptyCharacter(id, name);
  if (typeof raw !== "object" || raw === null) return base;

  const c = raw as Partial<Character>;
  const classi = parseClasses(c.classes);
  const oggetto = <T>(v: unknown, fallback: T): T =>
    typeof v === "object" && v !== null && !Array.isArray(v) ? (v as T) : fallback;

  return {
    ...base,
    ...c,
    id: str(c.id, 64) || id,
    name: str(c.name, 120) || name,
    // Senza almeno una classe non si calcolano né PF né competenza.
    classes: classi.length > 0 ? classi : base.classes,
    abilities: { ...base.abilities, ...oggetto(c.abilities, {}) },
    // Solo caratteristiche vere e valori 1 o 2: il resto non è un punto d'origine.
    originBoosts: Object.fromEntries(
      Object.entries(oggetto<Record<string, unknown>>(c.originBoosts, {})).filter(
        ([k, v]) => (ABILITIES as readonly string[]).includes(k) && (v === 1 || v === 2),
      ),
    ),
    asi: parseAsi(c.asi),
    // Riga esplicita e non lasciata allo spread `...c`: è l'unico punto dove il
    // percorso viene controllato prima di finire in un <img>.
    portrait: portraitPath(c.portrait),
    // `bool` accetta solo `true`: un "si" o un 1 arrivati dal database diventano
    // falso invece di essere creduti.
    narrative: bool(c.narrative),
    revealed: bool(c.revealed),
    // Testo libero come gli altri: tagliato, non fidato. Finisce sotto gli occhi
    // dei giocatori tramite png_rivelati(), quindi passa dallo stesso setaccio.
    publicNotes: str(c.publicNotes, 2000),
    saves: { ...base.saves, ...oggetto(c.saves, {}) },
    skills: oggetto(c.skills, {}),
    hp: { ...base.hp, ...oggetto(c.hp, {}) },
    hitDiceUsed: oggetto(c.hitDiceUsed, {}),
    deathSaves: { ...base.deathSaves, ...oggetto(c.deathSaves, {}) },
    conditions: Array.isArray(c.conditions) ? c.conditions.map(String) : [],
    exhaustion: clamp(int(c.exhaustion, 0), 0, 6),
    baseSpeed: int(c.baseSpeed, base.baseSpeed),
    proficiencies: { ...base.proficiencies, ...oggetto(c.proficiencies, {}) },
    inventory: parseInventory(c.inventory),
    currency: oggetto(c.currency, {}),
    attacks: parseAttacks(c.attacks),
    spells: parseSpells(c.spells),
    spellSlotsUsed: oggetto(c.spellSlotsUsed, {}),
    features: parseFeatures(c.features),
    overrides: oggetto(c.overrides, {}),
  };
}

/** Un campo nascosto contiene JSON: se è illeggibile la lista diventa vuota, non un errore. */
export function fromJson(value: string | undefined | null): unknown {
  if (!value) return [];
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
}
