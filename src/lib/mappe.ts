/**
 * Nome, limiti e percorsi del bucket delle mappe, sul modello di portrait.ts:
 * le costanti servono sia al server (comporre l'indirizzo) sia al browser
 * (ridurre l'immagine e caricarla).
 */
import { SUPABASE_URL } from "./env.ts";

/** Bucket **pubblico**, come i ritratti: le politiche stanno in supabase/schema.sql. */
export const BUCKET_MAPPE = "mappe";

/**
 * Lato lungo dell'immagine salvata.
 *
 * 2560px non è un numero tondo scelto a caso: è il punto in cui una mappa resta
 * leggibile ingrandita col pollice su un telefono, e sta comunque in poche
 * centinaia di KB in webp. Le mappe escono dai PDF a 4000-6000px, cioè 8-12 MB
 * per immagine: caricarle così vuol dire che il telefono di ogni giocatore le
 * scarica intere, in 4G, mentre si sta giocando.
 */
export const LATO_MAX = 2560;

/** Tetto del bucket. Una mappa ridotta ci sta dieci volte: oltre, c'è un errore. */
export const LIMITE_MB = 5;

/**
 * Due uuid, come per i ritratti: la cartella è la mappa, il file dentro è nuovo
 * a ogni caricamento. Il percorso non si indovina — che è l'unica cosa a
 * proteggere un bucket pubblico — e sostituire una mappa non sovrascrive quella
 * che un altro dispositivo sta ancora scaricando.
 */
export const percorsoMappa = () => `${crypto.randomUUID()}/${crypto.randomUUID()}.webp`;

/**
 * Percorso di una mappa, validato: `<uuid>/<uuid>.webp` e nient'altro.
 *
 * Stessa ragione di `portraitPath` in game/parse.ts, e stessa forma: questa
 * stringa arriva dal database e finisce nell'attributo `src` di un <img> che
 * guarda tutto il tavolo. La lista bianca chiude `..` (uscire dalla cartella) e
 * le estensioni diverse da .webp — un .svg dentro un <img> esegue script.
 */
const MAPPA = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/;

export const mappaPath = (v: unknown): string | null =>
  typeof v === "string" && MAPPA.test(v) ? v : null;

/**
 * Indirizzo pubblico del file: stabile, quindi il browser lo mette in cache. È
 * tutto il motivo per cui questo bucket è pubblico invece che firmato — vedi il
 * commento sul bucket in supabase/schema.sql.
 */
export const urlMappa = (percorso: string) =>
  `${SUPABASE_URL()}/storage/v1/object/public/${BUCKET_MAPPE}/${percorso}`;

/**
 * Le misure del file ridotto, a partire da quelle dell'originale.
 *
 * Sta qui e non dentro il componente perché è l'unico conto della catena di
 * caricamento, e un conto verificabile senza browser è un conto che si verifica:
 * il rapporto si conserva (una mappa non esce schiacciata) e un'immagine già
 * piccola non viene ingrandita.
 */
export function misureRidotte(
  larghezza: number,
  altezza: number,
): { larghezza: number; altezza: number } {
  if (!(larghezza > 0) || !(altezza > 0)) return { larghezza: 0, altezza: 0 };

  const scala = Math.min(1, LATO_MAX / Math.max(larghezza, altezza));
  return {
    // `round` e non `floor`: su un lato da 1px il floor darebbe 0, e un canvas
    // largo zero non è un'immagine.
    larghezza: Math.max(1, Math.round(larghezza * scala)),
    altezza: Math.max(1, Math.round(altezza * scala)),
  };
}
