import Link from "next/link";
import type { ReactNode } from "react";
import type { ManualGroup } from "@/game/manual.ts";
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

/**
 * Il testo dell'SRD, che è markdown leggero.
 *
 * Nei dati veri compaiono tre cose: paragrafi separati da riga vuota, grassetto
 * `**così**` per i sotto-effetti («**Forceful Blow.** Il bersaglio…»), e corsivo
 * `*così*`. Il corsivo l'ho scoperto guardando: sono 70 occorrenze in 25 voci, e
 * la prima è dentro Rage — trattarlo solo come grassetto lasciava gli asterischi
 * a vista nel primo privilegio della prima classe.
 *
 * Tre sintassi si convertono in dieci righe. Una libreria markdown per tre
 * sarebbe una dipendenza per niente.
 *
 * Due privilegi su 205 contengono una tabella a pipe — Wild Shape del Druido e
 * Font of Magic dello Stregone. Non si costruisce un renderer di tabelle per due
 * voci: `whitespace-pre-line` tiene le righe a capo e restano leggibili.
 */
export function TestoSrd({ desc }: { desc: string }) {
  return (
    <div className="flex flex-col gap-2 font-prose text-[0.9375rem] leading-relaxed">
      {desc.split(/\n{2,}/).map((par, i) => (
        <p key={i} className="whitespace-pre-line">
          {/* `\*\*?` prende uno o due asterischi: il gruppo di cattura tiene i
              delimitatori nei pezzi, e i controlli sulla lunghezza scartano i
              casi degeneri («**» da solo). */}
          {par.split(/(\*\*?[^*]+\*\*?)/).map((pezzo, k) => {
            if (pezzo.startsWith("**") && pezzo.endsWith("**") && pezzo.length > 4) {
              return <strong key={k}>{pezzo.slice(2, -2)}</strong>;
            }
            if (pezzo.startsWith("*") && pezzo.endsWith("*") && pezzo.length > 2) {
              return <em key={k}>{pezzo.slice(1, -1)}</em>;
            }
            return pezzo;
          })}
        </p>
      ))}
    </div>
  );
}

/**
 * L'attribuzione che CC BY 4.0 richiede: autore, titolo, licenza col link, e
 * l'indicazione che sono estratti non modificati. Non è decorazione, è la
 * condizione a cui questo contenuto può stare qui.
 */
export function CreditiSrd() {
  return (
    <p className="mt-6 border-t border-rule pt-3 text-[0.75rem] text-ink-faint">
      Contenuto di gioco da <em>System Reference Document 5.2</em>, © Wizards of the Coast, su
      licenza{" "}
      <a
        href="https://creativecommons.org/licenses/by/4.0/"
        target="_blank"
        rel="noreferrer noopener"
        className="underline hover:text-accent"
      >
        CC BY 4.0
      </a>
      . Estratti non modificati.
    </p>
  );
}

/**
 * Un gruppo di voci dal manuale, una per riga e apribili: intestazione, link al
 * wiki, elenco.
 *
 * Serve i pannelli del form, dove la domanda è «cosa sto scegliendo» e lo spazio
 * non è contato. La scheda in lettura ha il suo `DalManuale`, che gli stessi nomi
 * li mette in riga separati da `·`: là la densità serve la stampa, e non è una
 * duplicazione da unificare ma due risposte a due domande diverse.
 *
 * `testoDi` è una funzione e non una mappa perché in questo file non si può
 * importare `SRD_TEXT`: pesa ~90 KB e i chiamanti sono componenti client, che lo
 * caricano con un `import()` dinamico e passano la lettura qui. Senza `testoDi`
 * le voci restano righe semplici — il caso giusto per i benefici di un
 * background, che testo non ne hanno.
 */
export function ElencoManuale({
  group,
  testoDi,
}: {
  group: ManualGroup;
  testoDi?: (key: string) => string | undefined;
}) {
  return (
    <div className="avoid-break">
      <p className="mb-1 flex items-center gap-2">
        <span className="text-[0.9375rem] font-semibold">{group.source}</span>
        <WikiLink name={group.term} />
      </p>
      <ul className="flex flex-col">
        {group.items.map((item, i) => {
          const desc = item.key ? testoDi?.(item.key) : undefined;
          const etichetta = (
            <>
              {item.level !== undefined ? (
                <span className="num mr-2 text-ink-faint tabular-nums">{item.level}</span>
              ) : null}
              {item.name}
            </>
          );

          // Senza testo resta una riga: un <details> che si apre sul nulla è
          // peggio di una voce che non si apre.
          if (!desc) {
            return (
              <li key={`${item.name}-${i}`} className="py-1 text-[0.9375rem]">
                {etichetta}
              </li>
            );
          }

          return (
            <li key={`${item.name}-${i}`}>
              <details className="border-b border-rule py-1 last:border-0">
                <summary className="cursor-pointer list-none text-[0.9375rem] [&::-webkit-details-marker]:hidden">
                  <span className="mr-1 text-ink-faint">▸</span>
                  {etichetta}
                </summary>
                <div className="pt-2 pb-1 pl-5">
                  <TestoSrd desc={desc} />
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
