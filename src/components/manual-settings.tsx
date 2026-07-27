"use client";

import { useActionState } from "react";
import { eliminaManuale, estraiIndice, salvaManuale, type StatoManuale } from "@/app/actions";

/**
 * Indice dai segnalibri del PDF.
 *
 * I manuali sono scansioni: le pagine sono immagini e non c'è testo da cercare.
 * I segnalibri però sono testo vero, con la loro destinazione — quindi novecento
 * voci da digitare a mano diventano un bottone. Chiede conferma solo se c'è già
 * un indice: quello lo sovrascrive, e può essere lavoro di ore.
 */
function EstraiIndice({ id, indicePresente }: { id: string; indicePresente: boolean }) {
  const [stato, azione, inCorso] = useActionState<StatoManuale, FormData>(
    estraiIndice.bind(null, id),
    {},
  );

  return (
    <form
      action={azione}
      onSubmit={(e) => {
        if (
          indicePresente &&
          !confirm("L'indice attuale viene sostituito da quello dei segnalibri. Procedo?")
        ) {
          e.preventDefault();
        }
      }}
      className="mt-4 flex flex-wrap items-center gap-3 border-b border-rule pb-4"
    >
      <button
        type="submit"
        disabled={inCorso}
        className="min-h-12 rounded-md border border-rule-strong px-4 text-[0.9375rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-50"
      >
        {inCorso ? "Leggo il PDF…" : "Estrai l'indice dal PDF"}
      </button>
      <p className="max-w-[52ch] text-[0.8125rem] text-ink-muted">
        Legge i segnalibri del PDF, quelli che il lettore mostra nella barra laterale. Funziona anche
        su una scansione, perché i segnalibri sono testo. I nomi restano in inglese: gli alias
        italiani si aggiungono dopo, con la barra verticale.
      </p>
      {stato.messaggio ? (
        <p aria-live="polite" className="w-full text-[0.875rem] font-semibold">
          {stato.messaggio}
        </p>
      ) : null}
      {stato.errore ? (
        <p role="alert" className="w-full max-w-[60ch] text-[0.875rem] text-danger">
          {stato.errore}
        </p>
      ) : null}
    </form>
  );
}

/**
 * Rinomina dallo scaffale.
 *
 * Il titolo si poteva già correggere, ma dentro «Indice e impostazioni», che sta
 * in fondo alla pagina del manuale, sotto tutto il lettore PDF: per cambiare una
 * parola bisognava aprire il manuale e scorrere un documento intero. Qui sta
 * dove il nome si legge.
 *
 * Manda il solo `titolo`: `salvaManuale` aggiorna soltanto i campi presenti,
 * quindi indice e scarto non vengono toccati.
 */
export function RinominaManuale({ id, titolo }: { id: string; titolo: string }) {
  const [stato, azione, inCorso] = useActionState<StatoManuale, FormData>(
    salvaManuale.bind(null, id),
    {},
  );

  return (
    <details className="group pb-2" data-print="hide">
      <summary className="label-caps inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 transition-colors duration-150 hover:text-accent [&::-webkit-details-marker]:hidden">
        Rinomina
        <span aria-hidden className="group-open:hidden">
          +
        </span>
        <span aria-hidden className="hidden group-open:inline">
          −
        </span>
      </summary>

      <form action={azione} className="mt-1 flex flex-wrap items-center gap-2">
        <label className="flex max-w-sm min-w-48 flex-1 flex-col gap-1">
          <span className="sr-only">Titolo di {titolo}</span>
          <input
            name="titolo"
            defaultValue={titolo}
            className="min-h-12 w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] transition-colors duration-150 focus:border-accent focus:outline-none"
          />
        </label>
        <button
          type="submit"
          disabled={inCorso}
          className="min-h-12 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
        >
          {inCorso ? "Salvo…" : "Salva"}
        </button>
        {stato.salvato ? (
          <span aria-live="polite" className="label-caps">
            salvato
          </span>
        ) : null}
        {stato.errore ? (
          <span role="alert" className="text-[0.875rem] text-danger">
            {stato.errore}
          </span>
        ) : null}
      </form>
    </details>
  );
}

/**
 * Indice e scarto delle pagine, per il DM. L'indice è testo: si incolla dal PDF
 * o si scrive a mano, una voce per riga, il numero di pagina in fondo alla riga.
 * Il rientro di due spazi fa una sottovoce.
 */
export function ImpostazioniManuale({
  id,
  titolo,
  scarto,
  indice,
  voci,
  link,
}: {
  id: string;
  titolo: string;
  scarto: number;
  indice: string;
  voci: number;
  /** Solo per i manuali che stanno altrove: l'indirizzo del PDF, correggibile. */
  link?: string | null;
}) {
  const [stato, azione, inCorso] = useActionState<StatoManuale, FormData>(
    salvaManuale.bind(null, id),
    {},
  );

  return (
    // Sezione aperta, non un pannello da scoprire: rimuovere un manuale o
    // sistemarne l'indice sono le due cose che il DM viene qui a fare.
    <section className="avoid-break border-t-2 border-rule-strong pt-3" data-print="hide">
      <h2 className="label-caps text-ink">
        Indice e impostazioni · {voci} {voci === 1 ? "voce" : "voci"}
      </h2>

      {/* Fuori dal form di salvataggio: un form dentro un altro form non è HTML
          valido. In cima perché è la scorciatoia che riempie il campo più grande. */}
      <EstraiIndice id={id} indicePresente={indice.trim().length > 0} />

      <form action={azione} className="mt-4 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="label-caps">Titolo</span>
          <input
            name="titolo"
            defaultValue={titolo}
            className="min-h-12 w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] transition-colors duration-150 focus:border-accent focus:outline-none"
          />
        </label>

        {link !== undefined && link !== null ? (
          <label className="flex flex-col gap-1.5">
            <span className="label-caps">Link al PDF</span>
            <input
              name="url"
              type="url"
              inputMode="url"
              defaultValue={link}
              className="min-h-12 w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] transition-colors duration-150 focus:border-accent focus:outline-none"
            />
          </label>
        ) : null}

        <label className="flex flex-col gap-1.5">
          <span className="label-caps">Scarto delle pagine</span>
          <input
            name="scarto"
            type="number"
            defaultValue={scarto}
            className="min-h-12 w-28 rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1.0625rem] transition-colors duration-150 focus:border-accent focus:outline-none"
          />
          <span className="max-w-[60ch] text-[0.8125rem] text-ink-muted">
            Quanto il PDF è avanti rispetto alla numerazione stampata. Apri la pagina 100 del
            manuale: se il lettore dice 112, lo scarto è 12.
          </span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="label-caps">Indice</span>
          <textarea
            name="indice"
            defaultValue={indice}
            rows={14}
            spellCheck={false}
            placeholder={
              "Spells 236\n  Fireball | Palla di Fuoco 271\n  Magic Missile | Dardo Incantato 284\nConditions 361"
            }
            className="w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 py-2 text-[0.9375rem] leading-relaxed transition-colors duration-150 focus:border-accent focus:outline-none"
          />
          <span className="max-w-[60ch] text-[0.8125rem] text-ink-muted">
            Una voce per riga, il numero di pagina in fondo. Due spazi di rientro fanno una
            sottovoce. Le pagine sono quelle stampate sul manuale: allo scarto pensa lui. Con una
            barra verticale aggiungi nomi cercabili in italiano su un manuale inglese:{" "}
            <span className="font-prose">Fireball | Palla di Fuoco</span>.
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={inCorso}
            className="min-h-12 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
          >
            {inCorso ? "Salvo…" : "Salva"}
          </button>
          {stato.salvato ? (
            <span aria-live="polite" className="label-caps">
              salvato
            </span>
          ) : null}
          {stato.errore ? (
            <span role="alert" className="text-[0.875rem] text-danger">
              {stato.errore}
            </span>
          ) : null}
        </div>
      </form>

      {/* Bottone visibile, non un secondo sportello da scoprire. La conferma la
          chiede il browser: è una cancellazione, non deve partire per sbaglio. */}
      <form
        action={eliminaManuale.bind(null, id)}
        onSubmit={(e) => {
          if (!confirm(`Rimuovere «${titolo}»? Sparisce dallo scaffale con il suo indice.`)) {
            e.preventDefault();
          }
        }}
        className="mt-6 flex flex-wrap items-center gap-3 border-t border-rule pt-3"
      >
        <button
          type="submit"
          className="min-h-12 rounded-md border border-danger px-4 text-[0.9375rem] font-semibold text-danger transition-colors duration-150 hover:bg-danger hover:text-on-accent"
        >
          Rimuovi il manuale
        </button>
        <p className="max-w-[52ch] text-[0.8125rem] text-ink-muted">
          Sparisce dallo scaffale, indice compreso. Se il PDF era caricato qui, viene cancellato
          anche il file.
        </p>
      </form>
    </section>
  );
}
