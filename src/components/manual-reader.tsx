"use client";

import { useMemo, useRef, useState } from "react";
import { pdfPage, searchToc, type TocEntry } from "@/lib/manual-index";

/**
 * Lettore di manuali: indice cercabile a sinistra, PDF a destra.
 *
 * Il PDF lo mostra il lettore del browser dentro un iframe, con il frammento
 * `#page=` che è l'unico modo standard di aprire un PDF a una pagina precisa.
 * Niente libreria di rendering: un manuale è un file da decine di MB, ridisegnarlo
 * in canvas costerebbe più di quanto renda, e il lettore di sistema sa già fare
 * zoom, ricerca e stampa.
 *
 * Un frammento non ricarica la pagina: per far saltare davvero il lettore
 * l'iframe si rimonta con `key={pagina}`. Il file resta nella cache del browser,
 * quindi il salto costa un rendering, non un altro scaricamento.
 */
export function ManualReader({
  src,
  title,
  entries,
  offset,
  initialPage,
}: {
  src: string;
  title: string;
  entries: TocEntry[];
  offset: number;
  initialPage: number;
}) {
  const [pagina, setPagina] = useState(Math.max(1, initialPage));
  const [cerca, setCerca] = useState("");
  const lettore = useRef<HTMLDivElement>(null);

  const risultati = useMemo(() => searchToc(entries, cerca), [entries, cerca]);
  const inRicerca = cerca.trim().length > 0;

  /** Il PDF senza frammento: quello lo mettiamo noi, pagina per pagina. */
  const base = src.split("#")[0];
  const a = (p: number) => `${base}#page=${p}&view=FitH`;

  function vai(paginaStampata: number) {
    setPagina(pdfPage(paginaStampata, offset));

    // Su schermo stretto il lettore sta sotto l'indice: portalo sott'occhio.
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    const fermo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    lettore.current?.scrollIntoView({ behavior: fermo ? "auto" : "smooth", block: "start" });
  }

  return (
    <div
      className="grid gap-6 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] lg:gap-8"
      data-print="hide"
    >
      <div className="lg:sticky lg:top-4 lg:self-start">
        <label htmlFor="cerca" className="label-caps">
          Cerca nell&apos;indice
        </label>
        <input
          id="cerca"
          type="search"
          value={cerca}
          onChange={(e) => setCerca(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            // A tavola si scrive e si preme invio: la prima voce buona vince.
            e.preventDefault();
            const primo = risultati.find((r) => r.page !== null);
            if (primo?.page != null) vai(primo.page);
          }}
          placeholder="esaurimento, palla di fuoco…"
          className="mt-1 min-h-12 w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] transition-colors duration-150 focus:border-accent focus:outline-none"
        />

        {entries.length === 0 ? (
          <p className="mt-3 max-w-[60ch] font-prose text-[1.0625rem] leading-relaxed">
            Questo manuale non ha ancora un indice. Il DM lo incolla da «Indice e impostazioni»:
            una voce per riga, con il numero di pagina in fondo.
          </p>
        ) : (
          <>
            <p className="label-caps mt-3" aria-live="polite">
              {risultati.length} {risultati.length === 1 ? "voce" : "voci"}
              {inRicerca ? ` su ${entries.length}` : ""}
            </p>

            <ul className="mt-1 max-h-[20rem] overflow-y-auto overscroll-contain lg:max-h-[calc(100vh-11rem)]">
              {risultati.map((e) => (
                <Voce
                  key={e.line}
                  entry={e}
                  attiva={e.page !== null && pdfPage(e.page, offset) === pagina}
                  mostraGenitore={inRicerca}
                  href={e.page !== null ? a(pdfPage(e.page, offset)) : undefined}
                  onVai={vai}
                />
              ))}
            </ul>

            {inRicerca && risultati.length === 0 ? (
              <p className="mt-2 text-[0.9375rem] text-ink-muted">
                Nessuna voce. Prova con una parola sola.
              </p>
            ) : null}
          </>
        )}
      </div>

      <div ref={lettore} className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const n = Number(new FormData(e.currentTarget).get("pagina"));
              if (Number.isFinite(n) && n >= 1) setPagina(Math.trunc(n));
            }}
            className="flex items-end gap-2"
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="pagina" className="label-caps">
                Pagina del PDF
              </label>
              <input
                // La chiave riallinea il campo quando il salto arriva dall'indice.
                key={pagina}
                id="pagina"
                name="pagina"
                type="number"
                min={1}
                defaultValue={pagina}
                className="min-h-11 w-24 rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-2 text-[1.0625rem] focus:border-accent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
            >
              Vai
            </button>
          </form>

          <div className="flex flex-col items-end gap-1">
            {/* Solo se la pagina stampata esiste davvero: le prime del PDF sono copertine. */}
            {offset !== 0 && pagina - offset >= 1 ? (
              <span className="label-caps">pagina {pagina - offset} del manuale</span>
            ) : null}
            <a
              href={a(pagina)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent"
            >
              Apri il PDF ↗
            </a>
          </div>
        </div>

        <iframe
          key={pagina}
          src={a(pagina)}
          title={`${title}, pagina ${pagina}`}
          className="mt-2 h-[70vh] min-h-[22rem] w-full rounded-md border border-rule bg-paper-raised"
        />

        <p className="mt-2 max-w-[68ch] text-[0.8125rem] text-ink-muted">
          Se il lettore qui sopra non salta alla pagina — succede su iPhone e iPad, che aprono i
          PDF a modo loro — usa «Apri il PDF»: il link porta già alla pagina giusta.
        </p>
      </div>
    </div>
  );
}

/**
 * Riga dell'indice. Due bersagli distinti: il titolo apre qui, il numero apre
 * in una scheda nuova (che sul telefono è il modo più comodo di leggere).
 */
function Voce({
  entry,
  attiva,
  mostraGenitore,
  href,
  onVai,
}: {
  entry: TocEntry;
  attiva: boolean;
  mostraGenitore: boolean;
  href?: string;
  onVai: (paginaStampata: number) => void;
}) {
  const rientro = { paddingLeft: `${entry.depth * 0.875 + 0.5}rem` };

  if (entry.page === null) {
    return (
      <li className="label-caps border-b border-rule pt-4 pb-1.5" style={rientro}>
        {entry.title}
      </li>
    );
  }

  const pagina = entry.page;

  return (
    <li
      className={`flex items-stretch gap-1 border-b border-rule border-l-2 ${
        attiva ? "border-l-accent bg-accent-weak" : "border-l-transparent"
      }`}
    >
      <button
        type="button"
        onClick={() => onVai(pagina)}
        aria-current={attiva ? "true" : undefined}
        style={rientro}
        className="flex min-h-11 min-w-0 flex-1 flex-col justify-center py-1 pr-1 text-left transition-colors duration-150 hover:text-accent"
      >
        <span className={`truncate text-[0.9375rem] ${attiva ? "font-semibold" : ""}`}>
          {entry.title}
        </span>
        {mostraGenitore && entry.parent ? (
          <span className="label-caps truncate">in {entry.parent}</span>
        ) : null}
      </button>

      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-label={`Apri pagina ${entry.page} in una scheda nuova`}
        className="num flex min-h-11 shrink-0 items-center gap-1 px-2 text-[0.875rem] tabular-nums text-ink-muted transition-colors duration-150 hover:text-accent"
      >
        {entry.page}
        <span aria-hidden="true">↗</span>
      </a>
    </li>
  );
}
