"use client";

import { useActionState } from "react";
import { accedi, type StatoAccesso } from "@/app/actions";

export default function LoginPage() {
  const [stato, azione, inCorso] = useActionState<StatoAccesso, FormData>(accedi, {});

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
      <p className="label-caps">D&amp;D 5.5e</p>
      <h1 className="mt-1 mb-6 text-[1.75rem] leading-tight font-bold">Entra al tavolo</h1>

      <form action={azione} className="flex flex-col gap-4 border-t-2 border-rule-strong pt-4">
        <Campo id="email" label="Email" type="email" autoComplete="username" />
        <Campo id="password" label="Password" type="password" autoComplete="current-password" />

        <button
          type="submit"
          disabled={inCorso}
          className="min-h-12 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
        >
          {inCorso ? "Entro…" : "Entra"}
        </button>

        {stato.errore ? (
          <p role="alert" className="text-[0.875rem] text-danger">
            {stato.errore}
          </p>
        ) : null}

        <p className="text-[0.8125rem] text-ink-muted">
          Gli account li crea il DM. Password dimenticata: chiedila a lui, la reimposta dalla dashboard.
        </p>
      </form>
    </main>
  );
}

function Campo({
  id,
  label,
  type,
  autoComplete,
}: {
  id: string;
  label: string;
  type: string;
  autoComplete: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="label-caps">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        autoComplete={autoComplete}
        required
        className="min-h-12 w-full rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1.0625rem] transition-colors duration-150 focus:border-accent focus:outline-none"
      />
    </div>
  );
}
