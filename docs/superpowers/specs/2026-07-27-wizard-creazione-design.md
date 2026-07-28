# Guida passo a passo alla creazione — Tappa A

Cinque schermate che accompagnano dalla specie al riepilogo, mostrando a ogni
passo cosa quella scelta concede. Rilievo del QA: «sarebbe tanto utile una guida
alla creazione personaggio passo passo».

## Cosa esiste già, e perché conta

Il pezzo che il QA citava come esempio — «se selezioni il guerriero ti dice cosa
hai al lv 1» — **è già online** da PR #14. `PannelloClasse` con Guerriero 1
stampa `d10 · TS FOR, COS · non incantatore` e le tre voci del primo livello, col
testo dell'SRD dentro ogni `<details>`. Lo stesso vale per `PannelloSpecie` e per
`ConcessioniOrigine` sul background.

Quindi questa spec **non** costruisce l'informazione: costruisce la **sequenza**.
I passi 1, 2 e 4 sono i pannelli che esistono, messi uno per schermata.

## Tappa A e Tappa B

Diviso in due perché una guida che *guida* deve dire «scegli 2 abilità fra queste
6», e quel dato sta nella voce `core-traits` dell'SRD — una tabella markdown che
`scripts/srd-data.ts` oggi **scarta** (ha `gained_at` vuoto), e che contiene anche
armi, armature ed equipaggiamento iniziale.

- **Tappa A, questa spec**: il telaio, l'array standard, i pannelli in sequenza.
- **Tappa B, spec sua**: parsare `core-traits` e infilare le scelte guidate dentro
  i passi già costruiti qui.

Ogni tappa è usabile da sola, e la seconda non riscrive la prima.

---

## 1. Il percorso

**`/scheda/[id]/crea`**, accanto a `/modifica`. Il wizard modifica un personaggio
**vero**, non una bozza.

`creaPersonaggio` continua a creare la riga come oggi, ma reindirizza a `/crea`
invece che alla scheda. Sulla scheda compare un **«Guidami»** che rilancia il
percorso su un personaggio esistente — e questo conta più di quanto sembri: il
gruppo è già a livello 5, e un wizard solo-per-nuovi non lo userebbe nessuno fino
al prossimo morto.

Conseguenze, tutte volute:

- **Ogni passo salva appena lo lasci**, con `mutateCharacter` che esiste già.
  Ricaricare non perde niente, e non serve una tabella di bozze né uno stato da
  serializzare.
- **Abbandonare a metà lascia un personaggio incompleto** nella lista party. È
  quello che succede già oggi: «Nuovo personaggio» crea la riga subito. Non è una
  regressione, e il DM può cancellarlo.
- **Il passo sta nell'URL** (`?passo=2`), non in stato React: il tasto indietro del
  browser fa quello che uno si aspetta, e non c'è niente da perdere al
  ricaricamento. Funzionalità della piattaforma invece di codice.

Il nome resta dove è, sul form della lista party: chiederlo di nuovo al passo 1
sarebbe chiederlo due volte.

## 2. I cinque passi

| | Passo | Cosa salva | Da dove viene il pannello |
|---|---|---|---|
| 1 | Specie | `species` | `PannelloSpecie`, esiste |
| 2 | Classe | `classes[0]` | `PannelloClasse`, esiste |
| 3 | Punteggi | `abilities` | nuovo: array standard |
| 4 | Background | `background`, `originBoosts` | `ConcessioniOrigine`, esiste |
| 5 | Riepilogo | niente | nuovo: rilettura |

**L'ordine di 3 e 4 non è arbitrario.** `abilities` è il punteggio **base** e
`originBoosts` sono i tre punti del background, tenuti separati. L'array standard
va nelle caselle base, poi il background ci somma sopra: se i passi fossero
invertiti si finirebbe a chiedere di distribuire punti su caratteristiche non
ancora assegnate.

Ogni passo ha «Avanti» che salva, e «Indietro» che è un link — non salva, perché
il passo precedente ha già scritto.

**Il passo 2 salva la classe senza toccare il livello.** Il wizard gira anche su
personaggi esistenti («Guidami»), e cambiare classe a un personaggio di 5° livello
non deve riportarlo a 1. Il livello di partenza lo mette già `emptyCharacter`, e
per chi lo cambia c'è il form. Detto qui perché la strada facile — scrivere
`classes: [{ classId, level: 1 }]` — azzererebbe il livello in silenzio.

Il passo 5 rilegge la scheda dal database e mostra cosa c'è: nome, specie, classe,
punteggi coi punti dell'origine già sommati (`abilityScore`), PF massimi, CA. Non
è un riassunto di quello che hai digitato, è una **rilettura di quello che è stato
salvato** — che è l'unico modo in cui un riepilogo dice la verità.

## 3. I punteggi, come sono usciti dai dadi

**Questa sezione sostituisce l'array standard**, che era la scelta iniziale ed è
stata ribaltata: al tavolo di Luca i dadi si tirano fisici, quindi il passo 3 sono
**sei caselle in cui si scrive quello che è uscito**, non sei valori fissi da
distribuire.

Conseguenza: `src/game/array-standard.ts` e i suoi check sono stati **cancellati**
invece di lasciati in giro. Un modulo con venti assert a difendere una cosa che
nessuno usa costa più di quanto valga, e il prossimo che lo legge non può sapere
che è morto.

Intervallo 1-30, lo stesso del form di modifica, e non 3-18: con 4d6 scartando il
più basso esce da 3 a 18, ma un DM che concede un 20 o una rigiocata non deve
trovarsi l'app che dice no. Il limite lo dice la riga sotto le caselle, non un
blocco.

Lo stato del passo tiene **stringhe** e non numeri: mentre si digita una casella
può essere vuota, e `Number("")` darebbe 0 sotto le dita di chi sta ancora
scrivendo. La conversione avviene una volta sola, nell'azione, con `int` e `clamp`
di `parse.ts` — già coperti dai loro check, quindi niente validazione nuova da
scrivere.

Restano i punteggi **base**: i tre punti dell'origine si sommano al passo dopo. È
il motivo per cui i punteggi vengono prima del background.

## 3-bis. Quello che l'array standard era (storico)

15, 14, 13, 12, 10, 8, ognuno assegnato una volta sola. Sei select, uno per
caratteristica, ognuno con i sei valori.

Nessuna tabella di costi da scrivere e nessuna validazione aritmetica: l'unica
regola è «ognuno una volta», e si controlla contando. Sotto, una riga dice cosa
resta da assegnare.

**L'array è facoltativo, e questa è la parte che si sbaglia facilmente.** Il wizard
gira anche su personaggi esistenti, che possono avere punteggi tirati a mano o
comprati: costringerli nell'array 15/14/13/12/10/8 li rovinerebbe. Quindi il passo
parte mostrando **i punteggi che il personaggio ha adesso**, e «Avanti» passa senza
toccare niente. L'array è un bottone — «assegna l'array standard» — che apre i sei
select; da lì «Avanti» è spento solo se hai *iniziato* ad assegnare e lasciato
doppioni o caselle vuote. Guidare, non obbligare.

Il metodo scelto **non si salva nella scheda**: è un modo di arrivare ai numeri,
non un dato del personaggio. Chi vuole punti comprati o dadi tirati usa il form
normale, che tiene le sei caselle libere — e resta la scappatoia per chi ha tirato
al tavolo su carta.

## 4. I tooltip: dove il testo esiste, e dove no

**Correzione a quello che avevo detto a voce.** Avevo promesso tooltip che
peschino da `SRD_TEXT` su tutti i campi. Verificato sull'API:

| | Testo SRD |
|---|---|
| Privilegi di classe | **sì**, 12 classi complete |
| Tratti di specie | **sì**, 9 su 10 (manca l'Aasimar) |
| Background | no: 4 su 16, e `desc` vuoto |
| **Caratteristiche** | **no**: `/v2/abilities/?document__key=srd-2024` torna `count: 0` |
| **Abilità** | **no**: `desc` vuoto |

Quindi sui passi 1 e 2 i tooltip ci sono già e sono testo licenziato. Sul passo 3
**non esistono**, e non me li invento: scrivere di mio cosa fa la Forza vorrebbe
dire mettere in un'app di regole una frase che non viene dalle regole.

Al loro posto, il passo 3 mostra **a cosa serve ogni caratteristica a questo
personaggio**, ricavato dai dati che ci sono:

- il tiro salvezza competente, che la classe scelta al passo 2 già dichiara
  (`CLASSES[id].saves`);
- la caratteristica da incantatore, se la classe ne ha una
  (`spellcastingAbility`);
- quante abilità della scheda dipendono da quella caratteristica (`SKILLS`).

Per un Barbaro: `COS — tiro salvezza competente · 2 abilità`. È più utile di una
glossa generica, perché parla del personaggio che si sta creando, ed è fatto solo
di fatti derivati. Più il link al wiki, che c'è già in `WikiLink`.

## 5. Cosa non si fa

Point buy e dadi (l'array standard basta, e le sei caselle libere restano nel
form). Scelte guidate ed equipaggiamento: Tappa B. Ritratto: sta nella scheda e
non allunga la creazione. Il testo apribile nella scheda in lettura, che resta
bloccato dalla decisione sulla stampa.

E **non si tocca `/modifica`**: resta il form lungo per chi sa cosa cerca e per
correggere un campo solo. Il wizard è una strada in più, non un rimpiazzo — chi ha
già la scheda in testa non deve passare da cinque schermate per cambiare i PX.

## 6. File

| File | Cosa |
|---|---|
| `src/app/scheda/[id]/crea/page.tsx` (nuovo) | legge `?passo=`, rende il passo |
| `src/components/wizard.tsx` (nuovo) | telaio: intestazione, avanzamento, Avanti/Indietro |
| `src/components/wizard-passi.tsx` (nuovo) | i cinque passi, client per i pannelli vivi |
| `src/game/array-standard.ts` (nuovo) | l'array e la validazione «ognuno una volta», pura |
| `src/game/array-standard.check.ts` (nuovo) | i check del §7 |
| `src/app/actions.ts` | `salvaPassoSpecie`, `…Classe`, `…Punteggi`, `…Background` |
| `src/app/page.tsx` | «Nuovo personaggio» reindirizza al wizard |
| `src/components/character-sheet.tsx` | bottone «Guidami» |
| `src/check.ts` | una riga |

I passi stanno in un file separato dal telaio perché sono la parte che la Tappa B
riapre: il telaio no.

## 7. Check

In `src/game/array-standard.check.ts`, sulla logica pura:

- l'array è esattamente `[15, 14, 13, 12, 10, 8]`;
- un'assegnazione completa e senza doppioni è valida;
- un doppione è invalido, e il messaggio dice **quale** valore è ripetuto;
- un'assegnazione incompleta è invalida e dice quanti mancano;
- un valore fuori dall'array è invalido;
- l'assegnazione valida produce un `Record<Ability, number>` che `hydrateCharacter`
  accetta senza modifiche — è il punto dove il passo 3 incontra il modello.

Nel wizard, verificato nel browser: un passo salva e ricaricando il valore c'è
ancora; il tasto indietro del browser torna al passo precedente; il passo 5
rispecchia quello che i passi prima hanno scritto, coi punti dell'origine sommati.
