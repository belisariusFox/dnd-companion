import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

/** Client lato browser: serve solo al realtime, le scritture passano dalle server action. */
export function supabaseBrowser() {
  return createBrowserClient(SUPABASE_URL(), SUPABASE_KEY());
}
