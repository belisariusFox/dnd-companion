/**
 * Lo scheletro che si vede durante una navigazione.
 *
 * Non è un rettangolo grigio al posto di tutto: l'intestazione di ogni pagina
 * (link indietro, titolo) è **statica**, quindi qui si disegna quella vera. Quando
 * i dati arrivano, quella parte dello schermo non si muove — che è la differenza
 * fra una pagina che si riempie e una che si ricarica.
 *
 * Serve anche a una cosa meno visibile: le rotte sono tutte dinamiche, e su una
 * rotta dinamica `<Link>` prefetcha **solo fino al confine di `loading.tsx`**.
 * Senza quel file non c'è niente da prefetchare e la navigazione aspetta il
 * server per intero, che è la ragione per cui lo schermo restava fermo.
 *
 * Niente `"use client"`: è markup, non ha stato né eventi.
 */

export function Barra({ className = "" }: { className?: string }) {
  return <span className={`block rounded bg-rule ${className}`} />;
}

export function Scheletro({
  titolo,
  occhiello = false,
  sottotitolo = false,
  larghezza = "max-w-4xl",
  righe = 5,
}: {
  titolo: string;
  /**
   * La riga sopra il titolo, che ogni pagina ha in una forma diversa:
   *
   * - una **stringa** quando il testo è fisso e si sa già («Scaffale del tavolo»
   *   su `/manuali`): si scrive quello vero, e all'arrivo dei dati non cambia;
   * - `true` quando esiste ma dipende dal database (il nome della campagna su
   *   `/`): al suo posto va una barra, perché scriverci qualcosa di inventato
   *   farebbe saltare la riga — il difetto che questo componente esiste per evitare;
   * - `false` quando la pagina non ce l'ha (`/combattimento`), e allora il titolo
   *   non prende nemmeno il `mt-1`, come nell'intestazione vera.
   *
   * Il link «← Party» qui non c'è più per nessuna: sta nella `<Nav>` del layout,
   * che resta sullo schermo durante il caricamento.
   */
  occhiello?: string | boolean;
  /** Le pagine che hanno una riga di spiegazione sotto il titolo, per non far scendere la lista. */
  sottotitolo?: boolean;
  /** La stessa `max-w-*` della pagina vera, o il contenuto salterebbe di larghezza all'arrivo. */
  larghezza?: string;
  /** Cinque: la dimensione del gruppo, non un numero tondo scelto a caso. */
  righe?: number;
}) {
  return (
    <main className={`mx-auto w-full ${larghezza} px-4 pt-6 pb-16 sm:px-6`}>
      <header className="mb-6 border-b-2 border-ink pb-4">
        {typeof occhiello === "string" ? <p className="label-caps">{occhiello}</p> : null}
        {occhiello === true ? <Barra className="h-3 w-28" /> : null}
        <h1
          className={`${occhiello === false ? "" : "mt-1 "}text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]`}
        >
          {titolo}
        </h1>
        {sottotitolo ? <Barra className="mt-2 h-3.5 w-64 max-w-full" /> : null}
      </header>

      {/* `animate-pulse` sulla lista e non su ogni barra: una sola animazione
          invece di quindici, e le righe pulsano insieme invece di sembrare
          quindici cose che caricano per conto loro.

          `aria-hidden`: uno screen reader non deve leggere caselle vuote. Il
          titolo qui sopra è vero, ed è l'unica informazione che c'è davvero. */}
      <ul className="flex animate-pulse flex-col" aria-hidden>
        {Array.from({ length: righe }, (_, i) => (
          <li key={i} className="flex items-center gap-3 border-b border-rule py-3">
            <Barra className="size-10 shrink-0 rounded-full" />
            <Barra className="h-4 w-40 max-w-[45%]" />
            <Barra className="ml-auto h-4 w-16" />
          </li>
        ))}
      </ul>
    </main>
  );
}
