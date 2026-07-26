"use client";

import { useActionState } from "react";
import { eliminaManuale, salvaManuale, type StatoManuale } from "@/app/actions";

/**
 * Indice e scarto delle pagine, per il DM. L'indice è testo: si incolla dal PDF
 * o si scrive a mano, una voce per riga, il numero di pagina in fondo alla riga.
 * Il rientro di due spazi fa una sottovoce.
 */
export function ImpostazioniManuale({
  id,
  titolo,
  scarto,
  indice,
  voci,
  link,
}: {
  id: string;
  titolo: string;
  scarto: number;
  indice: string;
  voci: number;
  /** Solo per i manuali che stanno altrove: l'indirizzo del PDF, correggibile. */
  link?: string | null;
}) {
  const [stato, azione, inCorso] = useActionState<StatoManuale, FormData>(
    salvaManuale.bind(null, id),
    {},
  );

  return (
    <details className="avoid-break border-t-2 border-rule-strong pt-3" data-print="hide">
      <summary className="label-caps cursor-pointer list-none text-ink [&::-webkit-details-marker]:hidden">
        Indice e impostazioni · {voci} {voci === 1 ? "voce" : "voci"} ▸
      </summary>

      <form action={azione} className="mt-4 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="label-caps">Titolo</span>
          <input
            name="titolo"
            defaultValue={titolo}
            className="min-h-12 w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] transition-colors duration-150 focus:border-accent focus:outline-none"
          />
        </label>

        {link !== undefined && link !== null ? (
          <label className="flex flex-col gap-1.5">
            <span className="label-caps">Link al PDF</span>
            <input
              name="url"
              type="url"
              inputMode="url"
              defaultValue={link}
              className="min-h-12 w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] transition-colors duration-150 focus:border-accent focus:outline-none"
            />
          </label>
        ) : null}

        <label className="flex flex-col gap-1.5">
          <span className="label-caps">Scarto delle pagine</span>
          <input
            name="scarto"
            type="number"
            defaultValue={scarto}
            className="min-h-12 w-28 rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1.0625rem] transition-colors duration-150 focus:border-accent focus:outline-none"
          />
          <span className="max-w-[60ch] text-[0.8125rem] text-ink-muted">
            Quanto il PDF è avanti rispetto alla numerazione stampata. Apri la pagina 100 del
            manuale: se il lettore dice 112, lo scarto è 12.
          </span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="label-caps">Indice</span>
          <textarea
            name="indice"
            defaultValue={indice}
            rows={14}
            spellCheck={false}
            placeholder={
              "Spells 236\n  Fireball | Palla di Fuoco 271\n  Magic Missile | Dardo Incantato 284\nConditions 361"
            }
            className="w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 py-2 text-[0.9375rem] leading-relaxed transition-colors duration-150 focus:border-accent focus:outline-none"
          />
          <span className="max-w-[60ch] text-[0.8125rem] text-ink-muted">
            Una voce per riga, il numero di pagina in fondo. Due spazi di rientro fanno una
            sottovoce. Le pagine sono quelle stampate sul manuale: allo scarto pensa lui. Con una
            barra verticale aggiungi nomi cercabili in italiano su un manuale inglese:{" "}
            <span className="font-prose">Fireball | Palla di Fuoco</span>.
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={inCorso}
            className="min-h-12 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
          >
            {inCorso ? "Salvo…" : "Salva"}
          </button>
          {stato.salvato ? (
            <span aria-live="polite" className="label-caps">
              salvato
            </span>
          ) : null}
          {stato.errore ? (
            <span role="alert" className="text-[0.875rem] text-danger">
              {stato.errore}
            </span>
          ) : null}
        </div>
      </form>

      {/* Sotto un secondo sportello: la rimozione non deve stare a un tap di distanza. */}
      <details className="mt-6 border-t border-rule pt-3">
        <summary className="label-caps cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          Rimuovi il manuale ▸
        </summary>
        <form action={eliminaManuale.bind(null, id)} className="mt-3 flex flex-col gap-2">
          <p className="max-w-[60ch] text-[0.875rem] text-ink-muted">
            Sparisce dallo scaffale, indice compreso. Se il PDF era caricato qui, viene cancellato
            anche il file.
          </p>
          <button
            type="submit"
            className="min-h-12 self-start rounded-md border border-danger px-4 text-[0.9375rem] font-semibold text-danger transition-colors duration-150 hover:bg-danger hover:text-on-accent"
          >
            Rimuovi definitivamente
          </button>
        </form>
      </details>
    </details>
  );
}
