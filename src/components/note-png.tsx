"use client";

import { useState, useTransition } from "react";
import { aggiungiNotaPng, eliminaNotaPng } from "@/app/actions";
import { inputClass } from "@/components/ui";
import type { NotaPng } from "@/lib/data";

/**
 * Le note dei giocatori su un PNG.
 *
 * Diverse dalle note pubbliche dentro la scheda, che sono quello che il DM
 * racconta: queste le scrive chi gioca, e ognuno decide se tenerle per sé o
 * darle al party.
 *
 * L'interruttore dice «solo io e il DM» e non «privata», perché il DM le legge
 * tutte — è una scelta del tavolo, e un'etichetta che dicesse «privata»
 * mentirebbe a chi la tocca.
 */
export function NotePng({
  pngId,
  note,
  nomi,
  utente,
  isDm,
}: {
  pngId: string;
  note: NotaPng[];
  /** author_id → nome da mostrare. */
  nomi: Record<string, string>;
  utente: string;
  isDm: boolean;
}) {
  const [testo, setTesto] = useState("");
  const [condivisa, setCondivisa] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [inCorso, avvia] = useTransition();

  const salva = () => {
    if (!testo.trim()) return;
    setErrore(null);
    avvia(async () => {
      const esito = await aggiungiNotaPng(pngId, testo, condivisa);
      if (esito.errore) return setErrore(esito.errore);
      setTesto("");
      setCondivisa(false);
    });
  };

  return (
    <div className="mt-3 border-t border-rule pt-3">
      {note.length > 0 ? (
        <ul className="mb-3 flex flex-col gap-2">
          {note.map((n) => (
            <li key={n.id} className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-prose text-[0.9375rem] leading-relaxed whitespace-pre-line">
                  {n.body}
                </p>
                <p className="label-caps mt-0.5">
                  {nomi[n.author_id] ?? "qualcuno"} ·{" "}
                  {new Date(n.created_at).toLocaleDateString("it-IT", {
                    day: "numeric",
                    month: "short",
                  })}
                  {n.shared ? " · tutto il party" : " · solo io e il DM"}
                </p>
              </div>

              {/* Il bottone compare a chi può davvero cancellare. Se comparisse a
                  tutti, la RLS lo respingerebbe e sembrerebbe un guasto. */}
              {n.author_id === utente || isDm ? (
                <button
                  type="button"
                  disabled={inCorso}
                  onClick={() => avvia(() => void eliminaNotaPng(n.id))}
                  aria-label="Cancella la nota"
                  className="size-11 shrink-0 rounded-md border border-rule text-[1.125rem] transition-colors duration-150 hover:border-danger hover:text-danger disabled:opacity-50"
                >
                  −
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-48 flex-1 flex-col gap-1">
          <span className="label-caps">Appunto</span>
          <input
            value={testo}
            onChange={(e) => setTesto(e.target.value)}
            placeholder="Cosa ti ricordi di lui…"
            disabled={inCorso}
            className={inputClass}
          />
        </label>

        <button
          type="button"
          onClick={() => setCondivisa((v) => !v)}
          aria-pressed={condivisa}
          className={`label-caps min-h-11 shrink-0 rounded-md border px-2.5 transition-colors duration-150 ${
            condivisa ? "border-accent text-accent" : "border-rule text-ink-faint"
          }`}
        >
          {condivisa ? "● tutto il party" : "○ solo io e il DM"}
        </button>

        <button
          type="button"
          onClick={salva}
          disabled={inCorso || !testo.trim()}
          className="min-h-11 shrink-0 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-40"
        >
          {inCorso ? "Salvo…" : "Aggiungi"}
        </button>
      </div>

      {errore ? (
        <p role="alert" className="mt-2 text-[0.875rem] text-danger">
          {errore}
        </p>
      ) : null}
    </div>
  );
}
