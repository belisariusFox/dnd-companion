"use client";

import { useActionState, useState } from "react";
import { eliminaPersonaggio, type StatoEliminazione } from "@/app/actions";
import { inputClass } from "@/components/ui";

/**
 * Eliminazione di una scheda, dalla pagina di modifica.
 *
 * Va scritto il nome del personaggio: non esiste storico né annulla, e un
 * `confirm()` a metà sessione lo si tocca senza leggerlo. Il nome scritto lo
 * ricontrolla anche il server, così la conferma non è solo decorazione.
 */
export function EliminaPersonaggio({ id, nome }: { id: string; nome: string }) {
  const [stato, azione, inCorso] = useActionState<StatoEliminazione, FormData>(
    eliminaPersonaggio.bind(null, id),
    {},
  );
  const [scritto, setScritto] = useState("");
  const combacia = scritto.trim().toLowerCase() === nome.trim().toLowerCase();

  return (
    <form action={azione} className="mt-10 border-t-2 border-danger pt-3" data-print="hide">
      <h2 className="label-caps text-danger">Elimina la scheda</h2>
      <p className="mt-2 max-w-[60ch] font-prose text-[0.9375rem] leading-relaxed text-ink-muted">
        Sparisce per sempre, con inventario, incantesimi e privilegi: non c&apos;è un annulla e non
        c&apos;è una copia da nessuna parte. Per procedere scrivi <strong>{nome}</strong>.
      </p>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="flex max-w-xs min-w-48 flex-1 flex-col gap-1">
          <span className="label-caps">Nome del personaggio</span>
          <input
            name="conferma"
            value={scritto}
            onChange={(e) => setScritto(e.target.value)}
            autoComplete="off"
            placeholder={nome}
            className={inputClass}
          />
        </label>
        <button
          type="submit"
          disabled={!combacia || inCorso}
          className="min-h-12 rounded-md border border-danger px-4 text-[0.9375rem] font-semibold text-danger transition-colors duration-150 hover:bg-danger hover:text-on-accent disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-danger"
        >
          {inCorso ? "Elimino…" : "Elimina per sempre"}
        </button>
      </div>

      {stato.errore ? (
        <p role="alert" className="mt-2 text-[0.875rem] text-danger">
          {stato.errore}
        </p>
      ) : null}
    </form>
  );
}
