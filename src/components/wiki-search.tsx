"use client";

import { useMemo, useState } from "react";
import { Field, inputClass } from "@/components/ui";
import { useCercaWiki } from "@/components/use-ricerca-wiki";
import { WIKI_CATEGORIES, wikiList, wikiUrl } from "@/lib/wiki";

/** Le categorie che hanno un elenco da sfogliare, in ordine di utilità al tavolo. */
const ELENCHI = ["incantesimo", "talento", "oggetto", "mostro"] as const;

/**
 * Ricerca sul wiki di D&D 2024.
 *
 * L'elenco delle pagine del wiki è in locale (src/lib/wiki-pages.generated.ts),
 * quindi si digita e le voci compaiono subito, senza rete e senza passare da un
 * motore di ricerca: ogni riga è già l'indirizzo esatto della pagina. Il
 * contenuto resta là e si apre in una scheda nuova, perché i siti esterni
 * rifiutano di farsi incorporare e comunque non lo copiamo qui.
 */
export function WikiSearch({ iniziale = "" }: { iniziale?: string }) {
  const [query, setQuery] = useState(iniziale);

  // La soglia è la stessa sotto cui `cercaWiki` torna comunque vuoto: il modulo
  // parte esattamente quando servirebbe, non prima.
  const cercando = query.trim().length >= 2;
  const cerca = useCercaWiki(cercando);
  const voci = useMemo(() => (cerca ? cerca(query) : []), [cerca, query]);

  return (
    <div className="flex flex-col gap-3" data-print="hide">
      <Field label="Cerca sul wiki" htmlFor="wiki-q" className="max-w-md">
        <input
          id="wiki-q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Fireball, Ira, Mago, Sacca Magica…"
          autoComplete="off"
          className={inputClass}
        />
      </Field>

      {cercando && voci.length > 0 ? (
        <ul className="flex flex-col">
          {voci.map((v) => (
            <li key={v.percorso}>
              <a
                href={v.url}
                target="_blank"
                rel="noreferrer noopener"
                className="flex min-h-12 items-center justify-between gap-3 border-b border-rule py-1.5 transition-colors duration-150 hover:text-accent"
              >
                <span className="min-w-0 truncate text-[1rem]">{v.titolo}</span>
                <span className="label-caps shrink-0">{v.tipo}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}

      {/* Fra il primo tasto e l'arrivo del chunk `voci` è vuoto. Senza questa
          riga comparirebbe «Nessuna pagina con questo nome», che in quel
          momento è falso: non è cosmetica, è la differenza fra «aspetta» e una
          bugia. */}
      {cercando && !cerca ? (
        <p className="animate-pulse text-[0.9375rem] text-ink-muted">cerco…</p>
      ) : null}

      {cercando && cerca && voci.length === 0 ? (
        <p className="text-[0.9375rem] text-ink-muted">
          Nessuna pagina con questo nome.{" "}
          <a
            href={wikiUrl(query, "mostro")}
            target="_blank"
            rel="noreferrer noopener"
            className="font-semibold underline decoration-rule-strong underline-offset-2 hover:text-accent"
          >
            Provalo fra i mostri
          </a>
          : quelli non stanno sul wiki, stanno su Open5e.
        </p>
      ) : null}

      <p className="text-[0.75rem] text-ink-faint">
        {voci.length > 0
          ? `${voci.length} ${voci.length === 1 ? "pagina" : "pagine"} · il wiki è in inglese, classi e specie funzionano anche in italiano`
          : "Le voci arrivano da un elenco delle pagine del wiki tenuto in locale: nessun motore di ricerca in mezzo. Mostri a parte, che stanno su Open5e."}
      </p>

      {/* Gli elenchi completi, per quando non si sa cosa cercare. */}
      <div className="flex flex-wrap gap-2">
        {ELENCHI.map((cat) => (
          <a
            key={cat}
            href={wikiList(cat)}
            target="_blank"
            rel="noreferrer noopener"
            className="label-caps flex min-h-11 items-center rounded-md border border-rule px-2.5 transition-colors duration-150 hover:border-accent hover:text-accent"
          >
            {WIKI_CATEGORIES[cat].label}
          </a>
        ))}
      </div>
    </div>
  );
}
