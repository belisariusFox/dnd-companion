import Link from "next/link";

/**
 * Il telaio del wizard di creazione: intestazione e avanzamento.
 *
 * Separato dai passi (`wizard-passi.tsx`) perché la Tappa B — le scelte guidate
 * dall'SRD, «scegli 2 abilità fra queste 6» — riapre i passi e non questo.
 *
 * Senza `"use client"`: è solo testo e link, e il passo sta nell'URL.
 */

export const PASSI = [
  { n: 1, titolo: "Specie", cosa: "chi sei" },
  { n: 2, titolo: "Classe", cosa: "cosa sai fare" },
  { n: 3, titolo: "Punteggi", cosa: "quanto sei bravo" },
  { n: 4, titolo: "Origine", cosa: "da dove vieni" },
  { n: 5, titolo: "Riepilogo", cosa: "come sei venuto" },
] as const;

export const ULTIMO = PASSI.length;

/** Il passo dall'URL, riportato nell'intervallo: `?passo=99` non deve rompere niente. */
export function passoValido(raw: string | undefined): number {
  const n = Number(raw);
  if (!Number.isInteger(n)) return 1;
  return Math.min(ULTIMO, Math.max(1, n));
}

export function BarraPassi({ passo, id }: { passo: number; id: string }) {
  const corrente = PASSI[passo - 1];

  return (
    <header className="mb-6 border-b-2 border-ink pb-4">
      <Link
        href={`/scheda/${id}`}
        className="label-caps transition-colors duration-150 hover:text-accent"
      >
        ← esci dalla guida
      </Link>

      <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">
        {corrente?.titolo}
      </h1>
      <p className="mt-1 text-[0.9375rem] text-ink-muted">
        Passo {passo} di {ULTIMO} — {corrente?.cosa}.
      </p>

      {/* I passi già fatti sono link: si torna indietro senza perdere niente,
          perché ogni passo ha già salvato. Quelli davanti no, altrimenti si
          salterebbe la classe e il passo dei punteggi non saprebbe che dire. */}
      <ol className="mt-3 flex flex-wrap gap-x-1 gap-y-1">
        {PASSI.map((p) => {
          const stato =
            p.n === passo ? "bg-accent text-on-accent" : p.n < passo ? "text-ink" : "text-ink-faint";
          const etichetta = (
            <span className={`label-caps rounded-md px-2 py-1 ${stato}`}>
              {p.n}. {p.titolo}
            </span>
          );

          return (
            <li key={p.n}>
              {p.n < passo ? (
                <Link href={`/scheda/${id}/crea?passo=${p.n}`} className="hover:text-accent">
                  {etichetta}
                </Link>
              ) : (
                etichetta
              )}
            </li>
          );
        })}
      </ol>
    </header>
  );
}
