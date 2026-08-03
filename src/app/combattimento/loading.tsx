import { Scheletro } from "@/components/scheletro";

/**
 * Il titolo vero è il nome dello scontro quando ce n'è uno in corso, e non si sa
 * prima di aver letto il database. «Combattimento» è il ripiego onesto: è quello
 * che dice la pagina quando scontri non ce ne sono.
 */
export default function Loading() {
  return <Scheletro titolo="Combattimento" larghezza="max-w-3xl" righe={6} />;
}
