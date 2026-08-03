import { Scheletro } from "@/components/scheletro";

/**
 * Vale per `/` e, per eredità, per ogni rotta che non ha un `loading.tsx` suo:
 * `/scheda/*`, `/png`, `/incontrati`. Quelle mostrano «Party» come titolo per un
 * attimo prima di diventare sé stesse — il prezzo di partire da un file solo. Se
 * una stona, si aggiunge il suo `loading.tsx`: cinque righe, senza toccare altro.
 */
export default function Loading() {
  // `occhiello` a barra: sopra «Party» c'è il nome della campagna, che si sa
  // solo dopo aver letto il database.
  return <Scheletro titolo="Party" occhiello larghezza="max-w-4xl" />;
}
