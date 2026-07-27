import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, type PDFObject } from "pdf-lib";
import type { OutlineEntry } from "./manual-index.ts";

/**
 * Segnalibri di un PDF, letti dall'albero `/Outlines`.
 *
 * I manuali sono scansioni: le pagine sono immagini e non contengono testo da
 * cercare. I segnalibri però sono testo vero, messo da chi ha fatto il PDF, con
 * una destinazione precisa per ogni voce — quindi l'indice si può ricavare senza
 * OCR e senza indovinare niente.
 *
 * Solo lato server: `pdf-lib` pesa qualche centinaio di KB e un manuale sono
 * decine di MB da tenere in memoria, due cose che non vanno nel browser di chi
 * gioca dal telefono.
 */

/** Un albero malformato può avere cicli: senza un tetto la funzione non torna più. */
const MAX_VOCI = 5000;
const MAX_LIVELLI = 8;

export async function extractOutline(bytes: Uint8Array): Promise<OutlineEntry[]> {
  // `throwOnInvalidObject: false`: un manuale con un oggetto storto si legge
  // comunque, e i segnalibri stanno altrove.
  const doc = await PDFDocument.load(bytes, {
    updateMetadata: false,
    throwOnInvalidObject: false,
  });

  // `lookupMaybe` e non `lookup`: con la chiave assente `lookup` lancia
  // «Expected instance of PDFDict, but got instance of undefined», e un PDF
  // senza segnalibri è un caso normale da riferire, non un errore da esplodere.
  const radice = doc.catalog.lookupMaybe(PDFName.of("Outlines"), PDFDict);
  if (!radice) return [];

  /** Riferimento della pagina → numero di pagina nel PDF, contando da 1. */
  const pagine = new Map<string, number>();
  doc.getPages().forEach((p, i) => pagine.set(p.ref.tag, i + 1));

  const voci: OutlineEntry[] = [];
  const visti = new Set<string>();

  /**
   * La destinazione di un segnalibro è un array che comincia con la pagina:
   * a volte diretta (`/Dest`), a volte dentro un'azione (`/A << /D … >>`).
   * Il primo elemento può essere un riferimento alla pagina o il suo indice.
   */
  const pagina = (nodo: PDFDict): number | null => {
    let dest: PDFObject | undefined = nodo.get(PDFName.of("Dest"));
    if (!dest) dest = nodo.lookupMaybe(PDFName.of("A"), PDFDict)?.get(PDFName.of("D"));
    if (!dest) return null;

    // Una destinazione con nome (una stringa che rimanda all'albero `/Names`)
    // non è un array: qui resta senza pagina, e la voce diventa un'intestazione
    // invece di puntare alla pagina sbagliata.
    const arr = dest instanceof PDFArray ? dest : doc.context.lookupMaybe(dest, PDFArray);
    if (!arr || arr.size() === 0) return null;

    const primo = arr.get(0);
    // `tag` esiste solo sui riferimenti: è la chiave della mappa delle pagine.
    const tag = (primo as { tag?: string })?.tag;
    if (tag && pagine.has(tag)) return pagine.get(tag) ?? null;
    if (primo instanceof PDFNumber) return primo.asNumber() + 1;
    return null;
  };

  const titolo = (nodo: PDFDict): string => {
    const v = nodo.lookup(PDFName.of("Title"));
    // PDFString e PDFHexString sanno decodificarsi; il resto non è un titolo.
    return v && "decodeText" in v && typeof v.decodeText === "function" ? v.decodeText() : "";
  };

  const cammina = (nodo: PDFDict, livello: number) => {
    if (livello > MAX_LIVELLI) return;

    let ref = nodo.get(PDFName.of("First"));
    while (ref && voci.length < MAX_VOCI) {
      // Un ciclo fra i fratelli farebbe girare questo `while` per sempre.
      const chiave = (ref as { tag?: string })?.tag ?? String(voci.length);
      if (visti.has(chiave)) return;
      visti.add(chiave);

      const figlio = doc.context.lookup(ref, PDFDict);
      if (!figlio) return;

      const t = titolo(figlio);
      if (t.trim()) voci.push({ level: livello, title: t, page: pagina(figlio) });

      cammina(figlio, livello + 1);
      ref = figlio.get(PDFName.of("Next"));
    }
  };

  cammina(radice, 0);
  return voci;
}
