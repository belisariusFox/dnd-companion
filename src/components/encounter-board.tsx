"use client";

import { useTransition } from "react";
import dynamic from "next/dynamic";
import {
  aggiungiCombattente,
  avanzaTurno,
  segnaUsoCombattente,
  impostaIniziativa,
  indietroTurno,
  rimuoviCombattente,
  terminaScontro,
} from "@/app/actions";
import { inputClass, numClass } from "@/components/ui";
import { USI, activeCombatant, type Combatant, type Encounter, type Uso } from "@/game/encounter.ts";

/**
 * Il pannello del bestiario si scarica quando compare, non quando compare la
 * pagina. Si monta solo nel ramo `canControl`, quindi sul telefono di un
 * giocatore l'`import()` non viene mai valutato e le creature non arrivano **mai**.
 *
 * `ssr: false` non è comodità: il pannello è interattivo e non ha niente da
 * mostrare prima dell'idratazione, quindi renderizzarlo sul server vorrebbe dire
 * spedire markup solo per riattaccarlo subito dopo.
 */
const BestiarioAdd = dynamic(() => import("@/components/bestiario-add"), {
  ssr: false,
  loading: () => <p className="label-caps animate-pulse">bestiario…</p>,
});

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
              // `flex-wrap` più il minimo sul nome: i comandi del DM (campo
              // iniziativa e bottone) più i tre puntini non stanno in riga su un
              // telefono, e senza andare a capo il nome si riduceva a «B.».
              className={`flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 border-b border-rule py-2 ${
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

              <span className="min-w-40 flex-1">
                <span className={`block truncate text-[1.0625rem] ${diTurno ? "font-bold" : ""}`}>
                  {c.name}
                  {diTurno ? <span className="label-caps ml-2 text-accent">di turno</span> : null}
                </span>
                {/* I puntini stanno qui e non in riga con l'iniziativa: là
                    facevano traboccare la riga su un telefono, e il campo
                    dell'iniziativa finiva fuori schermo. Questa riga parla già
                    di stato, quindi è anche il posto giusto. */}
                <span className="flex flex-wrap items-center gap-x-1.5">
                  <PuntiUso
                    encounterId={e.id}
                    combatant={c}
                    canControl={canControl}
                    disabilitato={inCorso}
                  />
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
              </span>

              {canControl ? (
                <span className="ml-auto flex shrink-0 items-center gap-1.5" data-print="hide">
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
            <BestiarioAdd encounterId={e.id} />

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

const NOMI_USO: Record<Uso, string> = {
  azione: "Azione",
  bonus: "Azione bonus",
  reazione: "Reazione",
};

/**
 * I tre usi del turno, a colpo d'occhio.
 *
 * Puntini e non tre bottoni etichettati: sono sei righe, e qui l'informazione
 * serve a vedersi tutta insieme — le etichette stanno sulla scheda, dove il
 * giocatore agisce sulla propria. Il nome resta nel `title` e in `aria-label`.
 *
 * Per il DM sono bottoni, così può segnarli anche sui mostri, che una scheda non
 * ce l'hanno. Per un giocatore restano `<span>`: la funzione SQL gli rifiuterebbe
 * la riga di un altro, e un comando che porta a un rifiuto non va mostrato.
 */
function PuntiUso({
  encounterId,
  combatant,
  canControl,
  disabilitato,
}: {
  encounterId: string;
  combatant: Combatant;
  canControl: boolean;
  disabilitato: boolean;
}) {
  const [inCorso, avvia] = useTransition();

  return (
    <span className="flex shrink-0 items-center gap-1" data-print="hide">
      {USI.map((uso) => {
        const acceso = combatant.usato?.[uso] === true;
        const colore = acceso ? "bg-accent" : "bg-rule";
        const etichetta = `${NOMI_USO[uso]}: ${acceso ? "spesa" : "libera"}`;

        if (!canControl) {
          return (
            <span
              key={uso}
              title={etichetta}
              aria-label={etichetta}
              role="img"
              className={`size-2 rounded-full ${colore}`}
            />
          );
        }

        return (
          <button
            key={uso}
            type="button"
            disabled={inCorso || disabilitato}
            aria-pressed={acceso}
            aria-label={`${NOMI_USO[uso]} di ${combatant.name}`}
            title={etichetta}
            onClick={() =>
              avvia(() => void segnaUsoCombattente(encounterId, combatant.id, uso, !acceso))
            }
            className={`grid size-6 place-items-center rounded-full transition-colors duration-150 disabled:opacity-40`}
          >
            <span className={`size-2 rounded-full ${colore}`} />
          </button>
        );
      })}
    </span>
  );
}

