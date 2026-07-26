"use client";

import { useState } from "react";
import { Field, inputClass } from "@/components/ui";
import { WIKI_CATEGORIES, wikiUrl, type WikiCategory } from "@/lib/wiki";

/**
 * Ricerca sul wiki dnd5e.wikidot.com. Costruisce l'indirizzo e apre una scheda
 * nuova: i siti esterni rifiutano di farsi incorporare in un iframe, e in ogni
 * caso il contenuto resta là, non lo copiamo qui.
 */
export function WikiSearch() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<WikiCategory>("qualsiasi");

  const url = wikiUrl(query, category);
  const pronto = query.trim().length > 0;

  return (
    <form
      target="_blank"
      rel="noreferrer"
      onSubmit={(e) => {
        e.preventDefault();
        if (pronto) window.open(url, "_blank", "noopener,noreferrer");
      }}
      className="flex flex-wrap items-end gap-2"
      data-print="hide"
    >
      <Field label="Cerca sul wiki" htmlFor="wiki-q" className="min-w-48 flex-1">
        <input
          id="wiki-q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Fireball, Goblin, Mago…"
          className={inputClass}
        />
      </Field>

      <Field label="Tipo" htmlFor="wiki-cat" className="w-40">
        <select
          id="wiki-cat"
          value={category}
          onChange={(e) => setCategory(e.target.value as WikiCategory)}
          className={inputClass}
        >
          {Object.entries(WIKI_CATEGORIES).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </Field>

      <button
        type="submit"
        disabled={!pronto}
        className="min-h-11 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-40"
      >
        Apri
      </button>

      <p className="w-full text-[0.75rem] text-ink-faint">
        {pronto ? (
          <>
            Va a <span className="break-all">{url}</span>
          </>
        ) : (
          <>
            Con un tipo scelto va alla pagina esatta del wiki; senza, a una ricerca esterna limitata a
            quel sito, perché la ricerca interna del wiki è guasta. Classi, specie e condizioni
            funzionano anche in italiano.
          </>
        )}
      </p>
    </form>
  );
}
