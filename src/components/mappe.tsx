"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import {
  aggiungiMappa,
  eliminaMappa,
  mostraMappa,
  rinominaMappa,
  type StatoDiario,
} from "@/app/actions";
import { BUCKET_MAPPE, LATO_MAX, LIMITE_MB, misureRidotte, percorsoMappa } from "@/lib/mappe";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * Le mappe del diario: caricamento e controlli del DM.
 *
 * Il file passa dal browser al bucket senza toccare una server action, come i
 * manuali e i ritratti: un'azione accetta 1 MB di corpo e una mappa ne pesa di
 * più. Alla server action arriva solo il percorso del file già caricato.
 */

/**
 * Immagine qualsiasi → webp col lato lungo a `LATO_MAX`, rapporto invariato.
 *
 * La riduzione sta nel browser e non sul server per la stessa ragione dei
 * ritratti: le mappe escono dai PDF a 5000px e 10 MB, e senza questo passaggio
 * ogni telefono del tavolo se le scaricherebbe intere. Il conto delle misure è
 * in lib/mappe.ts, dove `pnpm check` lo verifica.
 *
 * Qualità 0.9 e non 0.85 come per i ritratti: su una mappa c'è scritto qualcosa
 * — nomi di città, numeri di stanza — e sono la prima cosa che il webp impasta.
 */
async function aWebp(
  sorgente: Blob,
): Promise<{ blob: Blob; larghezza: number; altezza: number }> {
  const img = await createImageBitmap(sorgente);
  const { larghezza, altezza } = misureRidotte(img.width, img.height);

  if (!larghezza || !altezza) {
    img.close();
    throw new Error("Immagine non leggibile.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = larghezza;
  canvas.height = altezza;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    img.close();
    throw new Error("Il browser non dà un canvas: prova ad aggiornarlo.");
  }

  ctx.drawImage(img, 0, 0, img.width, img.height, 0, 0, larghezza, altezza);
  img.close();

  const blob = await new Promise<Blob>((risolvi, rifiuta) =>
    canvas.toBlob(
      (b) => (b ? risolvi(b) : rifiuta(new Error("Conversione dell'immagine fallita."))),
      "image/webp",
      0.9,
    ),
  );

  return { blob, larghezza, altezza };
}

export function AggiungiMappa() {
  const [titolo, setTitolo] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [fase, setFase] = useState<"fermo" | "riduco" | "carico" | "registro">("fermo");
  const file = useRef<HTMLInputElement>(null);

  const inCorso = fase !== "fermo";

  async function invia(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrore(null);

    const scelto = file.current?.files?.[0];
    if (!titolo.trim()) return setErrore("Serve un titolo.");
    if (!scelto) return setErrore("Scegli l'immagine della mappa.");
    if (!scelto.type.startsWith("image/")) return setErrore("Il file dev'essere un'immagine.");

    try {
      setFase("riduco");
      const { blob, larghezza, altezza } = await aWebp(scelto);

      // Dopo la riduzione una mappa vera sta in poche centinaia di KB: sopra il
      // limite del bucket c'è un errore, non una mappa grande, e conviene dirlo
      // qui invece di far fallire il caricamento a metà.
      if (blob.size > LIMITE_MB * 1024 * 1024) {
        setFase("fermo");
        return setErrore(
          `Ridotta pesa ancora ${Math.round(blob.size / 1024 / 1024)} MB: il limite è ${LIMITE_MB}.`,
        );
      }

      setFase("carico");
      const percorso = percorsoMappa();
      const { error } = await supabaseBrowser()
        .storage.from(BUCKET_MAPPE)
        .upload(percorso, blob, { contentType: "image/webp", cacheControl: "3600" });

      if (error) {
        setFase("fermo");
        return setErrore(spiega(error.message));
      }

      const dati = new FormData();
      dati.set("titolo", titolo.trim());
      dati.set("percorso", percorso);
      dati.set("larghezza", String(larghezza));
      dati.set("altezza", String(altezza));

      setFase("registro");
      const esito = await aggiungiMappa({}, dati);
      setFase("fermo");
      if (esito.errore) return setErrore(esito.errore);

      setTitolo("");
      if (file.current) file.current.value = "";
    } catch (e) {
      setFase("fermo");
      setErrore(e instanceof Error ? e.message : "Immagine non leggibile.");
    }
  }

  return (
    <form onSubmit={invia} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="label-caps">Titolo</span>
        <input
          value={titolo}
          onChange={(e) => setTitolo(e.target.value)}
          placeholder="La Valle di Phandelver"
          className="min-h-12 w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] transition-colors duration-150 focus:border-accent focus:outline-none"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="label-caps">Immagine</span>
        <input
          ref={file}
          type="file"
          accept="image/*"
          onChange={(e) => {
            // Il nome del file è quasi sempre già il titolo giusto.
            const scelto = e.target.files?.[0];
            if (scelto && !titolo.trim()) {
              setTitolo(scelto.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " "));
            }
          }}
          className="min-h-12 w-full rounded-md bg-paper-sunken px-3 py-2.5 text-[0.9375rem] file:mr-3 file:min-h-8 file:rounded-md file:border file:border-rule-strong file:bg-paper-raised file:px-3 file:text-[0.875rem] file:font-semibold"
        />
      </label>

      <button
        type="submit"
        disabled={inCorso}
        className="min-h-12 self-start rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
      >
        {fase === "riduco"
          ? "Riduco l'immagine…"
          : fase === "carico"
            ? "Carico…"
            : fase === "registro"
              ? "Appendo…"
              : "Appendi la mappa"}
      </button>

      {errore ? (
        <p role="alert" className="text-[0.875rem] text-danger">
          {errore}
        </p>
      ) : null}

      <p className="max-w-[60ch] text-[0.8125rem] text-ink-muted">
        L&apos;immagine viene ridotta a {LATO_MAX}px di lato lungo e convertita in webp prima di
        partire: resta leggibile ingrandita col pollice e non costa mezza sessione di rete al
        tavolo. Chi la vede lo decidi con «appesa»; il file però resta raggiungibile da chi ne ha
        già l&apos;indirizzo, quindi la mappa che il party non deve vedere non si carica.
      </p>
    </form>
  );
}

/** Gli errori dello storage arrivano in inglese e dicono poco: qui si dice cosa fare. */
function spiega(messaggio: string): string {
  if (/Bucket not found/i.test(messaggio)) {
    return "Il bucket delle mappe non c'è ancora: riesegui supabase/schema.sql.";
  }
  if (/row-level security|Unauthorized|403/i.test(messaggio)) {
    return "Solo il DM può caricare le mappe.";
  }
  if (/maximum allowed size|Payload too large|413/i.test(messaggio)) {
    return `Il file supera i ${LIMITE_MB} MB del bucket.`;
  }
  if (/mime|content type/i.test(messaggio)) return "Il bucket accetta solo webp.";
  return `Caricamento fallito: ${messaggio}`;
}

const bottoneChiaro =
  "min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-50";

/**
 * Quello che il DM può fare a una mappa già appesa: rinominarla, toglierla dal
 * diario, buttarla via. Non compare a nessun altro — la RLS li rifiuterebbe
 * comunque, e un bottone che risponde «non puoi» sembra un guasto.
 */
export function ControlliMappa({
  id,
  titolo,
  visibile,
}: {
  id: string;
  titolo: string;
  visibile: boolean;
}) {
  const [stato, azione, salvando] = useActionState<StatoDiario, FormData>(
    rinominaMappa.bind(null, id),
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
    <div className="mt-2 flex flex-col gap-2" data-print="hide">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={inCorso}
          onClick={() => esegui(() => mostraMappa(id, !visibile))}
          aria-pressed={visibile}
          className={`label-caps min-h-11 rounded-md border px-2.5 transition-colors duration-150 disabled:opacity-50 ${
            visibile ? "border-accent text-accent" : "border-rule text-ink-faint"
          }`}
        >
          {visibile ? "● appesa" : "○ solo tu la vedi"}
        </button>

        <button
          type="button"
          disabled={inCorso}
          onClick={() => {
            if (!confirm(`Buttare via «${titolo}»? Sparisce dal diario con la sua immagine.`)) return;
            esegui(() => eliminaMappa(id));
          }}
          className="min-h-11 rounded-md border border-rule px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-danger hover:text-danger disabled:opacity-50"
        >
          Butta via
        </button>
      </div>

      <details className="group">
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
          <button type="submit" disabled={salvando} className={bottoneChiaro}>
            {salvando ? "Salvo…" : "Salva"}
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

      {errore ? (
        <p role="alert" className="text-[0.875rem] text-danger">
          {errore}
        </p>
      ) : null}
    </div>
  );
}
