import { Scheletro } from "@/components/scheletro";

/**
 * Vale per `/` e, per eredità, per ogni rotta che non ha un `loading.tsx` suo:
 * `/scheda/*`, `/png`, `/incontrati`. Quelle mostrano «Party» come titolo per un
 * attimo prima di diventare sé stesse — il prezzo di partire da un file solo. Se
 * una stona, si aggiunge il suo `loading.tsx`: cinque righe, senza toccare altro.
 */
export default function Loading() {
  return <Scheletro titolo="Party" indietro={false} larghezza="max-w-4xl" />;
}
