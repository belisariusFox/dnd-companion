# Diario: mappe condivise e quest

Il DM appende una mappa che vede tutto il tavolo, e tiene l'elenco delle quest —
aperte, fatte, fallite. I giocatori leggono; scrive lui.

## Il nodo

Sono due funzioni chieste in una frase sola («una mappa che tutti possono
vedere, **con** una sezione resoconto delle quest»), e questa è la cosa da non
perdere: al tavolo è una domanda sola — *dove siamo e cosa dobbiamo fare*. Due
voci di menù avrebbero risposto a metà domanda ciascuna, e la barra in alto è
già larga quanto un tablet in verticale sopporta.

Quindi **una pagina, `/diario`, due sezioni**: le mappe sopra, le quest sotto.

Il resto del lavoro è tutto in due decisioni: dove vive l'immagine, e cosa può
contenere una riga di `quests`.

## 1. Le mappe, e il bucket pubblico

Il progetto ha già due precedenti opposti, ed erano entrambi giusti:

- **manuali** — bucket privato, URL firmato. Un manuale comprato non finisce a
  un indirizzo pubblico indovinabile.
- **ritratti** — bucket pubblico, URL stabile. Un URL firmato è diverso a ogni
  render, quindi il browser non può metterlo in cache, e l'avatar sta in una
  lista che si ridisegna a ogni cambio di PF.

Una mappa segue i **ritratti**, e per la stessa ragione portata all'estremo: sta
in una pagina che il realtime fa rileggere ogni volta che il DM chiude una
quest, e pesa mille volte un avatar. Firmata, ogni telefono del tavolo se la
riscaricherebbe a ogni aggiornamento.

Il prezzo è scritto in tre posti — nello schema, nel README e sotto il bottone
che carica — perché non lo si scopra dopo: **`visible` toglie la mappa dal
diario, non dal web.** Chi ha già l'indirizzo continua ad aprirla. È
un'inquadratura, non una serratura, e la mappa che il party non deve vedere non
si carica. Le alternative vere erano due, e nessuna vale il suo prezzo oggi:
firmare gli URL (e pagare il riscaricamento a ogni render) o servire l'immagine
da una route handler dell'app (che vuol dire far passare decine di MB dal server
Next a ogni sessione, per un tavolo di sei persone).

**La riduzione sta nel browser**, come per i ritratti: lato lungo a 2560px,
webp, qualità 0.9 — e non 0.85 come i ritratti, perché su una mappa c'è scritto
qualcosa, e i nomi delle città sono la prima cosa che il webp impasta. Una mappa
ritagliata da un PDF passa da ~10 MB a qualche centinaio di KB. Il conto delle
misure sta in `lib/mappe.ts`, fuori dal componente, perché così `pnpm check` lo
verifica: rapporto invariato, nessun ingrandimento, nessun lato a zero.

`width` e `height` finiscono in tabella: servono a `<img>` per tenere lo spazio
prima che l'immagine arrivi, così il diario non salta sotto il dito di chi sta
leggendo.

**Nessun visore scritto qui dentro.** L'immagine è un link a sé stessa: lo zoom
con due dita, la rotazione e il salvataggio li sa già fare il telefono. È la
stessa scelta del lettore dei manuali, che delega al visualizzatore di sistema.

## 2. Le quest, e cosa non può stare in una riga

Tre stati e non un booleano: `aperta`, `fatta`, `fallita`. Una quest fallita non
è una quest non fatta — a fine campagna la differenza è metà del resoconto, ed è
esattamente quello che la richiesta chiede di tenere.

**Niente campo «appunto del DM» dentro `quests`.** La RLS lavora per righe, non
per colonne: un campo privato in una riga che tutto il tavolo può leggere
sarebbe una bugia scritta nell'interfaccia. È lo stesso muro contro cui sono
finiti i PNG, e là è costato una funzione `security definer` con le colonne
elencate a mano. Qui non serve pagarlo: quello che il DM non racconta ha già un
posto, le note di sessione. L'interfaccia lo dice sotto il campo, invece di
lasciarlo intuire.

Scrive solo il DM, e **non c'è nessuna crepa alla `set_own_initiative`**: quella
esiste perché l'iniziativa la tira ogni giocatore al proprio posto, e senza sarebbe
il DM a ricopiare sei numeri dettati a voce. Una quest non è così — è il racconto
di cosa è successo, e due persone che lo riscrivono a vicenda è precisamente ciò
che non deve succedere.

## 3. L'ordine, che è metà del resoconto

`raggruppa()` in `lib/quest.ts`, verificata da `pnpm check`:

- **le aperte dalla più vecchia.** Il diario si legge come una lavagna di
  incarichi: in cima quello che pende da più tempo, non l'ultima novità.
- **le chiuse dall'ultima chiusa**, cioè per `updated_at` e non per
  `created_at`. Si guardano per ricordare cosa è appena successo. È tutto il
  motivo per cui `quests` ha un `updated_at` con il suo trigger.

Le chiuse stanno dentro un `<details>` con il numero nel titolo: sono storia, non
devono occupare lo schermo mentre si gioca. In cima alla sezione il riepilogo —
«3 aperte · 2 fatte · 1 fallita», con gli stati a zero che non compaiono e i
plurali giusti, perché «1 aperte» è il genere di dettaglio che fa sembrare tutto
scritto di fretta.

## 4. Cosa non entra qui

- **Nessun pin sulla mappa**, né segnalini, né disegno sopra. Una mappa è
  un'immagine che si guarda; farla diventare una lavagna condivisa è un altro
  prodotto, con il suo realtime e le sue coordinate.
- **Nessun legame fra quest e PNG o mappe.** Si scrive nel testo della quest, e
  finché non dà fastidio è la risposta giusta.
- **Nessuna notifica** quando una quest cambia stato: c'è il realtime, e la
  pagina si aggiorna da sé.
- **Nessuno storico** di chi ha cambiato cosa. Vale per tutto il progetto.

## 5. Check

`pnpm check` copre le due cose che sembrano sempre giuste a occhio e si scoprono
sbagliate a metà campagna: l'ordine dei gruppi (una chiusa tre mesi fa che
finisce in cima) e i plurali del riepilogo. Più il giro completo del percorso di
una mappa — `percorsoMappa()` scrive, `mappaPath()` rilegge — che se si scollano
fanno sparire le immagini nuove senza un errore da nessuna parte.

La RLS non la verifica `pnpm check`, perché vive nel database. È stata provata
eseguendo `supabase/schema.sql` su un Postgres vero con tre utenti — DM del
tavolo, un suo giocatore, il DM di un altro tavolo — e controllando che il
giocatore veda la mappa appesa ma non quella tenuta da parte, che non possa
scrivere una quest né chiuderne una, e che dall'altro tavolo non si veda niente.
