"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { esci } from "@/app/actions";

/**
 * Navigazione dell'app: barra fissa in alto, con le sezioni in chiaro da 1024px
 * in su e il menù a tre trattini sotto quella soglia.
 *
 * Il pannello è un `<dialog>` nativo: Esc, il fondo inerte, la trappola del
 * focus e il ritorno del focus al bottone li fa il browser. Rifarli a mano
 * sarebbe più codice e peggio.
 *
 * La marca a sinistra porta al Party da qualsiasi pagina: il ritorno più
 * frequente resta a un tocco, senza passare dal menù.
 */

const VOCI = [
  { href: "/", label: "Party", esatto: true },
  { href: "/combattimento", label: "Combattimento" },
  { href: "/incontrati", label: "Incontri" },
  { href: "/diario", label: "Diario" },
  { href: "/manuali", label: "Manuali" },
  // La pagina rimanda comunque i giocatori al party, ma un link che porta a un
  // rimbalzo è un link che non va mostrato.
  { href: "/png", label: "PNG", soloDm: true },
] satisfies { href: string; label: string; esatto?: boolean; soloDm?: boolean }[];

type Voce = (typeof VOCI)[number];

export function Nav({ alTavolo, isDm }: { alTavolo: boolean; isDm: boolean }) {
  const percorso = usePathname() ?? "/";
  const pannello = useRef<HTMLDialogElement>(null);
  const [aperto, setAperto] = useState(false);

  useEffect(() => {
    const d = pannello.current;
    if (!d) return;
    if (aperto && !d.open) d.showModal();
    if (!aperto && d.open) d.close();
  }, [aperto]);

  // Chi non è a un tavolo non ha dove andare: né chi deve ancora entrare in una
  // campagna, né chi è sulla pagina d'accesso. Le altre pagine gli sarebbero
  // comunque vuote per RLS, e un menù pieno di vicoli ciechi è peggio di niente.
  if (!alTavolo) return null;

  const voci = VOCI.filter((v) => !("soloDm" in v && v.soloDm) || isDm);
  const attiva = (v: Voce) =>
    "esatto" in v && v.esatto ? percorso === v.href : percorso.startsWith(v.href);

  return (
    <header
      data-print="hide"
      className="sticky top-0 z-30 border-b border-rule bg-paper pt-[env(safe-area-inset-top)]"
    >
      <div className="mx-auto flex min-h-14 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="label-caps text-ink transition-colors duration-150 hover:text-accent"
        >
          D&amp;D 5.5e
        </Link>

        {/* In chiaro solo dove ci stanno per davvero: sei bersagli da 44px più la
            marca non entrano nella barra di un tablet in verticale. */}
        <nav aria-label="Sezioni" className="hidden items-center gap-1 lg:flex">
          {voci.map((v) => (
            <Link
              key={v.href}
              href={v.href}
              aria-current={attiva(v) ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-md px-3 text-[0.9375rem] transition-colors duration-150 hover:text-accent ${
                attiva(v) ? "font-bold text-accent" : "font-semibold"
              }`}
            >
              {v.label}
            </Link>
          ))}
          <form action={esci}>
            <button
              type="submit"
              className="min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
            >
              Esci
            </button>
          </form>
        </nav>

        <button
          type="button"
          onClick={() => setAperto(true)}
          aria-label="Apri il menù"
          aria-expanded={aperto}
          aria-controls="menu"
          className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-md transition-colors duration-150 hover:text-accent active:bg-accent-weak lg:hidden"
        >
          <Trattini />
        </button>
      </div>

      <dialog
        id="menu"
        ref={pannello}
        aria-label="Menù"
        onClose={() => setAperto(false)}
        // Il clic sul fondo scuro (non sul pannello) chiude, come ci si aspetta.
        onClick={(e) => {
          if (e.target === pannello.current) setAperto(false);
        }}
        className="fixed inset-y-0 right-0 left-auto m-0 h-full max-h-none w-[min(20rem,86vw)] max-w-none translate-x-full border-l border-rule bg-paper p-0 text-ink opacity-0 transition-[transform,opacity,display,overlay] duration-200 ease-[var(--ease-out-quint)] [transition-behavior:allow-discrete] backdrop:bg-[color-mix(in_oklch,var(--color-ink)_40%,transparent)] open:translate-x-0 open:opacity-100 starting:open:translate-x-full starting:open:opacity-0"
      >
        <div className="flex h-full flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <div className="flex min-h-14 items-center justify-between border-b border-rule pr-2 pl-4">
            <span className="label-caps">Menù</span>
            <button
              type="button"
              onClick={() => setAperto(false)}
              aria-label="Chiudi il menù"
              className="flex size-11 items-center justify-center rounded-md text-[1.25rem] transition-colors duration-150 hover:text-accent active:bg-accent-weak"
            >
              ✕
            </button>
          </div>

          {/* Etichetta diversa da quella della barra: due punti di riferimento con lo stesso nome confondono chi naviga a voce. */}
          <nav aria-label="Sezioni del menù" className="flex flex-col p-2">
            {voci.map((v) => (
              <Link
                key={v.href}
                href={v.href}
                // Si va e il menù si chiude, come in qualsiasi app.
                onClick={() => setAperto(false)}
                aria-current={attiva(v) ? "page" : undefined}
                className={`flex min-h-14 items-center rounded-md border-l-2 px-3 text-[1.0625rem] ${
                  attiva(v)
                    ? "border-l-accent bg-accent-weak font-bold"
                    : "border-l-transparent font-semibold"
                }`}
              >
                {v.label}
              </Link>
            ))}
          </nav>

          <form action={esci} className="mt-auto border-t border-rule p-4">
            <button
              type="submit"
              className="min-h-12 w-full rounded-md border border-rule-strong text-[0.9375rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
            >
              Esci
            </button>
          </form>
        </div>
      </dialog>
    </header>
  );
}

/** I tre trattini, disegnati con la stessa mano delle righe del modulo. */
function Trattini() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" fill="none">
      {[6, 11, 16].map((y) => (
        <line
          key={y}
          x1="3"
          y1={y}
          x2="19"
          y2={y}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
