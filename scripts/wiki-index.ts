/**
 * Rigenera l'elenco delle pagine del wiki 2024: `pnpm wiki:index`.
 *
 * Prende **nomi e indirizzi** delle pagine, non il testo. Il wiki pubblica da sé
 * la lista completa (`system:list-all-pages`), che è un elenco di collegamenti:
 * serve a sapere che "Fireball" sta in `/spell:fireball`, non a sapere cosa dice
 * Fireball. Il contenuto resta sul wiki e si apre nel browser, come prima.
 *
 * Perché un file generato invece di una chiamata a runtime: l'elenco cambia
 * qualche volta l'anno, e una ricerca al tavolo deve rispondere mentre si digita,
 * senza dipendere dal wiki né dal wifi della sala.
 */

import { writeFile } from "node:fs/promises";

const WIKI = "http://dnd2024.wikidot.com";
const USCITA = new URL("../src/lib/wiki-pages.generated.ts", import.meta.url);

/**
 * Namespace di servizio del wiki: modelli, CSS, forum, pagine di aiuto e le
 * proposte grafiche degli amministratori. `ua:` è Unearthed Arcana, materiale di
 * prova: cercando una regola non deve uscire una bozza.
 */
const SCARTATI = [
  "system:",
  "forum",
  "admin",
  "_",
  "nav:",
  "css:",
  "template:",
  "technical:",
  "help:",
  "legal:",
  "search:",
  "main:",
  "home:",
  "ua:",
  "asph-s-",
  "icons",
  "redirect-hub",
];

async function pagina(n: number): Promise<string> {
  const url = n === 1 ? `${WIKI}/system:list-all-pages` : `${WIKI}/system:list-all-pages/p/${n}`;
  const res = await fetch(url, { headers: { "user-agent": "dnd-custom/1.0 (indice pagine)" } });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res.text();
}

/**
 * Alcune pagine compaiono nell'elenco con il proprio indirizzo al posto del
 * titolo (`wizard:abjuration`, `aasimar`). Il nome leggibile si ricava
 * dall'ultima parte dell'indirizzo, che è già il titolo con i trattini.
 */
function titoloLeggibile(percorso: string, titolo: string): string {
  if (titolo.toLowerCase() !== percorso.toLowerCase()) return titolo;

  const coda = percorso.includes(":") ? percorso.slice(percorso.indexOf(":") + 1) : percorso;
  return coda
    .split("-")
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join(" ");
}

/** I collegamenti stanno nel corpo della pagina; quelli del pager no. */
function estrai(html: string): Map<string, string> {
  const corpo = html.match(/<div id="page-content">([\s\S]*?)<div class="pager">/)?.[1] ?? html;
  const voci = new Map<string, string>();

  for (const m of corpo.matchAll(/<a href="\/([^"]+)">([^<]*)<\/a>/g)) {
    const percorso = m[1];
    const titolo = m[2].trim();
    if (!titolo) continue;
    if (SCARTATI.some((p) => percorso.startsWith(p))) continue;
    voci.set(percorso, titoloLeggibile(percorso, titolo));
  }

  return voci;
}

const prima = await pagina(1);
const totale = Number(prima.match(/page 1 of (\d+)/)?.[1] ?? 1);
console.log(`indice su ${totale} pagine`);

const tutte = new Map(estrai(prima));
for (let n = 2; n <= totale; n++) {
  for (const [k, v] of estrai(await pagina(n))) tutte.set(k, v);
  process.stdout.write(`\r${tutte.size} voci`);
}
console.log();

// `wizard` e `wizard:main` sono la stessa pagina (byte per byte): nell'elenco
// compaiono entrambe e nella ricerca sarebbero due righe identiche. Resta la più
// corta.
for (const percorso of [...tutte.keys()]) {
  const nudo = percorso.replace(/:main$/, "");
  if (nudo !== percorso && tutte.get(nudo) === tutte.get(percorso)) tutte.delete(percorso);
}

const righe = [...tutte]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([percorso, titolo]) => `  [${JSON.stringify(percorso)}, ${JSON.stringify(titolo)}],`);

await writeFile(
  USCITA,
  `// Generato da scripts/wiki-index.ts — non modificare a mano.
// Solo nomi e indirizzi delle pagine di ${WIKI}, presi dalla lista che il wiki
// pubblica da sé. Nessun testo del wiki: quello si apre nel browser.
// Rigenera con: pnpm wiki:index

/** [percorso, titolo] di ogni pagina di contenuto del wiki. */
export const WIKI_PAGES: readonly (readonly [string, string])[] = [
${righe.join("\n")}
];
`,
  "utf8",
);

console.log(`scritte ${tutte.size} voci in src/lib/wiki-pages.generated.ts`);
