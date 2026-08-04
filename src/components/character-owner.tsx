"use client";

import { useActionState } from "react";
import { affidaPersonaggio, type StatoAffidamento } from "@/app/actions";

/**
 * A chi è affidata una scheda, dalla pagina di modifica.
 *
 * Esiste perché `owner_id` non era cambiabile da nessuna parte: una scheda creata
 * dal DM restava sua per sempre, e il suo giocatore non poteva scriversela. Le
 * schede nate così si sbloccano da qui.
 *
 * Nessuna conferma da scrivere, al contrario dell'eliminazione: affidare si
 * disfa riaffidando, e mettere un attrito uguale davanti a due gesti così diversi
 * insegna solo a cliccare senza leggere.
 */
export function ProprietarioScheda({
  id,
  attuale,
  membri,
}: {
  id: string;
  /** `user_id` di chi la possiede ora: preseleziona il select invece di far cercare. */
  attuale: string;
  membri: { user_id: string; display_name: string }[];
}) {
  const [stato, azione, inCorso] = useActionState<StatoAffidamento, FormData>(
    affidaPersonaggio.bind(null, id),
    {},
  );

  return (
    <form action={azione} className="mt-10 border-t-2 border-rule-strong pt-3" data-print="hide">
      <h2 className="label-caps text-ink">A chi è affidata</h2>
      <p className="mt-2 max-w-[60ch] font-prose text-[0.9375rem] leading-relaxed text-ink-muted">
        Chi la tiene può scriverla. Tu puoi scrivere tutte le schede del tavolo comunque, quindi
        questo serve a dare la scheda al suo giocatore — non a togliertela.
      </p>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="flex max-w-xs min-w-48 flex-1 flex-col gap-1">
          <span className="label-caps">Giocatore</span>
          <select
            name="owner"
            defaultValue={attuale}
            disabled={inCorso}
            className="min-h-12 w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] focus:border-accent focus:outline-none disabled:opacity-50"
          >
            {membri.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.display_name || "senza nome"}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={inCorso}
          className="min-h-12 rounded-md border border-rule-strong px-4 text-[0.9375rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-40"
        >
          {inCorso ? "Affido…" : "Affida"}
        </button>
      </div>

      {stato.errore ? (
        <p role="alert" className="mt-2 text-[0.875rem] text-danger">
          {stato.errore}
        </p>
      ) : null}
      {stato.fatto ? (
        <p role="status" className="mt-2 text-[0.875rem] text-heal">
          Ora è di {stato.fatto}.
        </p>
      ) : null}
    </form>
  );
}
