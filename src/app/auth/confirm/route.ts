import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Atterraggio dei link inviati per email dalla dashboard Supabase: invito
 * utente e reimposta password. L'accesso normale è con email e password, ma
 * questa rotta serve perché quei due pulsanti della dashboard funzionino.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/";

  if (tokenHash && type) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(new URL(next, request.nextUrl));
  }

  return NextResponse.redirect(new URL("/login?errore=scaduto", request.nextUrl));
}
