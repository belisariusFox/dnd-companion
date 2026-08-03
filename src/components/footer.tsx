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
    // `pb` con la safe area invece di un `pb-8` fisso: quello serviva a scavalcare
    // la barra di casa dell'iPhone, ma su tutto il resto erano 32px di niente.
    <footer
      data-print="hide"
      className="mt-auto border-t border-rule px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] sm:px-6"
    >
      {/* In colonna sul telefono, affiancate da `sm` in su. Affiancarle sempre
          era peggio: a 375px il paragrafo finiva in una colonna stretta accanto
          al copyright e passava da cinque righe a dodici. */}
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-y-0.5 text-[0.75rem] leading-snug sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-3">
        {/* Non in maiuscoletto come le altre etichette: un nome di persona si scrive come si scrive. */}
        <p className="font-semibold sm:whitespace-nowrap">
          © {periodo} {TITOLARE} · Tutti i diritti riservati
        </p>
        <p className="text-ink-muted sm:min-w-0 sm:flex-1">
          Strumento amatoriale, non affiliato né approvato da Wizards of the Coast. Dungeons
          &amp; Dragons e D&amp;D sono marchi di Wizards of the Coast LLC; regole e testi del
          manuale restano dei rispettivi titolari.
        </p>
      </div>
    </footer>
  );
}
