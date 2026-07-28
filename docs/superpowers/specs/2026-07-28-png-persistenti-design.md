# PNG persistenti

Il DM crea un PNG che sopravvive allo scontro e torna la sessione dopo: il
capitano dei banditi con le sue statistiche, l'oste con nome, ritratto e note.

## La feature a metà

`characters.kind = 'png'` esiste nello schema da mesi. La RLS lo protegge
(`characters_select` lo mostra solo al DM), `listMonsters()` lo legge, il
selettore di `NuovoScontro` lo elenca — e **nessuna azione può crearne uno**:
`creaPersonaggio` scrive sempre `'pg'`.

Quindi `listMonsters()` non ha mai avuto niente da elencare, e il gruppo «PNG e
mostri» nella creazione dello scontro è sempre stato vuoto.

Funziona già anche il resto: `character-sheet.tsx` non guarda il `kind`, quindi
`/scheda/<id>` renderebbe un PNG oggi stesso, ritratto e wizard compresi. Manca
l'azione che crea la riga e un posto dove vederli.

## 1. `creaPng`

`creaPersonaggio` con `kind: 'png'`. Il controllo non lo fa un `if`: lo fa la RLS,
che su `characters_insert` richiede già `kind = 'pg' or public.is_dm()`. Un
giocatore che chiamasse l'azione verrebbe respinto dal database.

**Reindirizza alla scheda, non alla guida.** Un PG nuovo va al wizard perché
specie, classe e punteggi gli servono tutti; un oste no. Il wizard resta
raggiungibile col «Guidami» per i PNG che le statistiche ce le hanno.

## 2. La pagina `/png`

Solo DM: chi non lo è viene rimandato a `/`, come già fa `/scheda/[id]/modifica`
con chi non possiede la scheda. Un terzo link nell'intestazione del party,
accanto a Manuali.

Elenca `listMonsters()` con l'avatar tondo di `Avatar`, scritto per il party e
riusato qui.

**Il form di creazione non si riscrive.** `CreaPersonaggio` — quello sistemato
contro il doppio invio — guadagna due prop, `action` ed `etichetta`, e lo usano
entrambe le pagine. Copiarlo vorrebbe dire ricopiare anche il bug appena tolto,
ed è esattamente il modo in cui quei bug tornano.

## 3. Il campo `narrative`

Un booleano su `Character`, perché la distinzione **non è derivabile**: ogni
personaggio ha classi, punteggi e PF, e un PNG appena creato ha Guerriero 1,
tutti 10 e i suoi PF calcolati. Non c'è modo onesto di distinguere l'oste dal
capitano guardando i numeri.

```ts
/**
 * PNG senza ruolo in combattimento: l'oste, il committente. Cambia solo come lo
 * elenca /png — la scheda resta quella, e i numeri ci sono comunque.
 */
narrative?: boolean;
```

**Si accende dalla riga della lista, non dal form.** È l'unico posto dove la
distinzione si vede; evita di far conoscere il `kind` a `SheetForm`, che serve
anche i PG; e ricalca `IspirazioneToggle`, che sulla lista party è già un
interruttore su una riga sostenuto da un'azione.

La lista mostra `narrativo` oppure `CA x · PF y`. Per un PNG narrativo i numeri
esistono lo stesso — se qualcuno prende a pugni l'oste, quelli sono — ma in
elenco sono rumore.

`hydrateCharacter` lo valida come tutto il resto: `characters.data` è jsonb non
fidato e il campo arriva da lì.

## 4. Cosa non si fa

Nessuna vista alleggerita per i PNG narrativi: le sezioni vuote della scheda
restano vuote. Nasconderle sarebbe un miglioramento **per tutti**, PG compresi, e
merita una spec sua invece di entrare qui di straforo.

Nessun «salva come PNG» sulla ricerca del bestiario: è un bottone in più sulla
#20, e ha senso solo dopo aver visto se serve.

Nessun elenco dei PNG per i giocatori, ovviamente: la RLS non glieli darebbe
nemmeno se la pagina provasse.

## 5. Check

In `parse.check.ts`, sul campo nuovo — che arriva da jsonb non fidato:

- `narrative: true` sopravvive a `hydrateCharacter`;
- `narrative: "si"`, `1`, `{}` diventano `false` e non fanno cadere la scheda —
  `bool()` accetta solo `true`, ed è già così per gli altri booleani;
- una scheda senza il campo resta valida: le schede di prima non ce l'hanno.

Il resto si verifica nel browser: la pagina `/png` elenca ciò che si crea, un
giocatore che la apre finisce sul party, e l'interruttore cambia la riga senza
ricaricare.
