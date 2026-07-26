import type { ReactNode } from "react";
import type { Derived } from "@/game/rules.ts";

const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/**
 * Blocco di scheda. Separato da una riga forte con l'etichetta a cavallo:
 * è ciò che altrove farebbe una card, senza il riquadro.
 */
export function Section({
  title,
  aside,
  children,
  className = "",
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`avoid-break border-t-2 border-rule-strong pt-3 ${className}`}>
      <header className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="label-caps text-ink">{title}</h2>
        {aside ? <div className="label-caps">{aside}</div> : null}
      </header>
      {children}
    </section>
  );
}

/** Riga di campo: etichetta a sinistra, valore tabulare a destra, hairline sotto. */
export function Row({
  label,
  value,
  hint,
  emphasis = false,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  emphasis?: boolean;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 border-b border-rule py-1.5 last:border-b-0">
      <span className={`text-[0.9375rem] ${emphasis ? "font-semibold" : ""}`}>{label}</span>
      <span className="flex items-baseline gap-2">
        {hint ? <span className="label-caps">{hint}</span> : null}
        <span className="num text-[1.25rem] font-semibold tabular-nums">{value}</span>
      </span>
    </div>
  );
}

/**
 * Valore calcolato. Il numero è il contenuto; toccarlo apre la derivazione.
 * `<details>` nativo: nessun modale, nessun JS, funziona anche in stampa chiusa.
 */
export function DerivedStat({
  label,
  d,
  format = sign,
  size = "md",
}: {
  label: string;
  d: Derived;
  format?: (n: number) => string;
  size?: "md" | "hero";
}) {
  const numberClass =
    size === "hero"
      ? "text-[2.75rem] leading-none font-bold sm:text-[3.25rem]"
      : "text-[1.5rem] leading-none font-semibold";

  return (
    <details className="group min-w-0">
      <summary className="flex cursor-pointer list-none flex-col items-center gap-1 py-1 [&::-webkit-details-marker]:hidden">
        <span className="label-caps text-center">{label}</span>
        <span className={`num tabular-nums ${numberClass} ${d.overridden ? "text-accent" : ""}`}>
          {format(d.value)}
        </span>
        {/* Il valore forzato a mano si annuncia a parole, non solo col colore. */}
        {d.overridden ? <span className="label-caps text-accent">forzato</span> : null}
      </summary>
      <p className="mt-1 text-center text-[0.75rem] text-ink-muted">
        {d.breakdown.join(" ")}
        {d.overridden ? ` → regole: ${format(d.computed)}` : ""}
      </p>
    </details>
  );
}

/** Punteggio di caratteristica: il modificatore comanda, il punteggio è di servizio. */
export function AbilityBlock({
  label,
  score,
  mod,
}: {
  label: string;
  score: number;
  mod: number;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 border-b border-rule py-2">
      <span className="label-caps">{label.slice(0, 3)}</span>
      <span className="num text-[1.75rem] leading-none font-bold tabular-nums">{sign(mod)}</span>
      <span className="num text-[0.8125rem] text-ink-faint tabular-nums">{score}</span>
    </div>
  );
}

/** Pallino di competenza: pieno = competente, doppio anello = maestria. */
export function ProficiencyDot({ level }: { level: 0 | 1 | 2 }) {
  if (level === 0) return <span className="size-2.5 shrink-0 rounded-full border border-rule-strong" />;
  if (level === 1) return <span className="size-2.5 shrink-0 rounded-full bg-ink" />;
  return (
    <span className="flex size-2.5 shrink-0 items-center justify-center rounded-full bg-ink ring-2 ring-accent">
      <span className="size-1 rounded-full bg-paper" />
    </span>
  );
}

/** Condizione attiva: sempre col nome per esteso, mai solo colore. */
export function ConditionPill({ name }: { name: string }) {
  return (
    <span className="inline-flex min-h-8 items-center rounded-md border border-warn bg-[color-mix(in_oklch,var(--color-warn)_18%,transparent)] px-2.5 text-[0.8125rem] font-medium">
      {name}
    </span>
  );
}

export { sign };
