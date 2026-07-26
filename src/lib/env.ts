/** Meglio un errore chiaro all'avvio che un 401 misterioso in partita. */
function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Variabile d'ambiente mancante: ${name}. Copia .env.example in .env.local e riempila con i valori del progetto Supabase.`,
    );
  }
  return value;
}

export const SUPABASE_URL = () => required("NEXT_PUBLIC_SUPABASE_URL");
export const SUPABASE_KEY = () => required("NEXT_PUBLIC_SUPABASE_ANON_KEY");
