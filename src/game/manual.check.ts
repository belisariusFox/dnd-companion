/** Controllo dei dati di manuale: `pnpm check`. */
import assert from "node:assert/strict";
import { emptyCharacter, type Character } from "./character.ts";
import { BACKGROUNDS, CLASSES, SKILLS, SPECIES } from "./data.ts";
import { BACKGROUND_GRANTS } from "./manual-data.generated.ts";
import {
  backgroundGrants,
  backgroundOf,
  asiBoostsError,
  asiFor,
  asiSlots,
  attacksPerAction,
  classFeatures,
  subclassFeatures,
  subclassesFor,
  classGroups,
  cleanOriginBoosts,
  fromBackground,
  originBoostsError,
  speciesGroup,
  speciesTraits,
  chiavePerEtichetta,
} from "./manual.ts";
import { abilityScore, saveBonus, skillBonus } from "./rules.ts";
import { PUGILIST_TEXT } from "./pugilist-testo.ts";
import { fisticuffsDie, moxiePoints } from "./pugilist.ts";
import { SRD_TEXT } from "./srd-text.generated.ts";

const make = (patch: Partial<Character>): Character => ({ ...emptyCharacter("test"), ...patch });

// --- Copertura: i dati generati devono coprire le tabelle dell'app ---------

for (const id of Object.keys(CLASSES)) {
  assert.ok(classFeatures(id, 20).length > 0, `nessun privilegio per la classe ${id}`);
}
// Passa da `speciesTraits` e non dalla tabella grezza: così copre anche il
// ripiego dell'Aasimar, che è la sola specie a non venire dall'SRD.
for (const id of Object.keys(SPECIES)) {
  assert.ok(speciesTraits(id)?.tratti.length, `nessun tratto per la specie ${id}`);
}
for (const id of Object.keys(BACKGROUNDS)) {
  const b = BACKGROUND_GRANTS[id];
  assert.ok(b, `nessun dato per il background ${id}`);
  // La regola 2024 dà tre caratteristiche fra cui distribuire, sempre.
  assert.equal(b.caratteristiche.length, 3, `${id}: attese 3 caratteristiche`);
  assert.ok(b.abilita.length > 0, `${id}: nessuna abilità`);
  for (const s of b.abilita) assert.ok(s in SKILLS, `${id}: abilità sconosciuta ${s}`);
}

// Ogni privilegio sta fra il 1° e il 20° livello e ha un nome. Sulla chiave la
// regola è una sola, e vale nei due sensi:
//
// - una chiave **deve** portare a un testo. Un <details> che si apre sul nulla
//   va scoperto qui e non a tavola;
// - una voce **senza** chiave è ammessa solo se della sua classe non abbiamo
//   testo per nessuna voce. Le classi dell'SRD ce l'hanno tutte, il Pugilist ce
//   l'ha in casa, l'Artificiere non ce l'ha per niente perché da wikidot si
//   prendono solo i nomi.
//
// Il testo può venire da due parti — l'SRD e il Pugilist — e sono unite qui come
// le unisce `use-testo-srd.ts` per lo schermo: se un giorno le due mappe
// divergessero, è questo che se ne accorge.
const TESTI: Record<string, string> = { ...SRD_TEXT, ...PUGILIST_TEXT };

for (const id of Object.keys(CLASSES)) {
  const voci = classFeatures(id, 20);
  const conTesto = voci.some((v) => v.key);

  for (const v of voci) {
    assert.ok((v.level ?? 0) >= 1 && (v.level ?? 0) <= 20, `${id}: livello ${v.level} fuori scala`);
    assert.ok(v.name.trim().length > 0, `${id}: nome vuoto al livello ${v.level}`);

    if (v.key) {
      assert.ok(TESTI[v.key]?.trim(), `${id}/${v.name}: chiave ${v.key} senza testo`);
    } else {
      assert.equal(conTesto, false, `${id}/${v.name}: la classe ha testo altrove, qui manca la chiave`);
    }
  }
}

// Nessuna chiave del Pugilist collide con l'SRD: unirle non deve nascondere
// niente. È il presupposto di `use-testo-srd.ts`, quindi va detto qui.
for (const k of Object.keys(PUGILIST_TEXT)) {
  assert.equal(SRD_TEXT[k], undefined, `chiave ${k} presente in entrambe le mappe`);
}

// Le due tabelle del Pugilist, dai bordi che il PDF scrive: sono i punti in cui
// un fuori-di-uno si nota al tavolo e non prima.
assert.deepEqual(
  [1, 4, 5, 9, 10, 16, 17, 20].map(fisticuffsDie),
  [6, 6, 8, 8, 10, 10, 12, 12],
  "Fisticuffs: d6, d8 dal 5°, d10 dal 10°, d12 dal 17°",
);
assert.equal(moxiePoints(1), 0, "Moxie arriva al 2° livello, non al 1°");
assert.deepEqual([2, 3, 4, 19, 20].map(moxiePoints), [2, 2, 3, 10, 12], "colonna Moxie Points");

// --- Privilegi fino al livello raggiunto ----------------------------------

const guerriero3 = make({ classes: [{ classId: "guerriero", level: 3 }] });
const gruppi = classGroups(guerriero3);
assert.equal(gruppi.length, 1);
assert.equal(gruppi[0].source, "Guerriero 3");
assert.equal(gruppi[0].term, "Guerriero");
assert.ok(
  gruppi[0].items.every((i) => (i.level ?? 0) <= 3),
  "un privilegio oltre il livello del personaggio",
);
assert.ok(
  gruppi[0].items.some((i) => i.name === "Second Wind" && i.level === 1),
  "premessa: il Guerriero ha Second Wind al 1°",
);
assert.equal(
  gruppi[0].items.some((i) => i.name === "Extra Attack"),
  false,
  "Extra Attack è del 5°: a livello 3 non c'è",
);

// Salire di livello allunga l'elenco senza toccare la scheda.
const guerriero5 = make({ classes: [{ classId: "guerriero", level: 5 }] });
assert.ok(classGroups(guerriero5)[0].items.some((i) => i.name === "Extra Attack"));

// Multiclasse: due elenchi, ognuno fermo al proprio livello.
const misto = make({
  classes: [
    { classId: "guerriero", level: 2 },
    { classId: "mago", level: 3 },
  ],
});
assert.equal(classGroups(misto).length, 2);
assert.deepEqual(
  classGroups(misto).map((g) => g.source),
  ["Guerriero 2", "Mago 3"],
);

// Classe fuori manuale: nessun dato, nessun gruppo inventato. L'esempio non è
// più il Pugilist — quello ora è una classe vera, con i suoi privilegi — e
// serviva un id che l'app non conosce davvero.
const terzeParti = make({
  classes: [
    {
      classId: "spadaccino-di-cenere",
      level: 3,
      custom: {
        label: "Spadaccino di Cenere",
        hitDie: 10,
        saves: [],
        caster: "none",
        spellcastingAbility: null,
      },
    },
  ],
});
assert.deepEqual(classGroups(terzeParti), []);

// Il Pugilist all'opposto: di terze parti ma **dentro** l'app, quindi un gruppo
// ce l'ha. Senza pagina sul wiki, però, `term` resta vuoto: il chip «cerca»
// porterebbe a una ricerca che non trova niente.
const pugilist3 = make({ classes: [{ classId: "pugilist", level: 3 }] });
const gruppoPugilist = classGroups(pugilist3);
assert.equal(gruppoPugilist.length, 1);
assert.equal(gruppoPugilist[0].source, "Pugilist 3");
assert.equal(gruppoPugilist[0].term, "", "nessuna pagina wiki: niente chip «cerca»");
assert.ok(
  gruppoPugilist[0].items.some((i) => i.name === "Iron Chin" && i.level === 1),
  "premessa: Iron Chin è del 1°",
);
assert.equal(
  gruppoPugilist[0].items.some((i) => i.name === "Haymaker"),
  false,
  "Haymaker è del 5°: a livello 3 non c'è",
);

// --- Tratti di specie -----------------------------------------------------

// La scheda salva l'etichetta, non la chiave: la strada inversa deve funzionare.
const dragonide = make({ species: "Dragonide" });
const specie = speciesGroup(dragonide);
assert.ok(specie, "il Dragonide deve avere dei tratti");
assert.ok(specie.items.some((i) => i.name === "Breath Weapon"), "soffio");
assert.ok(specie.items.some((i) => i.name === "Draconic Flight"), "volo");
assert.ok(specie.items.every((i) => i.level === undefined), "i tratti non hanno livello");

// La scurovisione c'è dove deve esserci.
assert.ok(speciesGroup(make({ species: "Nano" }))?.items.some((i) => i.name === "Darkvision"));

assert.equal(speciesGroup(make({})), null, "senza specie nessun gruppo");
assert.equal(speciesGroup(make({ species: "Inventata" })), null, "specie sconosciuta: niente");

// --- Background -----------------------------------------------------------

const accolito = make({ background: "Accolito" });
const b = backgroundGrants(accolito);
assert.ok(b);
assert.deepEqual(b.abilities, ["int", "sag", "car"]);
assert.deepEqual(b.skills, ["intuizione", "religione"]);
assert.ok(b.feat.includes("Magic Initiate"));

assert.equal(fromBackground(accolito, "religione"), true);
assert.equal(fromBackground(accolito, "atletica"), false);
assert.equal(fromBackground(make({}), "religione"), false, "senza background niente arriva da lì");

assert.equal(backgroundGrants(make({ background: "Inventato" })), null);

// --- Punti dell'origine ---------------------------------------------------

// Accolito: solo INT, SAG, CAR.
assert.equal(originBoostsError(accolito, {}), null, "non compilato non è un errore");
assert.equal(originBoostsError(accolito, { int: 2, sag: 1 }), null, "+2 e +1: valido");
assert.equal(originBoostsError(accolito, { int: 1, sag: 1, car: 1 }), null, "+1 a tutte tre: valido");

assert.match(originBoostsError(accolito, { for: 2, int: 1 }) ?? "", /non permette/, "FOR non è dell'Accolito");
assert.match(originBoostsError(accolito, { int: 1 }) ?? "", /3 in tutto/, "un punto solo non basta");
assert.match(originBoostsError(accolito, { int: 2, sag: 2 }) ?? "", /3 in tutto/, "quattro punti sono troppi");
assert.match(
  originBoostsError(accolito, { int: 3 }) ?? "",
  /forme ammesse/,
  "+3 su una sola non è una forma ammessa",
);
assert.match(
  originBoostsError(make({}), { int: 2, sag: 1 }) ?? "",
  /background/,
  "senza background non si sa da dove vengano",
);

// La pulizia scarta ciò che non regge, senza lamentarsi.
assert.deepEqual(cleanOriginBoosts(accolito, { int: 2, sag: 1, for: 2 }), { int: 2, sag: 1 });
assert.deepEqual(cleanOriginBoosts(accolito, { int: 9 }), {}, "un valore fuori scala sparisce");
assert.deepEqual(cleanOriginBoosts(make({}), { int: 2 }), {}, "senza background niente punti");

// --- I punti entrano nei calcoli ------------------------------------------

const base = make({
  background: "Accolito",
  abilities: { for: 10, des: 10, cos: 10, int: 14, sag: 12, car: 10 },
});
const conPunti = { ...base, originBoosts: { int: 2, sag: 1 } };

assert.equal(abilityScore(base, "int"), 14, "senza punti il punteggio è quello base");
assert.equal(abilityScore(conPunti, "int"), 16, "14 + 2 dell'origine");
assert.equal(abilityScore(conPunti, "sag"), 13, "12 + 1");
assert.equal(abilityScore(conPunti, "for"), 10, "le altre non si toccano");

// E i modificatori derivati seguono: 16 dà +3, 14 dava +2.
assert.equal(saveBonus(base, "int").value, 2);
assert.equal(saveBonus(conPunti, "int").value, 3, "il tiro salvezza sente i punti dell'origine");
assert.equal(skillBonus(conPunti, "arcano").value, 3, "e così le abilità");

// Le schede vecchie non hanno il campo: per loro non cambia niente.
assert.equal(abilityScore(make({ abilities: { for: 16, des: 10, cos: 10, int: 10, sag: 10, car: 10 } }), "for"), 16);

// --- Dati SRD per chiave --------------------------------------------------

// I numeri sono quelli misurati sull'API, non a occhio: se cambiano, è cambiata
// la fonte, e va guardato invece che adeguato.
assert.equal(classFeatures("barbaro", 5).length, 10, "Barbaro 5: 10 voci");
assert.equal(classFeatures("barbaro", 20).length, 23, "Barbaro 20: 23 voci");
assert.equal(classFeatures("barbaro", 99).length, 23, "oltre il 20 non aggiunge niente");
assert.deepEqual(classFeatures("barbaro", 0), [], "livello 0: niente, non un errore");
assert.deepEqual(classFeatures("necromante", 5), [], "classe inventata: lista vuota");

// I livelli devono salire: gained_at arriva disordinato dall'API ([12,16,4,8]) e
// senza l'ordinamento nello script il pannello sarebbe illeggibile.
const barb = classFeatures("barbaro", 20);
for (let i = 1; i < barb.length; i++) {
  assert.ok(
    (barb[i].level ?? 0) >= (barb[i - 1].level ?? 0),
    `livelli non ordinati alla posizione ${i}`,
  );
}

// Specie: le nove dell'SRD hanno testo, taglia e velocità.
const drago = speciesTraits("dragonide");
assert.ok(drago, "il Dragonide c'è");
assert.equal(drago.tratti.length, 5);
assert.deepEqual(
  drago.tratti.map((t) => t.name),
  ["Draconic Ancestry", "Breath Weapon", "Damage Resistance", "Darkvision", "Draconic Flight"],
  "tratti nell'ordine del manuale",
);
assert.ok(drago.taglia.includes("Medium"));
assert.ok(drago.velocita.includes("30"));
assert.ok(SRD_TEXT[drago.tratti[0].key!]?.trim(), "i tratti di specie hanno testo");

// L'Aasimar non è nell'SRD: ripiega sui nomi da wikidot, **senza** testo. È il
// caso dichiarato nella spec, quindi è un assert e non una scoperta.
const aasimar = speciesTraits("aasimar");
assert.ok(aasimar, "l'Aasimar non sparisce");
assert.ok(aasimar.tratti.length > 0, "l'Aasimar tiene i nomi dei tratti");
assert.equal(aasimar.tratti[0].key, undefined, "senza chiave: non ha testo SRD");

assert.equal(speciesTraits("marziano"), null, "specie inventata: null");

// L'Artificiere sta all'SRD come l'Aasimar: non c'è, ed è Unearthed Arcana. Tiene
// i nomi dei privilegi presi da wikidot, **senza** testo. Caso dichiarato, quindi
// assert e non scoperta.
const privilegiArtificiere = classFeatures("artificiere", 20);
assert.ok(privilegiArtificiere.length > 0, "l'Artificiere tiene i nomi dei privilegi");
assert.equal(privilegiArtificiere[0].key, undefined, "senza chiave: non ha testo SRD");
assert.deepEqual(
  classFeatures("artificiere", 2).map((f) => f.name),
  ["Magical Tinkering", "Spellcasting", "Replicate Magic Item"],
  "fino al livello 2, nell'ordine della tabella del wiki",
);

// Background: invariati, vengono da wikidot e coprono tutti 16.
const origineAccolito = backgroundOf("accolito");
assert.ok(origineAccolito, "l'Accolito c'è");
assert.deepEqual(origineAccolito.skills, ["intuizione", "religione"]);
assert.equal(origineAccolito.abilities.length, 3, "tre caratteristiche per i punti d'origine");
assert.equal(origineAccolito.label, "Accolito", "l'etichetta la mette backgroundOf");
assert.equal(backgroundOf("astronauta"), null);

// --- Etichetta → chiave ---------------------------------------------------

// La stessa risoluzione era scritta tre volte con due regole diverse: qui
// tollerante, nel form e nel wizard con un `===` esatto. Una scheda salvata
// «dragonide» vedeva il pannello «Dal manuale» trovare i tratti e i select
// ripartire da «— scegli —».
assert.equal(chiavePerEtichetta(SPECIES, "Dragonide"), "dragonide", "l'etichetta esatta");
assert.equal(chiavePerEtichetta(SPECIES, "dragonide"), "dragonide", "minuscolo");
assert.equal(chiavePerEtichetta(SPECIES, "DRAGONIDE"), "dragonide", "maiuscolo");
assert.equal(chiavePerEtichetta(SPECIES, "  Dragonide  "), "dragonide", "spazi ai bordi");
assert.equal(chiavePerEtichetta(BACKGROUNDS, " accolito"), "accolito");

assert.equal(chiavePerEtichetta(SPECIES, "Mezzelfo"), "", "specie che non esiste: vuoto");
assert.equal(chiavePerEtichetta(SPECIES, undefined), "", "assente: vuoto");
assert.equal(chiavePerEtichetta(SPECIES, ""), "", "vuota: vuoto");
assert.equal(chiavePerEtichetta(SPECIES, "   "), "", "solo spazi: vuoto");

// E le funzioni che ci si appoggiano tollerano lo stesso: è il punto, non un
// effetto collaterale.
assert.ok(speciesGroup(make({ species: "dragonide" })), "il gruppo si trova col minuscolo");
assert.ok(backgroundGrants(make({ background: "  Accolito " })), "e così il background");

// --- Sottoclassi ----------------------------------------------------------

// L'SRD ne copre una per classe: se un giorno ne aggiunge, questo non si rompe,
// ma se ne toglie tutte sì — ed è quello che va scoperto.
for (const id of Object.keys(CLASSES)) {
  const note = subclassesFor(id);
  if (id === "artificiere" || id === "pugilist") {
    assert.equal(note.length, 0, `${id} non è nell'SRD: nessuna sottoclasse`);
  } else {
    assert.ok(note.length > 0, `nessuna sottoclasse per ${id}`);
  }
}

// I privilegi arrivano al livello giusto, e non prima.
const lore = (livello: number) => subclassFeatures("bardo", "College of Lore", livello).map((f) => f.name);
assert.deepEqual(lore(2), [], "la sottoclasse arriva al 3°");
assert.deepEqual(lore(3), ["Bonus Proficiencies", "Cutting Words"]);
assert.ok(lore(6).includes("Magical Discoveries"), "al 6° si allunga da sé");
assert.equal(lore(6).includes("Peerless Skill"), false, "Peerless Skill è del 14°");

// L'abbinamento è per etichetta, tollerante: è il punto fragile, perché nel
// database c'è quello che il giocatore ha battuto mesi fa.
assert.deepEqual(lore(3), subclassFeatures("bardo", "  college of LORE  ", 3).map((f) => f.name));
assert.deepEqual(subclassFeatures("bardo", "College of Swords", 20), [], "fuori SRD: niente, non un errore");
assert.deepEqual(subclassFeatures("bardo", "", 20), [], "nessuna sottoclasse scelta");
assert.deepEqual(subclassFeatures("guerriero", "College of Lore", 20), [], "sottoclasse di un'altra classe");

// Ogni privilegio di sottoclasse ha il suo testo, come quelli di classe.
for (const id of Object.keys(CLASSES)) {
  for (const s of subclassesFor(id)) {
    const voci = subclassFeatures(id, s.name, 20);
    assert.ok(voci.length > 0, `${s.name}: nessun privilegio`);
    for (const v of voci) {
      assert.ok(v.key, `${s.name}/${v.name}: senza chiave`);
      assert.ok(SRD_TEXT[v.key!]?.trim(), `${s.name}/${v.name}: chiave senza testo`);
    }
  }
}

// Il gruppo li unisce a quelli di classe, in ordine di livello.
const campione = make({ classes: [{ classId: "guerriero", level: 7, subclass: "Champion" }] });
const gruppoCampione = classGroups(campione)[0];
assert.equal(gruppoCampione.source, "Guerriero 7 · Champion", "l'intestazione dice anche la sottoclasse");
assert.ok(gruppoCampione.items.some((i) => i.name === "Improved Critical" && i.level === 3));
assert.ok(gruppoCampione.items.some((i) => i.name === "Second Wind" && i.level === 1), "e quelli di classe restano");
assert.deepEqual(
  gruppoCampione.items.map((i) => i.level ?? 0),
  [...gruppoCampione.items.map((i) => i.level ?? 0)].sort((a, b) => a - b),
  "ordinati per livello",
);

// --- Attacchi per azione ---------------------------------------------------
//
// Derivati dai privilegi e non da una tabella a mano: questi assert sono ciò
// che se ne accorge se un giorno i nomi nei dati cambiano.
const attacchiDi = (classes: Character["classes"]) => attacksPerAction(make({ classes }));
assert.equal(attacchiDi([{ classId: "mago", level: 20 }]), 1, "il Mago non ha Extra Attack");
assert.equal(attacchiDi([{ classId: "guerriero", level: 4 }]), 1, "arriva al 5°, non prima");
assert.equal(attacchiDi([{ classId: "guerriero", level: 5 }]), 2);
assert.equal(attacchiDi([{ classId: "guerriero", level: 11 }]), 3);
assert.equal(attacchiDi([{ classId: "guerriero", level: 20 }]), 4);
assert.equal(attacchiDi([{ classId: "ranger", level: 5 }]), 2);
assert.equal(attacchiDi([{ classId: "pugilist", level: 5 }]), 2, "anche fuori dall'SRD");
assert.equal(
  attacchiDi([
    { classId: "ranger", level: 5 },
    { classId: "ladro", level: 5 },
  ]),
  2,
  "multiclasse: vince la migliore, non si somma",
);
assert.equal(
  attacchiDi([
    { classId: "guerriero", level: 11 },
    { classId: "monaco", level: 5 },
  ]),
  3,
  "3 del Guerriero, non 3+2",
);

// --- ASI: quali livelli, e cosa ci si può mettere --------------------------

// Derivati dai dati: il Guerriero ne ha due in più, ed è l'eccezione che una
// tabella scritta a mano dimenticherebbe.
const livelliDi = (classes: Character["classes"]) => asiSlots(make({ classes })).map((s) => s.level);
assert.deepEqual(livelliDi([{ classId: "mago", level: 3 }]), [], "prima del 4° nessuno");
assert.deepEqual(livelliDi([{ classId: "mago", level: 4 }]), [4]);
assert.deepEqual(livelliDi([{ classId: "mago", level: 16 }]), [4, 8, 12, 16]);
assert.deepEqual(livelliDi([{ classId: "guerriero", level: 16 }]), [4, 6, 8, 12, 14, 16], "il Guerriero ne ha sei");

// Multiclasse: conta il livello **di classe**, non il totale. Un Guerriero 4 /
// Mago 4 è di 8° livello ma ha due ASI, non quelli di un personaggio di 8°.
const misto8 = asiSlots(
  make({
    classes: [
      { classId: "guerriero", level: 4 },
      { classId: "mago", level: 4 },
    ],
  }),
);
assert.deepEqual(misto8, [
  { classId: "guerriero", level: 4 },
  { classId: "mago", level: 4 },
]);

// L'abbinamento della scelta salvata è per classe **e** livello.
const conAsi = make({
  classes: [
    { classId: "guerriero", level: 4 },
    { classId: "mago", level: 4 },
  ],
  asi: [{ classId: "mago", level: 4, boosts: { int: 2 } }],
});
assert.deepEqual(asiFor(conAsi, "mago", 4)?.boosts, { int: 2 });
assert.equal(asiFor(conAsi, "guerriero", 4), undefined, "stesso livello, altra classe: non è la sua");

// Le due forme ammesse, e nient'altro. Diversa dall'origine, che ne ammette tre.
assert.equal(asiBoostsError({}), null, "non compilato non è un errore");
assert.equal(asiBoostsError({ for: 2 }), null, "+2 su una");
assert.equal(asiBoostsError({ for: 1, des: 1 }), null, "+1 su due");
assert.match(asiBoostsError({ for: 1 }) ?? "", /2 punti in tutto/);
assert.match(asiBoostsError({ for: 2, des: 1 }) ?? "", /2 punti in tutto/);
assert.match(asiBoostsError({ for: 1, des: 1, cos: 1 }) ?? "", /2 punti in tutto/, "+1+1+1 è dell'origine, non dell'ASI");

console.log("✓ dati di manuale ok");
