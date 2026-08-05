import { classInfo, type AsiScelta, type Character } from "./character.ts";
import { BACKGROUNDS, SKILLS, SPECIES, type Ability, type SkillId } from "./data.ts";
import {
  BACKGROUND_GRANTS,
  CLASS_FEATURES_EXTRA,
  SPECIES_TRAITS,
} from "./manual-data.generated.ts";
import { PUGILIST_FEATURES } from "./pugilist.ts";
import {
  CLASS_FEATURES,
  SPECIES_SRD,
  SUBCLASSES,
  SUBCLASS_FEATURES,
} from "./srd-data.generated.ts";
import { wikiTerm } from "../lib/wiki.ts";

/**
 * Privilegi delle classi che l'SRD non copre, da due fonti diverse:
 *
 * - `CLASS_FEATURES_EXTRA` è generato dal wiki (l'Artificiere) e porta **solo
 *   nomi**: da wikidot non si copia prosa, quindi niente chiave e niente testo;
 * - il Pugilist non ha nemmeno una pagina wiki, quindi il testo è in casa e le
 *   sue voci una chiave ce l'hanno.
 *
 * Sono due comportamenti diversi di proposito, non un'incoerenza: dipende da
 * cosa la fonte permette di tenere.
 */
const FUORI_SRD: Record<string, readonly { level: number; name: string; key?: string }[]> = {
  ...CLASS_FEATURES_EXTRA,
  pugilist: PUGILIST_FEATURES,
};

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

/** Normalizzazione unica: minuscole e senza spazi ai bordi. */
const etichettaNormale = (label: string) => label.trim().toLowerCase();

/**
 * Etichetta salvata nella scheda → chiave della tabella, o stringa vuota.
 *
 * Esiste perché la stessa risoluzione era scritta **tre volte con due regole
 * diverse**: qui dentro tollerante alle maiuscole, e in `sheet-form.tsx` e
 * `wizard-passi.tsx` con un `===` esatto (la seconda una copia della prima con un
 * altro nome). Una scheda con la specie salvata «dragonide» o «Dragonide » vedeva
 * il pannello «Dal manuale» trovare i tratti e i select del form e del wizard
 * ripartire da «— scegli —».
 *
 * Tollerante di proposito, e non «corretto» stringendo tutti a `===`: le
 * etichette nel database sono state scritte in mesi diversi, e una scheda che
 * funziona non deve smettere perché qualcuno ha battuto uno spazio di troppo.
 */
export function chiavePerEtichetta(tabella: Record<string, string>, label?: string): string {
  if (!label?.trim()) return "";
  const q = etichettaNormale(label);
  return Object.entries(tabella).find(([, v]) => etichettaNormale(v) === q)?.[0] ?? "";
}

/**
 * Una voce da mostrare: un nome, il livello quando ce l'ha, e la chiave del testo
 * quando esiste.
 *
 * `key` è **opzionale** e non per pigrizia: i benefici di un background e i tratti
 * dell'Aasimar non hanno testo SRD, e devono passare per lo stesso renderer di
 * quelli che ce l'hanno.
 */
export type ManualItem = { name: string; level?: number; key?: string };

export type ManualGroup = {
  /** Da dove viene: «Guerriero», «Dragonide», «Accolito». */
  source: string;
  /** Pagina da aprire per leggere cosa fanno: la classe, la specie, il background. */
  term: string;
  /** Nomi, col livello quando ce l'hanno e la chiave del testo quando esiste. */
  items: ManualItem[];
};

/**
 * Privilegi di una classe fino a un livello, per chiave dell'app.
 *
 * Esiste in questa forma perché il form ha già la chiave dal `<select>`: le
 * funzioni basate su `Character` più sotto fanno il giro etichetta → chiave, che
 * lì sarebbe al contrario e costringerebbe a costruire un `Character` finto.
 */
export function classFeatures(classId: string, level: number): ManualItem[] {
  const srd = CLASS_FEATURES[classId];
  if (srd) {
    return srd.filter((f) => f.level <= level).map((f) => ({ name: f.name, level: f.level, key: f.key }));
  }

  // Ripiego per le classi che l'SRD non copre. La chiave la portano solo quelle
  // di cui abbiamo anche il testo (il Pugilist): per l'Artificiere resta
  // `undefined`, ed è la stessa forma dell'Aasimar in `speciesTraits` — un nome
  // e un link valgono più di niente.
  return (FUORI_SRD[classId] ?? [])
    .filter((f) => f.level <= level)
    .map((f) => ({ name: f.name, level: f.level, key: f.key }));
}

/**
 * Sottoclassi che l'app sa descrivere, per classe. Vuoto = nessuna, e il campo
 * sulla scheda resta testo libero.
 *
 * L'SRD ne copre **una per classe**; il PHB ne ha quattro. Chi gioca le altre
 * scrive il nome a mano e non vede i loro privilegi: un elenco che si ferma alla
 * prima sarebbe peggio, perché sembrerebbe completo.
 */
export function subclassesFor(classId: string): readonly { key: string; name: string }[] {
  return SUBCLASSES[classId] ?? [];
}

/**
 * Privilegi della sottoclasse fino al livello raggiunto.
 *
 * `subclass` nella scheda è l'**etichetta** e non una chiave: le schede scritte
 * prima di questa tabella hanno lì dentro quello che il giocatore ha battuto, e
 * una migrazione per un campo di testo sarebbe più rischiosa del problema.
 * L'abbinamento è quindi per nome, tollerante a maiuscole e spazi come
 * `chiavePerEtichetta` — e chi ha scritto una sottoclasse fuori SRD semplicemente
 * non trova niente, che è il comportamento voluto.
 */
export function subclassFeatures(classId: string, subclass: string, level: number): ManualItem[] {
  const q = etichettaNormale(subclass ?? "");
  if (!q) return [];

  const trovata = subclassesFor(classId).find((s) => etichettaNormale(s.name) === q);
  if (!trovata) return [];

  return (SUBCLASS_FEATURES[trovata.key] ?? [])
    .filter((f) => f.level <= level)
    .map((f) => ({ name: f.name, level: f.level, key: f.key }));
}

/**
 * A quali livelli questo personaggio prende un Aumento dei Punteggi di
 * Caratteristica, una voce per classe.
 *
 * Derivati e non scritti a mano: i livelli stanno già nei privilegi (4, 8, 12,
 * 16 per tutti, e **6 e 14 in più per il Guerriero**), e una tabella accanto ai
 * dati dimenticherebbe proprio quell'eccezione.
 *
 * Nel multiclasse ogni classe porta i suoi: un Guerriero 4 / Mago 4 ha due ASI,
 * non uno — è il livello **di classe** che conta, non il totale.
 */
export function asiSlots(c: Character): { classId: string; level: number }[] {
  const out: { classId: string; level: number }[] = [];

  for (const cl of c.classes) {
    for (const f of classFeatures(cl.classId, cl.level)) {
      if (f.name === "Ability Score Improvement" && f.level !== undefined) {
        out.push({ classId: cl.classId, level: f.level });
      }
    }
  }

  return out.sort((a, b) => a.level - b.level || a.classId.localeCompare(b.classId, "it"));
}

/**
 * La scelta salvata per un ASI, se c'è.
 *
 * L'abbinamento è per classe **e** livello: nel multiclasse «il 4°» da solo non
 * identifica niente.
 */
export function asiFor(c: Character, classId: string, level: number): AsiScelta | undefined {
  return (c.asi ?? []).find((s) => s.classId === classId && s.level === level);
}

/**
 * Controlla i punti di un ASI: **+2 su una** o **+1 su due**, e nient'altro.
 *
 * Regola diversa da quella dell'origine, che ammette anche «+1 a tutte tre» e
 * solo fra le tre del background: sono due cose che si somigliano e non sono la
 * stessa, quindi due funzioni invece di un parametro.
 *
 * Restituisce la frase da mostrare, o `null` se va bene.
 */
export function asiBoostsError(boosts: Partial<Record<Ability, number>>): string | null {
  const valori = Object.entries(boosts).filter(([, n]) => n && n > 0);
  if (valori.length === 0) return null; // Non compilato: legittimo.

  const totale = valori.reduce((n, [, v]) => n + (v ?? 0), 0);
  if (totale !== 2) return `L'aumento vale 2 punti in tutto, ne hai distribuiti ${totale}.`;

  const forma = valori
    .map(([, v]) => v ?? 0)
    .sort((a, b) => b - a)
    .join("+");
  if (forma !== "2" && forma !== "1+1") {
    return "Le forme ammesse sono +2 su una caratteristica, oppure +1 su due.";
  }

  return null;
}

/**
 * Quanti colpi dà l'azione di Attacco.
 *
 * Non c'è una tabella scritta a mano: i nomi stanno già nei privilegi di classe,
 * e in tutto l'SRD sono tre — «Extra Attack» al 5° per Barbaro, Monaco, Paladino
 * e Ranger (e per il Pugilist, dalla sua tabella), e per il solo Guerriero anche
 * «Two Extra Attacks» all'11° e «Three Extra Attacks» al 20°.
 *
 * Derivare invece di ricopiare tiene il numero giusto se un giorno i dati
 * cambiano: una tabella accanto ai dati diverge, e nessuno se ne accorge finché
 * qualcuno non tira due volte invece di tre.
 *
 * In multiclasse **non si sommano**: vince la migliore, com'è la regola.
 */
export function attacksPerAction(c: Character): number {
  let migliore = 1;

  for (const cl of c.classes) {
    for (const f of classFeatures(cl.classId, cl.level)) {
      if (f.name === "Three Extra Attacks") migliore = Math.max(migliore, 4);
      else if (f.name === "Two Extra Attacks") migliore = Math.max(migliore, 3);
      else if (f.name === "Extra Attack") migliore = Math.max(migliore, 2);
    }
  }

  return migliore;
}

/**
 * Tratti di una specie, taglia e velocità.
 *
 * Prima l'SRD, che porta anche il testo. L'Aasimar non è nell'SRD 5.2 e ripiega
 * sui nomi estratti da wikidot: senza `key`, quindi senza testo, che è
 * esattamente come deve comportarsi — un nome e un link valgono più di niente.
 */
export function speciesTraits(
  speciesId: string,
): { tratti: ManualItem[]; taglia: string; velocita: string } | null {
  const srd = SPECIES_SRD[speciesId];
  if (srd) {
    return {
      tratti: srd.tratti.map((t) => ({ name: t.name, key: t.key })),
      taglia: srd.taglia,
      velocita: srd.velocita,
    };
  }

  const vecchio = SPECIES_TRAITS[speciesId];
  if (!vecchio || vecchio.tratti.length === 0) return null;
  return {
    tratti: vecchio.tratti.map((name) => ({ name })),
    taglia: vecchio.taglia,
    velocita: vecchio.velocita,
  };
}

/**
 * Privilegi delle classi fino al livello raggiunto, una voce per classe.
 * Un multiclasse ha due elenchi, ognuno fermo al proprio livello.
 */
export function classGroups(c: Character): ManualGroup[] {
  return c.classes
    .map((cl) => {
      const label = classInfo(cl).label;

      // Classe e sottoclasse in un elenco solo, ordinato per livello: «cosa
      // prendo al 6°» è una domanda sola, e due liste separate la farebbero
      // cercare in due posti.
      const items = [
        ...classFeatures(cl.classId, cl.level),
        ...subclassFeatures(cl.classId, cl.subclass ?? "", cl.level),
      ].sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name, "en"));

      return {
        source: `${label} ${cl.level}${cl.subclass ? ` · ${cl.subclass}` : ""}`,
        // Il Pugilist è di terze parti e sul wiki non c'è: senza `term` il chip
        // «cerca» non compare, invece di portare a una ricerca che non troverà
        // niente. Il suo testo è in casa, quindi non c'è nessuno da mandare fuori.
        term: wikiTerm(label) ? label : "",
        items,
      };
    })
    .filter((g) => g.items.length > 0);
}

/** Tratti della specie: nessun livello, li hai dal primo. */
export function speciesGroup(c: Character): ManualGroup | null {
  if (!c.species) return null;
  const dati = speciesTraits(chiavePerEtichetta(SPECIES, c.species));
  if (!dati) return null;

  return { source: c.species, term: c.species, items: dati.tratti };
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
  return backgroundOf(chiavePerEtichetta(BACKGROUNDS, c.background));
}

/** Cosa dà un background, per chiave. L'etichetta la risolve da BACKGROUNDS. */
export function backgroundOf(backgroundId: string): BackgroundGrants | null {
  const dati = BACKGROUND_GRANTS[backgroundId];
  const label = BACKGROUNDS[backgroundId as keyof typeof BACKGROUNDS];
  if (!dati || !label) return null;

  return {
    label,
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
