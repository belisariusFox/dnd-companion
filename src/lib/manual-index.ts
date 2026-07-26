/**
 * L'indice di un manuale è testo, non un albero da comporre a mano: il DM copia
 * l'indice dal PDF (o lo scrive), una voce per riga, e il rientro fa i livelli.
 *
 *   Incantesimi                    236
 *     Palla di Fuoco               271
 *     Dardo Incantato              284
 *
 * L'ultimo numero della riga è la pagina **stampata sul manuale**; quella del
 * PDF si ottiene sommando lo scarto (le copertine slittano la numerazione).
 */

export type TocEntry = {
  /** Riga di origine: chiave stabile per la lista, anche con titoli ripetuti. */
  line: number;
  title: string;
  /** Pagina stampata. `null` = riga di sola intestazione, non si può aprire. */
  page: number | null;
  /** Rientro: 0, 1 o 2. Oltre il secondo livello un indice non si legge più. */
  depth: number;
  /** Voce di livello superiore: dà contesto ai risultati di ricerca. */
  parent: string | null;
};

const MAX_DEPTH = 2;

/** "Palla di Fuoco .... 271" → titolo e pagina. Senza numero finale resta un'intestazione. */
const WITH_PAGE = /^(.+?)[\s.·•:_–—-]+(\d{1,4})$/;

/** Marcatori di elenco e residui di "p. 236" che sporcherebbero il titolo. */
const LEADING_BULLET = /^[-–—•·*]\s+/;
const TRAILING_NOISE = /(?:[\s.,;:·•–—_-]|\bpagin[ae]\b|\bpagg?\b|\bp\b)+$/i;

export function parseToc(text: string): TocEntry[] {
  const entries: TocEntry[] = [];
  /** Ultimo titolo visto per ogni livello: serve a dare un genitore alle voci figlie. */
  const ancestors: string[] = [];

  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/\t/g, "  ");
    if (!line.trim()) return;

    const indent = line.length - line.trimStart().length;
    const depth = Math.min(MAX_DEPTH, Math.floor(indent / 2));

    const match = WITH_PAGE.exec(line.trim());
    const rawTitle = match ? match[1] : line.trim();
    const title = rawTitle.replace(LEADING_BULLET, "").replace(TRAILING_NOISE, "").trim();
    if (!title) return;

    const page = match ? Number(match[2]) : null;

    ancestors.length = depth;
    entries.push({ line: i, title, page, depth, parent: ancestors[depth - 1] ?? null });
    ancestors[depth] = title;
  });

  return entries;
}

/** Pagina del lettore PDF. Sotto 1 non esiste: meglio la prima che una pagina vuota. */
export function pdfPage(page: number, offset: number): number {
  return Math.max(1, page + offset);
}

/** Accenti e maiuscole non devono impedire di trovare "Difesa senza Armatura". */
export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Ricerca nell'indice. Ogni parola della domanda deve comparire nella voce o nel
 * suo genitore: "palla fuoco" trova "Palla di Fuoco", "incantesimi dardo" pure.
 * A ricerca attiva restano solo le voci apribili: un'intestazione senza pagina
 * non porta da nessuna parte.
 */
export function searchToc(entries: TocEntry[], query: string): TocEntry[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return entries;

  return entries.filter((e) => {
    if (e.page === null) return false;
    const haystack = normalize(`${e.parent ?? ""} ${e.title}`);
    return words.every((w) => haystack.includes(w));
  });
}
