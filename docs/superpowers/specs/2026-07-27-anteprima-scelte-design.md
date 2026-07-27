# Anteprima delle scelte in creazione

Scegliendo classe, specie o background nel form di modifica, si vede subito cosa
quella scelta concede — nomi, livelli e, per classi e specie, il **testo** del
privilegio. Senza salvare e senza uscire dal form.

## Perché

Oggi i tre `<select>` sono elenchi nudi. L'informazione su cosa danno esiste già
(`classGroups`, `speciesGroup`, `backgroundGrants` in `src/game/manual.ts`) ma
gira **solo nella scheda in lettura**: si sceglie alla cieca, si salva, si torna
indietro, e solo lì si scopre che il Dragonide vola. È il rilievo del QA:
«visualizzare i tratti quando si sceglie la classe».

## Il testo si può usare, e da dove

Le regole 2024 hanno un SRD ufficiale — **System Reference Document 5.2**,
Wizards of the Coast — rilasciato sotto **Creative Commons Attribution 4.0**.
CC-BY non è una zona grigia né un'eccezione per uso privato: è un permesso
esplicito di copiare, ridistribuire e adattare, anche commercialmente, purché si
attribuisca. Il repo è privato, ma non è quello a rendere lecita la cosa: lo
sarebbe anche pubblico.

**Non** si scrapa la prosa da wikidot. Non per il copyright in astratto: perché
quel testo ha provenienza ignota — una parte è SRD, una parte è editoriale del
wiki, una parte può venire dal manuale completo. Mescolandoli non si sa cosa
attribuire, e si infila testo non licenziato accanto a testo licenziato senza
distinguere. La fonte è l'SRD, dove tutto ciò che c'è dentro porta la licenza con
sé.

Fonte pratica: **Open5e**, `document__key=srd-2024`, che serve l'SRD in JSON
strutturato. È già citato in `src/lib/wiki.ts` per i mostri. L'alternativa —
estrarre dal PDF dell'SRD — non è praticabile con quello che c'è: `pdf-lib` legge
la struttura, non il testo, ed è il motivo per cui l'estrattore dell'indice
funzionava. Servirebbe una dipendenza nuova.

### Copertura verificata, che non è uniforme

| | SRD 5.2 su Open5e | Cosa c'è oggi (wikidot) | Esito |
|---|---|---|---|
| Classi | 24 voci fra classi e sottoclassi; privilegi con testo, livelli, dado vita, TS, tipo di incantatore | 12 classi, solo nomi + livelli | **Sostituisce** |
| Specie | **9** con tratti col testo, taglia, velocità | 10, solo nomi dei tratti | **Sostituisce**, meno l'Aasimar |
| Background | **4**, e il campo `desc` è vuoto anche per quelli | 16, coi benefici meccanici | **Resta wikidot** |

Tre conseguenze da tenere a mente leggendo il resto:

1. L'**Aasimar** non è nell'SRD: resta ai soli nomi dei tratti, senza testo. Il
   pannello deve gestire «tratti senza testo» come caso normale, non come errore.
2. I **background** non guadagnano testo, e non è una perdita: al pannello
   servono competenze, strumento, talento e le tre caratteristiche — fatti
   meccanici, non la parte protetta, e già presenti per tutti 16.
3. Le **sottoclassi** nell'SRD sono circa una per classe. `subclass` nella scheda
   resta testo libero: non si prova ad abbinarle.

### Testo in inglese

L'SRD è in inglese, quindi nomi **e** testo saranno in inglese. È coerente con
quello che l'app mostra già oggi (`DalManuale` stampa «Rage», «Darkvision»), e il
nome inglese è la chiave con cui si trova la pagina sul wiki. Non si traduce:
sarebbe lavoro manuale enorme su ~300 voci, produrrebbe una traduzione non
ufficiale divergente da quella del manuale italiano, e CC-BY la considererebbe un
adattamento da dichiarare. Le intestazioni restano italiane («Barbaro 5»,
«Dragonide») perché vengono da `data.ts`, non dall'SRD.

### Attribuzione

CC-BY chiede quattro cose: autore, titolo, licenza col link, e l'indicazione se
si è modificato. Va messa una riga visibile nell'app — piede della pagina di
modifica e della scheda — e in testa al file generato:

> Contenuto di gioco da *System Reference Document 5.2*, © Wizards of the Coast,
> su licenza [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Estratti
> non modificati. Via [Open5e](https://open5e.com).

Non sono avvocato: queste sono le quattro cose che la licenza elenca, non un
parere legale.

---

## 1. Lo script e i dati generati

Nuovo `scripts/srd-data.ts`, stessa forma di `scripts/manual-data.ts`: scarica,
verifica, scrive un file generato, e **si ferma urlando** se qualcosa non torna.
Comando `pnpm srd:dati`. Il file si committa: a tavola con la rete del bar non si
dipende da un'API di terzi, e la licenza viaggia col dato.

**Mappa esplicita e scritta a mano** dalle chiavi dell'app a quelle dell'SRD
(`barbaro → barbarian`, `nanico → dwarf`, `dragonide → dragonborn`, …). Lo script
falla se una chiave di `CLASSES` o `SPECIES` non è mappata, o se una chiave
mappata non arriva nella risposta. L'unica eccezione dichiarata è l'Aasimar, che
è mappato a niente di proposito.

Scrive `src/game/srd-data.generated.ts`, accanto a `manual-data.generated.ts` e
con lo stesso patto: file generato, non si modifica a mano, si rigenera col
comando. Forma dei dati, cambiata rispetto a oggi per rendere possibile la
divisione del §5:

```ts
/** Un privilegio: livello, nome, e la chiave con cui si trova il testo. */
export type SrdFeature = { level: number; name: string; key: string };

export const CLASS_FEATURES: Record<string, SrdFeature[]>;
export const CLASS_NUMBERS: Record<string, { hitDie: number; saves: string[]; caster: string }>;
export const SPECIES_TRAITS: Record<string, { tratti: SrdFeature[]; taglia: string; velocita: string }>;

/** Testo di ogni privilegio e tratto, per chiave. Voce assente = niente testo (Aasimar). */
export const SRD_TEXT: Record<string, string>;
```

`gained_at` su Open5e è un **array**: un privilegio può arrivare a più livelli
(Ability Score Improvement torna a diversi livelli), ed è così che il Barbaro
totalizza 26 voci pur avendo meno privilegi distinti. Una voce per livello in
`CLASS_FEATURES`, un testo solo in `SRD_TEXT`: la chiave è la stessa, il testo non
si duplica a ogni ricorrenza.

Il testo è indicizzato per **chiave Open5e** e non per nome: due classi possono
avere privilegi con lo stesso nome e contenuto diverso, e una mappa per nome li
farebbe sovrascrivere a vicenda senza rumore.

`BACKGROUND_GRANTS` e `ARMOR_WEIGHTS` restano in `manual-data.generated.ts`, dove
sono, prodotti da `manual-data.ts` come adesso. Lo script vecchio smette solo di
produrre `CLASS_FEATURES` e `SPECIES_TRAITS`.

## 2. `manual.ts` esposto per chiave

Le funzioni di oggi prendono un `Character` e risolvono l'etichetta
(«Dragonide») verso la chiave. Il form ha già la chiave dal `<select>`, quindi
quel giro è al contrario. Si aggiungono le versioni per chiave e le attuali
diventano involucri:

```ts
export function classFeatures(classId: string, level: number): SrdFeature[];
export function speciesTraits(speciesId: string): { tratti: SrdFeature[]; taglia: string; velocita: string } | null;
export function backgroundOf(backgroundId: string): BackgroundGrants | null;
```

Puramente additivo: i chiamanti di oggi non cambiano. Serve perché l'alternativa
è costruire un `Character` finto nella UI — cosa che il form fa già una volta
(`originBoostsError({ ...c, background: origineLabel }, punti)`) e che non va
moltiplicata per tre.

## 3. Il renderer del form, e perché la scheda non si tocca

**Correzione a una versione precedente di questa spec**, che diceva di estrarre un
renderer condiviso da `DalManuale` e di usarlo in entrambi i posti. Il codice dice
il contrario: `DalManuale` rende i nomi **in riga, separati da `·`**, e porta un
commento che spiega perché — «sono nomi da riconoscere, non da leggere». È una
scelta voluta e serve la stampa: quella scheda entra in 2 pagine perché è densa.
Un elenco verticale al suo posto trasformerebbe una riga in dieci, per ogni classe
e per la specie, e riporterebbe la scheda a tre pagine — il problema che è già
costato una correzione.

Quindi: **la scheda in lettura resta com'è.** Il pannello verticale apribile è roba
del form, dove lo spazio non è contato e la domanda è «cosa sto scegliendo».

Nuovo in `ui.tsx`, usato dai pannelli del form:

- `ElencoManuale` — intestazione, link al wiki, una voce per riga.
- `TestoSrd` — il markdown leggero dell'SRD: paragrafi e grassetto.
- `CreditiSrd` — l'attribuzione, che va anche in fondo alla scheda perché da qui
  in avanti i **nomi** dei privilegi vengono dall'SRD.

Ogni voce è un `<details>` che apre il testo. Senza testo (Aasimar, o una voce che
l'SRD non copre) resta una riga semplice, non un `<details>` vuoto da aprire per
scoprire che dentro non c'è niente.

`ManualGroup.items` passa comunque da `{ name, level? }` a `{ name, level?, key? }`:
il tipo resta condiviso fra scheda e form anche se il disegno non lo è, e `key` è
**opzionale** perché le voci che non ne hanno — i benefici di un background, un
privilegio scritto a mano — devono continuare a passare.

Portare il testo apribile **anche** nella scheda è un miglioramento vero, e il QA
l'aveva chiesto proprio lì. Ma vuole una decisione sulla stampa (`globals.css` oggi
apre i `details` in stampa di proposito, per non nascondere contenuto sulla carta),
quindi è una spec sua e non un pezzo di questa.

## 4. Dove vanno i tre pannelli

**Classe** → dentro ogni riga di `ClassRows`, sotto i select. La riga è già un
blocco verticale e `CustomClassFields` ci disegna già dentro un pannello
`bg-paper-sunken`: stesso posto, stesso vestito. Un multiclasse ne ottiene uno per
riga, ognuno fermo al proprio livello. Sopra l'elenco, la riga dei numeri
(`d12 · TS FOR, COS · non incantatore`); sotto, `▸ mostra tutti i 26 livelli`.

Per una classe **fuori manuale** il pannello non compare: l'SRD non la conosce, e
quella riga ha già `CustomClassFields`, dove i suoi numeri li scrive il giocatore.
Assenza, non un pannello vuoto che dice «nessun dato».

**Background** → dentro il blocco «Punti dell'origine» che già esiste
(`sheet-form.tsx:135`), che diventa quello che di fatto già è: cosa dà l'origine.
La variabile `origine` a riga 51 è già `BACKGROUND_GRANTS[background]` e contiene
`abilita`, `strumento`, `talento` — **tre campi già in mano al form e mai letti**.
Sono poche righe dentro un blocco esistente, non un blocco nuovo.

**Specie** → blocco nuovo e compatto subito dopo, perché la specie si sceglie
nella stessa griglia: tratti, taglia, velocità.

## 5. La dimensione del bundle, decisa da una soglia

Il form è un componente client, quindi `SRD_TEXT` finirebbe nel bundle del
browser. Non si progetta attorno a un numero indovinato: **lo script stampa la
dimensione** del file generato, e si decide con una soglia.

- Sotto **50 KB** di testo: si importa come tutto il resto e non si aggiunge
  niente.
- Sopra: `CLASS_FEATURES`, `CLASS_NUMBERS` e `SPECIES_TRAITS` (nomi e livelli,
  piccoli) restano nel modulo eager; `SRD_TEXT` va in un modulo suo, caricato con
  un `import()` dinamico al primo `<details>` che si apre. Il bundler lo divide
  da sé, nessuna configurazione.

È l'unico punto della spec che si risolve misurando invece che decidendo adesso,
ed è per questo che la forma dei dati del §1 tiene i nomi separati dal testo: la
divisione resta possibile senza rifare niente.

## 6. Cosa non si fa

Traduzione italiana del testo (§ *Testo in inglese*). Abbinamento delle
sottoclassi. Prosa dei background, che nell'SRD non c'è. Le **scelte guidate**
(«2 abilità fra queste 6», stile di combattimento, trucchetti): sono la spec
successiva e vogliono dati che qui non si estraggono. Il **wizard passo a passo**:
riuserà questi stessi pannelli, quindi viene dopo e non prima.

## 7. Check

In `manual.check.ts`, sulle funzioni nuove:

- Barbaro 5 dà 10 voci, Barbaro 20 ne dà 26 — i numeri veri, non a occhio.
- Livello 0 e livello 99 non lanciano; una classe inventata torna lista vuota.
- Ogni voce di `CLASS_FEATURES` ha una `key`, e ogni `key` che compare in
  `SRD_TEXT` ha testo non vuoto: un testo vuoto è un `<details>` che si apre sul
  nulla, e va scoperto da `pnpm check` e non a tavola.
- L'Aasimar ha tratti **senza** testo e non fa cadere niente: è il caso dichiarato
  del §*Copertura*, quindi è un assert e non una scoperta.
- Le funzioni vecchie basate su `Character` danno lo stesso risultato di prima —
  è la parte che il refactor del §2 può rompere.

Nello script, i controlli che lo fermano: una chiave di `CLASSES`/`SPECIES` non
mappata; una chiave mappata assente dalla risposta; un privilegio senza `name` o
senza testo; `gained_at` che non è un array; un livello fuori dall'intervallo 1-20;
zero risultati; una risposta **paginata** (perdere metà delle classi in silenzio
sarebbe il guasto peggiore).

Un `gained_at` **vuoto** invece non è un errore, ed è la scoperta che ha corretto
questa sezione: sono le colonne della tabella di progressione (Rage Damage, il
numero di Rages, il Proficiency Bonus) e i «Core Traits», che sono una tabella
markdown con abilità a scelta ed equipaggiamento iniziale. Da 3 a 16 voci per
classe. Si scartano, non fanno fallire. Allo stesso modo **non** si fallisce sui
caratteri `|`: due privilegi legittimi contengono una tabella (Wild Shape del
Druido, Font of Magic dello Stregone).
