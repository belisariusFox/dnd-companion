/** Controllo del giro dei turni: `pnpm check`. */
import assert from "node:assert/strict";
import {
  NOT_STARTED,
  activeCombatant,
  advance,
  clearTurnUse,
  parseCombatants,
  removeCombatant,
  rewind,
  sortByInitiative,
  turnStatus,
  type Combatant,
  type Encounter,
} from "./encounter.ts";

const c = (name: string, initiative: number, kind: Combatant["kind"] = "pg"): Combatant => ({
  id: name.toLowerCase(),
  name,
  initiative,
  kind,
});

function scontro(combatants: Combatant[], turn = NOT_STARTED, round = 1): Encounter {
  return { id: "e1", name: "Prova", active: true, round, turn, combatants };
}

// --- Ordine ---------------------------------------------------------------

assert.deepEqual(
  sortByInitiative([c("Dragon", 12), c("Goblin", 18), c("Bruenna", 12)]).map((x) => x.name),
  ["Goblin", "Bruenna", "Dragon"],
  "iniziativa decrescente, a pari punteggio ordine alfabetico",
);

// L'ordinamento non tocca l'originale: la fila salvata non deve cambiare da sotto.
const originale = [c("A", 1), c("B", 9)];
sortByInitiative(originale);
assert.equal(originale[0].name, "A");

// --- Giro dei turni -------------------------------------------------------

const tre = [c("Primo", 20), c("Secondo", 15), c("Terzo", 10)];

// Dal non iniziato si parte dal primo, senza far avanzare il round.
assert.deepEqual(advance(scontro(tre)), { turn: 0, round: 1 });
assert.deepEqual(advance(scontro(tre, 0)), { turn: 1, round: 1 });
assert.deepEqual(advance(scontro(tre, 1)), { turn: 2, round: 1 });
// Fine fila: si ricomincia e il round sale.
assert.deepEqual(advance(scontro(tre, 2)), { turn: 0, round: 2 });
assert.deepEqual(advance(scontro(tre, 2, 7)), { turn: 0, round: 8 });

// Indietro: dentro il round, poi al round precedente, poi a non iniziato.
assert.deepEqual(rewind(scontro(tre, 2)), { turn: 1, round: 1 });
assert.deepEqual(rewind(scontro(tre, 0, 3)), { turn: 2, round: 2 });
assert.deepEqual(rewind(scontro(tre, 0, 1)), { turn: NOT_STARTED, round: 1 });
assert.deepEqual(rewind(scontro(tre, NOT_STARTED)), { turn: NOT_STARTED, round: 1 });

// Avanti e indietro si annullano.
const dopo = advance(scontro(tre, 1));
assert.deepEqual(rewind(scontro(tre, dopo.turn, dopo.round)), { turn: 1, round: 1 });

// Scontro vuoto: niente turno, nessuna eccezione.
assert.deepEqual(advance(scontro([])), { turn: NOT_STARTED, round: 1 });
assert.deepEqual(rewind(scontro([])), { turn: NOT_STARTED, round: 1 });

// --- Chi è di turno -------------------------------------------------------

assert.equal(activeCombatant(scontro(tre, 1))?.name, "Secondo");
assert.equal(activeCombatant(scontro(tre)), null, "non iniziato: nessuno di turno");
assert.equal(activeCombatant(scontro(tre, 9)), null, "indice fuori fila: nessuno, non un crash");

// --- Uscita dallo scontro -------------------------------------------------

// Tolto prima del turno corrente: l'indice scala, resta lo stesso combattente.
const primaDelTurno = removeCombatant(scontro(tre, 2), "primo");
assert.equal(primaDelTurno.turn, 1);
assert.equal(primaDelTurno.combatants[primaDelTurno.turn].name, "Terzo", "il turno non salta");

// Tolto dopo il turno corrente: l'indice non si muove.
const dopoIlTurno = removeCombatant(scontro(tre, 0), "terzo");
assert.equal(dopoIlTurno.turn, 0);
assert.equal(dopoIlTurno.combatants[0].name, "Primo");

// Tolto il combattente di turno: il posto passa a chi lo seguiva.
const proprioLui = removeCombatant(scontro(tre, 1), "secondo");
assert.equal(proprioLui.turn, 1);
assert.equal(proprioLui.combatants[proprioLui.turn].name, "Terzo");

// Tolto l'ultimo mentre era il suo turno: si riparte dalla testa.
const ultimo = removeCombatant(scontro(tre, 2), "terzo");
assert.equal(ultimo.turn, 0);
assert.equal(ultimo.combatants[0].name, "Primo");

// Svuotato del tutto: torna a non iniziato.
assert.equal(removeCombatant(scontro([c("Solo", 5)], 0), "solo").turn, NOT_STARTED);

// Id inesistente: non cambia niente.
const invariato = removeCombatant(scontro(tre, 1), "nessuno");
assert.equal(invariato.combatants.length, 3);
assert.equal(invariato.turn, 1);

// --- Combattenti da jsonb -------------------------------------------------

assert.deepEqual(parseCombatants(null), []);
assert.deepEqual(parseCombatants("goblin"), []);
assert.deepEqual(parseCombatants([{ initiative: 12 }]), [], "senza nome non è un combattente");

const letti = parseCombatants([
  { id: "x", name: " Goblin ", initiative: "14", kind: "png", hp: 7, maxHp: 7, ac: 15 },
  { name: "Bruenna", initiative: 99, kind: "pg", characterId: "abc" },
  { name: "Strano", initiative: "molto", kind: "altro" },
]);

assert.equal(letti[0].name, "Goblin");
assert.equal(letti[0].initiative, 14, "iniziativa testuale convertita");
assert.equal(letti[0].kind, "png");
assert.equal(letti[1].initiative, 60, "iniziativa fuori scala riportata nel limite");
assert.equal(letti[1].characterId, "abc");
assert.equal(letti[2].kind, "pg", "un kind inventato ricade su pg");
assert.equal(letti[2].initiative, 0);
assert.equal("hp" in letti[1], false, "chi ha una scheda non porta PF duplicati");

// Oltre il limite si taglia.
assert.equal(parseCombatants(Array.from({ length: 90 }, (_, i) => ({ name: `M${i}` }))).length, 60);

// --- Come sta un personaggio nella fila -----------------------------------

const conScheda = (name: string, initiative: number, characterId: string): Combatant => ({
  ...c(name, initiative),
  characterId,
});

const fila = [
  conScheda("Goblin", 18, "g"),
  conScheda("Bruenna", 14, "b"),
  conScheda("Dragon", 9, "d"),
];

assert.equal(turnStatus(null, "b"), null, "senza scontro non c'è nessun turno");
assert.equal(turnStatus(scontro(fila), "estraneo"), null, "chi non è in fila non ha un turno");

// Ordine deciso, primo turno non ancora iniziato: è la finestra per l'iniziativa.
const prima = turnStatus(scontro(fila), "b");
assert.equal(prima?.started, false);
assert.equal(prima?.mine, false);
assert.equal(prima?.next, false, "senza turno corrente nessuno è «il prossimo»");
assert.equal(prima?.current, null);
assert.equal(prima?.initiative, 14);

const inCorso = scontro(fila, 1, 3);
assert.equal(turnStatus(inCorso, "b")?.mine, true);
assert.equal(turnStatus(inCorso, "b")?.round, 3);
assert.equal(turnStatus(inCorso, "d")?.next, true);
assert.equal(turnStatus(inCorso, "g")?.next, false);
assert.equal(turnStatus(inCorso, "g")?.current, "Bruenna", "chi gioca adesso, visto da un altro");

// In fondo alla fila il prossimo è il primo: il giro riparte, non finisce.
assert.equal(turnStatus(scontro(fila, 2), "g")?.next, true);

// Da solo nello scontro non si è mai «il prossimo»: si è sempre di turno.
const solo = [conScheda("Bruenna", 14, "b")];
assert.equal(turnStatus(scontro(solo, 0), "b")?.next, false);
assert.equal(turnStatus(scontro(solo, 0), "b")?.mine, true);

// --- Economia del turno ----------------------------------------------------

// Entrare in un turno lo riapre pulito, e non tocca gli altri.
const sporchi: Combatant[] = [
  { id: "a", name: "A", initiative: 10, kind: "pg", usato: { azione: true, bonus: true } },
  { id: "b", name: "B", initiative: 5, kind: "png", usato: { reazione: true } },
];
assert.deepEqual(clearTurnUse(sporchi, 0)[0].usato, {}, "chi entra riparte da zero");
assert.deepEqual(clearTurnUse(sporchi, 0)[1].usato, { reazione: true }, "gli altri non si toccano");
assert.equal(clearTurnUse(sporchi, NOT_STARTED), sporchi, "turno non iniziato: niente da azzerare");
assert.equal(clearTurnUse(sporchi, 9), sporchi, "indice fuori scala: nessun errore");

// Il parser crede solo a `true`, e solo sulle tre chiavi note: `usato` arriva da
// un client come tutto il resto di `combatants`.
const letto = parseCombatants([
  { id: "x", name: "X", initiative: 3, usato: { azione: true, bonus: "si", volo: true } },
]);
assert.deepEqual(letto[0].usato, { azione: true }, "solo true, solo le chiavi note");
assert.equal(
  "usato" in parseCombatants([{ id: "y", name: "Y", initiative: 1 }])[0],
  false,
  "chi non ha speso niente non porta il campo",
);
assert.equal(
  "usato" in parseCombatants([{ id: "z", name: "Z", initiative: 1, usato: {} }])[0],
  false,
  "un oggetto vuoto non è uno stato: non entra",
);

console.log("✓ scontro ok");
