import { Scheletro } from "@/components/scheletro";

/**
 * Tre righe e non cinque: il diario si apre sulle mappe, che sono poche e
 * grandi. Quindici barrette prometterebbero una lista che non arriva.
 */
export default function Loading() {
  return (
    <Scheletro titolo="Diario" occhiello="Mappe e quest" sottotitolo larghezza="max-w-4xl" righe={3} />
  );
}
