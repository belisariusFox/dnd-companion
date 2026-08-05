/**
 * Controllo dei validatori delle liste: `pnpm check`.
 * Qui arriva input non fidato, quindi i casi che contano sono quelli sbagliati.
 */
import assert from "node:assert/strict";
import {
  fromJson,
  hydrateCharacter,
  parseAsi,
  parseAttacks,
  parseClasses,
  parseFeatures,
  parseInventory,
  parseSpells,
  portraitPath,
} from "./parse.ts";
import { armorClass, initiative, maxHp, totalLevel } from "./rules.ts";

// JSON illeggibile o assente: lista vuota, non un'eccezione.
assert.deepEqual(fromJson(undefined), []);
assert.deepEqual(fromJson(""), []);
assert.deepEqual(fromJson("{non json"), []);
assert.deepEqual(fromJson('[{"name":"x"}]'), [{ name: "x" }]);

// Roba che non è un array viene ignorata, non fa esplodere niente.
assert.deepEqual(parseInventory(null), []);
assert.deepEqual(parseInventory("corda"), []);
assert.deepEqual(parseInventory({ name: "corda" }), []);
assert.deepEqual(parseInventory([null, 42, "x"]), []);

// --- Classi ---------------------------------------------------------------

assert.deepEqual(parseClasses([{ classId: "mago", level: 3 }]), [{ classId: "mago", level: 3 }]);

// Classe inventata: scartata, non salvata con un id che romperebbe i calcoli.
assert.deepEqual(parseClasses([{ classId: "necromante", level: 3 }]), []);

// Livelli fuori scala vengono riportati nell'intervallo legale.
assert.equal(parseClasses([{ classId: "mago", level: 99 }])[0].level, 20);
assert.equal(parseClasses([{ classId: "mago", level: -4 }])[0].level, 1);
assert.equal(parseClasses([{ classId: "mago", level: "tre" }])[0].level, 1);
assert.equal(parseClasses([{ classId: "mago", level: 3.7 }])[0].level, 3);

// --- Classi fuori manuale -------------------------------------------------

// Una classe che l'app non conosce: senza i suoi numeri la riga non serve a
// niente. L'esempio non è più il Pugilist, che ora è una classe vera in
// `CLASSES` — serviva un id che resti davvero sconosciuto.
assert.deepEqual(parseClasses([{ classId: "spadaccino-di-cenere", level: 3 }]), []);

const terzeParti = parseClasses([
  {
    classId: "fuori-manuale",
    level: 3,
    custom: { label: "Spadaccino di Cenere", hitDie: 10, saves: ["for", "des"], caster: "none" },
  },
]);
assert.equal(terzeParti.length, 1);
assert.equal(terzeParti[0].custom?.label, "Spadaccino di Cenere");
assert.equal(terzeParti[0].custom?.hitDie, 10);
assert.deepEqual(terzeParti[0].custom?.saves, ["for", "des"]);
assert.equal(terzeParti[0].custom?.spellcastingAbility, null);

// Senza nome non è una classe.
assert.deepEqual(parseClasses([{ classId: "x", level: 1, custom: { label: "  " } }]), []);

// Un d7 non esiste: ricade sul d8 invece di entrare nei calcoli dei PF.
const strana = parseClasses([
  { classId: "x", level: 1, custom: { label: "Strana", hitDie: 7, caster: "magica" } },
]);
assert.equal(strana[0].custom?.hitDie, 8);
assert.equal(strana[0].custom?.caster, "none", "progressione inventata: nessuna magia");

// Tiri salvezza inventati vengono scartati uno per uno.
const misti = parseClasses([
  { classId: "x", level: 1, custom: { label: "Mista", saves: ["for", "fantasia", "car"] } },
]);
assert.deepEqual(misti[0].custom?.saves, ["for", "car"]);

// Una classe ufficiale non porta dati propri, anche se glieli passi.
const ufficiale = parseClasses([
  { classId: "mago", level: 2, custom: { label: "Finto", hitDie: 12 } },
]);
assert.equal("custom" in ufficiale[0], false, "i numeri del Mago stanno in data.ts");

// Sottoclasse vuota non finisce nell'oggetto.
assert.equal("subclass" in parseClasses([{ classId: "mago", level: 1, subclass: "   " }])[0], false);
assert.equal(parseClasses([{ classId: "mago", level: 1, subclass: " Evocazione " }])[0].subclass, "Evocazione");

// --- Inventario -----------------------------------------------------------

const inv = parseInventory([
  { id: "a", name: " Corda ", qty: 2, weight: 4.5, equipped: true },
  { name: "", qty: 1 },
  { name: "Torcia", qty: -3, weight: -1 },
]);
assert.equal(inv.length, 2, "la voce senza nome viene scartata");
assert.deepEqual(inv[0], { id: "a", name: "Corda", qty: 2, weight: 4.5, equipped: true });
assert.equal(inv[1].qty, 0, "quantità negativa azzerata");
assert.equal(inv[1].weight, 0, "peso negativo azzerato");
assert.equal(inv[1].equipped, false, "booleano assente = false, non undefined");
assert.equal(typeof inv[1].id, "string", "id generato quando manca");
assert.ok(inv[1].id.length > 0);

// Un valore non booleano non passa per vero.
assert.equal(parseInventory([{ name: "x", equipped: "si" }])[0].equipped, false);

// Oltre 200 voci si taglia.
assert.equal(parseInventory(Array.from({ length: 250 }, (_, i) => ({ name: `o${i}` }))).length, 200);

// --- Attacchi -------------------------------------------------------------

const att = parseAttacks([
  { name: "Spada", ability: "for", proficient: true, damage: "1d8+3", damageType: "Taglienti", bonus: 1 },
  { name: "Raggio", ability: "inventata", damageType: "Sarcasmo", bonus: 999 },
]);
assert.equal(att[0].damageType, "Taglienti");
assert.equal(att[1].ability, "for", "caratteristica non valida ricade su Forza");
assert.equal("damageType" in att[1], false, "tipo di danno inventato scartato");
assert.equal(att[1].bonus, 20, "bonus limitato");
assert.equal(parseAttacks([{ name: "x", bonus: -999 }])[0].bonus, -20);

// --- Incantesimi ----------------------------------------------------------

assert.equal(parseSpells([{ name: "Luce", level: 0 }])[0].level, 0, "i trucchetti sono livello 0");
assert.equal(parseSpells([{ name: "X", level: 12 }])[0].level, 9);
assert.equal(parseSpells([{ name: "X", level: -2 }])[0].level, 0);
assert.equal(parseSpells([{ name: "X" }])[0].level, 1, "livello assente = 1");

// --- Privilegi ------------------------------------------------------------

// Il testo del privilegio si salva: prima veniva scartato e spariva al salvataggio.
const conNote = parseFeatures([
  { name: "Fisticuffs", source: "Pugilist", notes: "Disarmato o con sole armi da Pugilist: 1d6." },
]);
assert.equal(conNote[0].notes, "Disarmato o con sole armi da Pugilist: 1d6.");
assert.equal("notes" in parseFeatures([{ name: "Senza testo" }])[0], false);
assert.equal(parseFeatures([{ name: "X", notes: "y".repeat(9000) }])[0].notes?.length, 4000, "testo lungo troncato");
assert.equal(parseSpells([{ name: "Palla di Fuoco", level: 3, notes: "8d6 fuoco" }])[0].notes, "8d6 fuoco");

// Senza usi massimi la capacità non ha contatore.
assert.equal("uses" in parseFeatures([{ name: "Vista nel Buio" }])[0], false);
assert.equal("uses" in parseFeatures([{ name: "X", uses: { max: 0, used: 3, recharge: "lungo" } }])[0], false);

const feat = parseFeatures([
  { name: "Imposizione delle Mani", source: "Paladino", uses: { max: 25, used: 30, recharge: "lungo" } },
  { name: "Canalizzare", uses: { max: 2, used: 1, recharge: "inventato" } },
]);
assert.equal(feat[0].uses?.used, 25, "usi spesi non possono superare il massimo");
assert.equal(feat[0].source, "Paladino");
assert.equal(feat[1].uses?.recharge, "lungo", "recupero non valido ricade su riposo lungo");
assert.equal("source" in feat[1], false);

// Testi assurdamente lunghi vengono troncati invece di finire nel database.
assert.equal(parseInventory([{ name: "x".repeat(500) }])[0].name.length, 120);

// --- Schede lette dal database --------------------------------------------

// Il caso che faceva cadere la vista party di tutti: `data` è `default '{}'`, e
// l'interfaccia dereferenzia sempre questi contenitori.
for (const rotta of [{}, null, "scheda", 42, [], undefined]) {
  const c = hydrateCharacter(rotta, "id-1", "Ripiego");
  assert.ok(Array.isArray(c.classes) && c.classes.length > 0, `classi mancanti per ${JSON.stringify(rotta)}`);
  assert.ok(Array.isArray(c.conditions), "conditions deve essere una lista");
  assert.ok(Array.isArray(c.inventory) && Array.isArray(c.spells) && Array.isArray(c.features));
  assert.equal(typeof c.hp.current, "number");
  assert.equal(typeof c.exhaustion, "number");
  assert.equal(typeof c.deathSaves.failures, "number");
  assert.equal(c.id, "id-1");
  assert.equal(c.name, "Ripiego");
  // Le funzioni che la pagina chiama su ogni riga non devono lanciare.
  assert.doesNotThrow(() => [totalLevel(c), maxHp(c).value, armorClass(c).value, initiative(c).value]);
}

// Una scheda vera non viene toccata: i valori presenti restano quelli.
const vera = hydrateCharacter(
  {
    id: "x",
    name: "Bruenna",
    classes: [{ classId: "ladro", level: 4 }],
    abilities: { for: 8, des: 18, cos: 12, int: 10, sag: 13, car: 14 },
    hp: { current: 7, temp: 3 },
    conditions: ["Avvelenato"],
    exhaustion: 2,
    concentratingOn: "Foschia Offuscante",
    heroicInspiration: true,
  },
  "altro-id",
  "altro-nome",
);
assert.equal(vera.name, "Bruenna", "il nome nella scheda vince su quello della riga");
assert.equal(vera.classes[0].classId, "ladro");
assert.equal(vera.abilities.des, 18);
assert.equal(vera.hp.temp, 3);
assert.deepEqual(vera.conditions, ["Avvelenato"]);
assert.equal(vera.exhaustion, 2);
assert.equal(vera.concentratingOn, "Foschia Offuscante", "i campi nuovi passano intatti");
assert.equal(vera.heroicInspiration, true);

// Una lista corrotta diventa vuota, non fa cadere la scheda intera.
const sporca = hydrateCharacter({ classes: "guerriero", conditions: "prono", spells: 3 }, "id-2");
assert.deepEqual(sporca.conditions, []);
assert.deepEqual(sporca.spells, []);
assert.equal(sporca.classes.length, 1, "senza classi valide si ricade su quella di partenza");

// --- Ritratto -------------------------------------------------------------
// `characters.data` è jsonb non fidato e questo percorso finisce dentro un
// <img> visto da tutto il tavolo: i casi che contano sono quelli sbagliati.

const RITRATTO_OK =
  "3f2b1c8a-0d4e-4f6a-9b1e-7c5d2a8f0b31/a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d.webp";
assert.equal(portraitPath(RITRATTO_OK), RITRATTO_OK, "un percorso valido passa intatto");

// Il caso che conta davvero: un URL intero farebbe contattare al browser di
// ogni giocatore un host scelto da chi ha scritto nel campo.
assert.equal(portraitPath("https://tracker.example/x.webp"), null);
assert.equal(portraitPath("//tracker.example/x.webp"), null);
assert.equal(portraitPath("data:image/webp;base64,AAAA"), null);

// Traversata fuori dalla cartella del personaggio.
assert.equal(portraitPath("../altro/x.webp"), null);
assert.equal(portraitPath("3f2b1c8a-0d4e-4f6a-9b1e-7c5d2a8f0b31/../../etc/x.webp"), null);

// Estensione diversa: un .svg dentro un <img> esegue script.
assert.equal(
  portraitPath("3f2b1c8a-0d4e-4f6a-9b1e-7c5d2a8f0b31/a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d.svg"),
  null,
);

// Forma giusta ma incompleta.
assert.equal(portraitPath("a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d.webp"), null, "manca la cartella");
assert.equal(portraitPath(""), null);

// Non stringhe: arrivano dal database, non da un form.
assert.equal(portraitPath(undefined), null);
assert.equal(portraitPath(null), null);
assert.equal(portraitPath(42), null);
assert.equal(portraitPath({ path: RITRATTO_OK }), null);

// hydrateCharacter non deve cadere su un ritratto malformato: una scheda con un
// percorso sbagliato resta usabile, semplicemente senza faccia.
assert.equal(hydrateCharacter({ portrait: "https://tracker.example/x.webp" }, "id-4").portrait, null);
assert.equal(hydrateCharacter({ portrait: RITRATTO_OK }, "id-4").portrait, RITRATTO_OK);
assert.equal(hydrateCharacter({}, "id-4").portrait, null, "assente = niente ritratto, non undefined");

// --- PNG narrativo --------------------------------------------------------

// Arriva da jsonb non fidato come tutto il resto.
assert.equal(hydrateCharacter({ narrative: true }, "id-png").narrative, true);
assert.equal(hydrateCharacter({ narrative: false }, "id-png").narrative, false);
assert.equal(hydrateCharacter({}, "id-png").narrative, false, "assente = non narrativo");

// `bool` accetta solo `true`: niente stringhe truthy credute per sbaglio.
assert.equal(hydrateCharacter({ narrative: "si" }, "id-png").narrative, false);
assert.equal(hydrateCharacter({ narrative: 1 }, "id-png").narrative, false);
assert.equal(hydrateCharacter({ narrative: {} }, "id-png").narrative, false);
assert.equal(hydrateCharacter({ narrative: null }, "id-png").narrative, false);

// --- PNG rivelato e note pubbliche ----------------------------------------

assert.equal(hydrateCharacter({ revealed: true }, "id-r").revealed, true);
assert.equal(hydrateCharacter({}, "id-r").revealed, false, "assente = non rivelato");
// Stesso setaccio di `narrative`: solo `true` è vero.
assert.equal(hydrateCharacter({ revealed: "si" }, "id-r").revealed, false);
assert.equal(hydrateCharacter({ revealed: 1 }, "id-r").revealed, false);

assert.equal(
  hydrateCharacter({ publicNotes: "  Oste della Rana Zoppa  " }, "id-r").publicNotes,
  "Oste della Rana Zoppa",
  "le note pubbliche si ripuliscono ai bordi",
);
assert.equal(hydrateCharacter({}, "id-r").publicNotes, "", "assenti = vuote");
assert.equal(hydrateCharacter({ publicNotes: 42 }, "id-r").publicNotes, "", "non stringa = vuote");
assert.equal(
  (hydrateCharacter({ publicNotes: "x".repeat(5000) }, "id-r").publicNotes ?? "").length,
  2000,
  "tagliate: finiscono sotto gli occhi dei giocatori",
);


// --- ASI ------------------------------------------------------------------

// Forma buona: passa intera.
assert.deepEqual(parseAsi([{ classId: "guerriero", level: 4, boosts: { for: 2 } }]), [
  { classId: "guerriero", level: 4, boosts: { for: 2 } },
]);
assert.deepEqual(parseAsi([{ classId: "mago", level: 8, feat: " Grappler " }]), [
  { classId: "mago", level: 8, feat: "Grappler" },
]);

// Valori che non sono punti: scartati uno per uno, non tutta la voce.
assert.deepEqual(
  parseAsi([{ classId: "mago", level: 4, boosts: { int: 2, fantasia: 1, des: 3, cos: 0 } }])[0].boosts,
  { int: 2 },
);

// Una voce senza niente dentro non è una scelta.
assert.deepEqual(parseAsi([{ classId: "mago", level: 4 }]), []);
assert.deepEqual(parseAsi([{ classId: "mago", level: 4, boosts: {}, feat: "  " }]), []);

// Livelli fuori scala e classi vuote: fuori.
assert.deepEqual(parseAsi([{ classId: "mago", level: 0, boosts: { int: 2 } }]), []);
assert.deepEqual(parseAsi([{ classId: "mago", level: 21, boosts: { int: 2 } }]), []);
assert.deepEqual(parseAsi([{ classId: "  ", level: 4, boosts: { int: 2 } }]), []);

// Due voci per lo stesso ASI sarebbero due volte gli stessi punti: vince la prima.
const doppio = parseAsi([
  { classId: "mago", level: 4, boosts: { int: 2 } },
  { classId: "mago", level: 4, boosts: { des: 2 } },
]);
assert.equal(doppio.length, 1);
assert.deepEqual(doppio[0].boosts, { int: 2 });

// Stesso livello ma classi diverse è legittimo: nel multiclasse sono due ASI.
assert.equal(
  parseAsi([
    { classId: "mago", level: 4, boosts: { int: 2 } },
    { classId: "guerriero", level: 4, boosts: { for: 2 } },
  ]).length,
  2,
);

// Non è un array: lista vuota, non un'eccezione.
assert.deepEqual(parseAsi(null), []);
assert.deepEqual(parseAsi({ classId: "mago" }), []);

console.log("✓ validatori ok");
