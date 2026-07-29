"use client";

import { useActionState } from "react";
import { creaCampagna, entraInCampagna, esci, type StatoCampagna } from "@/app/actions";
import { inputClass } from "@/components/ui";
import { LUNGHEZZA_CODICE } from "@/lib/campagna";

/**
 * Chi ha un account ma non è ancora a un tavolo.
 *
 * Due strade e nessun modo di sbagliarsi: chi apre una campagna ne è il DM, chi
 * entra con un codice è un giocatore. Non c'è una scelta del ruolo, perché non
 * è una preferenza — è quello che stai facendo.
 *
 * C'è anche «Esci», e serve: senza, chi entra con l'account sbagliato resta
 * fermo qui senza un modo per tornare indietro.
 */
export function SenzaCampagna({ nome }: { nome: string }) {
  const [statoCrea, azioneCrea, creando] = useActionState<StatoCampagna, FormData>(creaCampagna, {});
  const [statoEntra, azioneEntra, entrando] = useActionState<StatoCampagna, FormData>(
    entraInCampagna,
    {},
  );

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <p className="label-caps">Ciao {nome}</p>
      <h1 className="mt-1 mb-6 text-[1.75rem] leading-tight font-bold">Scegli il tavolo</h1>

      <form action={azioneCrea} className="flex flex-col gap-3 border-t-2 border-rule-strong pt-4">
        <label htmlFor="nome" className="label-caps">
          Apri una campagna tua
        </label>
        <input
          id="nome"
          name="nome"
          required
          maxLength={60}
          placeholder="La maledizione di Strahd"
          className={inputClass}
        />
        <button
          type="submit"
          disabled={creando}
          className="min-h-12 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
        >
          {creando ? "Apro…" : "Crea, e sarai il DM"}
        </button>
        {statoCrea.errore ? (
          <p role="alert" className="text-[0.875rem] text-danger">
            {statoCrea.errore}
          </p>
        ) : null}
      </form>

      <form action={azioneEntra} className="mt-10 flex flex-col gap-3 border-t border-rule pt-4">
        <label htmlFor="codice" className="label-caps">
          Oppure entra con un codice
        </label>
        <input
          id="codice"
          name="codice"
          required
          autoCapitalize="characters"
          autoComplete="off"
          // Più largo dei sei caratteri di proposito: un codice incollato da una
          // chat porta con sé spazi e trattini, e li toglie normalizzaCodice.
          maxLength={LUNGHEZZA_CODICE * 3}
          placeholder="ABC234"
          className={`${inputClass} uppercase tracking-[0.2em]`}
        />
        <button
          type="submit"
          disabled={entrando}
          className="min-h-12 rounded-md border border-rule-strong px-4 text-[0.9375rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-50"
        >
          {entrando ? "Entro…" : "Entra come giocatore"}
        </button>
        {statoEntra.errore ? (
          <p role="alert" className="text-[0.875rem] text-danger">
            {statoEntra.errore}
          </p>
        ) : null}
        <p className="text-[0.8125rem] text-ink-muted">
          Il codice te lo dà il DM del tavolo: sei caratteri, dalla sua pagina Party.
        </p>
      </form>

      <form action={esci} className="mt-10">
        <button
          type="submit"
          className="min-h-11 text-[0.875rem] font-semibold text-ink-muted transition-colors duration-150 hover:text-accent"
        >
          Esci
        </button>
      </form>
    </main>
  );
}
