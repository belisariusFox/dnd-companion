"use client";

import { createContext, use, useEffect, useRef, useState } from "react";
import { aggiornaPf } from "@/app/actions";

/**
 * Stato dei PF condiviso fra la scheda e la vista party.
 *
 * Il numero risponde subito in locale e la scrittura parte dopo una pausa:
 * sette tap su −1 diventano una scrittura sola invece di sette.
 * ponytail: chi tocca per ultimo vince, nessun merge dei conflitti. A un tavolo
 * fisico va bene; se un giorno due persone si pestano i piedi serve un update
 * atomico lato database.
 */
export function useHp(characterId: string, initial: number, max: number, temp = 0) {
  const [hp, setHp] = useState(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const change = (delta: number) => {
    const next = Math.max(0, Math.min(max, hp + delta));
    setHp(next);

    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void aggiornaPf(characterId, next, temp), 400);
  };

  const ratio = max > 0 ? hp / max : 0;
  const state = hp === 0 ? "a terra" : ratio <= 0.25 ? "gravi" : ratio <= 0.5 ? "ferito" : "in forma";

  return { hp, change, ratio, state };
}

type StatoPf = ReturnType<typeof useHp> & { max: number; temp: number };

const PfContext = createContext<StatoPf | null>(null);

/**
 * Un solo stato dei PF per tutta la scheda.
 *
 * Il numero grande in cima e la barra fissa in basso sono due viste della stessa
 * cosa: con due `useHp` separati, toccare −1 nella barra lasciava il numero in
 * cima fermo fino al ritorno dal server.
 */
export function ProviderPf({
  characterId,
  initial,
  max,
  temp = 0,
  children,
}: {
  characterId: string;
  initial: number;
  max: number;
  temp?: number;
  children: React.ReactNode;
}) {
  const stato = useHp(characterId, initial, max, temp);
  return <PfContext value={{ ...stato, max, temp }}>{children}</PfContext>;
}

export function usePf(): StatoPf {
  const stato = use(PfContext);
  if (!stato) throw new Error("Serve <ProviderPf> attorno ai controlli dei punti ferita.");
  return stato;
}

/** Controllo grande, per la scheda: il gesto più frequente del tavolo. */
export function HpTrack() {
  const { hp, change, ratio, state, max, temp } = usePf();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <StepButton onClick={() => change(-5)} label="Togli 5 punti ferita">
          −5
        </StepButton>
        <StepButton onClick={() => change(-1)} label="Togli 1 punto ferita">
          −1
        </StepButton>

        <div className="flex min-w-0 flex-1 flex-col items-center">
          <span className="label-caps">Punti Ferita</span>
          <span className="num flex items-baseline gap-1 tabular-nums">
            <span className="text-[2.75rem] leading-none font-bold sm:text-[3.25rem]">{hp}</span>
            <span className="text-[1.125rem] text-ink-faint">/ {max}</span>
          </span>
          {/* Lo stato è scritto, non affidato al colore della barra. */}
          <span className="label-caps mt-0.5">{state}</span>
        </div>

        <StepButton onClick={() => change(1)} label="Aggiungi 1 punto ferita">
          +1
        </StepButton>
        <StepButton onClick={() => change(5)} label="Aggiungi 5 punti ferita">
          +5
        </StepButton>
      </div>

      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-paper-sunken"
        role="img"
        aria-label={`${hp} punti ferita su ${max}, ${state}`}
      >
        <div
          className="h-full rounded-full bg-ink transition-[width] duration-200 ease-[var(--ease-out-quint)]"
          style={{ width: `${ratio * 100}%` }}
        />
      </div>

      {temp > 0 ? <p className="label-caps text-center">+{temp} temporanei</p> : null}
    </div>
  );
}

export function StepButton({
  onClick,
  label,
  children,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      data-print="hide"
      className="num size-11 shrink-0 rounded-md border border-rule-strong bg-paper-raised text-[0.9375rem] font-semibold tabular-nums transition-colors duration-150 ease-[var(--ease-out-quint)] hover:border-accent hover:text-accent active:bg-accent-weak"
    >
      {children}
    </button>
  );
}
