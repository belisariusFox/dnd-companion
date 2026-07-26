"use client";

import { useTransition } from "react";
import {
  aggiungiCombattente,
  avanzaTurno,
  impostaIniziativa,
  indietroTurno,
  rimuoviCombattente,
  terminaScontro,
} from "@/app/actions";
import { inputClass, numClass } from "@/components/ui";
import { activeCombatant, type Encounter } from "@/game/encounter.ts";

/**
 * Tabellone del combattimento. Lo stesso componente serve DM e giocatori: ai
 * giocatori restano i numeri, al DM i comandi. Chi è di turno si riconosce dalla
 * barra piena **e** dal nome in grassetto, non dal solo colore.
 */
export function EncounterBoard({ e, canControl }: { e: Encounter; canControl: boolean }) {
  const [inCorso, startTransition] = useTransition();
  const attivo = activeCombatant(e);
  const iniziato = e.turn >= 0;

  const azione = (fn: () => Promise<unknown>) => startTransition(() => void fn());

  return (
    <div className="flex flex-col gap-6">
      <header className="border-t-2 border-rule-strong pt-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <p className="label-caps">Round {e.round}</p>
            <p className="mt-1 text-[1.75rem] leading-tight font-bold">
              {attivo ? `Turno di ${attivo.name}` : "Non iniziato"}
            </p>
          </div>
          <p className="label-caps">
            {e.combatants.length} {e.combatants.length === 1 ? "combattente" : "combattenti"}
          </p>
        </div>
      </header>

      <ul className="flex flex-col">
        {e.combatants.map((c, i) => {
          const diTurno = iniziato && i === e.turn;

          return (
            <li
              key={c.id}
              className={`flex min-h-14 items-center gap-3 border-b border-rule py-2 ${
                diTurno ? "bg-accent-weak" : ""
              }`}
            >
              {/* Barra piena all'accento: il segnale visivo del turno. */}
              <span
                aria-hidden
                className={`h-8 w-1 shrink-0 rounded-full ${diTurno ? "bg-accent" : "bg-transparent"}`}
              />

              <span className="num w-10 shrink-0 text-right text-[1.25rem] font-semibold tabular-nums">
                {c.initiative}
              </span>

              <span className="min-w-0 flex-1">
                <span className={`block truncate text-[1.0625rem] ${diTurno ? "font-bold" : ""}`}>
                  {c.name}
                  {diTurno ? <span className="label-caps ml-2 text-accent">di turno</span> : null}
                </span>
                <span className="label-caps">
                  {c.kind === "png" ? "PNG" : "PG"}
                  {c.ac !== undefined ? ` · CA ${c.ac}` : ""}
                  {c.maxHp !== undefined ? ` · PF ${c.hp ?? 0}/${c.maxHp}` : ""}
                </span>
              </span>

              {canControl ? (
                <span className="flex shrink-0 items-center gap-1.5" data-print="hide">
                  <label className="sr-only" htmlFor={`init-${c.id}`}>
                    Iniziativa di {c.name}
                  </label>
                  <input
                    id={`init-${c.id}`}
                    type="number"
                    defaultValue={c.initiative}
                    disabled={inCorso}
                    onBlur={(ev) => {
                      const v = Number(ev.target.value);
                      if (Number.isFinite(v) && v !== c.initiative) {
                        azione(() => impostaIniziativa(e.id, c.id, v));
                      }
                    }}
                    className={`${numClass} w-16`}
                  />
                  <button
                    type="button"
                    disabled={inCorso}
                    onClick={() => azione(() => rimuoviCombattente(e.id, c.id))}
                    aria-label={`Togli ${c.name} dallo scontro`}
                    className="size-11 shrink-0 rounded-md border border-rule-strong text-[1.125rem] transition-colors duration-150 hover:border-danger hover:text-danger"
                  >
                    −
                  </button>
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>

      {!canControl ? (
        <p className="text-[0.875rem] text-ink-muted">
          L&apos;ordine lo gestisce il DM. Questa pagina si aggiorna da sola.
        </p>
      ) : (
        <>
          {/* Comandi del giro: in basso, dove arriva il pollice. */}
          <div className="sticky bottom-0 flex flex-wrap gap-2 border-t-2 border-ink bg-paper py-3" data-print="hide">
            <button
              type="button"
              disabled={inCorso}
              onClick={() => azione(() => avanzaTurno(e.id))}
              className="min-h-12 flex-1 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent disabled:opacity-50"
            >
              {iniziato ? "Turno successivo" : "Inizia il primo turno"}
            </button>
            <button
              type="button"
              disabled={inCorso || !iniziato}
              onClick={() => azione(() => indietroTurno(e.id))}
              className="min-h-12 rounded-md border border-rule-strong px-4 text-[0.9375rem] font-semibold disabled:opacity-40"
            >
              Indietro
            </button>
            <button
              type="button"
              disabled={inCorso}
              onClick={() => azione(() => terminaScontro(e.id))}
              className="min-h-12 rounded-md border border-rule-strong px-4 text-[0.9375rem] font-semibold transition-colors duration-150 hover:border-danger hover:text-danger"
            >
              Termina
            </button>
          </div>

          <form
            action={aggiungiCombattente.bind(null, e.id)}
            className="flex flex-wrap items-end gap-2 border-t border-rule pt-3"
            data-print="hide"
          >
            <label className="flex min-w-40 flex-1 flex-col gap-1">
              <span className="label-caps">Aggiungi un mostro</span>
              <input name="nome" placeholder="Goblin 3" required className={inputClass} />
            </label>
            <label className="flex w-24 flex-col gap-1">
              <span className="label-caps">Iniziativa</span>
              <input name="iniziativa" type="number" defaultValue={0} className={numClass} />
            </label>
            <label className="flex w-24 flex-col gap-1">
              <span className="label-caps">PF</span>
              <input name="pf" type="number" min={0} defaultValue={0} className={numClass} />
            </label>
            <button
              type="submit"
              className="min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
            >
              Aggiungi
            </button>
          </form>
        </>
      )}
    </div>
  );
}
