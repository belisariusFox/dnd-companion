"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * Il DM tocca i PF sul laptop, il telefono del giocatore si aggiorna.
 * Nessuno stato duplicato: alla notifica si rilegge dal server.
 *
 * Le notifiche arrivano a raffica più spesso di quanto sembri: `riposoLungoParty`
 * aggiorna le schede in un ciclo, una `update` per personaggio, quindi con sei PG
 * sono sei eventi a distanza di millisecondi. Senza pausa erano sei
 * `router.refresh()` — sei giri RSC completi, ognuno con le sue query — su ogni
 * dispositivo del tavolo. Con la pausa sono uno. È la stessa forma del debounce
 * in `useHp`, per la stessa ragione.
 *
 * La pausa non serve solo a risparmiare. `key={row.updated_at}` rimonta il
 * contatore dei PF quando arriva una modifica, e il rimontaggio azzera lo stato
 * locale di `useHp`: un refresh che atterra mentre qualcuno sta ancora toccando
 * −1 gli porta via i tap non ancora scritti. Meno refresh, finestra più stretta.
 *
 * Una `<Realtime>` sola per più tabelle, e non una per tabella, perché il timer
 * dev'essere **condiviso**: due componenti avrebbero due timer, e un evento su
 * `characters` più uno su `encounters` tornerebbero a fare due refresh.
 *
 * ponytail: pausa in coda, nessun refresh immediato. Il primo aggiornamento
 * arriva 250ms dopo invece che subito, che al tavolo non si vede. Se servisse
 * istantaneo sul primo evento, ci vuole un debounce con fronte di salita.
 */
export function Realtime({ tabelle = "characters" }: { tabelle?: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = supabaseBrowser();
    let timer: ReturnType<typeof setTimeout> | null = null;

    const rinfresca = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 250);
    };

    const canali = tabelle.split(",").map((table) =>
      supabase
        .channel(`sync-${table}`)
        .on("postgres_changes", { event: "*", schema: "public", table }, rinfresca)
        .subscribe(),
    );

    return () => {
      if (timer) clearTimeout(timer);
      for (const canale of canali) void supabase.removeChannel(canale);
    };
  }, [router, tabelle]);

  return null;
}
