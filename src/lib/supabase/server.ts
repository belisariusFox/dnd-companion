import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

/** Client lato server. I cookie di sessione li rinfresca `src/proxy.ts`. */
export async function supabaseServer() {
  const cookieStore = await cookies();

  return createServerClient(SUPABASE_URL(), SUPABASE_KEY(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) cookieStore.set(name, value, options);
        } catch {
          // Nei Server Component i cookie sono in sola lettura: ci pensa il proxy.
        }
      },
    },
  });
}
