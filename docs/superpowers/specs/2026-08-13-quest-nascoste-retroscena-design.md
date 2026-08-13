# Quest nascoste e retroscena del DM

Due cose che il diario non aveva: una quest che il party non vede ancora, e
sotto ogni quest un testo che resta del DM.

## Il nodo

La spec del diario diceva, e la scriveva pure nell'interfaccia:

> Nessun campo «appunto del DM» qui dentro: la RLS lavora per righe, non per
> colonne, quindi un campo privato in questa tabella sarebbe leggibile da
> chiunque possa leggere la riga.

Vero, e resta vero. Ma la conclusione tirata allora — «quindi niente parte
privata» — era più stretta del problema: quello che non si può fare è **una
colonna** privata dentro una riga pubblica. Una **riga** separata si protegge
benissimo, ed è quello che il progetto fa già altrove (`png_notes` ha la sua
tabella, non un campo dentro `characters`).

Il costo che i PNG hanno dovuto pagare — una funzione `security definer` con le
colonne elencate a mano — qui non serve: là il problema era far uscire *un po'*
di una riga altrimenti invisibile, qui è tenerne dentro una intera.

## 1. `quest_notes`, una riga per quest

```sql
create table if not exists public.quest_notes (
  quest_id   uuid primary key references public.quests on delete cascade,
  body       text not null default '',
  updated_at timestamptz not null default now()
);

create policy quest_notes_dm on public.quest_notes
  for all using (public.is_dm() and campaign_id = public.my_campaign())
  with check (public.is_dm() and campaign_id = public.my_campaign());
```

`quest_id` è **anche la chiave primaria**: un appunto per quest, non un elenco.
È il gemello privato di `quests.body`, non un secondo diario — e l'`upsert`
nella server action diventa la scrittura normale, senza il caso «la prima volta».

Una politica sola con `for all`, come `encounters_write`: non c'è un comando che
debba comportarsi diversamente da un altro. Se non sei il DM di questo tavolo,
questa tabella non esiste.

`on delete cascade`, come per `png_notes`: cancellata la quest sparisce il suo
retroscena, invece di restare un appunto orfano.

Nell'interfaccia sta dentro un `<details>` chiuso. Non è pudore mal riposto: il
portatile del DM ogni tanto se lo guarda qualcuno da sopra la spalla, e il
riassunto dice «scritto» senza dover aprire.

## 2. `quests.visible`

Stessa forma di `maps.visible`, **con una differenza che va detta**: una mappa
vive in un bucket pubblico e l'interruttore ne governa solo la comparsa nel
diario; una quest è tutta nella sua riga, e `quests_select` non la fa uscire.
Qui nascondere nasconde.

Vera di default, come le mappe. Il caso normale è «il party ha ricevuto un
incarico, lo scrivo»: partire da nascosto avrebbe messo due gesti sul percorso
frequente per servirne uno raro. Il rischio opposto — scrivere in anticipo e
scordarsi di nascondere — si chiude mettendo l'interruttore **nello stesso
modulo in cui si scrive**, non solo fra i controlli dopo: chi prepara la trama lo
dice mentre la prepara.

Il verso conta anche nella server action: `visible: formData.get("visibile") !==
"no"`. Un campo assente non deve nascondere una quest — l'unico modo di
sbagliare sarebbe quello che il party non vede.

## 3. `status_at`, cioè un difetto della spec precedente

Il diario scrive «Fatta il 12 giugno» accanto alle quest chiuse e le ordina
dall'ultima chiusa, leggendo `updated_at`. Ma `updated_at` cambia a **ogni**
modifica: bastava correggere un refuso per far risalire in cima una quest finita
tre mesi prima. L'interruttore di visibilità lo avrebbe fatto scattare molto più
spesso, quindi si sistema adesso.

Due domande diverse vogliono due colonne: `updated_at` per «quand'è stata
toccata», `status_at` per «quand'è finita». Il trigger `touch_quest` scrive la
seconda solo quando lo stato cambia davvero.

**La migrazione ha un tranello, ed è la parte che si scopre solo provandola.**
Riportare `status_at` a `updated_at` per le righe che c'erano già sembra una
riga banale:

```sql
update public.quests set status_at = updated_at where status_at > updated_at;
```

Solo che il trigger la annulla da sé: riscrive `updated_at = now()` e rimette
`status_at` al valore di prima. Va eseguita **fra il `drop trigger` e il
`create trigger`**, che è l'unico punto del file in cui su quella tabella non c'è
nessun trigger. La condizione fa anche da guardia per la ri-esecuzione: dopo il
trigger `status_at` non può più superare `updated_at`.

## 4. Cosa non entra qui

- **Nessun elenco di appunti per quest**, con date e cronologia: è un campo di
  testo, e finché non dà fastidio è la risposta giusta.
- **Nessun retroscena sulle mappe.** Là il file è pubblico per necessità, e una
  parte privata accanto a una cosa che privata non è confonderebbe e basta.
- **Niente «rivela alla data X»**, niente programmazione: si tocca quando serve.

## 5. Check

La parte pura non cambia forma, ma `quest.check.ts` guadagna il caso che ha
motivato `status_at`: una quest chiusa da tempo e ritoccata oggi **non** deve
risalire in cima alle chiuse.

Il resto vive nel database, e in database è stato provato — schema eseguito su un
Postgres vero, con un DM, un suo giocatore e il DM di un altro tavolo:

- la quest nascosta non esce: il giocatore ne conta una, il DM due;
- di `quest_notes` il giocatore legge **zero righe**, e scriverne una gli viene
  rifiutato: è il punto di tutta la modifica, e non è «non viene disegnato»;
- `status_at` non si muove correggendo il testo né nascondendo la quest, e si
  muove quando lo stato cambia;
- cancellata la quest, il retroscena se ne va con lei;
- il recupero delle date vecchie funziona sul percorso di migrazione vero
  (schema precedente con una quest chiusa dentro) ed è rieseguibile senza
  spostare più niente.
