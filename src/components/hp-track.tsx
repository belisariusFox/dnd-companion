"use client";

import { useState } from "react";

/**
 * Controllo dei Punti Ferita: il gesto più frequente del tavolo, quindi il più grosso.
 * ponytail: stato locale finché non c'è il database, poi diventa una server action.
 */
export function HpTrack({ max, initial, temp = 0 }: { max: number; initial: number; temp?: number }) {
  const [hp, setHp] = useState(initial);
  const change = (delta: number) => setHp((v) => Math.max(0, Math.min(max, v + delta)));

  const ratio = max > 0 ? hp / max : 0;
  const state = hp === 0 ? "a terra" : ratio <= 0.25 ? "gravi" : ratio <= 0.5 ? "ferita" : "in forma";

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

function StepButton({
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
