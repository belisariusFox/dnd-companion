"use client";

import { useState, useTransition } from "react";
import { impostaNarrativo, impostaRivelato } from "@/app/actions";
import { armorClass, maxHp } from "@/game/rules.ts";
import type { Character } from "@/game/character.ts";

/**
 * Interruttore «narrativo» sulla riga di un PNG.
 *
 * Sta qui e non nel form di modifica perché è l'unico posto dove la distinzione
 * si vede, e perché `SheetForm` serve anche i PG e non ha motivo di conoscere il
 * `kind`. Stessa forma di `IspirazioneToggle` nella lista party: un interruttore
 * su una riga, sostenuto da un'azione.
 *
 * Lo stato è ottimistico — la riga cambia subito e l'azione insegue — perché la
 * differenza fra «narrativo» e i numeri è una scelta del DM, non un dato da
 * confermare: aspettare il server per vedere cambiare un'etichetta sarebbe
 * attesa per niente.
 */
export function Narrativo({ id, c }: { id: string; c: Character }) {
  const [attivo, setAttivo] = useState(c.narrative ?? false);
  const [, avvia] = useTransition();

  const cambia = () => {
    const prossimo = !attivo;
    setAttivo(prossimo);
    avvia(() => void impostaNarrativo(id, prossimo));
  };

  return (
    <button
      type="button"
      onClick={cambia}
      aria-pressed={attivo}
      title="Un PNG narrativo non ha ruolo in combattimento: in elenco mostra l'etichetta invece dei numeri."
      className={`label-caps min-h-11 shrink-0 rounded-md border px-2.5 transition-colors duration-150 ${
        attivo ? "border-accent text-accent" : "border-rule text-ink-faint hover:border-rule-strong"
      }`}
    >
      {/* I numeri di un PNG narrativo esistono comunque — se qualcuno prende a
          pugni l'oste, quelli sono — ma in elenco sono rumore. */}
      {attivo ? "narrativo" : `CA ${armorClass(c).value} · PF ${maxHp(c).value}`}
    </button>
  );
}

/**
 * Interruttore «rivelato»: da qui in poi il party lo vede in `/incontrati`.
 *
 * Non allarga i permessi — la riga del PNG resta invisibile ai giocatori. Cambia
 * solo cosa restituisce `png_rivelati()`, che di quel PNG fa uscire cinque
 * colonne: ritratto, nome, specie e le note pubbliche. PF e CA no.
 *
 * Stato ottimistico come `Narrativo`: è una decisione del DM, non un dato da
 * confermare.
 */
export function Rivelato({ id, attivo }: { id: string; attivo: boolean }) {
  const [acceso, setAcceso] = useState(attivo);
  const [, avvia] = useTransition();

  const cambia = () => {
    const prossimo = !acceso;
    setAcceso(prossimo);
    avvia(() => void impostaRivelato(id, prossimo));
  };

  return (
    <button
      type="button"
      onClick={cambia}
      aria-pressed={acceso}
      title={
        acceso
          ? "Il party lo vede in «Incontrati»: ritratto, nome, specie e note pubbliche. I numeri no."
          : "Il party non sa che esiste."
      }
      className={`label-caps min-h-11 shrink-0 rounded-md border px-2.5 transition-colors duration-150 ${
        acceso ? "border-accent text-accent" : "border-rule text-ink-faint hover:border-rule-strong"
      }`}
    >
      {acceso ? "● rivelato" : "○ nascosto"}
    </button>
  );
}
