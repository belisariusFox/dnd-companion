import {
  CLASSES,
  FEATURE_SOURCES,
  FEATURE_SOURCE_OTHER,
  type Ability,
  type ArmorId,
  type CasterKind,
  type CurrencyId,
  type SkillId,
} from "./data.ts";

/**
 * I numeri che servono ai calcoli per una classe. Le dodici ufficiali stanno in
 * `data.ts`; le classi di terze parti (il Pugilist, per esempio) portano gli
 * stessi campi dentro la scheda.
 */
export type ClassInfo = {
  label: string;
  hitDie: number;
  saves: readonly Ability[];
  caster: CasterKind;
  spellcastingAbility: Ability | null;
};

/**
 * Classe fuori manuale, con i suoi numeri salvati **nella scheda** e non in una
 * tabella a parte.
 *
 * Così i calcoli restano funzioni pure che non interrogano il database, e una
 * scheda continua a funzionare anche se il DM cambia o cancella la classe
 * personalizzata dopo. Il prezzo è che modificare la classe non aggiorna le
 * schede già create: per cinque giocatori è un prezzo che conviene pagare.
 */
export type CustomClass = ClassInfo;

/** Livello di competenza in una prova: nessuna, competente, esperto (raddoppia il BC). */
export type Proficiency = 0 | 1 | 2;

/**
 * Cosa si è preso a un livello di Aumento dei Punteggi di Caratteristica.
 *
 * Nelle regole 2024 l'ASI **è** un talento (quello che si chiama «Ability Score
 * Improvement»), e a quel livello si sceglie fra quello e un altro. Qui le due
 * strade restano due campi perché fanno cose diverse: i punti entrano nei
 * calcoli, il talento è una riga da leggere.
 *
 * Compilarne uno non cancella l'altro: chi cambia idea a metà lo vede, invece di
 * scoprire che il primo è sparito.
 */
export type AsiScelta = {
  /** Di quale classe è questo ASI: nel multiclasse i livelli si ripetono. */
  classId: string;
  level: number;
  /** +2 su una caratteristica, oppure +1 su due. */
  boosts?: Partial<Record<Ability, number>>;
  /** Il talento preso al posto dei punti. Testo libero: l'SRD ne copre due su ~15. */
  feat?: string;
};

export type ClassLevel = {
  /** Chiave di una classe ufficiale, oppure un identificativo libero se `custom` è presente. */
  classId: string;
  level: number;
  subclass?: string;
  /** Sovrascrive la progressione da lanciatore della classe (es. Cavaliere Mistico → "third"). */
  casterOverride?: "third" | null;
  /** Presente solo per le classi fuori manuale. */
  custom?: CustomClass;
};

/** Classe sconosciuta e senza dati propri: si comporta come un d8 senza magia. */
const FALLBACK_CLASS: ClassInfo = {
  label: "Classe sconosciuta",
  hitDie: 8,
  saves: [],
  caster: "none",
  spellcastingAbility: null,
};

/**
 * Dati di una classe, ufficiale o personalizzata. Unico punto in cui si risolve
 * un `classId`: i calcoli chiamano questa e non guardano più le tabelle.
 */
export function classInfo(cl: ClassLevel): ClassInfo {
  const ufficiale = (CLASSES as Record<string, ClassInfo | undefined>)[cl.classId];
  return ufficiale ?? cl.custom ?? FALLBACK_CLASS;
}

/**
 * Privilegi raggruppati per provenienza.
 *
 * Un giocatore non chiede «quali privilegi ho»: chiede «cosa mi dà la classe» o
 * «cosa faceva quel talento». Una lista piatta di venti voci non risponde a
 * nessuna delle due. L'ordine dei gruppi è quello di `FEATURE_SOURCES`; le
 * origini fuori elenco vengono dopo, in ordine alfabetico, e quelle vuote per
 * ultime — così una scheda compilata a metà non mette «Altro» in cima.
 */
export function groupFeatures(features: Feature[]): { source: string; features: Feature[] }[] {
  const gruppi = new Map<string, Feature[]>();

  for (const f of features) {
    const fonte = f.source?.trim() || FEATURE_SOURCE_OTHER;
    const esistente = gruppi.get(fonte);
    if (esistente) esistente.push(f);
    else gruppi.set(fonte, [f]);
  }

  const noto = (s: string) => (FEATURE_SOURCES as readonly string[]).indexOf(s);

  return [...gruppi]
    .map(([source, features]) => ({ source, features }))
    .sort((a, b) => {
      // Tre fasce: origini standard nell'ordine del manuale, poi le altre in
      // ordine alfabetico, poi il gruppo senza origine.
      const fascia = (s: string) => (noto(s) >= 0 ? 0 : s === FEATURE_SOURCE_OTHER ? 2 : 1);
      const fa = fascia(a.source);
      const fb = fascia(b.source);
      if (fa !== fb) return fa - fb;
      if (fa === 0) return noto(a.source) - noto(b.source);
      return a.source.localeCompare(b.source, "it");
    });
}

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
  /**
   * Ritratto del personaggio: **percorso** dentro il bucket `ritratti`, mai un
   * URL intero. L'indirizzo lo compone `urlRitratto()` in src/lib/portrait.ts.
   * Il perché del percorso invece dell'URL sta sul validatore, in parse.ts.
   */
  portrait?: string | null;

  classes: ClassLevel[];

  /**
   * Punteggi **base**, senza i punti dell'origine: quelli stanno in
   * `originBoosts` e li somma `abilityScore()`. Tenerli separati serve a poter
   * cambiare il background senza rifare i conti a mano, e a far vedere sulla
   * scheda da dove arriva un +2.
   */
  abilities: Record<Ability, number>;
  /**
   * I tre punti che il background concede (regola 2024): +2 e +1 su due
   * caratteristiche, oppure +1 su tutte tre, e solo fra quelle che il background
   * elenca. Assente sulle schede compilate prima che esistesse questo campo, che
   * hanno i punti già dentro `abilities`: per quelle non cambia niente finché
   * non si compila qui.
   */
  originBoosts?: Partial<Record<Ability, number>>;
  /**
   * Cosa si è preso a ogni livello di Aumento dei Punteggi di Caratteristica
   * (4°, 8°, 12°, 16°, e per il Guerriero anche 6° e 14°): i punti, **oppure**
   * un talento.
   *
   * Una voce per livello e non una somma sola: si vede quale ASI ha dato cosa, e
   * scendendo di livello i suoi punti spariscono da sé invece di restare in un
   * totale che nessuno sa più scomporre.
   *
   * `classId` serve per il multiclasse: un Guerriero 4 / Mago 4 ha **due** ASI,
   * entrambi «al 4°» ma di classi diverse.
   */
  asi?: AsiScelta[];
  saves: Record<Ability, Proficiency>;
  skills: Partial<Record<SkillId, Proficiency>>;

  // Difesa e stato
  armor?: ArmorId | null;
  shield?: boolean;
  /** CA aggiuntiva da incantesimi, oggetti, capacità. */
  acBonus?: number;
  /**
   * Caratteristica che entra nella CA al posto della Destrezza.
   * Serve a capacità come Iron Chin del Pugilist: armatura leggera più
   * Costituzione invece di Destrezza. Assente = Destrezza, come sempre.
   */
  acAbility?: Ability;
  /**
   * Seconda caratteristica sommata alla CA quando si è **senza armatura**:
   * Difesa senza Armatura del Barbaro (COS) e del Monaco (SAG).
   */
  acExtraAbility?: Ability | null;
  /**
   * La seconda caratteristica decade impugnando uno scudo. Vero per il Monaco,
   * falso per il Barbaro: le due versioni differiscono solo su questo, quindi
   * va detto invece che indovinato dalla caratteristica scelta.
   */
  acExtraNoShield?: boolean;
  /** @deprecated Sostituito da acAbility/acExtraAbility; letto ancora per le schede vecchie. */
  unarmoredDefense?: "barbaro" | "monaco" | null;

  hp: { current: number; temp: number; rolledMax?: number };
  hitDiceUsed: Partial<Record<number, number>>;
  deathSaves: { successes: number; failures: number };
  conditions: string[];
  exhaustion: number;
  /**
   * Nome dell'incantesimo su cui si sta concentrando adesso, uno solo alla volta.
   * Il campo `concentration` di un incantesimo dice che *richiede* concentrazione;
   * questo dice che la si sta *tenendo*.
   */
  concentratingOn?: string | null;
  /**
   * Ispirazione Eroica (2024): ce l'hai o non ce l'hai, e si spende per ritirare
   * un d20. Niente contatore: la regola non permette di accumularne due.
   */
  heroicInspiration?: boolean;
  /**
   * PNG senza ruolo in combattimento: l'oste, il committente.
   *
   * Serve perché la distinzione **non è derivabile**: ogni personaggio ha classi,
   * punteggi e PF, e un PNG appena creato ha Guerriero 1, tutti 10 e i suoi PF
   * calcolati. Non c'è modo onesto di distinguere l'oste dal capitano dei banditi
   * guardando i numeri.
   *
   * Cambia solo come lo elenca /png: la scheda resta quella, e i numeri ci sono
   * comunque — se qualcuno prende a pugni l'oste, quelli sono.
   */
  narrative?: boolean;
  /**
   * Il party ha incontrato questo PNG: lo elenca `/incontrati`.
   *
   * Non allarga la RLS — la riga resta invisibile ai giocatori. È la funzione
   * `png_rivelati()` in supabase/schema.sql a leggerlo, e a far uscire cinque
   * colonne e non la scheda.
   */
  revealed?: boolean;
  /**
   * Quello che il party sa di questo PNG.
   *
   * Distinto da `notes`, che resta del DM: «l'oste della Rana Zoppa, ci ha dato
   * la chiave del retro» è pubblico, «in realtà lavora per la Gilda» no. Servono
   * tutti e due insieme sullo stesso PNG, per questo sono due campi e non uno
   * con un interruttore.
   */
  publicNotes?: string;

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
