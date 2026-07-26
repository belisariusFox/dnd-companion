/**
 * Nomi e limiti del bucket dei PDF. Sta in un file suo perché lo usano sia il
 * server (URL firmati, rimozione) sia il browser (il caricamento parte da lì).
 */

/** Bucket privato: le politiche stanno in supabase/schema.sql. */
export const BUCKET_MANUALI = "manuali";

/** Tetto per file del piano free di Supabase. Sopra, si aggiunge il manuale come link. */
export const LIMITE_MB = 50;

/**
 * Percorso dentro il bucket: una cartella per manuale, così due PDF con lo
 * stesso nome non si sovrascrivono e il file resta riconoscibile a occhio
 * nella dashboard di Supabase.
 */
export function percorsoManuale(nomeFile: string, id: string): string {
  const slug =
    nomeFile
      .replace(/\.pdf$/i, "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase()
      .slice(0, 60) || "manuale";

  return `${id}/${slug}.pdf`;
}
