"use client";

import { useActionState, useState, useTransition } from "react";
import {
  creaQuest,
  eliminaQuest,
  impostaStatoQuest,
  mostraQuest,
  salvaNotaQuest,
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
  // Visibile di partenza: quasi sempre una quest si scrive perché il party
  // l'ha appena ricevuta. L'interruttore sta qui, nello stesso modulo, così chi
  // scrive in anticipo lo dice mentre scrive invece di doversene ricordare dopo.
  const [visibile, setVisibile] = useState(true);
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
      dati.set("visibile", visibile ? "si" : "no");

      const esito = await creaQuest({}, dati);
      if (esito.errore) return setErrore(esito.errore);

      setTitolo("");
      setTesto("");
      setVisibile(true);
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
          Questo lo legge il party. Il retroscena — chi c&apos;è dietro davvero, cosa succede se
          falliscono — si scrive dopo, sulla quest, e resta tuo.
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setVisibile((v) => !v)}
          aria-pressed={visibile}
          className={`label-caps min-h-11 rounded-md border px-2.5 transition-colors duration-150 ${
            visibile ? "border-accent text-accent" : "border-rule text-ink-faint"
          }`}
        >
          {visibile ? "● la vede il party" : "○ solo tu"}
        </button>
        <span className="max-w-[46ch] text-[0.8125rem] text-ink-muted">
          {visibile
            ? "Comparirà nel diario di tutti appena la scrivi."
            : "Resta solo tua: la riga non arriva nemmeno al telefono dei giocatori. La mostri quando vuoi."}
        </span>
      </div>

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
  visibile,
  retroscena,
}: {
  id: string;
  titolo: string;
  testo: string;
  stato: StatoQuest;
  visibile: boolean;
  /** Il retroscena già scritto, se c'è. Arriva solo al DM: lo garantisce la RLS. */
  retroscena: string;
}) {
  const [esitoForm, azione, salvando] = useActionState<StatoDiario, FormData>(
    salvaQuest.bind(null, id),
    {},
  );
  const [esitoNota, azioneNota, salvandoNota] = useActionState<StatoDiario, FormData>(
    salvaNotaQuest.bind(null, id),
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

        {/* Accanto allo stato e non in fondo: «a che punto è» e «la vedono»
            sono le due cose che si guardano insieme. */}
        <button
          type="button"
          disabled={inCorso}
          aria-pressed={visibile}
          onClick={() => esegui(() => mostraQuest(id, !visibile))}
          className={`label-caps min-h-11 rounded-md border px-2.5 transition-colors duration-150 disabled:opacity-50 ${
            visibile ? "border-accent text-accent" : "border-rule text-ink-faint"
          }`}
        >
          {visibile ? "● la vede il party" : "○ solo tu"}
        </button>
      </div>

      {/* Il retroscena sta chiuso: è roba tua, e il portatile del DM ogni tanto
          lo guarda qualcuno da sopra la spalla. Il riassunto dice se c'è
          qualcosa scritto, così non serve aprirlo per saperlo. */}
      <details className="group">
        <summary className="label-caps inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 transition-colors duration-150 hover:text-accent [&::-webkit-details-marker]:hidden">
          Retroscena · solo tu{retroscena ? " · scritto" : ""}
          <span aria-hidden className="group-open:hidden">
            +
          </span>
          <span aria-hidden className="hidden group-open:inline">
            −
          </span>
        </summary>

        <form action={azioneNota} className="mt-1 flex flex-col gap-2">
          <label className="flex flex-col gap-1">
            <span className="sr-only">Retroscena di {titolo}</span>
            <textarea
              name="retroscena"
              defaultValue={retroscena}
              rows={4}
              placeholder="Chi c'è dietro davvero, cosa succede se falliscono, il colpo di scena."
              className="w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 py-2 font-prose text-[1rem] leading-relaxed transition-colors duration-150 focus:border-accent focus:outline-none"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={salvandoNota} className={bottoneChiaro}>
              {salvandoNota ? "Salvo…" : "Salva il retroscena"}
            </button>
            {esitoNota.salvato ? (
              <span aria-live="polite" className="label-caps">
                salvato
              </span>
            ) : null}
            {esitoNota.errore ? (
              <span role="alert" className="text-[0.875rem] text-danger">
                {esitoNota.errore}
              </span>
            ) : null}
            <span className="max-w-[46ch] text-[0.8125rem] text-ink-muted">
              Vive in una tabella tutta tua, non in un campo nascosto della quest: la riga non
              esce dal database verso i giocatori. Svuotalo e sparisce.
            </span>
          </div>
        </form>
      </details>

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
