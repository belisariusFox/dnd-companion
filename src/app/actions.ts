"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { emptyCharacter, type Character } from "@/game/character.ts";
import { maxHp } from "@/game/rules.ts";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Le scritture passano tutte da qui. La RLS decide chi può cosa
 * (proprietario o DM): il controllo sta nel database, non in questo file.
 */

export type StatoAccesso = { errore?: string };

/**
 * Accesso con email e password: gli account li crea il DM dalla dashboard
 * Supabase (Users → Add user → Auto Confirm). Niente magic link, perché
 * l'invio email del piano gratuito è limitato a poche email l'ora e a inizio
 * sessione entrano tutti insieme.
 */
export async function accedi(_prev: StatoAccesso, formData: FormData): Promise<StatoAccesso> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { errore: "Servono email e password." };

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  // Messaggio generico di proposito: non diciamo se è l'email o la password a essere sbagliata.
  if (error) return { errore: "Email o password non validi." };

  redirect("/");
}

export async function esci() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function creaPersonaggio(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim() || "Nuovo personaggio";
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Un personaggio nuovo nasce con i PF pieni, non a zero: 0/10 lo mostrerebbe "a terra".
  const base = { ...emptyCharacter(crypto.randomUUID(), name), name };
  const character: Character = { ...base, hp: { ...base.hp, current: maxHp(base).value } };
  const { data, error } = await supabase
    .from("characters")
    .insert({ owner_id: user.id, name, data: character })
    .select("id")
    .single();

  if (error) throw new Error(`Creazione fallita: ${error.message}`);
  revalidatePath("/");
  redirect(`/scheda/${data.id}`);
}

export async function salvaScheda(id: string, character: Character) {
  const supabase = await supabaseServer();
  const { error } = await supabase
    .from("characters")
    .update({ name: character.name, data: character })
    .eq("id", id);

  if (error) throw new Error(`Salvataggio fallito: ${error.message}`);
  revalidatePath(`/scheda/${id}`);
  revalidatePath("/");
}

/**
 * Il gesto più frequente del tavolo, quindi ha la sua azione:
 * aggiorna solo i PF senza riscrivere l'intera scheda.
 */
export async function aggiornaPf(id: string, current: number, temp = 0) {
  const supabase = await supabaseServer();

  const { data: row, error: readError } = await supabase
    .from("characters")
    .select("data")
    .eq("id", id)
    .single();

  if (readError) throw new Error(`Lettura PF fallita: ${readError.message}`);

  const character = row.data as Character;
  const next: Character = {
    ...character,
    hp: { ...character.hp, current: Math.max(0, current), temp: Math.max(0, temp) },
  };

  const { error } = await supabase.from("characters").update({ data: next }).eq("id", id);
  if (error) throw new Error(`Aggiornamento PF fallito: ${error.message}`);

  revalidatePath(`/scheda/${id}`);
  revalidatePath("/");
}
