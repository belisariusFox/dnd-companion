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
  indietro = true,
  sottotitolo = false,
  larghezza = "max-w-4xl",
  righe = 5,
}: {
  titolo: string;
  /**
   * `false` su `/`, che è la pagina Party e quindi non ha un link per tornarci:
   * lì sopra il titolo c'è il nome della campagna, che non si sa prima di aver
   * letto il database, e al suo posto va una barra. Scriverci «← Party» farebbe
   * saltare la riga all'arrivo dei dati — cioè esattamente il difetto che questo
   * componente esiste per evitare.
   */
  indietro?: boolean;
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
        {indietro ? (
          <span className="label-caps">← Party</span>
        ) : (
          <Barra className="h-3 w-28" />
        )}
        <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">{titolo}</h1>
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
