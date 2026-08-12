"use client";

import { useActionState, useState, useTransition } from "react";
import {
  creaQuest,
  eliminaQuest,
  impostaStatoQuest,
  salvaQuest,
  type StatoDiario,
} from "@/app/actions";
import { ETICHETTA_QUEST, STATI_QUEST, type StatoQuest } from "@/lib/quest";

/**
 * Le quest scritte dal DM. Ai giocatori la pagina le mostra e basta: qui dentro
 * c'è solo quello che si tocca, e lo tocca il DM.
 */

const bottoneChiaro =
  "min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-50";

export function AggiungiQuest() {
  const [titolo, setTitolo] = useState("");
  const [testo, setTesto] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [inCorso, avvia] = useTransition();

  function invia(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrore(null);
    if (!titolo.trim()) return setErrore("Serve un titolo.");

    avvia(async () => {
      const dati = new FormData();
      dati.set("titolo", titolo.trim());
      dati.set("testo", testo.trim());

      const esito = await creaQuest({}, dati);
      if (esito.errore) return setErrore(esito.errore);

      setTitolo("");
      setTesto("");
    });
  }

  return (
    <form onSubmit={invia} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="label-caps">Titolo</span>
        <input
          value={titolo}
          onChange={(e) => setTitolo(e.target.value)}
          placeholder="Le scorte scomparse di Barthen"
          className="min-h-12 w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] transition-colors duration-150 focus:border-accent focus:outline-none"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="label-caps">Cosa sa il party</span>
        <textarea
          value={testo}
          onChange={(e) => setTesto(e.target.value)}
          rows={4}
          placeholder="Chi l'ha data, cosa promette, dove si comincia."
          className="w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 py-2 font-prose text-[1rem] leading-relaxed transition-colors duration-150 focus:border-accent focus:outline-none"
        />
        <span className="max-w-[60ch] text-[0.8125rem] text-ink-muted">
          Lo leggono tutti, e non c&apos;è un campo per gli appunti tuoi: in questa tabella la
          RLS protegge le righe, non le colonne, quindi un campo «solo per me» qui sarebbe una
          bugia. Quelli restano tuoi nelle note di sessione.
        </span>
      </label>

      <button
        type="submit"
        disabled={inCorso}
        className="min-h-12 self-start rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
      >
        {inCorso ? "Scrivo…" : "Aggiungi la quest"}
      </button>

      {errore ? (
        <p role="alert" className="text-[0.875rem] text-danger">
          {errore}
        </p>
      ) : null}
    </form>
  );
}

/**
 * Stato, testo e cestino di una quest.
 *
 * I tre stati sono tre bersagli sempre visibili e non un menù: cambiare lo stato
 * è il gesto che si fa a tavola, di solito mentre si sta parlando d'altro, e
 * deve costare un tap. Quello corrente si riconosce dal testo in grassetto e da
 * `aria-pressed`, non dal solo colore.
 */
export function ControlliQuest({
  id,
  titolo,
  testo,
  stato,
}: {
  id: string;
  titolo: string;
  testo: string;
  stato: StatoQuest;
}) {
  const [esitoForm, azione, salvando] = useActionState<StatoDiario, FormData>(
    salvaQuest.bind(null, id),
    {},
  );
  const [inCorso, avvia] = useTransition();
  const [errore, setErrore] = useState<string | null>(null);

  const esegui = (fn: () => Promise<StatoDiario>) => {
    setErrore(null);
    avvia(async () => {
      const esito = await fn();
      if (esito.errore) setErrore(esito.errore);
    });
  };

  return (
    <div className="mt-3 flex flex-col gap-2" data-print="hide">
      <div className="flex flex-wrap items-center gap-2">
        <span className="label-caps">Stato</span>
        {STATI_QUEST.map((s) => {
          const attivo = s === stato;
          return (
            <button
              key={s}
              type="button"
              disabled={inCorso || attivo}
              aria-pressed={attivo}
              onClick={() => esegui(() => impostaStatoQuest(id, s))}
              className={`min-h-11 rounded-md border px-3 text-[0.875rem] transition-colors duration-150 disabled:opacity-100 ${
                attivo
                  ? "border-accent bg-accent-weak font-bold text-ink"
                  : "border-rule font-semibold hover:border-accent hover:text-accent"
              }`}
            >
              {ETICHETTA_QUEST[s].una}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-start gap-2">
        <details className="group min-w-0 flex-1">
          <summary className="label-caps inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 transition-colors duration-150 hover:text-accent [&::-webkit-details-marker]:hidden">
            Modifica
            <span aria-hidden className="group-open:hidden">
              +
            </span>
            <span aria-hidden className="hidden group-open:inline">
              −
            </span>
          </summary>

          <form action={azione} className="mt-1 flex flex-col gap-2">
            <label className="flex flex-col gap-1">
              <span className="sr-only">Titolo di {titolo}</span>
              <input
                name="titolo"
                defaultValue={titolo}
                className="min-h-12 w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] transition-colors duration-150 focus:border-accent focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="sr-only">Cosa sa il party di {titolo}</span>
              <textarea
                name="testo"
                defaultValue={testo}
                rows={4}
                className="w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 py-2 font-prose text-[1rem] leading-relaxed transition-colors duration-150 focus:border-accent focus:outline-none"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" disabled={salvando} className={bottoneChiaro}>
                {salvando ? "Salvo…" : "Salva"}
              </button>
              {esitoForm.salvato ? (
                <span aria-live="polite" className="label-caps">
                  salvato
                </span>
              ) : null}
              {esitoForm.errore ? (
                <span role="alert" className="text-[0.875rem] text-danger">
                  {esitoForm.errore}
                </span>
              ) : null}
            </div>
          </form>
        </details>

        {/* Cancellare non è chiudere: una quest fallita resta nel diario. Questo
            serve a chi si è sbagliato a scriverla, e la conferma lo dice. */}
        <button
          type="button"
          disabled={inCorso}
          onClick={() => {
            if (
              !confirm(
                `Cancellare «${titolo}»? Per una quest andata male c'è «Fallita»: quella resta nel diario, questa sparisce.`,
              )
            ) {
              return;
            }
            esegui(() => eliminaQuest(id));
          }}
          className="min-h-11 shrink-0 rounded-md border border-rule px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-danger hover:text-danger disabled:opacity-50"
        >
          Cancella
        </button>
      </div>

      {errore ? (
        <p role="alert" className="text-[0.875rem] text-danger">
          {errore}
        </p>
      ) : null}
    </div>
  );
}
