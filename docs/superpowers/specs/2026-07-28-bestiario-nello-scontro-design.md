# Bestiario dentro lo scontro

Il DM digita «goblin» nel form che aggiunge un combattente, tocca la creatura e
questa entra con classe armatura, punti ferita e iniziativa già tirata. 331
creature dall'SRD 5.2.

## Da dove viene, e cosa c'è già

Stessa fonte di classi e specie: **System Reference Document 5.2**, Wizards of
the Coast, CC BY 4.0, via Open5e. Lo script `scripts/srd-data.ts` esiste, è
collaudato e sa già scaricare, verificare e scrivere file generati: impara a fare
anche le creature invece di essere affiancato da un secondo script che ricopia
`scarica()`, la mappa dei crediti e il contratto fail-loud.

Nel codice esistono già:

- `characters.kind = 'png'` con la sua RLS (i giocatori non vedono i mostri),
  `listMonsters()` e il loro gruppo nella pagina del combattimento;
- `Combatant` con `hp`, `maxHp`, `ac` e `kind: 'png'`;
- `aggiungiCombattente`, che mette un mostro improvvisato nello scontro;
- il link a Open5e per i mostri in `wikiUrl`.

Questa spec non costruisce niente di tutto ciò: mette una ricerca davanti.

## 1. Solo l'indice, non i blocchi completi

Misurato sull'API:

| | |
|---|---|
| nome, chiave, CA, PF, grado di sfida, bonus iniziativa | **29,8 KB** |
| tutto, azioni e resistenze comprese | **1356 KB** |

Si genera **solo l'indice**, in `src/game/bestiario.generated.ts`. I blocchi
completi non si generano affatto, e la ragione non è la dimensione: `Combatant`
tiene `{name, initiative, hp, maxHp, ac}` e **non ha dove metterli**. Aggiungere
azioni e resistenze vorrebbe dire allargare il tipo dello scontro, cioè un'altra
spec.

Per «cosa fa il goblin» c'è il link a Open5e che `wikiUrl` produce già per i
mostri.

**Se al tavolo aprire un link a metà combattimento risulta scomodo**, il blocco
completo diventa un secondo file generato letto lato server, sullo stesso modello
di `SRD_TEXT`. È una task in più, non un design diverso: l'indice porta la chiave
Open5e di ogni creatura, quindi il collegamento fra i due esiste già.

## 2. Niente illustrazioni, e non è una scelta

Il campo `illustration` di Open5e è **`null` su tutte e 331** le creature
dell'SRD 2024. Campionato anche su Tome of Beasts, Creature Codex, Black Flag e
A5E Monstrous Menagerie: vuoto ovunque.

Sta scritto qui perché la domanda tornerà: non è cautela sulla licenza, non è
YAGNI, è che quel campo Open5e non lo popola. Per l'arte dei mostri servirebbe
una fonte diversa, con i suoi termini da verificare.

## 3. Dove: dentro il form che c'è

Il form «Aggiungi un mostro» in `encounter-board.tsx` (~riga 144) guadagna un
campo di ricerca **sopra** quelli che ci sono. Digitando compaiono le
corrispondenze con CA e PF a fianco; toccandone una, la creatura entra nello
scontro.

I campi liberi restano sotto, per il mostro inventato al volo. Nessuna pagina
nuova, nessuna navigazione: il momento in cui serve è quello, con lo scontro
aperto.

La graduatoria è **la stessa forma** di `cercaWiki` in `src/lib/wiki-pages.ts`:
esatto, poi prefisso, poi contenuto, deduplicato e tagliato a otto.

**Correzione a una versione precedente di questa spec**, che diceva di riusare o
generalizzare `cercaWiki`. Letta la funzione, non si può senza peggiorarla: è
legata a `INDICE` a livello di modulo, passa la query da `wikiTerm` per tradurre
i nomi italiani in quelli inglesi del wiki, e ha un quarto livello che cerca nei
percorsi delle pagine. Alle creature non serve nessuna delle tre cose, e un
parametro per ognuna renderebbe `cercaWiki` più difficile della somma di due
funzioni piccole. Quindi `cercaCreatura` è sua, ~20 righe, coi suoi check.

### Il grado di sfida va formattato

`challenge_rating` arriva come numero decimale: `0.125`, `0.25`, `0.5`, poi interi.
Mostrare «GS 0.125» al tavolo è illeggibile: va scritto **1/8**, **1/4**, **1/2**.
È una funzione pura di tre righe, ed è il tipo di dettaglio che senza un check
passa inosservato fino a quando qualcuno lo legge in partita.

**I nomi restano inglesi** («Goblin Warrior», «Aboleth»), come privilegi e
tratti: è la chiave con cui si trova la creatura su Open5e.

## 4. L'iniziativa la tira il server

Come `avviaScontro` fa già per i PNG: `d20 + initiative_bonus` della creatura.
Chi aggiunge un goblin a metà scontro non deve tirare a mano né sapere la sua
Destrezza.

Il tiro sta nel server e non nel browser perché è già così per gli altri PNG, e
due posti che tirano l'iniziativa in modi diversi sono un modo per litigare al
tavolo.

## 5. Il buco della CA

`aggiungiCombattente` legge `pf` dal form ma **non `ca`**, benché `Combatant.ac`
esista da sempre: oggi un mostro improvvisato entra senza classe armatura, e il
tabellone non ha nulla da mostrare.

Si sistema qui, non altrove: sto toccando quel form, una creatura dall'SRD la CA
ce l'ha, e lasciare il campo mancante accanto a uno che lo riempie sarebbe una
stranezza da spiegare.

## 6. Cosa non si fa

I blocchi completi (§1). Le illustrazioni (§2). Una pagina bestiario
sfogliabile. Salvare la creatura come PNG persistente: è la **spec B**, e quando
esisterà sarà un bottone in più su questa ricerca, non una riscrittura — motivo
per cui qui la creatura entra dritta nello scontro e non passa da una riga
`characters`.

## 7. Check

In `src/game/bestiario.check.ts`, sulla ricerca e sui dati:

- l'indice contiene 331 creature, e ognuna ha nome, CA e PF maggiori di zero —
  una creatura senza numeri nello scontro è peggio di una assente;
- cercare `goblin` trova il Goblin Warrior, e il nome esatto viene **prima** dei
  contenimenti;
- cercare una stringa vuota non torna 331 risultati addosso (limite come in
  `cercaWiki`);
- cercare qualcosa che non esiste torna lista vuota, non un errore;
- ogni grado di sfida è un numero fra 0 e 30: un `null` o una stringa
  vorrebbero dire che l'API è cambiata;
- il grado di sfida si formatta come lo scrive il manuale: `0.125 → 1/8`,
  `0.25 → 1/4`, `0.5 → 1/2`, `0 → 0`, `1 → 1`, `10 → 10`. Senza questo check
  «GS 0.125» arriva fino al tavolo.

Nello script, i controlli che lo fermano: zero creature ricevute, risposta
paginata, una creatura senza nome, `armor_class` o `hit_points` non numerici.
