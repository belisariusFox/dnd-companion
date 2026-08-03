import { Scheletro } from "@/components/scheletro";

/** Copre `/manuali` e `/manuali/[id]`, che non ha un `loading.tsx` suo. */
export default function Loading() {
  return <Scheletro titolo="Manuali" sottotitolo larghezza="max-w-4xl" righe={4} />;
}
