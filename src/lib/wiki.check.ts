/** Controllo dei collegamenti al wiki: `pnpm check`. */
import assert from "node:assert/strict";
import { slug, wikiUrl } from "./wiki.ts";

const BASE = "https://dnd5e.wikidot.com";

// Slug: accenti via, spazi e punteggiatura diventano trattini singoli.
assert.equal(slug("Palla di Fuoco"), "palla-di-fuoco");
assert.equal(slug("Fireball"), "fireball");
assert.equal(slug("  Mago's   Tome!! "), "mago-s-tome");
assert.equal(slug("Furtività"), "furtivita");
assert.equal(slug("—"), "", "solo punteggiatura non fa uno slug");

// Categoria: costruisce la pagina esatta.
assert.equal(wikiUrl("Fireball", "incantesimo"), `${BASE}/spell:fireball`);
assert.equal(wikiUrl("Goblin", "mostro"), `${BASE}/monster:goblin`);
assert.equal(wikiUrl("Alert", "talento"), `${BASE}/feat:alert`);

// Senza categoria si delega alla ricerca del wiki, che tollera l'italiano.
assert.equal(
  wikiUrl("palla di fuoco"),
  `${BASE}/search:site/q/${encodeURIComponent("palla di fuoco")}`,
);
assert.ok(wikiUrl("qualcosa di strano").includes("/search:site/q/"));

// I termini che l'app già mostra in italiano vanno alla loro pagina, non alla ricerca.
assert.equal(wikiUrl("Mago"), `${BASE}/wizard`);
assert.equal(wikiUrl("mago", "incantesimo"), `${BASE}/wizard`, "il termine noto vince sulla categoria");
assert.equal(wikiUrl("Dragonide"), `${BASE}/dragonborn`);
assert.equal(wikiUrl("nano"), `${BASE}/dwarf`);
assert.equal(wikiUrl("Guerriero"), `${BASE}/fighter`);

// Funziona anche digitando direttamente in inglese.
assert.equal(wikiUrl("wizard"), `${BASE}/wizard`);
assert.equal(wikiUrl("dragonborn"), `${BASE}/dragonborn`);

// Le condizioni stanno su una pagina sola.
assert.equal(wikiUrl("Avvelenato"), `${BASE}/conditions`);
assert.equal(wikiUrl("prono"), `${BASE}/conditions`);

// Query vuota: la home, non un indirizzo rotto.
assert.equal(wikiUrl(""), BASE);
assert.equal(wikiUrl("   ", "mostro"), BASE);

console.log("✓ wiki ok");
