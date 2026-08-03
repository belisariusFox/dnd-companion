/**
 * Riga di chiusura, uguale su tutte le pagine.
 *
 * Il copyright copre quello che è davvero di chi ha fatto l'app — codice,
 * interfaccia, testi — non le regole del gioco: la nota sui marchi sta qui
 * perché non sembri il contrario. In stampa sparisce: la scheda deve uscire
 * come la scheda ufficiale, non come una pagina web stampata.
 */

const TITOLARE = "Luca Volpe";
const ANNO_INIZIO = 2026;

export function Footer() {
  // L'intervallo si allunga da solo al primo deploy dell'anno nuovo.
  const anno = new Date().getFullYear();
  const periodo = anno > ANNO_INIZIO ? `${ANNO_INIZIO}–${anno}` : `${ANNO_INIZIO}`;

  return (
    <footer
      data-print="hide"
      className="mt-auto border-t border-rule px-4 pt-4 pb-8 sm:px-6"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-1.5">
        {/* Non in maiuscoletto come le altre etichette: un nome di persona si scrive come si scrive. */}
        <p className="text-[0.8125rem] font-semibold">
          © {periodo} {TITOLARE} · Tutti i diritti riservati
        </p>
        <p className="max-w-[68ch] text-[0.8125rem] leading-relaxed text-ink-muted">
          Strumento amatoriale, non affiliato né approvato da Wizards of the Coast. Dungeons
          &amp; Dragons e D&amp;D sono marchi di Wizards of the Coast LLC; regole e testi del
          manuale restano dei rispettivi titolari.
        </p>
      </div>
    </footer>
  );
}
