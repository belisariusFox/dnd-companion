/**
 * Il codice d'invito visto dal lato dell'app.
 *
 * L'alfabeto è lo stesso di `crea_campagna` in supabase/schema.sql, ed è
 * duplicato di proposito: il codice lo genera il database e lo legge questo
 * file, e non esiste un posto solo dove possano stare tutti e due. Se cambia
 * di là, cambia qui.
 */

/** Niente 0, 1, I, L, O: un codice si detta a voce e si legge da uno schermo. */
export const ALFABETO_CODICE = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export const LUNGHEZZA_CODICE = 6;

/**
 * Quello che l'utente incolla → quello che il database si aspetta.
 * I caratteri fuori dall'alfabeto si buttano invece di far fallire: in un codice
 * non possono comparire, quindi sono spazi, trattini o refusi.
 */
export function normalizzaCodice(input: string): string {
  let out = "";
  for (const ch of input.toUpperCase()) {
    if (ALFABETO_CODICE.includes(ch)) out += ch;
  }
  return out.slice(0, LUNGHEZZA_CODICE);
}
