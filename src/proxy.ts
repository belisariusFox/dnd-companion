import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

/**
 * In Next 16 il middleware si chiama proxy. Qui si fanno due cose:
 * rinfrescare i cookie di sessione e mandare al login chi non è autenticato.
 *
 * Non è la difesa dei dati: quella è la RLS in supabase/schema.sql. Questo è
 * solo per non far vedere pagine vuote a chi non ha sessione.
 */
export default async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL(), SUPABASE_KEY(), {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = path.startsWith("/login") || path.startsWith("/auth");

  if (!user && !isPublic) {
    const login = new URL("/login", request.nextUrl);
    login.searchParams.set("da", path);
    return NextResponse.redirect(login);
  }

  if (user && path === "/login") {
    return NextResponse.redirect(new URL("/", request.nextUrl));
  }

  return response;
}

export const config = {
  // I file statici non passano da qui: non hanno una sessione da rinfrescare, e
  // mandarli al login li rompe. `pdf` mancava, e il modulo ufficiale vuoto in
  // `public/` finiva reindirizzato: la rotta che lo compila riceveva l'HTML della
  // pagina di login con status 200 e lo passava a pdf-lib. Era l'errore che si
  // vedeva premendo «Modulo ufficiale».
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|pdf)$).*)"],
};
