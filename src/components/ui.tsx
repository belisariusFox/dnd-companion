import Link from "next/link";
import type { ReactNode } from "react";
import type { Derived } from "@/game/rules.ts";
import { urlRitratto } from "@/lib/portrait";
import { wikiSearchPath, wikiUrl, type WikiCategory } from "@/lib/wiki";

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
  hint,
}: {
  label: string;
  d: Derived;
  format?: (n: number) => string;
  size?: "md" | "hero";
  /** Riga breve sotto il numero: per la CA dice quale caratteristica sta usando. */
  hint?: string;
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
        {hint && !d.overridden ? <span className="label-caps">{hint}</span> : null}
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
  origine,
}: {
  label: string;
  score: number;
  mod: number;
  /** Punti dell'origine compresi nel punteggio: si dice, non si nasconde. */
  origine?: number;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 border-b border-rule py-2">
      <span className="label-caps">{label.slice(0, 3)}</span>
      <span className="num text-[1.75rem] leading-none font-bold tabular-nums">{sign(mod)}</span>
      <span className="num text-[0.8125rem] text-ink-faint tabular-nums">{score}</span>
      {/* Senza questo, un punteggio che non torna coi propri conti sembra un bug. */}
      {origine ? <span className="label-caps text-accent">+{origine} orig.</span> : null}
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

/**
 * Classi condivise dai controlli. Una stringa invece di un componente per tipo:
 * i campi nativi vanno già bene, serve solo che si somiglino tutti.
 */
const controlBase =
  "min-h-11 rounded-md border-0 border-b-2 border-rule bg-paper-sunken px-2.5 text-[1rem] transition-colors duration-150 focus:border-accent focus:outline-none";

export const inputClass = `${controlBase} w-full`;

export const numClass = `${inputClass} num text-right tabular-nums`;

/** Campo di form: etichetta in maiuscoletto sopra il controllo. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
  className = "",
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={htmlFor} className="label-caps">
        {label}
      </label>
      {children}
      {hint ? <span className="text-[0.75rem] text-ink-faint">{hint}</span> : null}
    </div>
  );
}

/**
 * Competenza a tre stati. Un select nativo: sul telefono apre la rotella di sistema.
 * Larghezza fissa e non `w-full`, altrimenti ogni riga la calcola in base
 * all'etichetta e la colonna dei controlli esce a zig-zag.
 */
export function ProficiencySelect({ name, value }: { name: string; value: 0 | 1 | 2 }) {
  return (
    <select name={name} defaultValue={String(value)} className={`${controlBase} w-36 shrink-0`}>
      <option value="0">—</option>
      <option value="1">Competente</option>
      <option value="2">Maestria</option>
    </select>
  );
}

/**
 * Collegamento alla pagina del wiki per una voce della scheda.
 *
 * Un link, non una copia: il testo resta là. Scheda nuova, perché i siti esterni
 * rifiutano di farsi incorporare.
 *
 * Senza categoria non si può costruire l'indirizzo esatto — i privilegi di classe
 * sul wiki non hanno una pagina propria, stanno dentro quella della classe — e
 * allora si porta alla ricerca dell'app col termine già scritto. Prima qui
 * partiva una ricerca su un motore esterno.
 */
const chipClass =
  "label-caps shrink-0 rounded-md border border-rule px-1.5 py-1 transition-colors duration-150 hover:border-accent hover:text-accent";

export function WikiLink({ name, category }: { name: string; category?: WikiCategory }) {
  if (!name.trim()) return null;

  if (!category) {
    return (
      <Link
        href={wikiSearchPath(name)}
        data-print="hide"
        aria-label={`Cerca ${name}`}
        title={`Cerca ${name} fra le pagine del wiki`}
        className={chipClass}
      >
        cerca
      </Link>
    );
  }

  return (
    <a
      href={wikiUrl(name, category)}
      target="_blank"
      rel="noreferrer noopener"
      data-print="hide"
      aria-label={`Apri ${name} sul wiki`}
      title={`Apri ${name} sul wiki`}
      className={chipClass}
    >
      wiki
    </a>
  );
}

/**
 * La faccia del personaggio, tonda, per le liste.
 *
 * Senza ritratto mostra l'iniziale invece di niente: così la riga non cambia
 * altezza tra chi ce l'ha e chi no, e la lista non balla quando il primo
 * giocatore carica la sua foto.
 *
 * `<img>` e non `next/image`: il file è già un webp da 512px ridotto nel browser
 * prima del caricamento, quindi non c'è niente da ottimizzare, e next/image
 * pretenderebbe `images.remotePatterns` per l'host di Supabase in
 * next.config.ts. Due costi per zero guadagno.
 *
 * `alt=""`: il nome del personaggio è scritto accanto, ripeterlo allo screen
 * reader è rumore.
 */
export function Avatar({ name, portrait }: { name: string; portrait?: string | null }) {
  if (!portrait) {
    return (
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-paper-sunken text-[1rem] font-semibold text-ink-muted"
      >
        {name.trim().charAt(0).toUpperCase() || "?"}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={urlRitratto(portrait)}
      alt=""
      width={40}
      height={40}
      className="size-10 shrink-0 rounded-full object-cover"
    />
  );
}

export { sign };
