"use client";

import { useTransition } from "react";
import { riposoLungoParty } from "@/app/actions";

/**
 * Riposo lungo per tutto il party, dalla vista DM.
 *
 * A fine sessione il recupero riguarda tutte le schede insieme: farlo una per
 * una era il momento peggiore dell'app. Chiede conferma perché tocca i
 * personaggi degli altri e non si torna indietro.
 */
export function RiposoParty() {
  const [inCorso, start] = useTransition();

  return (
    <button
      type="button"
      disabled={inCorso}
      onClick={() => {
        if (confirm("Riposo lungo per tutto il party: PF pieni, slot e capacità ripristinati su ogni scheda. Procedo?")) {
          start(() => void riposoLungoParty());
        }
      }}
      className="min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-heal hover:text-heal disabled:opacity-40"
    >
      {inCorso ? "Riposo…" : "Riposo lungo"}
    </button>
  );
}
