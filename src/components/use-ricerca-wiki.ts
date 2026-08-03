"use client";

import { useEffect, useState } from "react";
import type { WikiHit } from "@/lib/wiki-pages";

type Cerca = (query: string, limite?: number) => WikiHit[];

/**
 * La ricerca del wiki, caricata solo quando qualcuno cerca davvero.
 *
 * Gemella di `use-testo-srd.ts`, per la stessa ragione e con la stessa forma.
 * `wiki-pages.ts` pesa 66 KB **e** costruisce il suo `INDICE` al momento
 * dell'import: 1323 `normalize()` sul thread principale. Con un import normale
 * quel conto lo paga chiunque apra `/manuali`, che nel caso normale la apre per
 * toccare un PDF e non per cercare sul wiki.
 *
 * `import type { WikiHit }` deve restare **`import type`**: un import di tipo si
 * cancella in compilazione e non lega niente a runtime. Toglierlo — per esempio
 * riscrivendolo come import normale mentre si aggiunge un altro tipo —
 * rimetterebbe i 66 KB nel bundle di partenza senza che niente segnali l'errore.
 */
export function useCercaWiki(attiva: boolean): Cerca | null {
  const [cerca, setCerca] = useState<Cerca | null>(null);

  useEffect(() => {
    if (!attiva || cerca) return;
    let vivo = true;
    void import("@/lib/wiki-pages").then((m) => {
      // `useState` chiama le funzioni che riceve, quindi una funzione va messa
      // dentro un'altra funzione o React la esegue invece di salvarla.
      if (vivo) setCerca(() => m.cercaWiki);
    });
    return () => {
      vivo = false;
    };
  }, [attiva, cerca]);

  return cerca;
}
