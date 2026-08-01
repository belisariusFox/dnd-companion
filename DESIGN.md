# Design

## Visual Theme

**Scheda di riferimento da gioco da tavolo, stampata bene.**

Carta calda leggermente spenta, inchiostro caldo quasi nero, righe sottili visibili che organizzano i campi come un modulo cartaceo curato. Un accento vermiglio usato con decisione per ciò che è vivo e interattivo. Nessuna texture, nessuna ombra decorativa: la profondità viene dalle righe e dalla scala tipografica, non dall'elevazione.

Riferimento mentale: il player aid di un buon gioco da tavolo, o una stampa riso a due colori. **Non** Swiss/Helvetica grigio (diventa dashboard), **non** pergamena (diventa fantasy da stock).

Tema chiaro, singolo. Nessun dark mode per ora: il tavolo è a luci soffuse ma il carico cognitivo sta nei numeri, e la carta calda a L≈0.96 non abbaglia come un bianco puro. Da rivalutare dopo la prima sessione reale.

## Color

Strategia: **restrained** sui neutri, **committed** sull'accento. Tutti i neutri sono tintati verso l'ocra (hue ~80) — nessun grigio puro, mai `#fff` né `#000`.

```css
/* Superfici */
--paper:        oklch(0.966 0.012 84);  /* fondo pagina */
--paper-sunken: oklch(0.938 0.016 82);  /* campi input, righe alternate */
--paper-raised: oklch(0.985 0.008 86);  /* superficie sopra il fondo, rara */

/* Inchiostro */
--ink:          oklch(0.235 0.022 62);  /* testo primario, numeri */
--ink-muted:    oklch(0.470 0.020 66);  /* etichette, testo secondario */
--ink-faint:    oklch(0.640 0.018 70);  /* placeholder, valori a zero */

/* Righe */
--rule:         oklch(0.845 0.018 78);  /* hairline, griglia del modulo */
--rule-strong:  oklch(0.700 0.022 74);  /* separatori di sezione */

/* Accento */
--accent:       oklch(0.575 0.170 38);  /* vermiglio: azioni, focus, valori attivi */
--accent-weak:  oklch(0.930 0.045 45);  /* fondo tinto per stati selezionati */
--on-accent:    oklch(0.980 0.010 85);

/* Semantici — sempre accompagnati da testo o icona, mai colore da solo */
--danger:       oklch(0.520 0.185 25);  /* PF bassi, danni, morte */
--heal:         oklch(0.505 0.115 148); /* cure, riposo, recupero */
--magic:        oklch(0.470 0.095 250); /* incantesimi, slot, concentrazione */
--warn:         oklch(0.690 0.135 76);  /* condizioni, esaurimento */
```

Uso dell'accento: bottoni primari, focus ring, tiro attivo nel tracker iniziativa, valore che sta cambiando. Non per decorare intestazioni. La chroma resta sotto 0.18 per non urlare su carta calda.

## Typography

Due famiglie variabili, sottoinsieme latino, caricate con `next/font/google`.

- **Bricolage Grotesque** — l'unico carattere dell'interfaccia: intestazioni, etichette di campo, bottoni, corpo UI e **tutti i numeri**. È un grottesco da lavoro con assi variabili (`opsz`, `wdth`), non un display face: regge le etichette senza diventare costume. Non è il grottesco di default di nessuna dashboard, ed è l'unico punto in cui il sistema si concede personalità.
- **Literata** — solo prosa lunga: note di sessione, descrizioni di incantesimi e tratti, background del personaggio. Separa nettamente "testo da leggere" da "dati da consultare".

```css
--font-display: 'Bricolage Grotesque', system-ui, sans-serif;
--font-prose:   'Literata', Georgia, serif;
```

Scala **fissa in rem** (niente `clamp`: in UI di prodotto la tipografia fluida peggiora, si sale di scalino al breakpoint). Ratio ~1.25.

| Ruolo | Dimensione | Peso | Note |
|---|---|---|---|
| Numero eroe (PF, CA, iniziativa) | `2.75rem` → `3.25rem` da 720px | 700 | `font-variant-numeric: tabular-nums` obbligatorio |
| Numero campo (mod, punteggi, bonus) | `1.5rem` | 600 | tabulare, allineato a destra |
| Titolo sezione | `1.125rem` | 700 | maiuscoletto, `letter-spacing: 0.08em` |
| Etichetta campo | `0.6875rem` | 600 | MAIUSCOLO, `letter-spacing: 0.1em`, colore `--ink-muted` |
| Corpo UI | `0.9375rem` | 400 | Bricolage |
| Prosa | `1.0625rem` | 400 | Literata, `line-height: 1.65`, max `68ch` |

I numeri sono sempre tabulari. Le etichette in maiuscoletto letterspaziato sono la firma del sistema: fanno il lavoro che altrove farebbero i bordi delle card.

## Layout

- **Mobile-first, colonna singola.** Breakpoint a 720px (due colonne) e 1100px (vista DM a tre zone). Nessun layout desktop-first collassato dopo.
- **Righe, non card.** Le sezioni sono blocchi separati da `--rule-strong` con l'etichetta in maiuscoletto sopra; i campi al loro interno sono separati da hairline `--rule`. Le card sono ammesse solo dove un elemento è davvero spostabile o chiudibile (es. combattente nel tracker iniziativa). Card annidate: mai.
- **Griglia di fondo.** Trama a quadretti quasi invisibile su `--paper` via `repeating-linear-gradient` (nessuna immagine), opacità ~0.35 sulle righe, spegnimento in stampa.
- **Spaziatura ritmica**, non uniforme: scala 4px con salti espressivi — `4 / 8 / 12 / 20 / 32 / 56`. Le sezioni respirano (32-56), i campi sono compatti (8-12).
- **Barra azioni fissa in basso su mobile** (PF, dadi, turno). Sopra l'area sicura iOS, target 48px.
- **Densità DM ≠ densità giocatore.** La vista DM può essere fitta e tabellare; la scheda giocatore no.

## Components

- **Campo scheda** — etichetta maiuscoletto sopra, valore grande sotto, hairline in basso. È il mattone: il 70% dell'interfaccia è questo.
- **Valore derivato** — mostra il numero calcolato; tap lungo o icona apre la derivazione ("10 + 2 DES + 2 armatura") e permette l'override. Il valore forzato a mano si marca con un piccolo segno all'accento, mai solo con un colore diverso.
- **Contatore** (PF, slot, dadi vita, usi) — meno/valore/più, target 44px, tenuta premuta per ripetere. Slot e usi si rappresentano a pallini fino a 6, poi numerici.
- **Riga tiro** — nome, bonus grande, area di tap che lancia. Il risultato appare in linea, non in un modale.
- **Blocco condizione** — pillola con nome per esteso, mai solo icona o colore.
- **Tracker iniziativa** — lista riordinabile, riga attiva marcata da barra piena all'accento **e** dal nome in grassetto.
- **Barra dell'app** — fissa in alto, hairline sotto, fondo `--paper` pieno. A sinistra la marca, che riporta al Party da qualsiasi pagina: il ritorno più frequente resta a un tocco. Da 1024px le sezioni stanno in chiaro; sotto — telefono e tablet in verticale, dove sei bersagli da 44px non entrano — un bottone a tre trattini apre un pannello da destra (`<dialog>` nativo: Esc, focus e fondo inerte li fa il browser). Voce corrente marcata da barra all'accento **e** grassetto. Compare solo a chi è a un tavolo, e le voci da DM solo al DM. In stampa sparisce.
- **Bottoni** — primario pieno accento; secondario contorno `--rule-strong` su carta; terziario solo testo. Raggio 6px, uniforme. Niente ombre.
- **Input** — fondo `--paper-sunken`, senza bordo, hairline sotto; il focus alza l'hairline ad accento 2px.

## Motion

Sobria. `cubic-bezier(0.22, 1, 0.36, 1)` (ease-out-quint), 120ms per i micro-stati, 200ms per apparizioni. Nessun rimbalzo, nessun elastico. Mai animare proprietà di layout: solo `transform` e `opacity`.

Unica eccezione espressiva: **il lancio dei dadi**, che merita un momento reale (~500ms) perché è il gesto centrale del gioco.

`prefers-reduced-motion: reduce` → tutto a 0ms, il risultato del dado appare istantaneo.

## Print

`@media print` è un requisito di prodotto, non un ripiego: la scheda deve uscire in PDF con impaginazione vicina a quella ufficiale.

Fondo bianco puro, inchiostro nero, griglia spenta, accento → nero, navigazione e controlli nascosti, layout a due colonne su A4, `break-inside: avoid` sui blocchi di sezione.
