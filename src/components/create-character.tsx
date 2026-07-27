"use client";

import { useFormStatus } from "react-dom";
import { creaPersonaggio } from "@/app/actions";

/**
 * Creazione di un personaggio.
 *
 * Sta in un componente client per un motivo solo: **disabilitare durante
 * l'invio**. Era l'unico form dell'app senza questa guardia — gli altri tre
 * usano `useActionState` — e due tocchi sul bottone facevano partire
 * `creaPersonaggio` due volte, creando due righe identiche. Il doppione nasceva
 * alla creazione ma si notava tornando alla lista party dopo aver modificato,
 * quindi sembrava un problema della modifica.
 *
 * `useFormStatus` e non `useActionState` perché l'azione non torna: finisce con
 * un `redirect`, quindi non c'è uno stato da leggere, solo un "sta andando".
 */
export function CreaPersonaggio() {
  return (
    <form action={creaPersonaggio} className="mt-8 flex flex-wrap gap-2" data-print="hide">
      <Campi />
    </form>
  );
}

/**
 * Separato dal `<form>` perché `useFormStatus` legge lo stato del form
 * **genitore**: chiamato dentro il componente che rende il form, tornerebbe
 * sempre `pending: false`.
 */
function Campi() {
  const { pending } = useFormStatus();

  return (
    <>
      <input
        name="name"
        placeholder="Nome del personaggio"
        aria-label="Nome del nuovo personaggio"
        disabled={pending}
        className="min-h-12 min-w-0 flex-1 rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] focus:border-accent focus:outline-none disabled:opacity-50"
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
      >
        {pending ? "Creo…" : "Nuovo personaggio"}
      </button>
    </>
  );
}
