/**
 * Genera un modulo ufficiale compilato con dati finti, per guardare dove
 * cadono i valori: `pnpm anteprima-scheda`.
 *
 * Le coordinate su un PDF si sistemano guardando il foglio, non leggendo il
 * codice. Questo script evita di dover passare dall'app, fare login e scaricare
 * il file a ogni tentativo.
 */
import { readFile, writeFile } from "node:fs/promises";
import { demoCharacter } from "../game/demo.ts";
import { fillOfficialSheet } from "./sheet-pdf.ts";

const blank = await readFile("public/scheda-ufficiale.pdf");
const filled = await fillOfficialSheet(demoCharacter, new Uint8Array(blank));

const out = process.argv[2] ?? "scheda-compilata.pdf";
await writeFile(out, filled);
console.log(`✓ scritto ${out}`);
