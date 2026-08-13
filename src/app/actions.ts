"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  emptyCharacter,
  type Character,
  type CustomClass,
  type Proficiency,
} from "@/game/character.ts";
import {
  fromJson,
  int,
  parseAttacks,
  parseAsi,
  parseClasses,
  parseFeatures,
  hydrateCharacter,
  parseInventory,
  parseSpells,
  portraitPath,
} from "@/game/parse.ts";
import {
  ABILITIES,
  ALIGNMENTS,
  ARMORS,
  BACKGROUNDS,
  CLASSES,
  CONDITIONS,
  CURRENCY,
  EXHAUSTION_MAX,
  SKILLS,
  SPECIES,
  type Ability,
  type BackgroundId,
  type CurrencyId,
  type SkillId,
  type SpeciesId,
} from "@/game/data.ts";
import {
  activeCombatant,
  advance,
  clearTurnUse,
  parseCombatants,
  removeCombatant,
  rewind,
  sortByInitiative,
  type Combatant,
  type Encounter,
  type Uso,
} from "@/game/encounter.ts";
import { applyDeathRoll, isValidD20 } from "@/game/d20.ts";
import { CREATURE } from "@/game/bestiario.generated.ts";
import {
  markDeathSave,
  restoreHitDie,
  setConcentration,
  setInspiration,
  spendHitDie,
  spendSlot,
  spendPactSlot,
  spendFeatureUse,
  syncCharacter,
  type DeathSaveKind,
} from "@/game/resources.ts";
import { abilityMod, abilityScore, armorClass, initiative, longRest, maxHp, shortRest } from "@/game/rules.ts";
import { cleanOriginBoosts, originBoostsError, type OriginBoosts } from "@/game/manual.ts";
import { tocFromOutline, type OutlineEntry } from "@/lib/manual-index";
import { manualUrl } from "@/lib/manuals";
import { extractOutline } from "@/lib/manual-outline";
import { BUCKET_MANUALI } from "@/lib/storage";
import { BUCKET_MAPPE, mappaPath } from "@/lib/mappe";
import { isStatoQuest } from "@/lib/quest";
import { LUNGHEZZA_CODICE, normalizzaCodice } from "@/lib/campagna";
import { currentMember, listMembers } from "@/lib/data";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Le scritture passano tutte da qui. La RLS decide chi può cosa
 * (proprietario o DM): il controllo sta nel database, non in questo file.
 */

export type StatoAccesso = { errore?: string };

/**
 * Accesso con email e password: gli account li crea il DM dalla dashboard
 * Supabase (Users → Add user → Auto Confirm). Niente magic link, perché
 * l'invio email del piano gratuito è limitato a poche email l'ora e a inizio
 * sessione entrano tutti insieme.
 */
export async function accedi(_prev: StatoAccesso, formData: FormData): Promise<StatoAccesso> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { errore: "Servono email e password." };

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  // Messaggio generico di proposito: non diciamo se è l'email o la password a essere sbagliata.
  if (error) return { errore: "Email o password non validi." };

  redirect("/");
}

export async function esci() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}

/**
 * A chi va una scheda: l'utente scelto se chi chiede è il DM ed è davvero uno
 * del tavolo, altrimenti chi ha chiesto.
 *
 * Il controllo sull'appartenenza non è ridondante con la RLS: `characters_insert`
 * e `characters_update` verificano che a scrivere sia il DM, **non** che l'uuid
 * scritto sia di un membro. Un uuid a caso passerebbe le politiche e lascerebbe
 * una scheda che non è di nessuno: visibile a tutti, scrivibile dal solo DM, e
 * senza un modo ovvio per accorgersene.
 */
async function risolviProprietario(
  scelto: FormDataEntryValue | null,
  chiChiede: string,
): Promise<{ userId: string; playerName: string | null }> {
  const id = String(scelto ?? "").trim();
  if (!id || id === chiChiede) return { userId: chiChiede, playerName: null };

  const io = await currentMember();
  if (io?.role !== "dm") return { userId: chiChiede, playerName: null };

  const membro = (await listMembers()).find((m) => m.user_id === id);
  if (!membro) return { userId: chiChiede, playerName: null };

  return { userId: membro.user_id, playerName: membro.display_name?.trim() || null };
}

export async function creaPersonaggio(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim() || "Nuovo personaggio";
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // A chi va la scheda. Il DM sceglie dal select, chiunque altro la fa sua: il
  // campo `owner` glielo ignoriamo qui, e `characters_insert` lo rifiuterebbe
  // comunque — la regola sta nel database, questo evita solo un errore inutile.
  const destinatario = await risolviProprietario(formData.get("owner"), user.id);

  // Un personaggio nuovo nasce con i PF pieni, non a zero: 0/10 lo mostrerebbe "a terra".
  const base = { ...emptyCharacter(crypto.randomUUID(), name), name };
  const character: Character = {
    ...base,
    hp: { ...base.hp, current: maxHp(base).value },
    // `playerName` risponde a «di chi è questa scheda» nella lista, `owner_id` a
    // «chi può scriverla»: se il DM ha appena detto a chi la affida, le due
    // risposte partono uguali invece di lasciarne una da riempire a mano.
    ...(destinatario.playerName ? { playerName: destinatario.playerName } : {}),
  };
  const { data, error } = await supabase
    .from("characters")
    .insert({ owner_id: destinatario.userId, name, data: character })
    .select("id")
    .single();

  if (error) throw new Error(`Creazione fallita: ${error.message}`);
  revalidatePath("/");
  // Alla guida e non alla scheda: un personaggio appena nato ha caratteristiche a
  // 10 e nessuna specie, e la scheda vuota non dice da dove cominciare. Chi la
  // vuole saltare esce con un link.
  redirect(`/scheda/${data.id}/crea?passo=1`);
}

/**
 * Un PNG: il capitano dei banditi, l'oste. Sopravvive allo scontro, al contrario
 * del mostro improvvisato che vive dentro `encounters.combatants`.
 *
 * Il controllo che solo il DM possa farlo **non è qui**: `characters_insert`
 * richiede già `kind = 'pg' or public.is_dm()`, quindi un giocatore che chiamasse
 * questa azione verrebbe respinto dal database. Duplicare la regola in un `if`
 * significherebbe avere due posti che possono divergere.
 *
 * Va alla scheda e non alla guida: un PG nuovo ha bisogno di specie, classe e
 * punteggi, un oste no. Per i PNG che le statistiche ce l'hanno resta «Guidami».
 */
export async function creaPng(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim() || "Nuovo PNG";
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const base = { ...emptyCharacter(crypto.randomUUID(), name), name };
  const character: Character = { ...base, hp: { ...base.hp, current: maxHp(base).value } };
  const { data, error } = await supabase
    .from("characters")
    .insert({ owner_id: user.id, name, data: character, kind: "png" })
    .select("id")
    .single();

  if (error) throw new Error(`Creazione fallita: ${error.message}`);
  revalidatePath("/png");
  redirect(`/scheda/${data.id}`);
}

/**
 * PNG narrativo: cambia solo come lo elenca /png, non la scheda.
 *
 * Sta sulla riga della lista e non nel form di modifica perché è l'unico posto
 * dove la distinzione si vede, e perché `SheetForm` serve anche i PG e non ha
 * motivo di conoscere il `kind`.
 */
export async function impostaNarrativo(id: string, value: boolean) {
  await mutateCharacter(id, (c) => ({ ...c, narrative: value }));
  revalidatePath("/png");
}

/**
 * Rivela un PNG al party: da qui in poi compare in `/incontrati`.
 *
 * Non allarga niente lato permessi — la riga resta invisibile ai giocatori. È la
 * funzione `png_rivelati()` a leggere questo campo e a far uscire cinque colonne
 * e non la scheda.
 */
/**
 * Una nota su un PNG. `author_id` lo mette il server dalla sessione, non il
 * client: la politica di inserimento richiede `author_id = auth.uid()`, quindi
 * un client che provasse a firmarsi con l'id di un altro verrebbe respinto dal
 * database — ma non gli si dà nemmeno modo di provarci.
 */
export async function aggiungiNotaPng(pngId: string, body: string, shared: boolean) {
  const testo = body.trim().slice(0, 2000);
  if (!testo) return { errore: "La nota è vuota." };

  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { errore: "Sessione scaduta: rientra." };

  const { error } = await supabase
    .from("png_notes")
    .insert({ png_id: pngId, author_id: user.id, body: testo, shared });

  if (error) return { errore: `Salvataggio fallito: ${error.message}` };
  revalidatePath("/incontrati");
  return {};
}

/** Chi può cancellare lo decide la RLS: l'autore, o il DM. */
export async function eliminaNotaPng(id: string) {
  const supabase = await supabaseServer();
  const { error } = await supabase.from("png_notes").delete().eq("id", id);

  if (error) return { errore: `Eliminazione fallita: ${error.message}` };
  revalidatePath("/incontrati");
  return {};
}

export async function impostaRivelato(id: string, value: boolean) {
  await mutateCharacter(id, (c) => ({ ...c, revealed: value }));
  revalidatePath("/png");
  revalidatePath("/incontrati");
}

// --- Wizard di creazione, un'azione per passo -----------------------------
//
// Ogni passo salva appena lo si lascia, così ricaricare non perde niente e non
// serve una tabella di bozze: il wizard modifica un personaggio vero. Passano
// tutte da `mutateCharacter`, quindi la RLS decide chi può scrivere.

/** Passo 1. La scheda salva l'etichetta («Dragonide»), non la chiave. */
export async function salvaPassoSpecie(id: string, speciesId: string) {
  const label = SPECIES[speciesId as keyof typeof SPECIES];
  if (speciesId && !label) return { errore: "Specie sconosciuta." };
  await mutateCharacter(id, (c) => ({ ...c, species: label }));
  return {};
}

/**
 * Passo 2. **Il livello non si tocca**: il wizard gira anche su personaggi
 * esistenti, e cambiare classe a un 5° livello non deve riportarlo a 1. La strada
 * facile — riscrivere `classes: [{ classId, level: 1 }]` — lo azzererebbe in
 * silenzio.
 */
export async function salvaPassoClasse(
  id: string,
  classId: string,
  custom: CustomClass | null,
) {
  // Una classe fuori manuale non sta in CLASSES, e porta i suoi numeri con sé:
  // rifiutarla era ciò che rendeva la guida un vicolo cieco per chi gioca il
  // Pugilist. Passa se è ufficiale **oppure** se arriva con dei numeri validi.
  const ufficiale = classId in CLASSES;
  const suoi = custom ? parseClasses([{ classId, level: 1, custom }])[0]?.custom : undefined;
  if (!ufficiale && !suoi) return { errore: "Classe sconosciuta, o senza i suoi numeri." };

  await mutateCharacter(id, (c) => {
    const [prima, ...resto] = c.classes;
    return {
      ...c,
      classes: [
        {
          ...prima,
          classId,
          level: prima?.level ?? 1,
          // `custom` si azzera **solo** passando a una classe ufficiale. Prima lo
          // azzerava sempre, e chi aveva una classe di terze parti si vedeva
          // cancellare dado vita, tiri salvezza e progressione da incantatore —
          // cioè i numeri da cui dipendono PF, TS e slot.
          custom: ufficiale ? undefined : suoi,
        },
        ...resto,
      ],
    };
  });
  return {};
}

/**
 * Passo 3. I punteggi come sono usciti dai dadi sul tavolo.
 *
 * Sei numeri liberi e non un array da distribuire: al tavolo si tira, e quello
 * che esce si scrive. Stesso intervallo del form di modifica (1-30) invece di
 * stringere a 3-18: un DM che concede un 20 o una rigiocata non deve trovarsi
 * l'app che dice no.
 *
 * Sono i punteggi **base**: i tre punti del background arrivano al passo dopo e
 * vivono in `originBoosts`, così cambiare origine non costringe a rifare i conti.
 */
export async function salvaPassoPunteggi(id: string, punteggi: Record<string, unknown>) {
  // `int` e `clamp` di parse.ts: un valore non numerico diventa il ripiego invece
  // di finire NaN nella scheda.
  const abilities = Object.fromEntries(
    ABILITIES.map((a) => [a, clamp(int(punteggi[a], 10), 1, 30)]),
  ) as Character["abilities"];

  await mutateCharacter(id, (c) => ({ ...c, abilities }));
  return {};
}

/** Passo 4. Background e i tre punti dell'origine, che dipendono da lui. */
export async function salvaPassoBackground(id: string, backgroundId: string, boosts: OriginBoosts) {
  const label = BACKGROUNDS[backgroundId as keyof typeof BACKGROUNDS];
  if (backgroundId && !label) return { errore: "Background sconosciuto." };

  // I punti si ripuliscono contro il background **nuovo**, non quello vecchio:
  // cambiando origine, punti su caratteristiche non più permesse devono cadere.
  await mutateCharacter(id, (c) => {
    const next = { ...c, background: label };
    return { ...next, originBoosts: cleanOriginBoosts(next, boosts) };
  });
  return {};
}

export async function salvaScheda(id: string, character: Character) {
  const supabase = await supabaseServer();
  const { error } = await supabase
    .from("characters")
    .update({ name: character.name, data: character })
    .eq("id", id);

  if (error) throw new Error(`Salvataggio fallito: ${error.message}`);
  revalidatePath(`/scheda/${id}`);
  revalidatePath("/");
}

// --- Modifica della scheda ------------------------------------------------

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function num(fd: FormData, name: string, fallback: number): number {
  const raw = fd.get(name);
  if (raw === null || raw === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function text(fd: FormData, name: string): string {
  return String(fd.get(name) ?? "").trim();
}

function prof(fd: FormData, name: string): Proficiency {
  const n = num(fd, name, 0);
  return n === 1 || n === 2 ? n : 0;
}

/** Legge una lista dal campo nascosto e la ricostruisce con il validatore di turno. */
function list<T>(fd: FormData, name: string, parse: (raw: unknown) => T[]): T[] {
  return parse(fromJson(fd.get(name)?.toString()));
}

export type StatoSalvataggio = { errore?: string };

/**
 * Salva la scheda dal form. Tutto ciò che arriva dal browser viene validato qui:
 * la RLS decide *chi* può scrivere, non *cosa* è un valore sensato.
 * Liste (inventario, incantesimi, attacchi, privilegi) e override non passano
 * da questo form: si conservano quelli già salvati.
 */
export async function salvaModifiche(
  id: string,
  _prev: StatoSalvataggio,
  formData: FormData,
): Promise<StatoSalvataggio> {
  const supabase = await supabaseServer();

  const { data: row, error: readError } = await supabase
    .from("characters")
    .select("data")
    .eq("id", id)
    .maybeSingle();
  if (readError) return { errore: `Lettura fallita: ${readError.message}` };
  if (!row) return { errore: "Questa scheda non esiste più." };

  // Anche in scrittura: una riga con `data` incompleto altrimenti fa cadere
  // il salvataggio invece di sistemarsi.
  const previous = hydrateCharacter(row.data, id);

  const classes = list(formData, "classi", parseClasses);
  const asi = list(formData, "asi", parseAsi);
  if (classes.length === 0) return { errore: "Serve almeno una classe." };

  const totale = classes.reduce((sum, cl) => sum + cl.level, 0);
  if (totale > 20) return { errore: `${totale} livelli in totale: il massimo è 20.` };

  const abilities = Object.fromEntries(
    ABILITIES.map((a) => [a, clamp(num(formData, `car.${a}`, 10), 1, 30)]),
  ) as Character["abilities"];

  const saves = Object.fromEntries(
    ABILITIES.map((a) => [a, prof(formData, `ts.${a}`)]),
  ) as Character["saves"];

  const skills = Object.fromEntries(
    (Object.keys(SKILLS) as SkillId[])
      .map((s) => [s, prof(formData, `skill.${s}`)] as const)
      .filter(([, p]) => p > 0),
  ) as Character["skills"];

  // I tre punti dell'origine: solo caratteristiche vere e valori 0-2. La regola
  // (quanti e su quali) la controlla `originBoostsError` sulla scheda finita.
  const originBoosts = Object.fromEntries(
    ABILITIES.map((a) => [a, clamp(num(formData, `origine.${a}`, 0), 0, 2)] as const).filter(
      ([, v]) => v > 0,
    ),
  ) as Character["originBoosts"];

  const armorRaw = text(formData, "armatura");
  const armor = armorRaw in ARMORS ? (armorRaw as Character["armor"]) : null;

  /** Caratteristica scelta dal form, o il ripiego se il valore non esiste. */
  const ability = (name: string, fallback: Ability | null): Ability | null => {
    const v = text(formData, name);
    return (ABILITIES as readonly string[]).includes(v) ? (v as Ability) : fallback;
  };

  const speciesRaw = text(formData, "specie");
  const backgroundRaw = text(formData, "background");
  const alignmentRaw = text(formData, "allineamento");

  const next: Character = {
    ...previous,
    name: text(formData, "nome") || "Senza nome",
    playerName: text(formData, "giocatore") || undefined,
    species: speciesRaw in SPECIES ? SPECIES[speciesRaw as SpeciesId] : undefined,
    background: backgroundRaw in BACKGROUNDS ? BACKGROUNDS[backgroundRaw as BackgroundId] : undefined,
    alignment: (ALIGNMENTS as readonly string[]).includes(alignmentRaw) ? alignmentRaw : undefined,
    xp: Math.max(0, num(formData, "px", 0)),
    classes,
    abilities,
    originBoosts,
    asi,
    saves,
    skills,
    armor,
    shield: formData.get("scudo") === "on",
    acBonus: num(formData, "bonusCa", 0),
    acAbility: ability("caCaratteristica", "des") ?? "des",
    acExtraAbility: ability("caExtra", null),
    acExtraNoShield: formData.get("caExtraSenzaScudo") === "on",
    // I campi nuovi sostituiscono il vecchio: salvare una scheda la migra.
    unarmoredDefense: null,
    baseSpeed: clamp(num(formData, "velocita", 9), 0, 100),
    hp: {
      current: Math.max(0, num(formData, "pfAttuali", previous.hp.current)),
      temp: Math.max(0, num(formData, "pfTemporanei", 0)),
      ...(num(formData, "pfTirati", 0) > 0 ? { rolledMax: num(formData, "pfTirati", 0) } : {}),
    },
    exhaustion: clamp(num(formData, "esaurimento", 0), 0, EXHAUSTION_MAX),
    conditions: formData.getAll("condizione").map(String).filter((c) => (CONDITIONS as readonly string[]).includes(c)),
    currency: Object.fromEntries(
      (Object.keys(CURRENCY) as CurrencyId[])
        .map((k) => [k, Math.max(0, num(formData, `valuta.${k}`, 0))] as const)
        .filter(([, v]) => v > 0),
    ),
    inventory: list(formData, "inventario", parseInventory),
    attacks: list(formData, "attacchi", parseAttacks),
    spells: list(formData, "incantesimi", parseSpells),
    features: list(formData, "privilegi", parseFeatures),
    proficiencies: {
      armi: splitLines(formData, "armi"),
      armature: splitLines(formData, "armature"),
      strumenti: splitLines(formData, "strumenti"),
      lingue: formData.getAll("lingua").map(String),
    },
    personality: text(formData, "tratti") || undefined,
    ideals: text(formData, "ideali") || undefined,
    bonds: text(formData, "legami") || undefined,
    flaws: text(formData, "difetti") || undefined,
    backstory: text(formData, "storia") || undefined,
    allies: text(formData, "alleati") || undefined,
    notes: text(formData, "note") || undefined,
    // Il campo compare solo per i PNG, quindi su un PG `text` torna vuoto e
    // `previous.publicNotes` tiene: salvare una scheda di giocatore non cancella
    // le note pubbliche di nessuno.
    publicNotes: text(formData, "notePubbliche") || previous.publicNotes,
  };

  // La regola dei punti dell'origine si controlla sulla scheda come sarà
  // salvata: dipende dal background scelto in questo stesso salvataggio.
  const erroreOrigine = originBoostsError(next, next.originBoosts ?? {});
  if (erroreOrigine) return { errore: erroreOrigine };

  const { error } = await supabase
    .from("characters")
    .update({ name: next.name, data: next })
    .eq("id", id);
  if (error) return { errore: `Salvataggio fallito: ${error.message}` };

  revalidatePath(`/scheda/${id}`);
  revalidatePath("/");
  redirect(`/scheda/${id}`);
}

export type StatoAffidamento = { errore?: string; fatto?: string };

/**
 * Affida una scheda a un'altra persona del tavolo.
 *
 * Serve perché `owner_id` non era cambiabile da nessuna parte: una scheda creata
 * dal DM restava sua, e il giocatore non poteva scriversela nemmeno mesi dopo.
 * Le schede nate così prima di questa azione si sbloccano da qui.
 *
 * Il controllo che solo il DM possa farlo **non è qui**: sta nel `with check` di
 * `characters_update`, che dal proprietario accetta solo il proprio uuid. Qui si
 * controlla l'altra metà, quella che la RLS non può vedere — che l'uuid sia di
 * qualcuno del tavolo e non una stringa a caso.
 */
export async function affidaPersonaggio(
  id: string,
  _prev: StatoAffidamento,
  formData: FormData,
): Promise<StatoAffidamento> {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const scelto = text(formData, "owner");
  if (!scelto) return { errore: "Scegli a chi affidarla." };

  const destinatario = await risolviProprietario(scelto, user.id);
  if (destinatario.userId !== scelto) {
    return { errore: "Quella persona non è a questo tavolo." };
  }

  // La scheda si rilegge per scriverci dentro `playerName`: sta in `data`, che è
  // una colonna jsonb sola, quindi non si aggiorna un campo senza il resto.
  const { data: row, error: readError } = await supabase
    .from("characters")
    .select("data")
    .eq("id", id)
    .maybeSingle();
  if (readError) return { errore: `Lettura fallita: ${readError.message}` };
  if (!row) return { errore: "Questa scheda non esiste più." };

  const scheda = hydrateCharacter(row.data, id);
  const { data: aggiornate, error } = await supabase
    .from("characters")
    .update({
      owner_id: destinatario.userId,
      data: { ...scheda, playerName: destinatario.playerName ?? scheda.playerName },
    })
    .eq("id", id)
    .select("id");

  if (error) return { errore: `Non è stato possibile affidarla: ${error.message}` };
  // Un update rifiutato dalla RLS tocca zero righe **senza** dare errore: senza
  // questo controllo diremmo «fatto» a un giocatore che non ha cambiato niente.
  if (!aggiornate || aggiornate.length === 0) {
    return { errore: "Le schede le affida il Dungeon Master." };
  }

  revalidatePath("/");
  revalidatePath(`/scheda/${id}`);
  return { fatto: destinatario.playerName ?? "fatto" };
}

export type StatoEliminazione = { errore?: string };

/**
 * Cancella una scheda, per il DM.
 *
 * Non c'è storico da cui tornare (scelta scritta in supabase/schema.sql), quindi
 * la conferma non è un `confirm()` che si tocca per sbaglio: va scritto il nome
 * del personaggio. Il confronto lo fa il server, altrimenti sarebbe una
 * formalità aggirabile dal browser.
 *
 * La RLS lascia cancellare anche al proprietario; l'interfaccia lo offre solo al
 * DM, perché una scheda cancellata da un giocatore distratto è persa per tutti.
 */
export async function eliminaPersonaggio(
  id: string,
  _prev: StatoEliminazione,
  formData: FormData,
): Promise<StatoEliminazione> {
  const supabase = await supabaseServer();

  const { data: row, error: readError } = await supabase
    .from("characters")
    .select("name, data")
    .eq("id", id)
    .maybeSingle();
  if (readError) return { errore: `Lettura fallita: ${readError.message}` };
  if (!row) redirect("/");

  const atteso = (row.data as Character | null)?.name?.trim() || row.name.trim();
  const scritto = text(formData, "conferma");
  if (scritto.toLowerCase() !== atteso.toLowerCase()) {
    return { errore: `Per cancellare scrivi esattamente «${atteso}».` };
  }

  // `select` per accorgersi del rifiuto della RLS: un delete bloccato tocca zero
  // righe senza dare errore, e diremmo "cancellato" senza aver cancellato.
  const { data, error } = await supabase.from("characters").delete().eq("id", id).select("id");
  if (error) return { errore: `Eliminazione fallita: ${error.message}` };
  if (!data?.length) return { errore: "Solo il DM o il proprietario possono eliminare la scheda." };

  revalidatePath("/");
  redirect("/");
}

/** Campi a elenco: una voce per riga, più veloce da compilare al telefono di N input. */
function splitLines(fd: FormData, name: string): string[] {
  return String(fd.get(name) ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

// --- Combattimento --------------------------------------------------------

/**
 * Tutte le azioni sullo scontro sono riservate al DM dalla RLS: qui non si
 * ricontrolla il ruolo, si lascia parlare il database.
 */

/** Dado onesto: `Math.random` basterebbe, ma per un tiro tanto vale l'entropia buona. */
function roll(sides: number): number {
  return (crypto.getRandomValues(new Uint32Array(1))[0] % sides) + 1;
}

async function readEncounter(id: string): Promise<Encounter> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("encounters")
    .select("id, name, active, round, turn, combatants")
    .eq("id", id)
    .single();

  if (error) throw new Error(`Lettura scontro fallita: ${error.message}`);
  return { ...data, combatants: parseCombatants(data.combatants) };
}

async function writeEncounter(id: string, patch: Record<string, unknown>) {
  const supabase = await supabaseServer();
  const { error } = await supabase
    .from("encounters")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) throw new Error(`Aggiornamento scontro fallito: ${error.message}`);
  revalidatePath("/combattimento");
  revalidatePath("/");
}

/**
 * Apre uno scontro con i combattenti scelti. I PG partono a 0 e il DM scrive
 * quello che hanno tirato; ai PNG tira lui, che è la parte noiosa.
 */
export async function avviaScontro(formData: FormData) {
  const supabase = await supabaseServer();
  const ids = formData.getAll("combattente").map(String).filter(Boolean);
  if (ids.length === 0) return;

  const { data: rows, error: readError } = await supabase
    .from("characters")
    .select("id, name, kind, data")
    .in("id", ids);
  if (readError) throw new Error(`Lettura combattenti fallita: ${readError.message}`);

  const combatants: Combatant[] = (rows ?? []).map((row) => {
    const c = hydrateCharacter(row.data, row.id, row.name);
    const dex = abilityMod(abilityScore(c, "des"));
    return {
      id: crypto.randomUUID(),
      name: c.name || row.name,
      // I mostri li tira il DM una volta sola; i giocatori dettano il loro numero.
      initiative: row.kind === "png" ? roll(20) + dex : 0,
      kind: row.kind === "png" ? "png" : "pg",
      characterId: row.id,
      ac: armorClass(c).value,
    };
  });

  // Un solo scontro attivo: lo garantisce l'indice, ma va chiuso prima di aprirne un altro.
  await supabase.from("encounters").update({ active: false }).eq("active", true);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Nessun `select`: la pagina rilegge lo scontro attivo, l'id qui non serve.
  const { error } = await supabase.from("encounters").insert({
    name: String(formData.get("nome") ?? "").trim() || "Combattimento",
    combatants: sortByInitiative(combatants),
    created_by: user?.id ?? null,
  });

  if (error) throw new Error(`Apertura scontro fallita: ${error.message}`);
  revalidatePath("/combattimento");
  revalidatePath("/");
  redirect("/combattimento");
}

/** Iniziativa scritta a mano: cambia il numero e riordina la fila. */
export async function impostaIniziativa(id: string, combatantId: string, value: number) {
  const e = await readEncounter(id);
  const attivo = activeCombatant(e);

  const combatants = sortByInitiative(
    e.combatants.map((c) =>
      c.id === combatantId ? { ...c, initiative: Math.trunc(value) } : c,
    ),
  );

  // Riordinare sposta le posizioni: il turno segue la persona, non l'indice.
  const turn = attivo ? combatants.findIndex((c) => c.id === attivo.id) : e.turn;
  await writeEncounter(id, { combatants, turn });
}

export async function avanzaTurno(id: string) {
  const e = await readEncounter(id);
  const giro = advance(e);
  // Chi entra nel turno lo trova pulito. È l'unico posto dove l'azzeramento può
  // stare senza inventare un timer o un secondo evento.
  await writeEncounter(id, { ...giro, combatants: clearTurnUse(e.combatants, giro.turn) });
}

export async function indietroTurno(id: string) {
  const e = await readEncounter(id);
  const giro = rewind(e);
  await writeEncounter(id, { ...giro, combatants: clearTurnUse(e.combatants, giro.turn) });
}

/**
 * Segna o toglie un uso del turno sulla propria riga dello scontro.
 *
 * Passa dalla funzione `set_own_turn_use` e non da un update: `encounters_write`
 * è solo-DM, e il controllo su di chi sia la scheda sta là dentro, non qui.
 */
export async function segnaUso(characterId: string, uso: Uso, usato: boolean) {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("set_own_turn_use", {
    p_character_id: characterId,
    p_kind: uso,
    p_used: usato,
  });
  if (error) throw new Error(`Non è stato possibile segnarlo: ${error.message}`);

  revalidatePath("/combattimento");
  revalidatePath(`/scheda/${characterId}`);
}

/**
 * Lo stesso, per il DM dal tabellone. Passa da `writeEncounter` e non dalla
 * funzione SQL perché deve valere anche sui mostri, che una scheda non ce
 * l'hanno: `encounters_write` gli basta già, e a un giocatore la rifiuterebbe.
 */
export async function segnaUsoCombattente(
  id: string,
  combatantId: string,
  uso: Uso,
  usato: boolean,
) {
  const e = await readEncounter(id);
  await writeEncounter(id, {
    combatants: e.combatants.map((c) =>
      c.id === combatantId ? { ...c, usato: { ...c.usato, [uso]: usato } } : c,
    ),
  });
}

export async function rimuoviCombattente(id: string, combatantId: string) {
  const e = await readEncounter(id);
  await writeEncounter(id, removeCombatant(e, combatantId));
}

/** Aggiunge un mostro senza scheda: nome, iniziativa e, se serve, PF e CA. */
export async function aggiungiCombattente(id: string, formData: FormData) {
  const e = await readEncounter(id);
  const name = String(formData.get("nome") ?? "").trim();
  if (!name) return;

  const hp = Number(formData.get("pf")) || 0;
  // `ca` esisteva in `Combatant` da sempre ma il form non la leggeva: un mostro
  // improvvisato entrava senza classe armatura e il tabellone non aveva nulla da
  // mostrare.
  const ac = Number(formData.get("ca")) || 0;
  const nuovo: Combatant = {
    id: crypto.randomUUID(),
    name,
    initiative: Math.trunc(Number(formData.get("iniziativa")) || 0),
    kind: "png",
    ...(hp > 0 ? { hp, maxHp: hp } : {}),
    ...(ac > 0 ? { ac } : {}),
  };

  const attivo = activeCombatant(e);
  const combatants = sortByInitiative([...e.combatants, nuovo]);
  const turn = attivo ? combatants.findIndex((c) => c.id === attivo.id) : e.turn;

  await writeEncounter(id, { combatants, turn });
}

/**
 * Aggiunge una creatura dell'SRD scelta dalla ricerca.
 *
 * L'iniziativa la tira il **server**, `d20 + init`, come fa già `avviaScontro`
 * per i PNG: chi aggiunge un goblin a metà scontro non deve tirare a mano né
 * sapere la sua Destrezza, e due posti che tirano l'iniziativa in modi diversi
 * sono un modo per litigare al tavolo.
 *
 * Arriva la chiave e non i numeri: quelli si rileggono dalla tabella generata,
 * così un client che mandasse un goblin con 500 PF non verrebbe creduto.
 */
export async function aggiungiCreatura(id: string, chiave: string) {
  const creatura = CREATURE.find((c) => c.key === chiave);
  if (!creatura) return { errore: "Creatura sconosciuta." };

  const e = await readEncounter(id);
  const nuovo: Combatant = {
    id: crypto.randomUUID(),
    name: creatura.name,
    initiative: roll(20) + creatura.init,
    kind: "png",
    hp: creatura.hp,
    maxHp: creatura.hp,
    ac: creatura.ac,
  };

  const attivo = activeCombatant(e);
  const combatants = sortByInitiative([...e.combatants, nuovo]);
  const turn = attivo ? combatants.findIndex((c) => c.id === attivo.id) : e.turn;

  await writeEncounter(id, { combatants, turn });
  return {};
}

export async function terminaScontro(id: string) {
  await writeEncounter(id, { active: false });
  redirect("/");
}

// --- Modifiche puntuali durante il gioco ----------------------------------

/**
 * Legge la scheda, le applica una trasformazione pura e la riscrive.
 * Tutte le azioni da tavolo passano da qui: la logica sta in src/game, questo
 * file si occupa solo del viaggio verso il database.
 */
async function mutateCharacter(id: string, fn: (c: Character) => Character) {
  const supabase = await supabaseServer();

  // `maybeSingle` e non `single`: una scheda cancellata da un altro dispositivo
  // resta visibile su questo telefono finché non arriva l'aggiornamento, e
  // toccarne i PF faceva morire la pagina intera con «A server error occurred».
  // Non c'è niente da aggiornare: si esce, e il prossimo render la fa sparire.
  const { data: row, error: readError } = await supabase
    .from("characters")
    .select("data")
    .eq("id", id)
    .maybeSingle();
  if (readError) throw new Error(`Lettura scheda fallita: ${readError.message}`);
  if (!row) {
    revalidatePath("/");
    return;
  }

  // `syncCharacter` tiene le invarianti a ogni modifica: sopra zero PF i tiri
  // contro la morte non restano appesi, sotto zero cade la concentrazione.
  const { error } = await supabase
    .from("characters")
    .update({ data: syncCharacter(fn(hydrateCharacter(row.data, id))) })
    .eq("id", id);
  if (error) throw new Error(`Aggiornamento fallito: ${error.message}`);

  revalidatePath(`/scheda/${id}`);
  revalidatePath("/");
}

/**
 * Condizioni dal tavolo: il DM le mette e le toglie durante il combattimento
 * senza aprire il form di modifica.
 */
export async function aggiornaCondizioni(id: string, conditions: string[]) {
  await mutateCharacter(id, (c) => ({
    ...c,
    conditions: conditions.filter((x) => (CONDITIONS as readonly string[]).includes(x)),
  }));
}

/**
 * Il gesto più frequente del tavolo, quindi ha la sua azione:
 * aggiorna solo i PF senza riscrivere l'intera scheda.
 */
export async function aggiornaPf(id: string, current: number, temp = 0) {
  await mutateCharacter(id, (c) => ({
    ...c,
    hp: { ...c.hp, current: Math.max(0, current), temp: Math.max(0, temp) },
  }));
}

/** Spende o recupera uno slot incantesimo. */
export async function usaSlot(id: string, level: number, delta: number) {
  await mutateCharacter(id, (c) => spendSlot(c, level, delta));
}

/** Spende o recupera uno slot della Magia del Patto, separato dagli slot normali. */
export async function usaSlotPatto(id: string, delta: number) {
  await mutateCharacter(id, (c) => spendPactSlot(c, delta));
}

/**
 * Riposo breve: tornano gli slot del patto e le capacità che si recuperano
 * così. I PF no: quelli si riprendono spendendo Dadi Vita, uno alla volta.
 */
export async function riposoBreve(id: string) {
  await mutateCharacter(id, shortRest);
}

/** Riposo lungo: PF pieni, slot, metà dei Dadi Vita, un livello di esaurimento in meno. */
export async function riposoLungo(id: string) {
  await mutateCharacter(id, longRest);
}

/**
 * Riposo lungo per tutto il party, riservato al DM dalla RLS.
 *
 * A fine sessione sono sei schede da rimettere a posto: farlo una per una era
 * il momento peggiore dell'app. Le scritture sono una per personaggio perché
 * ogni scheda è un jsonb a sé; con sei personaggi non vale un'ottimizzazione.
 */
export async function riposoLungoParty() {
  const supabase = await supabaseServer();

  const { data: rows, error: readError } = await supabase
    .from("characters")
    .select("id, data")
    .eq("kind", "pg");
  if (readError) throw new Error(`Lettura party fallita: ${readError.message}`);

  for (const row of rows ?? []) {
    const { error } = await supabase
      .from("characters")
      .update({ data: longRest(hydrateCharacter(row.data, row.id)) })
      .eq("id", row.id);
    if (error) throw new Error(`Riposo fallito su una scheda: ${error.message}`);
  }

  revalidatePath("/");
}

/**
 * Inizia o interrompe una concentrazione. Il nome arriva dalla scheda, non da
 * un elenco chiuso: si può concentrarsi anche su qualcosa che non è un
 * incantesimo della lista.
 */
export async function impostaConcentrazione(id: string, spell: string | null) {
  await mutateCharacter(id, (c) => setConcentration(c, spell));
}

/** Ispirazione Eroica: la dà il DM, la spende il giocatore. */
export async function impostaIspirazione(id: string, value: boolean) {
  await mutateCharacter(id, (c) => setInspiration(c, value));
}

/**
 * Ritratto: arriva il percorso di un file già caricato nel bucket, come per i
 * manuali. Una server action accetta 1 MB di corpo, quindi l'immagine viaggia
 * dal browser allo storage e qui passa solo la stringa.
 *
 * Ha un'azione sua invece di stare nel form di modifica, come le condizioni e
 * l'ispirazione: si cambia la faccia dalla scheda normale e si vede subito,
 * senza entrare in modifica e senza premere Salva. Chi può scrivere lo decide la
 * RLS su `characters`, non questo file.
 */
export async function salvaRitratto(id: string, percorso: string): Promise<{ errore?: string }> {
  // Due controlli, due motivi diversi. La forma, perché questa stringa finirà in
  // un <img> visto da tutto il tavolo (vedi portraitPath in parse.ts).
  if (!portraitPath(percorso)) return { errore: "Percorso del ritratto non valido." };

  // La cartella, perché senza questo una scheda potrebbe puntare al file nella
  // cartella di un'altra: innocuo, ma è il tipo di stranezza che dopo tre mesi
  // costa mezz'ora a capire.
  if (!percorso.startsWith(`${id}/`)) return { errore: "Percorso del ritratto non valido." };

  await mutateCharacter(id, (c) => ({ ...c, portrait: percorso }));
  return {};
}

/**
 * Iniziativa dichiarata dal giocatore dalla propria scheda.
 *
 * Arriva il numero uscito sul dado, non il totale: il bonus lo somma il server
 * leggendo la scheda, così vale l'iniziativa vera anche se chi tira ha
 * dimenticato l'esaurimento. La scrittura passa da `set_own_initiative`, perché
 * la tabella degli scontri è chiusa a chiunque non sia il DM.
 */
export async function dichiaraIniziativa(characterId: string, natural: number) {
  if (!isValidD20(natural)) return { errore: "Un d20 dà un numero da 1 a 20." };

  const supabase = await supabaseServer();
  const { data: row, error: readError } = await supabase
    .from("characters")
    .select("data")
    .eq("id", characterId)
    .maybeSingle();
  if (readError) return { errore: `Lettura scheda fallita: ${readError.message}` };
  if (!row) return { errore: "Questa scheda non esiste più." };

  const totale = natural + initiative(hydrateCharacter(row.data, characterId)).value;
  const { error } = await supabase.rpc("set_own_initiative", {
    p_character_id: characterId,
    p_value: totale,
  });
  if (error) return { errore: error.message };

  revalidatePath(`/scheda/${characterId}`);
  revalidatePath("/combattimento");
  revalidatePath("/");
  return { totale };
}

/** Consuma o restituisce un uso di un privilegio. */
export async function usaPrivilegio(id: string, featureId: string, delta: number) {
  await mutateCharacter(id, (c) => spendFeatureUse(c, featureId, delta));
}

/**
 * Spende un Dado Vita e cura. Il tiro lo fa il server, così due dispositivi non
 * possono tirare due volte lo stesso dado.
 */
export async function spendiDadoVita(id: string, die: number) {
  await mutateCharacter(id, (c) => spendHitDie(c, die, roll(die)).character);
}

export async function recuperaDadoVita(id: string, die: number) {
  await mutateCharacter(id, (c) => restoreHitDie(c, die));
}

export async function segnaTiroMorte(id: string, kind: DeathSaveKind, delta: number) {
  await mutateCharacter(id, (c) => markDeathSave(c, kind, delta));
}

/**
 * Tiro salvezza contro la morte dichiarato a mano: il dado lo tira il giocatore
 * sul tavolo, qui si scrive quanto è uscito e la scheda si aggiorna da sé.
 * Le tre regole che sfuggono (20 riporta in piedi, 1 vale due fallimenti,
 * l'esaurimento penalizza anche questo tiro) stanno in `applyDeathRoll`.
 */
export async function applicaTiroMorte(id: string, natural: number) {
  if (!isValidD20(natural)) return;
  await mutateCharacter(id, (c) => applyDeathRoll(c, natural).character);
}

// ---------------------------------------------------------------------------
// Manuali
// ---------------------------------------------------------------------------

export type StatoManuale = {
  errore?: string;
  id?: string;
  salvato?: boolean;
  /** Esito da leggere, per le azioni che fanno più che salvare un campo. */
  messaggio?: string;
};

/** 42501 = riga bloccata dalla RLS: qui vuol dire sempre "non sei il DM". */
function soloIlDm(error: { code?: string; message: string }, cosa: string): string {
  return error.code === "42501" ? `Solo il DM può ${cosa}.` : error.message;
}

/**
 * Il PDF lo carica il browser direttamente nel bucket: i manuali pesano decine
 * di MB e una server action accetta 1 MB. Qui arriva solo il percorso del file
 * già caricato, oppure il link a un PDF che vive altrove.
 */
export async function aggiungiManuale(
  _prev: StatoManuale,
  formData: FormData,
): Promise<StatoManuale> {
  const title = String(formData.get("titolo") ?? "").trim();
  const percorso = String(formData.get("percorso") ?? "").trim();
  const url = String(formData.get("url") ?? "").trim();

  if (!title) return { errore: "Serve un titolo." };
  if (!percorso && !url) return { errore: "Serve un PDF: carica un file o incolla un link." };
  if (url && !url.startsWith("https://")) return { errore: "Il link deve iniziare con https://." };

  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const riga = {
    title,
    kind: percorso ? "file" : "link",
    storage_path: percorso || null,
    external_url: percorso ? null : url,
    added_by: user.id,
  };

  const { data, error } = await supabase.from("manuals").insert(riga).select("id").single();
  if (error) return { errore: soloIlDm(error, "aggiungere manuali") };

  revalidatePath("/manuali");
  return { id: data.id };
}

/** Titolo, scarto delle pagine e indice: tutto quello che si corregge nel tempo. */
export async function salvaManuale(
  id: string,
  _prev: StatoManuale,
  formData: FormData,
): Promise<StatoManuale> {
  const title = String(formData.get("titolo") ?? "").trim();
  if (!title) return { errore: "Serve un titolo." };

  const scarto = Number(formData.get("scarto") ?? 0);
  if (!Number.isFinite(scarto)) return { errore: "Lo scarto è un numero di pagine." };

  // Il campo c'è solo per i manuali che vivono altrove: un link sbagliato si
  // corregge senza buttare via l'indice.
  const url = String(formData.get("url") ?? "").trim();
  if (url && !url.startsWith("https://")) return { errore: "Il link deve iniziare con https://." };

  // Si aggiorna solo ciò che il form ha davvero mandato. Il modulo completo
  // manda tutto; quello di rinomina manda il solo titolo, e prima gli avrebbe
  // azzerato l'indice e riportato lo scarto a zero, perché i campi assenti
  // arrivano qui come stringa vuota.
  const patch: Record<string, unknown> = { title };
  if (formData.has("scarto")) patch.page_offset = Math.trunc(scarto);
  if (formData.has("indice")) patch.toc = String(formData.get("indice") ?? "");
  if (url) patch.external_url = url;

  const supabase = await supabaseServer();
  // Un update bloccato dalla RLS non è un errore: tocca zero righe e basta.
  // Ce le facciamo restituire, altrimenti diremmo "salvato" senza aver salvato.
  const { data, error } = await supabase
    .from("manuals")
    .update(patch)
    .eq("id", id)
    .select("id");

  if (error) return { errore: soloIlDm(error, "modificare i manuali") };
  if (!data?.length) return { errore: "Solo il DM può modificare i manuali." };

  revalidatePath(`/manuali/${id}`);
  revalidatePath("/manuali");
  return { salvato: true };
}

/** Tetto di sicurezza sul PDF da scaricare: il bucket si ferma a 50 MB, un link no. */
const MAX_PDF_BYTE = 150 * 1024 * 1024;

/**
 * Ricava l'indice dai segnalibri del PDF.
 *
 * I manuali sono scansioni — le pagine sono immagini, non c'è testo da cercare —
 * ma i segnalibri sono testo vero con una destinazione precisa: novecento voci
 * da digitare a mano diventano un bottone.
 *
 * Le pagine dei segnalibri sono quelle **del PDF**, non quelle stampate sul
 * manuale, quindi lo scarto va a zero: sommarlo conterebbe due volte lo
 * scostamento che i segnalibri hanno già dentro.
 */
// Nessun `prev` né `formData`: non serve niente dal browser, solo l'id. Una
// funzione con meno parametri resta compatibile con `useActionState`.
export async function estraiIndice(id: string): Promise<StatoManuale> {
  const url = await manualUrl(id);
  if (!url) return { errore: "Questo manuale non ha un PDF raggiungibile." };

  let voci: OutlineEntry[];
  try {
    const res = await fetch(url);
    if (!res.ok) return { errore: `Il PDF non risponde (${res.status}).` };

    const lunghezza = Number(res.headers.get("content-length") ?? 0);
    if (lunghezza > MAX_PDF_BYTE) {
      return { errore: `Il PDF pesa ${Math.round(lunghezza / 1024 / 1024)} MB: troppo per leggerlo qui.` };
    }

    voci = await extractOutline(new Uint8Array(await res.arrayBuffer()));
  } catch (e) {
    // Un PDF illeggibile è un caso normale, non un errore da far esplodere.
    return { errore: `Lettura del PDF fallita: ${e instanceof Error ? e.message : "formato non riconosciuto"}` };
  }

  if (voci.length === 0) {
    return {
      errore:
        "Questo PDF non ha segnalibri: l'indice va incollato a mano. Sono i titoli che il lettore mostra nella barra laterale.",
    };
  }

  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("manuals")
    .update({ toc: tocFromOutline(voci), page_offset: 0 })
    .eq("id", id)
    .select("id");

  if (error) return { errore: soloIlDm(error, "modificare i manuali") };
  if (!data?.length) return { errore: "Solo il DM può modificare i manuali." };

  revalidatePath(`/manuali/${id}`);
  revalidatePath("/manuali");
  return {
    salvato: true,
    messaggio: `${voci.length} voci lette dai segnalibri. Scarto azzerato: quelle pagine sono già quelle del PDF.`,
  };
}

/** Via il file e poi la riga: se lo storage fallisce, il manuale resta intero. */
export async function eliminaManuale(id: string) {
  const supabase = await supabaseServer();
  const { data: manuale } = await supabase
    .from("manuals")
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();

  // Prima il file, e non dopo. `manuali_read` ora cerca la riga in `manuals`, e
  // la Storage API cancella con `delete ... returning`: in Postgres un
  // `returning` applica anche le policy di select, quindi con la riga già
  // sparita non c'è più niente che combaci e il PDF resterebbe nel bucket senza
  // che nessuno se ne accorga.
  if (manuale?.storage_path) {
    const { error: erroreFile } = await supabase.storage
      .from(BUCKET_MANUALI)
      .remove([manuale.storage_path]);
    if (erroreFile) throw new Error(`Rimozione del PDF fallita: ${erroreFile.message}`);
  }

  const { data, error } = await supabase.from("manuals").delete().eq("id", id).select("id");
  if (error) throw new Error(`Rimozione fallita: ${soloIlDm(error, "rimuovere i manuali")}`);
  if (!data?.length) throw new Error("Rimozione fallita: solo il DM può rimuovere i manuali.");

  revalidatePath("/manuali");
  redirect("/manuali");
}

// ---------------------------------------------------------------------------
// Diario: mappe e quest
// ---------------------------------------------------------------------------

/**
 * «Stato» qui è quello dei form, come `StatoManuale`: cosa dire a chi ha appena
 * premuto un bottone. Lo stato di una quest — aperta, fatta, fallita — è un'altra
 * cosa e si chiama `StatoQuest`, in src/lib/quest.ts.
 */
export type StatoDiario = { errore?: string; id?: string; salvato?: boolean };

/**
 * Aggiunge una mappa. Come per i manuali e i ritratti, il file va nel bucket
 * direttamente dal browser e qui arriva solo il percorso: una server action
 * accetta 1 MB di corpo, un'immagine ne pesa di più.
 *
 * Il percorso si valida qui e non ci si fida della forma che ha: finirà
 * nell'attributo `src` di un <img> davanti a tutto il tavolo. È lo stesso
 * controllo di `salvaRitratto`, per la stessa ragione.
 */
export async function aggiungiMappa(
  _prev: StatoDiario,
  formData: FormData,
): Promise<StatoDiario> {
  const title = text(formData, "titolo").slice(0, 80);
  const percorso = mappaPath(text(formData, "percorso"));

  if (!title) return { errore: "Serve un titolo." };
  if (!percorso) return { errore: "Il file della mappa non è arrivato: riprova." };

  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("maps")
    .insert({
      title,
      storage_path: percorso,
      // Le misure arrivano dal browser, che l'immagine ce l'ha in mano. Servono
      // solo a riservare lo spazio nella pagina: un valore assurdo fa un
      // riquadro storto per un istante, non un danno, quindi si limita e basta.
      width: clamp(num(formData, "larghezza", 0), 0, 20000),
      height: clamp(num(formData, "altezza", 0), 0, 20000),
      added_by: user.id,
    })
    .select("id")
    .single();

  if (error) return { errore: soloIlDm(error, "aggiungere le mappe") };

  revalidatePath("/diario");
  return { id: data.id };
}

/** Il titolo, che è l'unica cosa che si corregge di una mappa già appesa. */
export async function rinominaMappa(
  id: string,
  _prev: StatoDiario,
  formData: FormData,
): Promise<StatoDiario> {
  const title = text(formData, "titolo").slice(0, 80);
  if (!title) return { errore: "Serve un titolo." };

  const supabase = await supabaseServer();
  // `select` per accorgersi del rifiuto della RLS: un update bloccato tocca zero
  // righe **senza** dare errore, e diremmo «salvato» senza aver salvato.
  const { data, error } = await supabase.from("maps").update({ title }).eq("id", id).select("id");

  if (error) return { errore: soloIlDm(error, "modificare le mappe") };
  if (!data?.length) return { errore: "Solo il DM può modificare le mappe." };

  revalidatePath("/diario");
  return { salvato: true };
}

/**
 * Appende o toglie dal diario.
 *
 * Non è un segreto e l'interfaccia lo scrive dov'è il bottone: il file sta in un
 * bucket pubblico, quindi chi ha già l'indirizzo continua ad aprirlo. Serve a
 * tenere in vista la mappa di stasera, non a nascondere quella del covo.
 */
export async function mostraMappa(id: string, visible: boolean): Promise<StatoDiario> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("maps").update({ visible }).eq("id", id).select("id");

  if (error) return { errore: soloIlDm(error, "modificare le mappe") };
  if (!data?.length) return { errore: "Solo il DM può modificare le mappe." };

  revalidatePath("/diario");
  return { salvato: true };
}

/** Via il file e poi la riga, nell'ordine che la politica `mappe_remove` esige. */
export async function eliminaMappa(id: string): Promise<StatoDiario> {
  const supabase = await supabaseServer();
  const { data: mappa } = await supabase
    .from("maps")
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();

  // Prima il file, e non dopo: `mappe_remove` cerca la riga in `maps` che punta
  // a questo percorso, quindi con la riga già cancellata la politica non
  // troverebbe niente e l'immagine resterebbe nel bucket per sempre. È lo stesso
  // vincolo di `eliminaManuale`, ed è scritto anche in supabase/schema.sql.
  if (mappa?.storage_path) {
    const { error: erroreFile } = await supabase.storage
      .from(BUCKET_MAPPE)
      .remove([mappa.storage_path]);
    if (erroreFile) return { errore: `Rimozione del file fallita: ${erroreFile.message}` };
  }

  const { data, error } = await supabase.from("maps").delete().eq("id", id).select("id");
  if (error) return { errore: soloIlDm(error, "rimuovere le mappe") };
  if (!data?.length) return { errore: "Solo il DM può rimuovere le mappe." };

  revalidatePath("/diario");
  return { salvato: true };
}

/**
 * Una quest nuova. Nasce aperta — è il default della colonna, non una scelta da
 * fare al momento di scriverla: nessuno apre un incarico già fallito.
 */
export async function creaQuest(_prev: StatoDiario, formData: FormData): Promise<StatoDiario> {
  const title = text(formData, "titolo").slice(0, 120);
  if (!title) return { errore: "Serve un titolo." };

  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase
    .from("quests")
    .insert({
      title,
      body: text(formData, "testo").slice(0, 4000),
      // Visibile a meno che il modulo non dica di no. Il verso conta: un campo
      // assente non deve nascondere una quest, o l'unico modo di sbagliare
      // sarebbe quello che il party non vede.
      visible: formData.get("visibile") !== "no",
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) return { errore: soloIlDm(error, "scrivere le quest") };

  revalidatePath("/diario");
  return { id: data.id };
}

/**
 * Titolo e testo. Lo stato **non passa da qui**: è il gesto frequente al tavolo
 * e ha la sua azione da un tap, `impostaStatoQuest`. Due strade verso la stessa
 * colonna sarebbero due posti da tenere d'accordo per niente.
 */
export async function salvaQuest(
  id: string,
  _prev: StatoDiario,
  formData: FormData,
): Promise<StatoDiario> {
  const title = text(formData, "titolo").slice(0, 120);
  if (!title) return { errore: "Serve un titolo." };

  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("quests")
    .update({ title, body: text(formData, "testo").slice(0, 4000) })
    .eq("id", id)
    .select("id");

  if (error) return { errore: soloIlDm(error, "modificare le quest") };
  if (!data?.length) return { errore: "Solo il DM può modificare le quest." };

  revalidatePath("/diario");
  return { salvato: true };
}

/**
 * Aperta, fatta, fallita: un tap dalla riga del diario.
 *
 * Lo stato si controlla qui contro la lista, invece di passarlo al database
 * così com'è: il `check` sulla colonna lo rifiuterebbe comunque, ma con un
 * messaggio di Postgres in inglese in faccia al DM a metà sessione.
 */
export async function impostaStatoQuest(id: string, stato: string): Promise<StatoDiario> {
  if (!isStatoQuest(stato)) return { errore: "Stato sconosciuto." };

  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("quests")
    .update({ status: stato })
    .eq("id", id)
    .select("id");

  if (error) return { errore: soloIlDm(error, "modificare le quest") };
  if (!data?.length) return { errore: "Solo il DM può modificare le quest." };

  revalidatePath("/diario");
  return { salvato: true };
}

/**
 * Mostra la quest al party, o la tiene per sé.
 *
 * Al contrario di `mostraMappa`, qui nascondere nasconde davvero: la quest vive
 * tutta in una riga, e `quests_select` non la fa uscire. Serve a scrivere in
 * anticipo l'incarico che il party riceverà fra due sessioni.
 */
export async function mostraQuest(id: string, visible: boolean): Promise<StatoDiario> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("quests")
    .update({ visible })
    .eq("id", id)
    .select("id");

  if (error) return { errore: soloIlDm(error, "modificare le quest") };
  if (!data?.length) return { errore: "Solo il DM può modificare le quest." };

  revalidatePath("/diario");
  return { salvato: true };
}

/**
 * Il retroscena di una quest: lo scrive e lo legge il solo DM.
 *
 * Vive in `quest_notes`, una tabella a parte, e non in una colonna di `quests`:
 * la RLS protegge le righe, quindi una colonna «privata» dentro una riga che il
 * party legge sarebbe finita comunque sul telefono dei giocatori. Chi può
 * leggerla e scriverla lo decide `quest_notes_dm`, non questa funzione.
 *
 * `upsert` e non insert: un appunto per quest, e la prima scrittura non è un
 * caso diverso dalle altre. Svuotare il campo cancella la riga, invece di
 * lasciare in giro un retroscena vuoto.
 */
export async function salvaNotaQuest(
  questId: string,
  _prev: StatoDiario,
  formData: FormData,
): Promise<StatoDiario> {
  const testo = text(formData, "retroscena").slice(0, 4000);
  const supabase = await supabaseServer();

  if (!testo) {
    const { error } = await supabase.from("quest_notes").delete().eq("quest_id", questId);
    if (error) return { errore: soloIlDm(error, "scrivere il retroscena") };
    revalidatePath("/diario");
    return { salvato: true };
  }

  // `select` come sugli update: una scrittura rifiutata dalla RLS non dà errore,
  // e diremmo «salvato» a chi non ha salvato niente.
  const { data, error } = await supabase
    .from("quest_notes")
    .upsert({ quest_id: questId, body: testo }, { onConflict: "quest_id" })
    .select("quest_id");

  if (error) return { errore: soloIlDm(error, "scrivere il retroscena") };
  if (!data?.length) return { errore: "Solo il DM può scrivere il retroscena." };

  revalidatePath("/diario");
  return { salvato: true };
}

/**
 * Cancella una quest. Non è il modo di chiuderne una: una fallita resta nel
 * diario, ed è metà del resoconto di fine campagna. Questo serve a chi si è
 * sbagliato a scriverla, e la conferma la chiede l'interfaccia.
 *
 * Il retroscena se ne va con lei: `quest_notes.quest_id` è una chiave esterna
 * con `on delete cascade`, quindi non resta un appunto orfano.
 */
export async function eliminaQuest(id: string): Promise<StatoDiario> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("quests").delete().eq("id", id).select("id");

  if (error) return { errore: soloIlDm(error, "rimuovere le quest") };
  if (!data?.length) return { errore: "Solo il DM può rimuovere le quest." };

  revalidatePath("/diario");
  return { salvato: true };
}

export type StatoCampagna = { errore?: string };

/**
 * Il ruolo di DM lo assegna `crea_campagna` dentro il database, non questa
 * funzione: `members_update_self` vieta di cambiarsi il ruolo, ed è la policy
 * che impedisce a un giocatore di promuoversi. I messaggi d'errore sono già
 * scritti in italiano dentro la funzione SQL, quindi qui si passano.
 */
export async function creaCampagna(
  _prev: StatoCampagna,
  formData: FormData,
): Promise<StatoCampagna> {
  const nome = String(formData.get("nome") ?? "").trim();
  if (!nome) return { errore: "Serve un nome per la campagna." };

  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("crea_campagna", { p_nome: nome });
  if (error) return { errore: error.message };

  revalidatePath("/");
  return {};
}

/** Chi entra col codice è un giocatore, e lo decide il database. */
export async function entraInCampagna(
  _prev: StatoCampagna,
  formData: FormData,
): Promise<StatoCampagna> {
  // Normalizzato qui e non solo nel database: così «il codice è di sei
  // caratteri» si dice subito, senza un viaggio fino a Supabase per sentirsi
  // rispondere «Codice non valido» su una stringa che era giusta ma sporca.
  const codice = normalizzaCodice(String(formData.get("codice") ?? ""));
  if (codice.length !== LUNGHEZZA_CODICE) {
    return { errore: `Il codice è di ${LUNGHEZZA_CODICE} caratteri.` };
  }

  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("entra_campagna", { p_codice: codice });
  if (error) return { errore: error.message };

  revalidatePath("/");
  return {};
}
