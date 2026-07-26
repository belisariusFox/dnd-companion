"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { aggiungiManuale } from "@/app/actions";
import { BUCKET_MANUALI, LIMITE_MB, percorsoManuale } from "@/lib/storage";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * Aggiunta di un manuale, riservata al DM (lo impone la RLS, non questo file).
 *
 * Il file va nel bucket direttamente dal browser: una server action accetta 1 MB
 * di corpo e un manuale ne pesa cento. Alla server action arriva solo il percorso
 * del file già caricato.
 */
export function AggiungiManuale() {
  const router = useRouter();
  const [titolo, setTitolo] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [fase, setFase] = useState<"fermo" | "carico" | "registro">("fermo");

  const inCorso = fase !== "fermo";

  async function invia(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrore(null);

    if (!titolo.trim()) return setErrore("Serve un titolo.");
    if (!file && !url.trim()) return setErrore("Serve un PDF: carica un file o incolla un link.");

    const dati = new FormData();
    dati.set("titolo", titolo.trim());

    if (file) {
      if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
        return setErrore("Il file deve essere un PDF.");
      }
      if (file.size > LIMITE_MB * 1024 * 1024) {
        return setErrore(
          `Il file supera i ${LIMITE_MB} MB del piano free. Tienilo su Drive o simili e aggiungilo come link.`,
        );
      }

      setFase("carico");
      const percorso = percorsoManuale(file.name, crypto.randomUUID());
      const { error } = await supabaseBrowser()
        .storage.from(BUCKET_MANUALI)
        .upload(percorso, file, { contentType: "application/pdf", cacheControl: "3600" });

      if (error) {
        setFase("fermo");
        return setErrore(spiega(error.message));
      }
      dati.set("percorso", percorso);
    } else {
      dati.set("url", url.trim());
    }

    setFase("registro");
    const esito = await aggiungiManuale({}, dati);
    setFase("fermo");

    if (esito.errore) return setErrore(esito.errore);

    setTitolo("");
    setFile(null);
    setUrl("");
    router.push(`/manuali/${esito.id}`);
  }

  return (
    <form onSubmit={invia} className="flex flex-col gap-4">
      <Campo label="Titolo">
        <input
          value={titolo}
          onChange={(e) => setTitolo(e.target.value)}
          placeholder="Manuale del Giocatore 2024"
          className="min-h-12 w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] transition-colors duration-150 focus:border-accent focus:outline-none"
        />
      </Campo>

      <Campo label={`PDF (fino a ${LIMITE_MB} MB)`}>
        <input
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => {
            const scelto = e.target.files?.[0] ?? null;
            setFile(scelto);
            // Il nome del file è quasi sempre già il titolo giusto.
            if (scelto && !titolo.trim()) setTitolo(scelto.name.replace(/\.pdf$/i, ""));
          }}
          className="min-h-12 w-full rounded-md bg-paper-sunken px-3 py-2.5 text-[0.9375rem] file:mr-3 file:min-h-8 file:rounded-md file:border file:border-rule-strong file:bg-paper-raised file:px-3 file:text-[0.875rem] file:font-semibold"
        />
      </Campo>

      <Campo label="Oppure link a un PDF">
        <input
          type="url"
          inputMode="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://…/manuale.pdf"
          disabled={file !== null}
          className="min-h-12 w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] transition-colors duration-150 focus:border-accent focus:outline-none disabled:opacity-50"
        />
      </Campo>

      <button
        type="submit"
        disabled={inCorso}
        className="min-h-12 self-start rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
      >
        {fase === "carico" ? "Carico il PDF…" : fase === "registro" ? "Aggiungo…" : "Aggiungi"}
      </button>

      {fase === "carico" ? (
        <p aria-live="polite" className="text-[0.875rem] text-ink-muted">
          Un manuale intero può metterci un minuto. Non chiudere la pagina.
        </p>
      ) : null}

      {errore ? (
        <p role="alert" className="text-[0.875rem] text-danger">
          {errore}
        </p>
      ) : null}

      <p className="max-w-[60ch] text-[0.8125rem] text-ink-muted">
        I file caricati stanno in un bucket privato: si aprono solo con un indirizzo firmato per
        chi è entrato al tavolo. Un manuale più pesante del limite si lascia dov&apos;è e si
        aggiunge come link diretto al PDF.
      </p>
    </form>
  );
}

/** Gli errori dello storage arrivano in inglese e dicono poco: qui si dice cosa fare. */
function spiega(messaggio: string): string {
  if (/row-level security|Unauthorized|403/i.test(messaggio)) return "Solo il DM può caricare i PDF.";
  if (/maximum allowed size|Payload too large|413/i.test(messaggio)) {
    return `Il file supera i ${LIMITE_MB} MB del piano free. Aggiungilo come link.`;
  }
  if (/already exists/i.test(messaggio)) return "C'è già un file con questo nome: riprova.";
  return `Caricamento fallito: ${messaggio}`;
}

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="label-caps">{label}</span>
      {children}
    </label>
  );
}
