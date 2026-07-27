"use client";

import { useState, useTransition } from "react";
import { dichiaraIniziativa } from "@/app/actions";
import { StepButton, usePf } from "@/components/hp-track";
import { numClass, sign } from "@/components/ui";
import type { TurnStatus } from "@/game/encounter.ts";

/**
 * Il combattimento visto dalla propria scheda.
 *
 * Il tabellone sta su un'altra pagina, ma durante lo scontro il giocatore tiene
 * aperta la scheda: senza queste due cose deve continuare a cambiare pagina per
 * sapere se tocca a lui.
 */

/** Una riga sola in cima alla scheda: dove siamo nel giro, e se tocca a me. */
export function BannerTurno({
  stato,
  characterId,
  bonus,
  canEdit,
}: {
  stato: TurnStatus;
  characterId: string;
  /** Il bonus di iniziativa del personaggio, mostrato accanto al campo del dado. */
  bonus: number;
  canEdit: boolean;
}) {
  const testo = !stato.started
    ? "Ordine in preparazione."
    : stato.mine
      ? "Tocca a te."
      : stato.next
        ? `Turno di ${stato.current}. Sei il prossimo.`
        : `Turno di ${stato.current}.`;

  return (
    <div
      data-print="hide"
      className={`mb-6 rounded-md border-2 px-3 py-2.5 ${
        stato.mine ? "border-accent bg-accent-weak" : "border-rule-strong"
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="label-caps">
          Combattimento{stato.started ? ` · Round ${stato.round}` : ""}
        </p>
        <p className="label-caps">
          Iniziativa <span className="num text-[1rem] text-ink">{stato.initiative}</span>
        </p>
      </div>
      <p className={`mt-0.5 text-[1.0625rem] ${stato.mine ? "font-bold text-accent" : ""}`}>
        {testo}
      </p>

      {/* Finestra per dichiarare l'iniziativa: solo prima che parta il primo
          turno, perché dopo riordinare la fila sposterebbe il giro. */}
      {!stato.started && canEdit ? <Iniziativa characterId={characterId} bonus={bonus} /> : null}
    </div>
  );
}

function Iniziativa({ characterId, bonus }: { characterId: string; bonus: number }) {
  const [dado, setDado] = useState("");
  const [esito, setEsito] = useState<{ errore?: string; totale?: number } | null>(null);
  const [inCorso, start] = useTransition();

  const naturale = Number(dado);
  const valido = dado !== "" && Number.isInteger(naturale) && naturale >= 1 && naturale <= 20;

  return (
    <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-rule pt-3">
      <label className="flex w-24 flex-col gap-1">
        <span className="label-caps">Il d20</span>
        <input
          type="number"
          min={1}
          max={20}
          inputMode="numeric"
          value={dado}
          onChange={(e) => setDado(e.target.value)}
          placeholder="—"
          className={numClass}
        />
      </label>
      <button
        type="button"
        disabled={!valido || inCorso}
        onClick={() =>
          start(async () => {
            setEsito(await dichiaraIniziativa(characterId, naturale));
            setDado("");
          })
        }
        className="min-h-11 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent disabled:opacity-40"
      >
        Dichiara
      </button>
      {/* Il bonus lo somma il server: qui si dice soltanto quale sarà. */}
      <p className="text-[0.75rem] text-ink-faint">
        Il dado più il tuo {sign(bonus)}, contato dall&apos;app.
      </p>
      {esito?.errore ? (
        <p role="alert" className="w-full text-[0.875rem] text-danger">
          {esito.errore}
        </p>
      ) : esito?.totale !== undefined ? (
        <p className="w-full text-[0.875rem] font-semibold">
          Iniziativa {esito.totale}: sei in fila.
        </p>
      ) : null}
    </div>
  );
}

/**
 * Barra fissa in basso, solo su telefono.
 *
 * Al tavolo la scheda si scorre fino agli incantesimi e ai privilegi, e i punti
 * ferita restano in cima, fuori schermo, proprio quando servono. Qui stanno
 * sempre sotto il pollice, insieme all'unica altra cosa urgente: di chi è il turno.
 */
export function BarraAzioni({ stato }: { stato: TurnStatus | null }) {
  const { hp, change, max, state } = usePf();

  return (
    <div
      data-print="hide"
      className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-ink bg-paper px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      {stato ? (
        <p
          className={`mb-1.5 truncate text-center text-[0.8125rem] ${
            stato.mine ? "font-bold text-accent" : "text-ink-muted"
          }`}
        >
          {!stato.started
            ? "Combattimento: si decide l'ordine."
            : stato.mine
              ? `Tocca a te · round ${stato.round}`
              : `Turno di ${stato.current}${stato.next ? " · sei il prossimo" : ""}`}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-1.5">
        <StepButton onClick={() => change(-5)} label="Togli 5 punti ferita">
          −5
        </StepButton>
        <StepButton onClick={() => change(-1)} label="Togli 1 punto ferita">
          −1
        </StepButton>

        <span className="num flex min-w-0 flex-1 flex-col items-center tabular-nums">
          <span className="text-[1.5rem] leading-none font-bold">
            {hp}
            <span className="text-[0.875rem] font-normal text-ink-faint">/{max}</span>
          </span>
          <span className="label-caps mt-0.5 truncate">{state}</span>
        </span>

        <StepButton onClick={() => change(1)} label="Aggiungi 1 punto ferita">
          +1
        </StepButton>
        <StepButton onClick={() => change(5)} label="Aggiungi 5 punti ferita">
          +5
        </StepButton>
      </div>
    </div>
  );
}
