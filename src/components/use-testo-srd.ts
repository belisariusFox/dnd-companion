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
    // Due fonti, un caricamento solo: l'SRD (~90 KB) e il Pugilist, che è di
    // terze parti e il testo ce l'ha in casa perché sul wiki non c'è una pagina
    // da aprire. `ElencoManuale` cerca per chiave e non sa da dove venga: le
    // chiavi hanno prefissi diversi (`srd-2024_…` e `pugilist_…`), quindi
    // unirle non può sovrascrivere niente.
    void Promise.all([
      import("@/game/srd-text.generated.ts"),
      import("@/game/pugilist-testo.ts"),
    ]).then(([srd, pugilist]) => {
      if (vivo) setTesto({ ...srd.SRD_TEXT, ...pugilist.PUGILIST_TEXT });
    });
    return () => {
      vivo = false;
    };
  }, [testo]);

  return testo;
}
