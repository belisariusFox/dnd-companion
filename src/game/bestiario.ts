import { CREATURE } from "./bestiario.generated.ts";

/**
 * Ricerca fra le creature dell'SRD, per il form che aggiunge un combattente.
 *
 * Non riusa `cercaWiki` di src/lib/wiki-pages.ts, che ha la stessa forma di
 * graduatoria: quella è legata al suo `INDICE`, passa la query da `wikiTerm` per
 * tradurre i nomi italiani in quelli inglesi del wiki, e ha un quarto livello che
 * cerca nei percorsi delle pagine. Alle creature non serve nessuna delle tre, e
 * un parametro per ognuna renderebbe `cercaWiki` più difficile della somma di due
 * funzioni piccole.
 */

export type Creatura = (typeof CREATURE)[number];

/**
 * Solo minuscole e spazi: i nomi delle creature sono inglesi («Goblin Warrior»,
 * «Aboleth») e non hanno accenti, quindi la normalizzazione che serve al wiki qui
 * sarebbe codice che non fa niente.
 */
const chiave = (s: string) => s.toLowerCase().trim();

/**
 * Corrispondenze in graduatoria: nome esatto, poi inizio, poi contenuto.
 *
 * Il taglio a otto è lo stesso di `cercaWiki`, e per la stessa ragione: sotto un
 * campo di ricerca in un form ci stanno otto righe, non trecento.
 */
export function cercaCreatura(query: string, limite = 8): Creatura[] {
  const q = chiave(query);
  if (q.length < 2) return [];

  const esatti: Creatura[] = [];
  const inizio: Creatura[] = [];
  const dentro: Creatura[] = [];

  for (const c of CREATURE) {
    const n = chiave(c.name);
    if (n === q) esatti.push(c);
    else if (n.startsWith(q)) inizio.push(c);
    else if (n.includes(q)) dentro.push(c);
  }

  return [...esatti, ...inizio, ...dentro].slice(0, limite);
}

/**
 * Il grado di sfida come lo scrive il manuale.
 *
 * L'API lo dà come decimale, e «GS 0.125» a un tavolo non vuol dire niente:
 * sotto l'1 il manuale usa le frazioni. Tre righe, ma senza di esse il numero
 * arriva così com'è fino in partita.
 */
export function gradoSfida(cr: number): string {
  if (cr === 0.125) return "1/8";
  if (cr === 0.25) return "1/4";
  if (cr === 0.5) return "1/2";
  return String(Math.trunc(cr));
}
