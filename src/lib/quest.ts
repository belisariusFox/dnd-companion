/**
 * Gli stati di una quest e come si mette in ordine il diario.
 *
 * Modulo puro, senza React e senza Supabase, sul modello di campagna.ts: così
 * `pnpm check` verifica l'ordinamento e il riepilogo senza aprire un browser.
 * Le query stanno in lib/diario.ts, il disegno in app/diario.
 */

/**
 * Le tre parole del diario, nell'ordine in cui la pagina le mostra: prima cosa
 * resta da fare, poi cosa è andato bene, in fondo cosa è andato storto.
 *
 * Sono le stesse tre stringhe del `check` su `quests.status` in
 * supabase/schema.sql, ed è una duplicazione di proposito: il vincolo lo fa
 * rispettare il database, questo file le sa scrivere. Se cambia di là, cambia
 * qui — come per l'alfabeto del codice invito.
 */
export const STATI_QUEST = ["aperta", "fatta", "fallita"] as const;

export type StatoQuest = (typeof STATI_QUEST)[number];

/**
 * Etichette al singolare e al plurale. Due forme e non una con la «e» appesa:
 * «1 aperte» in cima al diario è il genere di dettaglio che fa sembrare
 * un'applicazione scritta di fretta.
 */
export const ETICHETTA_QUEST: Record<StatoQuest, { una: string; molte: string }> = {
  aperta: { una: "Aperta", molte: "Aperte" },
  fatta: { una: "Fatta", molte: "Fatte" },
  fallita: { una: "Fallita", molte: "Fallite" },
};

export const isStatoQuest = (v: unknown): v is StatoQuest =>
  typeof v === "string" && (STATI_QUEST as readonly string[]).includes(v);

/** La forma minima che serve a ordinare e a contare: il resto non riguarda questo file. */
export type QuestOrdinabile = {
  status: StatoQuest;
  created_at: string;
  /**
   * Quando lo stato è cambiato l'ultima volta — **non** `updated_at`. Correggere
   * un refuso o nascondere una quest non deve farla risalire in cima alle
   * chiuse: sono due domande diverse, e nel database sono due colonne.
   */
  status_at: string;
};

/** Una data ISO illeggibile non deve far cadere l'ordinamento: vale zero e finisce in fondo. */
const quando = (iso: string): number => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : 0;
};

export function conta<T extends { status: StatoQuest }>(quest: T[]): Record<StatoQuest, number> {
  const out: Record<StatoQuest, number> = { aperta: 0, fatta: 0, fallita: 0 };
  for (const q of quest) out[q.status] += 1;
  return out;
}

/**
 * Il riepilogo in cima al diario: «3 aperte · 2 fatte · 1 fallita».
 *
 * Gli stati a zero non compaiono. Un tavolo che non ha ancora fallito niente non
 * ha bisogno di leggere «0 fallite» a ogni sessione, e la riga resta corta
 * abbastanza da stare su una schermata di telefono.
 */
export function riepilogo(quest: { status: StatoQuest }[]): string {
  if (quest.length === 0) return "Nessuna quest";

  const n = conta(quest);
  return STATI_QUEST.filter((s) => n[s] > 0)
    .map((s) => `${n[s]} ${n[s] === 1 ? ETICHETTA_QUEST[s].una : ETICHETTA_QUEST[s].molte}`)
    .join(" · ")
    .toLowerCase();
}

/**
 * Le quest divise per stato, ognuna nel suo ordine.
 *
 * **Le aperte dalla più vecchia**, perché quella in cima è quella che pende da
 * più tempo: il diario si legge come una lavagna degli incarichi, non come un
 * elenco di novità. **Le chiuse dall'ultima chiusa**, perché quelle si guardano
 * per ricordare cosa è appena successo, e la più recente è l'unica che serve
 * subito — è anche il motivo per cui `quests` ha uno `status_at` con il suo
 * trigger, separato da `updated_at`.
 *
 * Torna sempre tutti e tre i gruppi, anche vuoti: decidere se un gruppo vuoto si
 * disegna o no spetta alla pagina, non a questa funzione.
 */
export function raggruppa<T extends QuestOrdinabile>(
  quest: T[],
): { stato: StatoQuest; voci: T[] }[] {
  return STATI_QUEST.map((stato) => ({
    stato,
    voci: quest
      .filter((q) => q.status === stato)
      .sort((a, b) =>
        stato === "aperta"
          ? quando(a.created_at) - quando(b.created_at)
          : quando(b.status_at) - quando(a.status_at),
      ),
  }));
}
