import { classInfo, type Character } from "./character.ts";
import { BACKGROUNDS, SKILLS, SPECIES, type Ability, type SkillId } from "./data.ts";
import { BACKGROUND_GRANTS, CLASS_FEATURES, SPECIES_TRAITS } from "./manual-data.generated.ts";

/**
 * Cosa il manuale concede a questo personaggio.
 *
 * La scheda sa già che sei un Guerriero di 5° livello Dragonide con background
 * Accolito: da lì l'elenco di ciò che ti spetta si ricava, invece di farlo
 * digitare. Qui ci sono solo **nomi** — quelli presi dalle pagine del wiki dallo
 * script scripts/manual-data.ts — e il testo resta un link.
 *
 * Niente di tutto questo viene salvato nella scheda: si ricalcola a ogni render
 * dai campi che ci sono già, così salire di livello aggiorna l'elenco da sé.
 */

/** La scheda salva le etichette («Dragonide»), non le chiavi: serve la strada inversa. */
const perEtichetta = (mappa: Record<string, string>): Map<string, string> =>
  new Map(Object.entries(mappa).map(([id, label]) => [label.toLowerCase(), id]));

const SPECIE_PER_ETICHETTA = perEtichetta(SPECIES);
const BACKGROUND_PER_ETICHETTA = perEtichetta(BACKGROUNDS);

export type ManualGroup = {
  /** Da dove viene: «Guerriero», «Dragonide», «Accolito». */
  source: string;
  /** Pagina da aprire per leggere cosa fanno: la classe, la specie, il background. */
  term: string;
  /** Nomi, col livello quando ce l'hanno. */
  items: { name: string; level?: number }[];
};

/**
 * Privilegi delle classi fino al livello raggiunto, una voce per classe.
 * Un multiclasse ha due elenchi, ognuno fermo al proprio livello.
 */
export function classGroups(c: Character): ManualGroup[] {
  return c.classes
    .map((cl) => {
      const label = classInfo(cl).label;
      const tutti = CLASS_FEATURES[cl.classId] ?? [];
      const items = tutti
        .filter(([livello]) => livello <= cl.level)
        .map(([livello, name]) => ({ name, level: livello }));
      return { source: `${label} ${cl.level}`, term: label, items };
    })
    .filter((g) => g.items.length > 0);
}

/** Tratti della specie: nessun livello, li hai dal primo. */
export function speciesGroup(c: Character): ManualGroup | null {
  if (!c.species) return null;
  const id = SPECIE_PER_ETICHETTA.get(c.species.toLowerCase());
  const dati = id ? SPECIES_TRAITS[id] : undefined;
  if (!dati || dati.tratti.length === 0) return null;

  return {
    source: c.species,
    term: c.species,
    items: dati.tratti.map((name) => ({ name })),
  };
}

export type BackgroundGrants = {
  label: string;
  /** Le tre caratteristiche fra cui distribuire i punti dell'origine. */
  abilities: Ability[];
  /** Competenze in abilità concesse: chiavi dell'app, già pronte da confrontare. */
  skills: SkillId[];
  feat: string;
  tool: string;
};

/**
 * Cosa dà il background. Le tre caratteristiche sono quelle su cui la regola 2024
 * fa distribuire i punti dell'origine: +2 a una e +1 a un'altra, oppure +1 a
 * tutte tre.
 */
export function backgroundGrants(c: Character): BackgroundGrants | null {
  if (!c.background) return null;
  const id = BACKGROUND_PER_ETICHETTA.get(c.background.toLowerCase());
  const dati = id ? BACKGROUND_GRANTS[id] : undefined;
  if (!dati) return null;

  return {
    label: c.background,
    abilities: dati.caratteristiche.filter((a): a is Ability =>
      ["for", "des", "cos", "int", "sag", "car"].includes(a),
    ),
    skills: dati.abilita.filter((s): s is SkillId => s in SKILLS),
    feat: dati.talento,
    tool: dati.strumento,
  };
}

/** Vero se questa competenza in abilità arriva dal background. */
export function fromBackground(c: Character, skill: SkillId): boolean {
  return backgroundGrants(c)?.skills.includes(skill) ?? false;
}

export type OriginBoosts = Partial<Record<Ability, number>>;

/**
 * Controlla la distribuzione dei punti dell'origine secondo la regola 2024:
 * tre punti in tutto, o **+2 e +1** su due caratteristiche diverse, o **+1 a
 * tutte tre**, e solo fra le tre che il background elenca.
 *
 * Restituisce la frase da mostrare, oppure `null` se va bene. Una funzione che
 * spiega invece di dire solo sì o no: al tavolo serve sapere *cosa* manca.
 */
export function originBoostsError(c: Character, boosts: OriginBoosts): string | null {
  const valori = Object.entries(boosts).filter(([, n]) => n && n > 0);
  if (valori.length === 0) return null; // Non compilato: legittimo, non è un errore.

  const grants = backgroundGrants(c);
  if (!grants) return "Scegli prima un background: i punti dell'origine vengono da lì.";

  for (const [a] of valori) {
    if (!grants.abilities.includes(a as Ability)) {
      return `${grants.label} non permette punti su questa caratteristica: solo ${grants.abilities
        .map((x) => x.toUpperCase())
        .join(", ")}.`;
    }
  }

  const totale = valori.reduce((n, [, v]) => n + (v ?? 0), 0);
  if (totale !== 3) return `I punti dell'origine sono 3 in tutto, ne hai distribuiti ${totale}.`;

  const distribuzione = valori
    .map(([, v]) => v ?? 0)
    .sort((a, b) => b - a)
    .join("+");

  // Le due sole forme ammesse. Un "+3" secco o un "+2 e +1" sulla stessa
  // caratteristica non esistono nelle regole.
  if (distribuzione !== "2+1" && distribuzione !== "1+1+1") {
    return "Le forme ammesse sono +2 e +1 su due caratteristiche, oppure +1 su tutte tre.";
  }

  return null;
}

/** Tiene solo i punti validi, per quando arrivano dal database o da un form. */
export function cleanOriginBoosts(c: Character, boosts: OriginBoosts): OriginBoosts {
  const grants = backgroundGrants(c);
  if (!grants) return {};

  const out: OriginBoosts = {};
  for (const a of grants.abilities) {
    const n = boosts[a];
    if (n === 1 || n === 2) out[a] = n;
  }
  return out;
}
