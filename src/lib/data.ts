import { cache } from "react";
import { supabaseServer } from "@/lib/supabase/server";
import type { Character } from "@/game/character.ts";
import { hydrateCharacter } from "@/game/parse.ts";
import { parseCombatants, type Encounter } from "@/game/encounter.ts";

export type Member = {
  user_id: string;
  display_name: string;
  role: "dm" | "player";
  /** null = ha un account ma non è ancora a un tavolo. */
  campaign_id: string | null;
};

/** Riga come sta nel database: la scheda è tutta dentro `data`. */
export type CharacterRow = {
  id: string;
  owner_id: string;
  name: string;
  /** 'pg' o 'png': un mostro è una scheda come le altre, con la RLS che lo nasconde ai giocatori. */
  kind: "pg" | "png";
  data: Character;
  updated_at: string;
};

const CHARACTER_COLUMNS = "id, owner_id, name, kind, data, updated_at";

/**
 * Righe come arrivano dal database → righe con una scheda utilizzabile.
 *
 * Passa da qui ogni lettura. Una riga con `data` incompleto (la colonna ha
 * default `'{}'`, e una scheda salvata mesi fa può non avere i campi aggiunti
 * dopo) altrimenti fa cadere la pagina intera al primo `c.classes.map`: nella
 * vista party una scheda difettosa porterebbe giù anche quelle degli altri.
 */
function hydrate(rows: RawCharacterRow[]): CharacterRow[] {
  return rows.map((row) => ({ ...row, data: hydrateCharacter(row.data, row.id, row.name) }));
}

type RawCharacterRow = Omit<CharacterRow, "data"> & { data: unknown };

/**
 * `cache` memoizza per singolo render: chiamarla in cinque componenti
 * costa una query, non cinque.
 */
export const currentMember = cache(async (): Promise<Member | null> => {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("members")
    .select("user_id, display_name, role, campaign_id")
    .eq("user_id", user.id)
    .maybeSingle();

  return data ?? null;
});

export type Campagna = { id: string; name: string; invite_code: string };

/**
 * Il tavolo di chi sta guardando. Nessun filtro nella query: `campaigns_select`
 * lascia passare solo la propria, quindi una riga o nessuna.
 */
export const currentCampaign = cache(async (): Promise<Campagna | null> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("campaigns")
    .select("id, name, invite_code")
    .maybeSingle();

  if (error) throw new Error(`Lettura campagna fallita: ${error.message}`);
  return data ?? null;
});

/** Il party: solo i PG. I mostri stanno nella stessa tabella ma non in questa lista. */
export const listCharacters = cache(async (): Promise<CharacterRow[]> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("characters")
    .select(CHARACTER_COLUMNS)
    .eq("kind", "pg")
    .order("name");

  if (error) throw new Error(`Lettura personaggi fallita: ${error.message}`);
  return hydrate(data ?? []);
});

/** PNG e mostri. Per i giocatori torna vuota comunque: la RLS li esclude. */
export const listMonsters = cache(async (): Promise<CharacterRow[]> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("characters")
    .select(CHARACTER_COLUMNS)
    .eq("kind", "png")
    .order("name");

  if (error) throw new Error(`Lettura PNG fallita: ${error.message}`);
  return hydrate(data ?? []);
});

/**
 * Lo scontro in corso. Uno solo alla volta, garantito dall'indice parziale sulla
 * tabella: qui basta prendere quello attivo.
 */
export const activeEncounter = cache(async (): Promise<Encounter | null> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("encounters")
    .select("id, name, active, round, turn, combatants")
    .eq("active", true)
    .maybeSingle();

  if (error) throw new Error(`Lettura scontro fallita: ${error.message}`);
  if (!data) return null;

  return { ...data, combatants: parseCombatants(data.combatants) };
});

/** Un PNG come lo vede il party: cinque campi, non una scheda. */
export type PngRivelato = {
  id: string;
  name: string;
  species: string | null;
  portrait: string | null;
  note_dm: string | null;
};

/**
 * I PNG che il DM ha rivelato, per la pagina `/incontrati`.
 *
 * Passa dalla funzione `png_rivelati()` e non da una `select`: la riga di un PNG
 * è invisibile ai giocatori e resta tale. Quella funzione è `security definer` ed
 * elenca a mano le cinque colonne che possono uscire — PF, CA e attacchi non ci
 * sono perché non sono nominati.
 *
 * Non passa da `hydrateCharacter`: non è una scheda.
 */
export const listPngRivelati = cache(async (): Promise<PngRivelato[]> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("png_rivelati");

  if (error) throw new Error(`Lettura PNG rivelati fallita: ${error.message}`);
  return (data ?? []) as PngRivelato[];
});

export type NotaPng = {
  id: string;
  png_id: string;
  author_id: string;
  body: string;
  shared: boolean;
  created_at: string;
};

/**
 * Le note dei giocatori sui PNG.
 *
 * Cosa torna lo decide la RLS, non questa query: le proprie, quelle condivise, e
 * al DM tutte. Una `select` senza filtri è corretta proprio perché il filtro sta
 * nel database — scriverlo anche qui vorrebbe dire due posti che possono
 * divergere, e quello che conta resterebbe comunque il database.
 */
export const listNotePng = cache(async (): Promise<NotaPng[]> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("png_notes")
    .select("id, png_id, author_id, body, shared, created_at")
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Lettura note fallita: ${error.message}`);
  return data ?? [];
});

/**
 * Il gruppo, per dare un nome a `author_id`.
 *
 * `png_notes.author_id` punta a `auth.users` e non a `members`, quindi Supabase
 * non costruisce la join da sé. Cinque persone: una query e un'associazione nel
 * componente costano meno di una chiave esterna inventata per l'occasione.
 */
export const listMembers = cache(async (): Promise<Member[]> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("members").select("user_id, display_name, role, campaign_id");

  if (error) throw new Error(`Lettura membri fallita: ${error.message}`);
  return data ?? [];
});

export const getCharacter = cache(async (id: string): Promise<CharacterRow | null> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("characters")
    .select(CHARACTER_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`Lettura scheda fallita: ${error.message}`);
  return data ? hydrate([data])[0] : null;
});
