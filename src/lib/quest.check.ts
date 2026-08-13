/**
 * Ordine e conti del diario delle quest: `pnpm check`.
 *
 * Sono le due cose che a occhio sembrano sempre giuste e si scoprono sbagliate
 * a metà campagna: un plurale che stona nel riepilogo, e un gruppo ordinato al
 * contrario che mette in cima la quest chiusa tre mesi fa.
 */
import assert from "node:assert/strict";
import { conta, isStatoQuest, raggruppa, riepilogo, STATI_QUEST } from "./quest.ts";

// --- Lo stato che arriva dal database ---------------------------------------

for (const s of STATI_QUEST) assert.ok(isStatoQuest(s), `${s} è uno stato`);
for (const s of ["", "APERTA", "completata", "chiusa", 1, null, undefined, {}]) {
  assert.ok(!isStatoQuest(s), `${String(s)} non è uno stato`);
}

// --- Riepilogo --------------------------------------------------------------

const q = (status: "aperta" | "fatta" | "fallita", created: string, chiusa = created) => ({
  status,
  created_at: created,
  status_at: chiusa,
});

assert.equal(riepilogo([]), "Nessuna quest");

// Singolare e plurale, e gli stati a zero che non compaiono.
assert.equal(riepilogo([q("aperta", "2026-01-01T10:00:00+00:00")]), "1 aperta");
assert.equal(
  riepilogo([q("aperta", "2026-01-01T10:00:00+00:00"), q("aperta", "2026-01-02T10:00:00+00:00")]),
  "2 aperte",
);
assert.equal(
  riepilogo([
    q("aperta", "2026-01-01T10:00:00+00:00"),
    q("fatta", "2026-01-02T10:00:00+00:00"),
    q("fatta", "2026-01-03T10:00:00+00:00"),
    q("fallita", "2026-01-04T10:00:00+00:00"),
  ]),
  "1 aperta · 2 fatte · 1 fallita",
  "l'ordine è quello di STATI_QUEST, non quello in cui sono arrivate",
);

const numeri = conta([q("fatta", "2026-01-01T10:00:00+00:00")]);
assert.deepEqual(numeri, { aperta: 0, fatta: 1, fallita: 0 }, "gli stati vuoti restano a zero");

// --- Ordine dentro i gruppi -------------------------------------------------

const vecchiaAperta = q("aperta", "2026-01-01T10:00:00+00:00");
const nuovaAperta = q("aperta", "2026-03-01T10:00:00+00:00");
// Nata prima, chiusa ieri: è quella di cui si parla stasera.
const chiusaDiRecente = q("fatta", "2026-01-05T10:00:00+00:00", "2026-06-01T10:00:00+00:00");
const chiusaDaTempo = q("fatta", "2026-02-05T10:00:00+00:00", "2026-02-06T10:00:00+00:00");

const gruppi = raggruppa([nuovaAperta, chiusaDaTempo, vecchiaAperta, chiusaDiRecente]);

assert.deepEqual(
  gruppi.map((g) => g.stato),
  ["aperta", "fatta", "fallita"],
  "tutti e tre i gruppi, anche vuoti: cosa disegnare lo decide la pagina",
);

assert.deepEqual(
  gruppi[0].voci,
  [vecchiaAperta, nuovaAperta],
  "le aperte dalla più vecchia: in cima quella che pende da più tempo",
);

assert.deepEqual(
  gruppi[1].voci,
  [chiusaDiRecente, chiusaDaTempo],
  "le chiuse dall'ultima chiusa, cioè per status_at e non per created_at",
);

// La ragione per cui `status_at` esiste separato da `updated_at`: correggere un
// refuso in una quest chiusa mesi fa non deve rimetterla in cima.
const ritoccataOggi = { ...chiusaDaTempo, updated_at: "2026-08-13T10:00:00+00:00" };
assert.deepEqual(
  raggruppa([ritoccataOggi, chiusaDiRecente])[1].voci,
  [chiusaDiRecente, ritoccataOggi],
  "una modifica al testo non fa risalire una quest chiusa da tempo",
);

assert.deepEqual(gruppi[2].voci, [], "nessuna fallita: gruppo vuoto, non assente");

// Una data illeggibile non deve far esplodere il diario: vale zero e finisce in fondo.
const rotta = q("aperta", "domani");
assert.deepEqual(raggruppa([vecchiaAperta, rotta])[0].voci, [rotta, vecchiaAperta]);

console.log("✓ quest ok");
