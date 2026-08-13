import { cache } from "react";
import { mappaPath } from "@/lib/mappe";
import { isStatoQuest, type StatoQuest } from "@/lib/quest";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Le due letture del diario: le mappe appese e le quest.
 *
 * Nessun filtro sul ruolo in queste query, come in `listNotePng`: cosa esce lo
 * decide la RLS (una mappa nascosta la vede il solo DM, le quest le vede tutto
 * il tavolo). Rifare il filtro anche qui vorrebbe dire due posti che possono
 * divergere, e quello che conta resterebbe comunque il database.
 */

export type Mappa = {
  id: string;
  title: string;
  /** Percorso nel bucket, già validato: vedi `mappaPath`. */
  storage_path: string;
  /** Misure del file, per riservare lo spazio prima che l'immagine arrivi. 0 = non si sa. */
  width: number;
  height: number;
  visible: boolean;
  created_at: string;
};

export type Quest = {
  id: string;
  title: string;
  body: string;
  status: StatoQuest;
  /** Falso = la vede solo il DM. Qui nascondere nasconde: la riga non esce. */
  visible: boolean;
  created_at: string;
  /** Quando è stata chiusa (o riaperta), non quando è stata toccata: vedi lib/quest.ts. */
  status_at: string;
};

const COLONNE_MAPPA = "id, title, storage_path, width, height, visible, created_at";

/**
 * Le mappe, dalla più recente: quella del posto in cui il party è adesso sta in
 * cima, e le vecchie restano sotto senza doverle cancellare.
 *
 * Le righe con un percorso che non passa `mappaPath` vengono scartate qui, e non
 * disegnate rotte: quella stringa finisce in un `src`, e la lista bianca è il
 * punto in cui si decide cosa può finirci.
 */
export const listMappe = cache(async (): Promise<Mappa[]> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("maps")
    .select(COLONNE_MAPPA)
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Lettura mappe fallita: ${error.message}`);

  return (data ?? []).flatMap((riga) => {
    const percorso = mappaPath(riga.storage_path);
    return percorso ? [{ ...riga, storage_path: percorso }] : [];
  });
});

/**
 * Le quest. L'ordine vero lo dà `raggruppa` in lib/quest.ts — aperte dalla più
 * vecchia, chiuse dall'ultima chiusa — e non si può chiedere a una `order by`
 * sola: qui basta un ordine stabile da cui partire.
 *
 * Uno `status` che non è uno dei tre diventa 'aperta' invece di far cadere la
 * pagina: il `check` sulla colonna lo impedisce già, ma questa riga arriva come
 * `string` e il tipo se lo prende questa funzione.
 */
export const listQuest = cache(async (): Promise<Quest[]> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from("quests")
    .select("id, title, body, status, visible, created_at, status_at")
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Lettura quest fallita: ${error.message}`);

  return (data ?? []).map((riga) => ({
    ...riga,
    status: isStatoQuest(riga.status) ? riga.status : "aperta",
  }));
});

/**
 * Il retroscena delle quest: `quest_id` → testo.
 *
 * Per un giocatore torna **vuota**, e non perché questa funzione lo controlli:
 * `quest_notes_dm` non gli lascia leggere nemmeno una riga. È la stessa forma di
 * `listNotePng` — il filtro sta nel database, qui c'è solo il viaggio.
 *
 * Una mappa e non una lista perché la pagina la interroga per quest: sono
 * poche righe, e associarle nel componente costerebbe un ciclo per ognuna.
 */
export const listNoteQuest = cache(async (): Promise<Record<string, string>> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("quest_notes").select("quest_id, body");

  if (error) throw new Error(`Lettura retroscena fallita: ${error.message}`);
  return Object.fromEntries((data ?? []).map((r) => [r.quest_id, r.body]));
});
