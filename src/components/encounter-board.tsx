"use client";

import { useState, useTransition } from "react";
import {
  aggiungiCombattente,
  aggiungiCreatura,
  avanzaTurno,
  impostaIniziativa,
  indietroTurno,
  rimuoviCombattente,
  terminaScontro,
} from "@/app/actions";
import { inputClass, numClass } from "@/components/ui";
import { cercaCreatura, gradoSfida } from "@/game/bestiario.ts";
import { activeCombatant, type Encounter } from "@/game/encounter.ts";

/**
 * Tabellone del combattimento. Lo stesso componente serve DM e giocatori: ai
 * giocatori restano i numeri, al DM i comandi. Chi è di turno si riconosce dalla
 * barra piena **e** dal nome in grassetto, non dal solo colore.
 */
export function EncounterBoard({
  e,
  canControl,
  pf,
}: {
  e: Encounter;
  canControl: boolean;
  /**
   * Punti ferita per `characterId`, letti dalle schede sulla pagina.
   *
   * Non stanno in `Combatant` di proposito: cambiano durante lo scontro, e una
   * copia dentro `encounters` sarebbe una seconda verità che diverge dalla
   * scheda al primo colpo incassato. La mappa può non avere una voce — a un
   * giocatore la RLS non dà i PF dei mostri — e in quel caso la riga non li
   * mostra, che è la regola voluta.
   */
  pf: Map<string, { hp: number; maxHp: number }>;
}) {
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
                  {/* Due sorgenti perché sono due cose diverse: un mostro
                      improvvisato porta i suoi PF dentro lo scontro, una scheda
                      li tiene nella scheda e li cambia mentre si gioca. */}
                  {(() => {
                    const scheda = c.characterId ? pf.get(c.characterId) : undefined;
                    if (scheda) return ` · PF ${scheda.hp}/${scheda.maxHp}`;
                    if (c.maxHp !== undefined) return ` · PF ${c.hp ?? 0}/${c.maxHp}`;
                    return "";
                  })()}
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

          <div className="border-t border-rule pt-3" data-print="hide">
            <CercaBestiario encounterId={e.id} />

            <form
              action={aggiungiCombattente.bind(null, e.id)}
              className="mt-4 flex flex-wrap items-end gap-2"
            >
              <label className="flex min-w-40 flex-1 flex-col gap-1">
                <span className="label-caps">Oppure inventane uno</span>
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
              {/* La CA c'era in `Combatant` ma non nel form: un mostro
                  improvvisato entrava senza classe armatura. */}
              <label className="flex w-24 flex-col gap-1">
                <span className="label-caps">CA</span>
                <input name="ca" type="number" min={0} defaultValue={0} className={numClass} />
              </label>
              <button
                type="submit"
                className="min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
              >
                Aggiungi
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Ricerca fra le 331 creature dell'SRD, dentro lo scontro.
 *
 * L'indice pesa 27 KB e sta nel bundle: la ricerca è istantanea e non fa un giro
 * al server per ogni lettera. I blocchi completi — azioni, resistenze, tiri
 * salvezza — sarebbero altri 1300 KB e non hanno dove stare in `Combatant`:
 * per quelli c'è il link a Open5e sulla riga del combattente.
 *
 * Al server va la **chiave**, non i numeri: `aggiungiCreatura` li rilegge dalla
 * tabella, così un client che mandasse un goblin da 500 PF non verrebbe creduto.
 */
function CercaBestiario({ encounterId }: { encounterId: string }) {
  const [query, setQuery] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [inCorso, avvia] = useTransition();

  const risultati = cercaCreatura(query);

  const aggiungi = (chiave: string) => {
    setErrore(null);
    avvia(async () => {
      const esito = await aggiungiCreatura(encounterId, chiave);
      if (esito.errore) return setErrore(esito.errore);
      setQuery("");
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className="label-caps">Aggiungi dal bestiario</span>
        <input
          value={query}
          onChange={(ev) => setQuery(ev.target.value)}
          placeholder="goblin, orso, drago…"
          autoComplete="off"
          disabled={inCorso}
          className={inputClass}
        />
      </label>

      {risultati.length > 0 ? (
        <ul className="flex flex-col rounded-md bg-paper-sunken p-1">
          {risultati.map((c) => (
            <li key={c.key}>
              <button
                type="button"
                onClick={() => aggiungi(c.key)}
                disabled={inCorso}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-2 text-left transition-colors duration-150 hover:bg-paper disabled:opacity-50"
              >
                <span className="min-w-0 truncate text-[0.9375rem] font-semibold">{c.name}</span>
                <span className="num shrink-0 text-[0.8125rem] text-ink-muted tabular-nums">
                  CA {c.ac} · PF {c.hp} · GS {gradoSfida(c.cr)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : query.trim().length >= 2 ? (
        <p className="text-[0.8125rem] text-ink-muted">
          Nessuna creatura con questo nome. I nomi sono in inglese, come sul manuale.
        </p>
      ) : null}

      {errore ? (
        <p role="alert" className="text-[0.875rem] text-danger">
          {errore}
        </p>
      ) : null}
    </div>
  );
}
