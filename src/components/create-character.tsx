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
  membri,
}: {
  action: (formData: FormData) => void | Promise<void>;
  etichetta?: string;
  segnaposto?: string;
  /**
   * Chi c'è al tavolo, per il select «a chi la affidi». Passato solo al DM e
   * solo per i PG: un giocatore crea schede sue e basta, e un PNG è del DM per
   * definizione. Assente = nessun select, cioè il comportamento di prima.
   */
  membri?: { user_id: string; display_name: string }[];
}) {
  return (
    <form action={action} className="mt-8 flex flex-wrap gap-2" data-print="hide">
      <Campi etichetta={etichetta} segnaposto={segnaposto} membri={membri} />
    </form>
  );
}

/**
 * Separato dal `<form>` perché `useFormStatus` legge lo stato del form
 * **genitore**: chiamato dentro il componente che rende il form, tornerebbe
 * sempre `pending: false`.
 */
function Campi({
  etichetta,
  segnaposto,
  membri,
}: {
  etichetta: string;
  segnaposto: string;
  membri?: { user_id: string; display_name: string }[];
}) {
  const { pending } = useFormStatus();

  return (
    <>
      <input
        name="name"
        placeholder={segnaposto}
        aria-label={segnaposto}
        disabled={pending}
        // `min-w-40` e non `min-w-0`: col select del DM accanto, su un telefono
        // i tre controlli non ci stanno in riga e `flex-1` schiacciava il campo
        // del nome a una trentina di pixel invece di mandarlo a capo. È la stessa
        // soglia dei form dello scontro.
        className="min-h-12 min-w-40 flex-1 rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] focus:border-accent focus:outline-none disabled:opacity-50"
      />

      {/* Senza scelta la scheda resta al DM, che è quello che succedeva sempre
          prima — e allora il giocatore non poteva scriversela. L'opzione vuota
          resta perché una scheda del gruppo senza un giocatore preciso capita
          (un PG di riserva, uno che arriva la settimana dopo). */}
      {membri && membri.length > 0 ? (
        <select
          name="owner"
          aria-label="A chi la affidi"
          disabled={pending}
          defaultValue=""
          className="min-h-12 rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] focus:border-accent focus:outline-none disabled:opacity-50"
        >
          <option value="">La tengo io</option>
          {membri.map((m) => (
            <option key={m.user_id} value={m.user_id}>
              {m.display_name || "senza nome"}
            </option>
          ))}
        </select>
      ) : null}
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
