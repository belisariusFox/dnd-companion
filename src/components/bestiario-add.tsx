"use client";

import { useState, useTransition } from "react";
import { aggiungiCreatura } from "@/app/actions";
import { inputClass } from "@/components/ui";
import { cercaCreatura, gradoSfida } from "@/game/bestiario.ts";

/**
 * Ricerca fra le 331 creature dell'SRD, dentro lo scontro.
 *
 * L'indice pesa 27 KB e sta nel bundle: la ricerca è istantanea e non fa un giro
 * al server per ogni lettera. I blocchi completi — azioni, resistenze, tiri
 * salvezza — sarebbero altri 1300 KB e non hanno dove stare in `Combatant`:
 * per quelli c'è il link a Open5e sulla riga del combattente.
 *
 * Al server va la **chiave**, non i numeri: `aggiungiCreatura` li rilegge dalla
 * tabella, così un client che mandasse un goblin da 500 PF non verrebbe creduto.
 *
 * **Sta in un file suo, con export default, perché `encounter-board.tsx` lo carica
 * con `next/dynamic`.** Questo pannello è del DM, e il DM sta sul laptop: dentro
 * il tabellone le creature finivano nello stesso chunk, e arrivavano sul telefono
 * di ogni giocatore che apriva `/combattimento` per non usarle mai. `dynamic()`
 * vuole un export default, ed è l'unico componente del progetto che lo usa.
 */
export default function BestiarioAdd({ encounterId }: { encounterId: string }) {
  const [query, setQuery] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [inCorso, avvia] = useTransition();

  const risultati = cercaCreatura(query);

  const aggiungi = (chiave: string) => {
    setErrore(null);
    avvia(async () => {
      const esito = await aggiungiCreatura(encounterId, chiave);
      if (esito.errore) return setErrore(esito.errore);
      setQuery("");
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className="label-caps">Aggiungi dal bestiario</span>
        <input
          value={query}
          onChange={(ev) => setQuery(ev.target.value)}
          placeholder="goblin, orso, drago…"
          autoComplete="off"
          disabled={inCorso}
          className={inputClass}
        />
      </label>

      {risultati.length > 0 ? (
        <ul className="flex flex-col rounded-md bg-paper-sunken p-1">
          {risultati.map((c) => (
            <li key={c.key}>
              <button
                type="button"
                onClick={() => aggiungi(c.key)}
                disabled={inCorso}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-2 text-left transition-colors duration-150 hover:bg-paper disabled:opacity-50"
              >
                <span className="min-w-0 truncate text-[0.9375rem] font-semibold">{c.name}</span>
                <span className="num shrink-0 text-[0.8125rem] text-ink-muted tabular-nums">
                  CA {c.ac} · PF {c.hp} · GS {gradoSfida(c.cr)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : query.trim().length >= 2 ? (
        <p className="text-[0.8125rem] text-ink-muted">
          Nessuna creatura con questo nome. I nomi sono in inglese, come sul manuale.
        </p>
      ) : null}

      {errore ? (
        <p role="alert" className="text-[0.875rem] text-danger">
          {errore}
        </p>
      ) : null}
    </div>
  );
}
