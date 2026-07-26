import { cache } from "react";
import { BUCKET_MANUALI } from "@/lib/storage";
import { supabaseServer } from "@/lib/supabase/server";

/** Quanto vive l'URL firmato: una sessione di gioco lunga, poi si ricarica la pagina. */
const FIRMA_SECONDI = 8 * 60 * 60;

export type Manual = {
  id: string;
  title: string;
  kind: "file" | "link";
  storage_path: string | null;
  external_url: string | null;
  /** Pagina del PDF = pagina stampata + scarto. */
  page_offset: number;
  /** Indice grezzo: lo interpreta src/lib/manual-index.ts. */
  toc: string;
  created_at: string;
};

const COLONNE = "id, title, kind, storage_path, external_url, page_offset, toc, created_at";

export const listManuals = cache(async (): Promise<Manual[]> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("manuals").select(COLONNE).order("title");

  if (error) throw new Error(`Lettura manuali fallita: ${error.message}`);
  return data ?? [];
});

export const getManual = cache(async (id: string): Promise<Manual | null> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("manuals").select(COLONNE).eq("id", id).maybeSingle();

  if (error) throw new Error(`Lettura manuale fallita: ${error.message}`);
  return data ?? null;
});

/**
 * L'indirizzo da dare al browser. I file caricati stanno in un bucket privato:
 * l'URL si firma qui, a sessione verificata, e scade. I link restano come sono.
 */
export const manualUrl = cache(async (id: string): Promise<string | null> => {
  const manual = await getManual(id);
  if (!manual) return null;
  if (manual.kind === "link") return manual.external_url;
  if (!manual.storage_path) return null;

  const supabase = await supabaseServer();
  const { data, error } = await supabase.storage
    .from(BUCKET_MANUALI)
    .createSignedUrl(manual.storage_path, FIRMA_SECONDI);

  if (error) throw new Error(`Apertura del PDF fallita: ${error.message}`);
  return data?.signedUrl ?? null;
});
