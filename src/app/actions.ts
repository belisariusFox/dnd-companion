"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { emptyCharacter, type Character } from "@/game/character.ts";
import { maxHp } from "@/game/rules.ts";
import { BUCKET_MANUALI } from "@/lib/storage";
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

// ---------------------------------------------------------------------------
// Manuali
// ---------------------------------------------------------------------------

export type StatoManuale = { errore?: string; id?: string; salvato?: boolean };

/** 42501 = riga bloccata dalla RLS: qui vuol dire sempre "non sei il DM". */
function soloIlDm(error: { code?: string; message: string }, cosa: string): string {
  return error.code === "42501" ? `Solo il DM può ${cosa}.` : error.message;
}

/**
 * Il PDF lo carica il browser direttamente nel bucket: i manuali pesano decine
 * di MB e una server action accetta 1 MB. Qui arriva solo il percorso del file
 * già caricato, oppure il link a un PDF che vive altrove.
 */
export async function aggiungiManuale(
  _prev: StatoManuale,
  formData: FormData,
): Promise<StatoManuale> {
  const title = String(formData.get("titolo") ?? "").trim();
  const percorso = String(formData.get("percorso") ?? "").trim();
  const url = String(formData.get("url") ?? "").trim();

  if (!title) return { errore: "Serve un titolo." };
  if (!percorso && !url) return { errore: "Serve un PDF: carica un file o incolla un link." };
  if (url && !url.startsWith("https://")) return { errore: "Il link deve iniziare con https://." };

  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const riga = {
    title,
    kind: percorso ? "file" : "link",
    storage_path: percorso || null,
    external_url: percorso ? null : url,
    added_by: user.id,
  };

  const { data, error } = await supabase.from("manuals").insert(riga).select("id").single();
  if (error) return { errore: soloIlDm(error, "aggiungere manuali") };

  revalidatePath("/manuali");
  return { id: data.id };
}

/** Titolo, scarto delle pagine e indice: tutto quello che si corregge nel tempo. */
export async function salvaManuale(
  id: string,
  _prev: StatoManuale,
  formData: FormData,
): Promise<StatoManuale> {
  const title = String(formData.get("titolo") ?? "").trim();
  if (!title) return { errore: "Serve un titolo." };

  const scarto = Number(formData.get("scarto") ?? 0);
  if (!Number.isFinite(scarto)) return { errore: "Lo scarto è un numero di pagine." };

  // Il campo c'è solo per i manuali che vivono altrove: un link sbagliato si
  // corregge senza buttare via l'indice.
  const url = String(formData.get("url") ?? "").trim();
  if (url && !url.startsWith("https://")) return { errore: "Il link deve iniziare con https://." };

  const supabase = await supabaseServer();
  // Un update bloccato dalla RLS non è un errore: tocca zero righe e basta.
  // Ce le facciamo restituire, altrimenti diremmo "salvato" senza aver salvato.
  const { data, error } = await supabase
    .from("manuals")
    .update({
      title,
      page_offset: Math.trunc(scarto),
      toc: String(formData.get("indice") ?? ""),
      ...(url ? { external_url: url } : {}),
    })
    .eq("id", id)
    .select("id");

  if (error) return { errore: soloIlDm(error, "modificare i manuali") };
  if (!data?.length) return { errore: "Solo il DM può modificare i manuali." };

  revalidatePath(`/manuali/${id}`);
  revalidatePath("/manuali");
  return { salvato: true };
}

/** Via la riga e, se il PDF stava nel bucket, anche il file: non serve a nessuno. */
export async function eliminaManuale(id: string) {
  const supabase = await supabaseServer();
  const { data: manuale } = await supabase
    .from("manuals")
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();

  const { data, error } = await supabase.from("manuals").delete().eq("id", id).select("id");
  if (error) throw new Error(`Rimozione fallita: ${soloIlDm(error, "rimuovere i manuali")}`);
  if (!data?.length) throw new Error("Rimozione fallita: solo il DM può rimuovere i manuali.");

  if (manuale?.storage_path) {
    await supabase.storage.from(BUCKET_MANUALI).remove([manuale.storage_path]);
  }

  revalidatePath("/manuali");
  redirect("/manuali");
}
