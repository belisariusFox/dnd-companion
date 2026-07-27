/** Controllo dei collegamenti al wiki: `pnpm check`. */
import assert from "node:assert/strict";
import { OPEN5E, WIKI, slug, wikiSearchPath, wikiTerm, wikiUrl } from "./wiki.ts";
import { cercaWiki, tipoPagina } from "./wiki-pages.ts";

// Slug: accenti via, spazi e punteggiatura diventano trattini singoli.
assert.equal(slug("Palla di Fuoco"), "palla-di-fuoco");
assert.equal(slug("Fireball"), "fireball");
assert.equal(slug("  Mago's   Tome!! "), "mago-s-tome");
assert.equal(slug("Furtività"), "furtivita");
assert.equal(slug("—"), "", "solo punteggiatura non fa uno slug");

// Categoria: costruisce la pagina esatta.
assert.equal(wikiUrl("Fireball", "incantesimo"), `${WIKI}/spell:fireball`);
assert.equal(wikiUrl("Alert", "talento"), `${WIKI}/feat:alert`);
assert.equal(wikiUrl("Adamantine Armor", "oggetto"), `${WIKI}/magic-item:adamantine-armor`);

// I mostri non stanno sul wiki: `/monster:goblin` risponde 404 su entrambi i
// wikidot, quindi vanno su Open5e.
assert.equal(wikiUrl("Goblin", "mostro"), `${OPEN5E}/monsters/goblin`);
assert.equal(wikiUrl("Adult Red Dragon", "mostro"), `${OPEN5E}/monsters/adult-red-dragon`);
assert.equal(wikiUrl("   ", "mostro"), WIKI, "senza nome si torna al wiki, non a un indirizzo rotto");

// Niente motori di ricerca esterni, in nessun caso: senza categoria si apre
// l'elenco di quel tipo sul wiki, che è una pagina vera.
for (const q of ["palla di fuoco", "qualcosa di strano", "Fireball"]) {
  for (const cat of ["qualsiasi", "incantesimo", "talento", "oggetto", "mostro"] as const) {
    const url = wikiUrl(q, cat);
    assert.equal(url.includes("duckduckgo"), false, `motore esterno in ${url}`);
    assert.equal(url.includes("google"), false, `motore esterno in ${url}`);
    assert.equal(url.includes("search:site"), false, "mai la ricerca interna del wiki, è guasta");
  }
}
assert.equal(wikiUrl("qualcosa di strano"), WIKI);
assert.equal(wikiUrl("qualcosa di strano", "incantesimo"), `${WIKI}/spell:qualcosa-di-strano`);
assert.equal(wikiUrl("—", "talento"), `${WIKI}/feats`, "senza slug si apre l'elenco dei talenti");

// I termini che l'app già mostra in italiano vanno alla loro pagina.
assert.equal(wikiUrl("Mago"), `${WIKI}/wizard`);
assert.equal(wikiUrl("mago", "incantesimo"), `${WIKI}/wizard`, "il termine noto vince sulla categoria");
assert.equal(wikiUrl("Dragonide"), `${WIKI}/dragonborn`);
assert.equal(wikiUrl("nano"), `${WIKI}/dwarf`);
assert.equal(wikiUrl("Guerriero"), `${WIKI}/fighter`);

// Funziona anche digitando direttamente in inglese.
assert.equal(wikiUrl("wizard"), `${WIKI}/wizard`);
assert.equal(wikiUrl("dragonborn"), `${WIKI}/dragonborn`);
assert.equal(wikiTerm("Elfo"), "elf");
assert.equal(wikiTerm("Palla di Fuoco"), null);

// Query vuota: la home, non un indirizzo rotto.
assert.equal(wikiUrl(""), WIKI);

// Ricerca dentro l'app per i nomi senza tipo (i privilegi di classe).
assert.equal(wikiSearchPath("Ira Selvaggia"), "/manuali?cerca=Ira%20Selvaggia");

// --- Ricerca sull'indice locale -------------------------------------------

// Meno di due lettere non è una ricerca: risponderebbe mezzo wiki.
assert.deepEqual(cercaWiki("f"), []);

const fuoco = cercaWiki("fireball");
assert.equal(fuoco[0].titolo, "Fireball", "il titolo esatto viene primo");
assert.equal(fuoco[0].percorso, "spell:fireball");
assert.equal(fuoco[0].url, `${WIKI}/spell:fireball`);
assert.equal(fuoco[0].tipo, "incantesimo");

// Chi digita "fire" vuole prima ciò che inizia così, poi ciò che lo contiene.
const fire = cercaWiki("fire", 20);
const iniziano = fire.filter((h) => h.titolo.toLowerCase().startsWith("fire")).length;
assert.ok(iniziano > 0, "premessa: esistono pagine che iniziano con Fire");
assert.ok(
  fire.slice(0, iniziano).every((h) => h.titolo.toLowerCase().startsWith("fire")),
  "le voci che iniziano col termine stanno tutte prima",
);

// Il limite si rispetta.
assert.equal(cercaWiki("a", 5).length, 0, "una lettera resta troppo poco");
assert.ok(cercaWiki("fire", 3).length <= 3);

// L'italiano dell'app entra nella ricerca: "Mago" trova le pagine del Wizard.
assert.ok(
  cercaWiki("mago").some((h) => h.percorso.startsWith("wizard")),
  "un termine italiano noto cerca il nome inglese",
);

// Le sottopagine si trovano dal percorso anche se il titolo non le nomina:
// `wizard:abjuration` si chiama solo "Abjuration".
assert.ok(
  cercaWiki("wizard", 30).some((h) => h.percorso === "wizard:abjuration"),
  "il percorso è l'ultima spiaggia della ricerca",
);

// Niente righe gemelle: stesso titolo e stesso tipo compaiono una volta sola.
const doppioni = cercaWiki("bard", 30).map((h) => `${h.titolo}|${h.tipo}`);
assert.equal(new Set(doppioni).size, doppioni.length, "voci duplicate nella lista");

// Tipo di pagina dal percorso.
assert.equal(tipoPagina("spell:fireball"), "incantesimo");
assert.equal(tipoPagina("spell:wizard"), "lista incantesimi", "è la lista, non un incantesimo");
assert.equal(tipoPagina("magic-item:bag-of-holding"), "oggetto magico");
assert.equal(tipoPagina("wizard:evocation"), "wizard", "una sottopagina dice di che classe è");
assert.equal(tipoPagina("barbarian"), "classe");
assert.equal(tipoPagina("species:elf"), "specie");
assert.equal(tipoPagina("multiclassing"), "pagina");

console.log("✓ wiki ok");
