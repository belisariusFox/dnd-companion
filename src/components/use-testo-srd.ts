"use client";

import { useEffect, useState } from "react";

/**
 * Il testo dei privilegi e dei tratti, caricato solo quando serve.
 *
 * Pesa ~90 KB: in un componente client un import normale lo spedirebbe a chiunque
 * apra il form, anche a chi non guarda nessun pannello. Con `import()` il bundler
 * lo mette in un chunk suo e il browser lo scarica quando il primo pannello
 * compare. Nessuna configurazione: è una funzione del linguaggio.
 *
 * Finché torna `null` le voci restano righe semplici — i nomi si vedono subito e
 * il testo arriva un attimo dopo, invece di far aspettare tutto.
 *
 * Sta in un file suo perché lo usano sia il pannello della classe sia quello
 * della specie, e non può stare in ui.tsx: quel modulo non ha `"use client"` ed è
 * importato da componenti server, che un hook romperebbe.
 */
export function useTestoSrd(): Record<string, string> | null {
  const [testo, setTesto] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    if (testo) return;
    let vivo = true;
    void import("@/game/srd-text.generated.ts").then((m) => {
      if (vivo) setTesto(m.SRD_TEXT);
    });
    return () => {
      vivo = false;
    };
  }, [testo]);

  return testo;
}
