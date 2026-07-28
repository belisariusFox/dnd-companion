"use client";

import { useFormStatus } from "react-dom";

/**
 * Creazione di un personaggio o di un PNG.
 *
 * Sta in un componente client per un motivo solo: **disabilitare durante
 * l'invio**. Era l'unico form dell'app senza questa guardia — gli altri tre
 * usano `useActionState` — e due tocchi sul bottone facevano partire l'azione
 * due volte, creando due righe identiche. Il doppione nasceva alla creazione ma
 * si notava tornando alla lista dopo aver modificato, quindi sembrava un
 * problema della modifica.
 *
 * Prende l'azione come prop invece di essere copiato per i PNG: una seconda
 * copia vorrebbe dire ricopiare anche quel bug, ed è così che tornano.
 *
 * `useFormStatus` e non `useActionState` perché l'azione non torna: finisce con
 * un `redirect`, quindi non c'è uno stato da leggere, solo un "sta andando".
 */
export function CreaPersonaggio({
  action,
  etichetta = "Nuovo personaggio",
  segnaposto = "Nome del personaggio",
}: {
  action: (formData: FormData) => void | Promise<void>;
  etichetta?: string;
  segnaposto?: string;
}) {
  return (
    <form action={action} className="mt-8 flex flex-wrap gap-2" data-print="hide">
      <Campi etichetta={etichetta} segnaposto={segnaposto} />
    </form>
  );
}

/**
 * Separato dal `<form>` perché `useFormStatus` legge lo stato del form
 * **genitore**: chiamato dentro il componente che rende il form, tornerebbe
 * sempre `pending: false`.
 */
function Campi({ etichetta, segnaposto }: { etichetta: string; segnaposto: string }) {
  const { pending } = useFormStatus();

  return (
    <>
      <input
        name="name"
        placeholder={segnaposto}
        aria-label={segnaposto}
        disabled={pending}
        className="min-h-12 min-w-0 flex-1 rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] focus:border-accent focus:outline-none disabled:opacity-50"
      />
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
      >
        {pending ? "Creo…" : etichetta}
      </button>
    </>
  );
}
