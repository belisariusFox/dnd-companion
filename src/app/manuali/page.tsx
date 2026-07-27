import Link from "next/link";
import { AggiungiManuale } from "@/components/manual-add";
import { RinominaManuale } from "@/components/manual-settings";
import { WikiSearch } from "@/components/wiki-search";
import { currentMember } from "@/lib/data";
import { parseToc } from "@/lib/manual-index";
import { listManuals } from "@/lib/manuals";

export default async function ManualiPage({
  searchParams,
}: {
  searchParams: Promise<{ cerca?: string }>;
}) {
  // `?cerca=` arriva dai chip "cerca" della scheda: il privilegio non ha una
  // pagina propria sul wiki, quindi si atterra qui col termine già scritto.
  const [member, manuali, { cerca }] = await Promise.all([
    currentMember(),
    listManuals(),
    searchParams,
  ]);
  const isDm = member?.role === "dm";

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pt-6 pb-16 sm:px-6">
      <header className="mb-6 border-b-2 border-ink pb-4">
        <Link
          href="/"
          data-print="hide"
          className="label-caps inline-block transition-colors duration-150 hover:text-accent"
        >
          ← Party
        </Link>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">Manuali</h1>
        <p className="mt-1 text-[0.9375rem] text-ink-muted">
          PDF consultabili al tavolo, con l&apos;indice che salta alla pagina.
        </p>
      </header>

      {/* Consultazione esterna: quello che non sta nei PDF sullo scaffale. */}
      <section className="mb-8 border-t-2 border-rule-strong pt-3">
        <h2 className="label-caps mb-3 text-ink">Wiki D&amp;D 2024</h2>
        <WikiSearch iniziale={cerca ?? ""} />
      </section>

      {manuali.length === 0 ? (
        <div className="border-t-2 border-rule-strong pt-4">
          <p className="max-w-[60ch] font-prose text-[1.0625rem] leading-relaxed">
            Scaffale vuoto.{" "}
            {isDm
              ? "Carica un PDF qui sotto, poi incollaci dentro l'indice: da lì in poi si cerca e si apre alla pagina giusta."
              : "Li carica il DM."}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col">
          {manuali.map((m) => {
            const voci = parseToc(m.toc).filter((v) => v.page !== null).length;

            return (
              <li key={m.id} className="border-b border-rule">
                <Link
                  href={`/manuali/${m.id}`}
                  className="flex min-h-16 items-center justify-between gap-4 py-3 transition-colors duration-150 hover:bg-paper-sunken"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[1.0625rem] font-semibold">{m.title}</p>
                    <p className="truncate text-[0.8125rem] text-ink-muted">
                      {m.kind === "link" ? "link esterno" : "caricato"}
                      {voci > 0 ? ` · ${voci} voci d'indice` : " · senza indice"}
                    </p>
                  </div>
                  <span className="label-caps shrink-0">apri</span>
                </Link>

                {/* Il nome si corregge dove si legge, senza aprire il manuale e
                    scorrere il PDF fino alle impostazioni. */}
                {isDm ? <RinominaManuale id={m.id} titolo={m.title} /> : null}
              </li>
            );
          })}
        </ul>
      )}

      {isDm ? (
        <details className="mt-8 border-t-2 border-rule-strong pt-3" data-print="hide">
          <summary className="label-caps cursor-pointer list-none text-ink [&::-webkit-details-marker]:hidden">
            Aggiungi un manuale ▸
          </summary>
          <div className="mt-4">
            <AggiungiManuale />
          </div>
        </details>
      ) : null}
    </main>
  );
}
