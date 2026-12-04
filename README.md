# Companion D&D 5.5e (2024)

Schede personaggio e strumenti da tavolo per un gruppo fisso: i giocatori sul telefono, il DM sul laptop.
Interfaccia in italiano, regole 2024.

Stack: Next.js 16 (App Router) · React 19 · Tailwind 4 · Supabase (Postgres + Auth + Realtime).

## Com'è organizzato

```
src/game/          regole e dati di gioco, TypeScript puro senza React
  data.ts          tabelle dal manuale: dadi vita, TS di classe, armature, slot
  character.ts     forma della scheda
  rules.ts         calcoli derivati, tutti forzabili a mano
  rules.check.ts   verifica delle regole (pnpm check)
src/lib/           accesso ai dati e client Supabase
  manual-index.ts  indice dei manuali: parsing delle righe e ricerca
  manuals.ts       lettura dei manuali e URL firmati dei PDF
  storage.ts       nome e limiti del bucket dei PDF
  diario.ts        lettura delle mappe e delle quest
  mappe.ts         bucket delle mappe: percorsi, limiti, riduzione
  quest.ts         stati di una quest, ordine e riepilogo del diario
src/components/    primitive visive, scheda e lettore dei manuali
src/app/           pagine e server action
  manuali/         scaffale dei PDF e lettore con indice
  diario/          mappe appese e quest del tavolo
src/proxy.ts       sessione e redirect al login (in Next 16 il middleware si chiama proxy)
supabase/schema.sql  tabelle, RLS, realtime
PRODUCT.md         per chi è, cosa non deve sembrare
DESIGN.md          colori, tipografia, componenti, stampa
```

I calcoli non stanno nei componenti: la UI legge `src/game/rules.ts` e non ricalcola nulla.

## Avvio

Serve **Node 22.18 o più**: gli script del progetto (`pnpm check`, `pnpm wiki:index`) sono
`.ts` che Node esegue senza compilarli, e le versioni più vecchie non lo sanno fare — rispondono
`node: bad option`, che non spiega niente. La versione è in `.nvmrc`:

```bash
nvm use
```

### 1. Progetto Supabase

1. Crea un progetto free su [supabase.com](https://supabase.com).
2. **Database → SQL Editor → New query**: incolla `supabase/schema.sql` ed esegui. Il file è rieseguibile: quando lo schema cambia (tabelle nuove, come lo scaffale dei manuali, o politiche corrette) si reincolla tutto e si riesegue, senza cancellare niente.
3. **Authentication → Sign In / Providers**: disattiva l'iscrizione pubblica ("Allow new users to sign up"). Gli account li crea il DM, la porta non resta aperta a chiunque abbia la chiave anon.
4. **Authentication → Users → Add user → Create new user**: un account per persona, con *Auto Confirm User* spuntato. L'email non deve essere reale (`gianni@tavolo.local` va bene) se non ti serve il recupero password.

L'accesso è con email e password, non con magic link: l'invio email del piano gratuito è limitato a poche email l'ora, e a inizio sessione i giocatori entrano tutti insieme.

### 2. Variabili d'ambiente

```bash
cp .env.example .env.local
```

Riempi `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` da **Project Settings → API Keys**.

Non serve la password del database: quella vale solo per `psql` o la CLI. La chiave `service_role` non va mai in questo file, bypassa la RLS.

### 3. Scheda ufficiale in PDF (facoltativa)

Il download della scheda compilata disegna i valori sopra il modulo ufficiale D&D 2024,
che è di Wizards of the Coast e non sta in questo repo. Scarica il PDF della scheda
personaggio 2024 e salvalo come `public/scheda-ufficiale.pdf` (è già in `.gitignore`).

In produzione, se le funzioni non vedono i file statici, caricalo dove preferisci
(per esempio un bucket pubblico di Supabase) e metti l'indirizzo in `SCHEDA_UFFICIALE_URL`.
Senza il PDF l'app funziona lo stesso: manca solo quel download.

### 4. Apri la campagna

Entra e apri la tua campagna dalla schermata che compare: chi la crea ne è il DM.
Il codice d'invito appare poi nell'intestazione del Party — chi ce l'ha entra come
giocatore in quel tavolo.

Per far provare il software a un altro DM basta creargli un account (punto 1.4):
apre la sua campagna e non vede niente di questa, né schede né PNG né manuali.
Una persona sta in una campagna sola.

### 5. Vai

```bash
pnpm install
pnpm dev
```

## Comandi

| Comando | Cosa fa |
|---|---|
| `pnpm dev` | Sviluppo su http://localhost:3000 |
| `pnpm build` | Build di produzione, con typecheck |
| `pnpm check` | Verifica dei calcoli delle regole |
| `pnpm lint` | ESLint |
| `pnpm wiki:index` | Rigenera l'elenco delle pagine del wiki 2024 |
| `pnpm manuale:dati` | Rigenera privilegi di classe, tratti di specie e background |

`pnpm check` gira i calcoli senza browser né framework di test: CA con limite di Destrezza, Difesa senza Armatura, PF multiclasse, slot dei mezzi lanciatori, maestria, esaurimento, riposo lungo, concentrazione. In coda verifica anche il giro dei turni, il lettore dell'indice dei manuali (rientri, pagine, ricerca senza accenti) e i collegamenti al wiki.

`pnpm manuale:dati` estrae dalle pagine del wiki i **fatti** che l'app non può indovinare: i nomi dei privilegi di classe con il loro livello, i nomi dei tratti di specie, e cosa concede ogni background (le tre caratteristiche dei punti d'origine, le abilità, il talento, lo strumento). Nessuna descrizione: quella resta sul wiki e si apre col link. Se una voce non si riconosce lo script si ferma, invece di scrivere un dato inventato.

`pnpm wiki:index` va lanciato quando il wiki aggiunge pagine, cioè qualche volta l'anno. Prende **nomi e indirizzi** delle pagine dall'elenco che il wiki pubblica di sé, non il testo: serve a sapere che "Fireball" sta in `/spell:fireball`, e il contenuto resta là.

## Manuali in PDF

`/manuali` è lo scaffale del tavolo: il DM carica i PDF, tutti li consultano.

- **Caricare.** Il PDF va in un bucket privato di Supabase Storage e si apre solo con un indirizzo firmato, generato per chi è entrato al tavolo: nessun URL pubblico indovinabile. Il piano free si ferma a 50 MB per file; sopra quella soglia il manuale si lascia dov'è (Drive, un sito, un NAS) e si aggiunge come **link diretto al PDF**.
- **Indice.** Si incolla come testo, una voce per riga con il numero di pagina in fondo. Due spazi di rientro fanno una sottovoce:

  ```
  Incantesimi 236
    Palla di Fuoco 271
    Dardo Incantato 284
  Condizioni 361
  ```

  Il campo di ricerca filtra le voci ignorando accenti e maiuscole ("furtivita" trova "Furtività"), le parole possono stare in qualsiasi ordine e invio apre la prima voce trovata.
- **Scarto delle pagine.** Le pagine dell'indice sono quelle *stampate sul manuale*; copertine e frontespizi le fanno slittare rispetto al PDF. Si apre la pagina 100 del manuale, si guarda che numero dice il lettore, e la differenza va in «Scarto delle pagine».
- **Come si apre.** Il PDF sta in un iframe e il salto usa il frammento `#page=`, l'unico modo standard di aprire un PDF a una pagina precisa. Niente libreria di rendering: un manuale pesa decine di MB e il lettore di sistema sa già fare zoom, ricerca e stampa. Ogni voce ha anche il numero come link, che apre la pagina in una scheda nuova — su iPhone e iPad è l'unica strada, perché il PDF incorporato lì ignora il frammento.
- **Link diretto.** `/manuali/<id>?p=248` apre già alla pagina 248 del PDF: comodo da incollare in chat.

## Diario: mappe e quest

`/diario` è la lavagna del tavolo: sopra le mappe, sotto le quest. Una pagina
sola per due cose perché al tavolo è una domanda sola — dove siamo, e cosa ci
resta da fare.

- **Mappe.** Le carica il DM, le guardano tutti. Il browser porta il lato lungo
  a 2560px e converte in webp **prima** di caricare: una mappa ritagliata da un
  PDF pesa 10 MB e diventa qualche centinaio di KB, che è la differenza fra una
  pagina che si apre e sei telefoni fermi sulla rete di casa. Toccando
  l'immagine si apre da sola, e lo zoom con due dita lo fa il telefono — come
  per i PDF dei manuali, non c'è un visore scritto qui dentro.
- **Appesa o no.** Il DM può togliere una mappa dal diario e tenerla per sé.
  **Non è un segreto:** il bucket è pubblico (serve perché il browser possa
  metterla in cache; il motivo per esteso è in `supabase/schema.sql`), quindi
  chi ha già l'indirizzo continua ad aprirla. La mappa che il party non deve
  vedere non si carica.
- **Quest.** Le scrive il DM: titolo e cosa ne sa il party. Nascono aperte e con
  un tocco diventano **fatte** o **fallite**. Le aperte stanno in cima, dalla
  più vecchia — è la lavagna degli incarichi, e quella in cima è quella che pende
  da più tempo. Le chiuse si aprono a fisarmonica, dall'ultima chiusa, con la
  data accanto.
- **Quest che il party non vede.** Un interruttore accanto allo stato, e ce n'è
  uno uguale nel modulo mentre la scrivi: si prepara l'incarico di due sessioni
  avanti e lo si mostra quando è il momento. Qui nascondere **nasconde davvero**,
  al contrario delle mappe: la quest è tutta in una riga, e la riga non esce dal
  database.
- **Il retroscena, che resta del DM.** Sotto ogni quest, un secondo testo che
  vede solo lui: chi c'è dietro, cosa succede se falliscono. Vive in
  `quest_notes`, **una tabella a parte e non una colonna** di `quests`: la RLS
  protegge le righe, non le colonne, quindi un campo «privato» dentro una riga
  che il party legge sarebbe arrivato comunque sui telefoni dei giocatori, solo
  non disegnato. Sta chiuso in un pannello, perché il portatile del DM ogni
  tanto se lo guarda qualcuno da sopra la spalla.
- **Due date, non una.** `updated_at` cambia a ogni modifica; `status_at` solo
  quando cambia lo stato. È la seconda che il diario mostra («Fatta il 12
  giugno») e con cui ordina le chiuse: con una sola colonna, correggere un
  refuso avrebbe rimesso in cima una quest finita a giugno.
- Il diario è in realtime: il DM segna una quest fatta sul laptop e i telefoni
  del tavolo lo mostrano senza che nessuno ricarichi.

## Sicurezza dei dati

La protezione vera è la **RLS** in `supabase/schema.sql`, non il `proxy.ts`: la chiave anon sta nel browser per definizione, quindi ogni tabella nega tutto a chi non è nel gruppo. Il proxy serve solo a non mostrare pagine vuote a chi non ha sessione.

Chi può scrivere una scheda: il proprietario e il DM. Le note di sessione le legge e scrive tutto il gruppo. I manuali li aggiunge e li modifica solo il DM; il bucket dei PDF è privato e vale la stessa regola. Mappe e quest: le legge il tavolo, le scrive il DM — con l'avvertenza sul bucket pubblico delle mappe, scritta qui sopra e nello schema. Il retroscena delle quest sta in `quest_notes`, chiusa al solo DM da una politica sola: è una tabella separata proprio perché la RLS protegge le righe e non le colonne.

## Regole del 2024, non del 2014

Alcune differenze già implementate, da non "correggere" a memoria:

- **Esaurimento**: −2 a ogni tiro di d20 per livello, non la scaletta di condizioni del 2014.
- **Multiclasse, mezzi lanciatori**: livelli di Paladino e Ranger arrotondati **per eccesso** (PHB 2024, capitolo sul multiclasse). Nel 2014 erano per difetto.
- **PF per livello**: valore fisso `dado/2 + 1`.

## Stato

Fatto: schema e RLS, accesso via link per email, vista party, scheda in lettura con tutti i calcoli, realtime, stampa in PDF via CSS, manuali in PDF con indice cercabile, diario con mappe condivise e quest.

Da fare: modifica della scheda con select dal manuale, tracker iniziativa, riposi dalla UI, roller di dadi, note di sessione, tracker PNG.
