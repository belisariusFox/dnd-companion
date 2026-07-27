"use client";

import { useState, useTransition } from "react";
import { aggiornaCondizioni, impostaIspirazione } from "@/app/actions";
import { StepButton, useHp } from "@/components/hp-track";
import { CONDITIONS, EXHAUSTION_MAX } from "@/game/data.ts";

/**
 * Controlli per la vista party: durante un combattimento il DM tocca cinque
 * personaggi di fila, quindi non deve aprire cinque schede.
 */

/** PF in versione compatta: stessa logica della scheda, ingombro di una riga. */
export function HpStepper({
  characterId,
  initial,
  max,
  temp = 0,
}: {
  characterId: string;
  initial: number;
  max: number;
  temp?: number;
}) {
  const { hp, change, state } = useHp(characterId, initial, max, temp);

  return (
    <div className="flex items-center gap-1.5" data-print="hide">
      <StepButton onClick={() => change(-1)} label="Togli 1 punto ferita">
        −1
      </StepButton>
      <span className="num flex min-w-20 flex-col items-center tabular-nums">
        <span className="text-[1.375rem] leading-none font-bold">
          {hp}
          <span className="text-[0.875rem] font-normal text-ink-faint">/{max}</span>
        </span>
        <span className="label-caps mt-0.5">{state}</span>
      </span>
      <StepButton onClick={() => change(1)} label="Aggiungi 1 punto ferita">
        +1
      </StepButton>
    </div>
  );
}

/**
 * Ispirazione Eroica dalla vista party: è il DM che la assegna, e la assegna
 * mentre guarda tutto il gruppo, non aprendo una scheda.
 */
export function IspirazioneToggle({
  characterId,
  name,
  attiva,
}: {
  characterId: string;
  name: string;
  attiva: boolean;
}) {
  const [inCorso, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={inCorso}
      onClick={() => startTransition(() => void impostaIspirazione(characterId, !attiva))}
      aria-pressed={attiva}
      aria-label={`${attiva ? "Togli" : "Assegna"} l'Ispirazione Eroica a ${name}`}
      data-print="hide"
      className={`label-caps min-h-11 rounded-md px-2 transition-colors duration-150 disabled:opacity-40 ${
        attiva
          ? "bg-accent text-on-accent"
          : "border border-rule text-ink-faint hover:border-accent hover:text-accent"
      }`}
    >
      Ispirazione
    </button>
  );
}

/**
 * Condizioni in linea. `<details>` nativo invece di un modale: si apre dove sta
 * la riga, si chiude toccando altrove, e funziona senza gestire uno stato aperto.
 */
export function ConditionToggles({
  characterId,
  name,
  active,
  exhaustion,
}: {
  characterId: string;
  name: string;
  active: string[];
  exhaustion: number;
}) {
  const [conditions, setConditions] = useState(active);
  const [inCorso, startTransition] = useTransition();

  const toggle = (cond: string) => {
    const next = conditions.includes(cond)
      ? conditions.filter((c) => c !== cond)
      : [...conditions, cond];
    setConditions(next);
    startTransition(() => void aggiornaCondizioni(characterId, next));
  };

  return (
    <details className="group" data-print="hide">
      <summary className="label-caps inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 transition-colors duration-150 hover:text-accent [&::-webkit-details-marker]:hidden">
        Condizioni
        {conditions.length > 0 ? (
          <span className="num rounded-full bg-accent px-1.5 text-[0.6875rem] text-on-accent">
            {conditions.length}
          </span>
        ) : null}
        {exhaustion > 0 ? <span className="text-warn">· esaurimento {exhaustion}</span> : null}
        <span aria-hidden className="group-open:hidden">
          +
        </span>
        <span aria-hidden className="hidden group-open:inline">
          −
        </span>
      </summary>

      <fieldset
        disabled={inCorso}
        className="mt-2 grid grid-cols-2 gap-x-4 gap-y-0.5 border-l-0 pb-2 sm:grid-cols-3"
      >
        <legend className="sr-only">Condizioni di {name}</legend>
        {CONDITIONS.map((cond) => (
          <label key={cond} className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={conditions.includes(cond)}
              onChange={() => toggle(cond)}
              className="size-5 accent-[var(--color-accent)]"
            />
            <span className="text-[0.8125rem]">{cond}</span>
          </label>
        ))}
      </fieldset>

      {exhaustion >= EXHAUSTION_MAX ? (
        <p className="text-[0.8125rem] text-danger">Esaurimento al massimo: il personaggio muore.</p>
      ) : null}
    </details>
  );
}
