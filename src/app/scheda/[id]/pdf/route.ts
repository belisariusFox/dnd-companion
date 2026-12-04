import { NextResponse, type NextRequest } from "next/server";
import { fillOfficialSheet } from "@/lib/sheet-pdf";
import { getCharacter } from "@/lib/data";

/**
 * Scarica la scheda compilata sul modulo ufficiale D&D 2024.
 *
 * Il modulo vuoto si prende da `public/` con una richiesta alla stessa origine:
 * leggerlo dal filesystem funziona in locale ma non è garantito una volta
 * distribuito, dove le funzioni non vedono per forza i file statici.
 *
 * Il PDF di Wizards of the Coast non sta nel repo (non è SRD né CC BY): ognuno
 * scarica il suo e lo mette in `public/scheda-ufficiale.pdf`, oppure lo carica
 * altrove e passa l'indirizzo in `SCHEDA_UFFICIALE_URL`.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // La RLS decide se questa scheda è leggibile: qui non si ricontrolla nulla.
  const row = await getCharacter(id);
  if (!row) return new NextResponse("Scheda non trovata", { status: 404 });

  const sorgente = process.env.SCHEDA_UFFICIALE_URL || new URL("/scheda-ufficiale.pdf", request.url);
  const vuoto = await fetch(sorgente);
  if (!vuoto.ok) {
    return new NextResponse(
      "Modulo ufficiale non disponibile: metti il PDF in public/scheda-ufficiale.pdf o imposta SCHEDA_UFFICIALE_URL (vedi README).",
      { status: 500 },
    );
  }

  // Un 200 non basta: se il modulo finisce dietro un reindirizzamento (è già
  // capitato col proxy) qui arriva l'HTML di un'altra pagina, e pdf-lib esplode
  // con un errore che non spiega niente. Meglio dirlo.
  const tipo = vuoto.headers.get("content-type") ?? "";
  if (!tipo.includes("pdf")) {
    return new NextResponse(
      `Il modulo ufficiale non è arrivato come PDF ma come "${tipo}": controlla che /scheda-ufficiale.pdf sia raggiungibile senza sessione.`,
      { status: 500 },
    );
  }

  const compilata = await fillOfficialSheet(row.data, new Uint8Array(await vuoto.arrayBuffer()));
  const nome = row.data.name.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase() || "scheda";

  return new NextResponse(Buffer.from(compilata), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${nome}.pdf"`,
    },
  });
}
