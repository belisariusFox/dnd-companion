/**
 * Nomi e limiti del bucket dei ritratti, sul modello di storage.ts: le costanti
 * servono sia al server (comporre l'indirizzo) sia al browser (caricare il file).
 */
import { SUPABASE_URL } from "./env.ts";

/** Bucket **pubblico**: le politiche stanno in supabase/schema.sql. */
export const BUCKET_RITRATTI = "ritratti";

/**
 * Lato del quadrato salvato. Uno solo, non tre: 512px bastano al riquadro della
 * scheda, e sono il motivo per cui l'avatar da 40px non ha bisogno di una
 * miniatura sua. Un file, due usi, nessuna pipeline da mantenere.
 */
export const LATO = 512;

/** Un 512px in webp sta in ~50 KB: oltre i 300 c'è qualcosa che non torna. */
export const LIMITE_KB = 300;

/**
 * Una cartella per personaggio: il bucket si legge a occhio nella dashboard di
 * Supabase, e il nome del file è nuovo ogni volta perché sostituire un ritratto
 * non deve sovrascrivere quello che un altro dispositivo sta ancora scaricando.
 */
export const percorsoRitratto = (characterId: string) =>
  `${characterId}/${crypto.randomUUID()}.webp`;

/**
 * Indirizzo pubblico del file. Un bucket pubblico si serve senza autenticazione
 * e senza passare dalla RLS, quindi l'URL è stabile e il browser lo mette in
 * cache — che è tutto il motivo per cui il bucket è pubblico invece che firmato.
 */
export const urlRitratto = (percorso: string) =>
  `${SUPABASE_URL()}/storage/v1/object/public/${BUCKET_RITRATTI}/${percorso}`;
