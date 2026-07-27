"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { salvaRitratto } from "@/app/actions";
import { BUCKET_RITRATTI, LATO, LIMITE_KB, percorsoRitratto, urlRitratto } from "@/lib/portrait";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * Il ritratto del personaggio: una foto o un disegno.
 *
 * Foto e disegno producono la stessa cosa, un Blob, quindi qui c'è una sola
 * catena e non due sistemi: aQuadrato → upload → salvaRitratto. Il disegno
 * (`Disegno`, più sotto) si limita a produrre il Blob e a chiamare `carica`.
 */

/**
 * Blob qualsiasi → quadrato di LATO px in webp.
 *
 * Il ritaglio è quadrato e al centro. A schermo basterebbe `object-cover`, ma il
 * file salvato deve essere già quadrato o il ritratto esce schiacciato dove il
 * CSS non arriva — il PDF, la stampa. Ridurre qui e non sul server porta i 4 MB
 * della foto di un telefono a ~50 KB, ed è il motivo per cui un file solo basta
 * al riquadro della scheda e all'avatar da 40px della lista.
 */
async function aQuadrato(sorgente: Blob): Promise<Blob> {
  const img = await createImageBitmap(sorgente);
  const lato = Math.min(img.width, img.height);

  const canvas = document.createElement("canvas");
  canvas.width = LATO;
  canvas.height = LATO;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Il browser non dà un canvas: prova ad aggiornarlo.");

  ctx.drawImage(
    img,
    (img.width - lato) / 2,
    (img.height - lato) / 2,
    lato,
    lato,
    0,
    0,
    LATO,
    LATO,
  );
  img.close();

  return new Promise((risolvi, rifiuta) =>
    canvas.toBlob(
      (b) => (b ? risolvi(b) : rifiuta(new Error("Conversione dell'immagine fallita."))),
      "image/webp",
      0.85,
    ),
  );
}

export function Ritratto({
  characterId,
  portrait,
  name,
  canEdit,
}: {
  characterId: string;
  portrait?: string | null;
  name: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [fase, setFase] = useState<"fermo" | "preparo" | "carico">("fermo");
  const [errore, setErrore] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const inCorso = fase !== "fermo";

  /** L'unica strada verso il bucket: ci passano sia la foto sia il disegno. */
  async function carica(sorgente: Blob) {
    setErrore(null);
    setFase("preparo");

    try {
      const quadrato = await aQuadrato(sorgente);

      if (quadrato.size > LIMITE_KB * 1024) {
        setFase("fermo");
        return setErrore(
          `L'immagine resta troppo grande (${Math.round(quadrato.size / 1024)} KB).`,
        );
      }

      setFase("carico");
      const percorso = percorsoRitratto(characterId);
      const { error } = await supabaseBrowser()
        .storage.from(BUCKET_RITRATTI)
        .upload(percorso, quadrato, { contentType: "image/webp", cacheControl: "3600" });

      if (error) {
        setFase("fermo");
        return setErrore(spiega(error.message));
      }

      const esito = await salvaRitratto(characterId, percorso);
      setFase("fermo");
      if (esito.errore) return setErrore(esito.errore);

      router.refresh();
    } catch (e) {
      setFase("fermo");
      setErrore(e instanceof Error ? e.message : "Immagine non leggibile.");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {portrait ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={urlRitratto(portrait)}
          alt={`Ritratto di ${name}`}
          width={LATO}
          height={LATO}
          className="size-32 rounded-md border border-rule object-cover sm:size-40"
        />
      ) : (
        <div className="label-caps flex size-32 items-center justify-center rounded-md border border-dashed border-rule-strong bg-paper-sunken text-center sm:size-40">
          nessun ritratto
        </div>
      )}

      {canEdit ? (
        <div className="flex flex-wrap gap-2" data-print="hide">
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const scelto = e.target.files?.[0];
              // Il campo si azzera così la stessa foto si può riprovare dopo un errore.
              e.target.value = "";
              if (scelto) void carica(scelto);
            }}
          />
          <Bottone onClick={() => file.current?.click()} disabled={inCorso}>
            {portrait ? "Cambia foto" : "Carica foto"}
          </Bottone>
          <Disegno onConferma={(b) => void carica(b)} disabled={inCorso} />
        </div>
      ) : null}

      {inCorso ? (
        <p aria-live="polite" className="text-[0.8125rem] text-ink-muted">
          {fase === "preparo" ? "Riduco l'immagine…" : "Carico…"}
        </p>
      ) : null}

      {errore ? (
        <p role="alert" className="max-w-[24ch] text-[0.8125rem] text-danger">
          {errore}
        </p>
      ) : null}
    </div>
  );
}

function Bottone({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-50"
    >
      {children}
    </button>
  );
}

/** Gli errori dello storage arrivano in inglese e dicono poco: qui si dice cosa fare. */
function spiega(messaggio: string): string {
  if (/Bucket not found/i.test(messaggio)) {
    return "Il bucket dei ritratti non c'è ancora: il DM deve eseguire supabase/schema.sql.";
  }
  if (/row-level security|Unauthorized|403/i.test(messaggio)) {
    return "Non hai i permessi per cambiare questo ritratto.";
  }
  if (/mime|content type/i.test(messaggio)) return "Il bucket accetta solo webp.";
  return `Caricamento fallito: ${messaggio}`;
}

const COLORI = ["#1a1a1a", "#b3261e", "#1e4fb3", "#1e7a3c", "#b3801e"] as const;
/** La gomma è un tratto come gli altri, col colore del fondo: vedi Disegno. */
const CARTA = "#f7f3ea";
const SPESSORE = 7;

type Punto = { x: number; y: number };
type Tratto = { colore: string; punti: Punto[] };

/**
 * Disegno a mano libera dentro un <dialog> nativo, che regala Esc, il focus trap
 * e lo sfondo inerte senza una libreria.
 *
 * Due scelte che togliono codice invece di aggiungerlo:
 *
 * La gomma dipinge col colore della carta invece di usare
 * `globalCompositeOperation = "destination-out"`. Niente trasparenza nel webp,
 * niente secondo percorso di disegno: una gomma è un tratto con un colore
 * diverso. Il disegno resta su fondo chiaro anche in tema scuro, come una foto
 * dentro una cornice.
 *
 * L'annulla tiene i **tratti**, non i pixel. Uno stack di ImageData costerebbe
 * 1 MB per passo (512×512×4 byte) e su un telefono è memoria buttata; una lista
 * di tratti più `ridisegna()` costa meno codice, perché `ridisegna` serve
 * comunque per annullare.
 *
 * ponytail: `ridisegna` ripercorre tutti i tratti a ogni movimento del dito. Per
 * uno scarabocchio (decine di tratti) è impercettibile; se un giorno rallenta, si
 * tiene un canvas coi tratti chiusi e si ridisegna solo quello in corso.
 */
function Disegno({
  onConferma,
  disabled,
}: {
  onConferma: (b: Blob) => void;
  disabled?: boolean;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tratti = useRef<Tratto[]>([]);
  const corrente = useRef<Tratto | null>(null);
  const [colore, setColore] = useState<string>(COLORI[0]);
  // Serve solo a far riaccendere i bottoni Annulla, Pulisci e Conferma: i punti
  // stanno nei ref, altrimenti ogni movimento del dito farebbe un render.
  const [quanti, setQuanti] = useState(0);

  function ridisegna() {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = CARTA;
    ctx.fillRect(0, 0, LATO, LATO);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = SPESSORE;

    const tutti = corrente.current ? [...tratti.current, corrente.current] : tratti.current;
    for (const t of tutti) {
      const [primo, ...resto] = t.punti;
      if (!primo) continue;
      ctx.strokeStyle = t.colore;
      ctx.beginPath();
      ctx.moveTo(primo.x, primo.y);
      // Un tocco secco è un punto solo: con lineCap "round" un lineTo su se
      // stesso lascia un pallino, mentre senza non lascerebbe niente.
      if (resto.length === 0) ctx.lineTo(primo.x, primo.y);
      for (const p of resto) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  }

  /** Il canvas è 512×512 dentro ma più piccolo a schermo: le coordinate vanno scalate. */
  function punto(e: React.PointerEvent<HTMLCanvasElement>): Punto {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * LATO,
      y: ((e.clientY - r.top) / r.height) * LATO,
    };
  }

  function apri() {
    tratti.current = [];
    corrente.current = null;
    setQuanti(0);
    dialogo.current?.showModal();
    // Dopo showModal il canvas è misurabile e il contesto disponibile.
    ridisegna();
  }

  return (
    <>
      <Bottone onClick={apri} disabled={disabled}>
        Disegna
      </Bottone>

      <dialog
        ref={dialogo}
        className="m-auto max-h-[95vh] max-w-[min(92vw,32rem)] rounded-md border border-rule-strong bg-paper p-4 text-ink backdrop:bg-black/50"
      >
        <p className="label-caps mb-2">Disegna il personaggio</p>

        <canvas
          ref={canvas}
          width={LATO}
          height={LATO}
          aria-label="Area di disegno"
          // Quadrato per costruzione e limitato da tutti e tre i lati: con
          // `aspect-square w-full` il canvas restava 512px di altezza e su un
          // viewport basso (telefono in orizzontale, finestra piccola) spingeva
          // titolo e bottoni fuori dallo schermo. Un `max-h` da solo lo avrebbe
          // reso rettangolare, e i tratti sarebbero usciti stirati.
          className="size-[min(28rem,55vh,78vw)] touch-none rounded-md border border-rule"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            corrente.current = { colore, punti: [punto(e)] };
            ridisegna();
          }}
          onPointerMove={(e) => {
            if (!corrente.current) return;
            corrente.current.punti.push(punto(e));
            ridisegna();
          }}
          onPointerUp={() => {
            if (corrente.current) tratti.current.push(corrente.current);
            corrente.current = null;
            setQuanti(tratti.current.length);
          }}
        />

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {[...COLORI, CARTA].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColore(c)}
              aria-label={c === CARTA ? "Gomma" : `Colore ${c}`}
              aria-pressed={colore === c}
              style={{ background: c }}
              className={`size-9 rounded-full border-2 ${
                colore === c ? "border-accent" : "border-rule-strong"
              } ${
                c === CARTA
                  ? "relative after:absolute after:inset-0 after:m-auto after:size-4 after:rounded-full after:border after:border-ink-faint"
                  : ""
              }`}
            />
          ))}

          <Bottone
            onClick={() => {
              tratti.current.pop();
              setQuanti(tratti.current.length);
              ridisegna();
            }}
            disabled={quanti === 0}
          >
            Annulla
          </Bottone>

          <Bottone
            onClick={() => {
              tratti.current = [];
              setQuanti(0);
              ridisegna();
            }}
            disabled={quanti === 0}
          >
            Pulisci
          </Bottone>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              canvas.current?.toBlob(
                (b) => {
                  if (!b) return;
                  dialogo.current?.close();
                  onConferma(b);
                },
                "image/webp",
                0.85,
              )
            }
            disabled={quanti === 0}
            className="min-h-11 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
          >
            Conferma
          </button>
          <Bottone onClick={() => dialogo.current?.close()}>Chiudi</Bottone>
        </div>

        <p className="mt-2 text-[0.8125rem] text-ink-muted">Esc chiude senza salvare.</p>
      </dialog>
    </>
  );
}
