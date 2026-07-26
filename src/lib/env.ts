/**
 * Meglio un errore chiaro all'avvio che un 401 misterioso in partita.
 *
 * ATTENZIONE: `process.env.NEXT_PUBLIC_*` va scritto come accesso statico alla
 * proprietà. Il bundler sostituisce il testo `process.env.NEXT_PUBLIC_FOO` con
 * il valore a build time; con una chiave dinamica (`process.env[name]`) non ha
 * niente da sostituire e nel browser il valore risulta assente.
 * Non trasformare queste righe in un ciclo o in una lookup per nome.
 */
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Variabile d'ambiente mancante: ${name}. In locale: copia .env.example in .env.local e riempila. Su Vercel: Project Settings → Environment Variables, poi ridistribuisci.`,
    );
  }
  return value;
}

export const SUPABASE_URL = () =>
  required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);

export const SUPABASE_KEY = () =>
  required("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
