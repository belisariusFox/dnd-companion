"use client";

/**
 * Stampa la scheda, o la salva in PDF scegliendo "Salva come PDF" nella finestra
 * di stampa del sistema.
 *
 * ponytail: nessuna libreria che genera PDF lato server. Il browser sa già farlo,
 * il foglio stampato lo definisce il `@media print` in globals.css, e così la
 * carta segue la scheda invece di essere un secondo layout da mantenere.
 */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      data-print="hide"
      className="flex min-h-11 shrink-0 items-center rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
    >
      Stampa / PDF
    </button>
  );
}
