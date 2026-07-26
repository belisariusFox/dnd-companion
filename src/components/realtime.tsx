"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * Il DM tocca i PF sul laptop, il telefono del giocatore si aggiorna.
 * Nessuno stato duplicato: alla notifica si rilegge dal server.
 */
export function Realtime({ table = "characters" }: { table?: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = supabaseBrowser();
    const channel = supabase
      .channel(`sync-${table}`)
      .on("postgres_changes", { event: "*", schema: "public", table }, () => router.refresh())
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [router, table]);

  return null;
}
