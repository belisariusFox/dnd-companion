/**
 * Dati di gioco D&D 5.5e (2024) — solo fatti meccanici (dadi, bonus, soglie).
 * Nessun testo descrittivo dal manuale: qui stanno i numeri che servono ai calcoli.
 */

export const ABILITIES = ["for", "des", "cos", "int", "sag", "car"] as const;
export type Ability = (typeof ABILITIES)[number];

export const ABILITY_LABEL: Record<Ability, string> = {
  for: "Forza",
  des: "Destrezza",
  cos: "Costituzione",
  int: "Intelligenza",
  sag: "Saggezza",
  car: "Carisma",
};

export const SKILLS = {
  acrobazia: { label: "Acrobazia", ability: "des" },
  addestrareAnimali: { label: "Addestrare Animali", ability: "sag" },
  arcano: { label: "Arcano", ability: "int" },
  atletica: { label: "Atletica", ability: "for" },
  furtivita: { label: "Furtività", ability: "des" },
  indagare: { label: "Indagare", ability: "int" },
  inganno: { label: "Inganno", ability: "car" },
  intimidire: { label: "Intimidire", ability: "car" },
  intrattenere: { label: "Intrattenere", ability: "car" },
  intuizione: { label: "Intuizione", ability: "sag" },
  medicina: { label: "Medicina", ability: "sag" },
  natura: { label: "Natura", ability: "int" },
  percezione: { label: "Percezione", ability: "sag" },
  persuasione: { label: "Persuasione", ability: "car" },
  rapiditaDiMano: { label: "Rapidità di Mano", ability: "des" },
  religione: { label: "Religione", ability: "int" },
  sopravvivenza: { label: "Sopravvivenza", ability: "sag" },
  storia: { label: "Storia", ability: "int" },
} as const satisfies Record<string, { label: string; ability: Ability }>;

export type SkillId = keyof typeof SKILLS;

/** Progressione lanciatore ai fini degli slot: piena, metà, un terzo (sottoclasse), patto. */
export type CasterKind = "full" | "half" | "third" | "pact" | "none";

/**
 * Le progressioni da lanciatore in italiano: `caster` è una chiave, non testo da
 * mostrare. Sta qui accanto al tipo che etichetta, e non nei componenti, perché
 * la usano sia il pannello della classe nel form sia quello del wizard — e prima
 * era copiata in entrambi.
 */
export const CASTER_LABEL: Record<CasterKind, string> = {
  none: "non incantatore",
  full: "incantatore pieno",
  half: "mezzo incantatore",
  third: "incantatore di un terzo",
  pact: "Magia del Patto",
};

export const CLASSES = {
  /**
   * Unearthed Arcana del 17.12.2024, **non** il Manuale del Giocatore: è
   * materiale di playtest, e i suoi numeri possono cambiare da un giorno
   * all'altro. Le altre dodici vengono dal PHB 2024 e non si muovono.
   *
   * Mezzo lanciatore come Paladino e Ranger, con una differenza che qui non
   * costa una riga di codice: l'Artificiere ha slot **già al livello 1**.
   * `casterLevel` arrotonda i mezzi per eccesso (PHB 2024, multiclasse), quindi
   * `ceil(1/2) = 1` glieli dà da sé — e la tabella che ne esce combacia con
   * quella del wiki su tutti e venti i livelli. La verifica sta in
   * `rules.check.ts`: se un giorno l'arrotondamento cambia, si scopre lì.
   *
   * Il wiki lo conferma anche per la multiclasse: «adding half your Artificer
   * levels (round up)».
   */
  artificiere: {
    label: "Artificiere",
    hitDie: 8,
    saves: ["cos", "int"],
    caster: "half",
    spellcastingAbility: "int",
  },
  barbaro: {
    label: "Barbaro",
    hitDie: 12,
    saves: ["for", "cos"],
    caster: "none",
    spellcastingAbility: null,
  },
  bardo: {
    label: "Bardo",
    hitDie: 8,
    saves: ["des", "car"],
    caster: "full",
    spellcastingAbility: "car",
  },
  chierico: {
    label: "Chierico",
    hitDie: 8,
    saves: ["sag", "car"],
    caster: "full",
    spellcastingAbility: "sag",
  },
  druido: {
    label: "Druido",
    hitDie: 8,
    saves: ["int", "sag"],
    caster: "full",
    spellcastingAbility: "sag",
  },
  guerriero: {
    label: "Guerriero",
    hitDie: 10,
    saves: ["for", "cos"],
    caster: "none", // Cavaliere Mistico → "third", impostato dalla sottoclasse
    spellcastingAbility: null,
  },
  ladro: {
    label: "Ladro",
    hitDie: 8,
    saves: ["des", "int"],
    caster: "none", // Furfante Arcano → "third"
    spellcastingAbility: null,
  },
  mago: {
    label: "Mago",
    hitDie: 6,
    saves: ["int", "sag"],
    caster: "full",
    spellcastingAbility: "int",
  },
  monaco: {
    label: "Monaco",
    hitDie: 8,
    saves: ["for", "des"],
    caster: "none",
    spellcastingAbility: null,
  },
  /**
   * Terze parti: «The Pugilist Class» di Sterling Vermin (sterlingvermin.com),
   * non un manuale ufficiale e nemmeno Unearthed Arcana.
   *
   * Non ha una pagina sul wiki 2024 — è il motivo per cui è l'unica classe con
   * il testo dei privilegi **in casa**, in `pugilist-testo.ts`: senza, le sue
   * voci sarebbero nomi che non si aprono su niente.
   *
   * Iron Chin (CA con Costituzione al posto di Destrezza, armatura leggera o
   * niente) non ha bisogno di codice: `acAbilities` in rules.ts ha già i campi
   * `acAbility`/`acExtraAbility`, e il commento lì nominava questa classe da
   * prima che esistesse.
   */
  pugilist: {
    label: "Pugilist",
    hitDie: 8,
    saves: ["for", "cos"],
    caster: "none",
    spellcastingAbility: null,
  },
  paladino: {
    label: "Paladino",
    hitDie: 10,
    saves: ["sag", "car"],
    caster: "half",
    spellcastingAbility: "car",
  },
  ranger: {
    label: "Ranger",
    hitDie: 10,
    saves: ["for", "des"],
    caster: "half",
    spellcastingAbility: "sag",
  },
  stregone: {
    label: "Stregone",
    hitDie: 6,
    saves: ["cos", "car"],
    caster: "full",
    spellcastingAbility: "car",
  },
  warlock: {
    label: "Warlock",
    hitDie: 8,
    saves: ["sag", "car"],
    caster: "pact",
    spellcastingAbility: "car",
  },
} as const satisfies Record<
  string,
  {
    label: string;
    hitDie: number;
    saves: readonly Ability[];
    caster: CasterKind;
    spellcastingAbility: Ability | null;
  }
>;

export type ClassId = keyof typeof CLASSES;

/** Specie del PHB 2024. Nomi italiani, chiavi stabili per il database. */
export const SPECIES = {
  aasimar: "Aasimar",
  dragonide: "Dragonide",
  nano: "Nano",
  elfo: "Elfo",
  gnomo: "Gnomo",
  golia: "Golia",
  halfling: "Halfling",
  umano: "Umano",
  orco: "Orco",
  tiefling: "Tiefling",
} as const;

export type SpeciesId = keyof typeof SPECIES;

/** I 16 background del PHB 2024. */
export const BACKGROUNDS = {
  accolito: "Accolito",
  artigiano: "Artigiano",
  ciarlatano: "Ciarlatano",
  contadino: "Contadino",
  criminale: "Criminale",
  eremita: "Eremita",
  guardia: "Guardia",
  guida: "Guida",
  intrattenitore: "Intrattenitore",
  marinaio: "Marinaio",
  mercante: "Mercante",
  nobile: "Nobile",
  saggio: "Saggio",
  scriba: "Scriba",
  soldato: "Soldato",
  viandante: "Viandante",
} as const;

export type BackgroundId = keyof typeof BACKGROUNDS;

/** Lingue: tabelle Standard e Rare del manuale. */
export const LANGUAGES = {
  standard: [
    "Comune",
    "Linguaggio dei Segni Comune",
    "Draconico",
    "Nanico",
    "Elfico",
    "Gigante",
    "Gnomesco",
    "Goblin",
    "Halfling",
    "Orchesco",
  ],
  rare: [
    "Abissale",
    "Celestiale",
    "Linguaggio Profondo",
    "Druidico",
    "Infernale",
    "Primordiale",
    "Silvano",
    "Gergo Ladresco",
    "Sottocomune",
  ],
} as const;

export const ARMORS = {
  imbottita: { label: "Imbottita", type: "leggera", base: 11, stealthDisadvantage: true },
  cuoio: { label: "Cuoio", type: "leggera", base: 11 },
  cuoioBorchiato: { label: "Cuoio Borchiato", type: "leggera", base: 12 },
  pelle: { label: "Pelle", type: "media", base: 12 },
  camicaDiMaglia: { label: "Camicia di Maglia", type: "media", base: 13 },
  cottaDiScaglie: { label: "Cotta di Scaglie", type: "media", base: 14, stealthDisadvantage: true },
  corazzaDiPiastre: { label: "Corazza di Piastre", type: "media", base: 14 },
  mezzaArmatura: { label: "Mezza Armatura", type: "media", base: 15, stealthDisadvantage: true },
  maglaDiAnelli: { label: "Maglia ad Anelli", type: "pesante", base: 14, stealthDisadvantage: true },
  cottaDiMaglia: {
    label: "Cotta di Maglia",
    type: "pesante",
    base: 16,
    strengthRequirement: 13,
    stealthDisadvantage: true,
  },
  corazzaDiStrisce: {
    label: "Corazza a Strisce",
    type: "pesante",
    base: 17,
    strengthRequirement: 15,
    stealthDisadvantage: true,
  },
  armaturaCompleta: {
    label: "Armatura Completa",
    type: "pesante",
    base: 18,
    strengthRequirement: 15,
    stealthDisadvantage: true,
  },
} as const satisfies Record<
  string,
  {
    label: string;
    type: "leggera" | "media" | "pesante";
    base: number;
    strengthRequirement?: number;
    stealthDisadvantage?: boolean;
  }
>;

export type ArmorId = keyof typeof ARMORS;

/** Destrezza applicabile alla CA per tipo di armatura. `null` = illimitata. */
export const DEX_CAP_BY_ARMOR_TYPE = {
  leggera: null,
  media: 2,
  pesante: 0,
} as const;

export const SHIELD_BONUS = 2;

/**
 * Slot incantesimi per livello di lanciatore (1-20), indice 0 = slot di 1° livello.
 * Vale sia per la classe singola a progressione piena sia per il multiclasse.
 */
export const SPELL_SLOTS: readonly (readonly number[])[] = [
  [2, 0, 0, 0, 0, 0, 0, 0, 0],
  [3, 0, 0, 0, 0, 0, 0, 0, 0],
  [4, 2, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 2, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 1, 0, 0, 0, 0, 0],
  [4, 3, 3, 2, 0, 0, 0, 0, 0],
  [4, 3, 3, 3, 1, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

/** Magia del Patto del Warlock: [numero slot, livello slot] per livello di classe 1-20. */
export const PACT_MAGIC: readonly (readonly [slots: number, level: number])[] = [
  [1, 1], [2, 1], [2, 2], [2, 2], [2, 3], [2, 3], [2, 4], [2, 4], [2, 5], [2, 5],
  [3, 5], [3, 5], [3, 5], [3, 5], [3, 5], [3, 5], [4, 5], [4, 5], [4, 5], [4, 5],
];

/** I tipi di danno del manuale: lista chiusa, quindi select e non testo libero. */
export const DAMAGE_TYPES = [
  "Acido",
  "Contundente",
  "Da freddo",
  "Da fulmine",
  "Da forza",
  "Da tuono",
  "Necrotico",
  "Perforante",
  "Psichico",
  "Radiante",
  "Taglienti",
  "Veleno",
  "Fuoco",
] as const;

export const CONDITIONS = [
  "Accecato",
  "Affascinato",
  "Assordato",
  "Avvelenato",
  "Incapacitato",
  "Invisibile",
  "Paralizzato",
  "Pietrificato",
  "Prono",
  "Spaventato",
  "Stordito",
  "Trattenuto",
  "Afferrato",
  "Incosciente",
] as const;

/**
 * Da dove arriva un privilegio.
 *
 * Non è un vincolo: il campo resta testo libero, perché una classe di terze parti
 * può chiamare le sue cose come vuole. Serve a due scopi: suggerire le voci
 * standard mentre si compila, e dare un ordine ai gruppi sulla scheda — prima
 * quello che il personaggio *è*, poi quello che ha scelto, poi la roba che porta
 * addosso.
 */
export const FEATURE_SOURCES = ["Classe", "Sottoclasse", "Specie", "Background", "Talento", "Oggetto"] as const;

/** Gruppo di coda per i privilegi senza origine o con un'origine fuori elenco. */
export const FEATURE_SOURCE_OTHER = "Altro";

/** Esaurimento 2024: ogni livello dà -2 ai tiri di d20 e -1,5m alla velocità. Livello 6 = morte. */
export const EXHAUSTION_MAX = 6;
export const EXHAUSTION_D20_PENALTY_PER_LEVEL = 2;

export const ALIGNMENTS = [
  "Legale Buono", "Neutrale Buono", "Caotico Buono",
  "Legale Neutrale", "Neutrale", "Caotico Neutrale",
  "Legale Malvagio", "Neutrale Malvagio", "Caotico Malvagio",
] as const;

/** Valuta, in rapporto a monete d'oro. */
export const CURRENCY = {
  pr: { label: "Rame", perGold: 100 },
  pa: { label: "Argento", perGold: 10 },
  pe: { label: "Electrum", perGold: 2 },
  po: { label: "Oro", perGold: 1 },
  pp: { label: "Platino", perGold: 0.1 },
} as const;

export type CurrencyId = keyof typeof CURRENCY;
