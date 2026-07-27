import Link from "next/link";
import { notFound } from "next/navigation";
import { ManualReader } from "@/components/manual-reader";
import { ImpostazioniManuale } from "@/components/manual-settings";
import { currentMember } from "@/lib/data";
import { parseToc } from "@/lib/manual-index";
import { getManual, manualUrl } from "@/lib/manuals";

export default async function ManualePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  /** `?p=248` apre già alla pagina: così un link condiviso porta al punto giusto. */
  searchParams: Promise<{ p?: string }>;
}) {
  const { id } = await params;
  const [manuale, member, src, { p }] = await Promise.all([
    getManual(id),
    currentMember(),
    manualUrl(id),
    searchParams,
  ]);
  if (!manuale) notFound();

  const entries = parseToc(manuale.toc);
  const richiesta = Number(p);
  const paginaIniziale = Number.isFinite(richiesta) && richiesta >= 1 ? Math.trunc(richiesta) : 1;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-6">
      <header className="mb-5 border-b-2 border-ink pb-4">
        <Link
          href="/manuali"
          data-print="hide"
          className="label-caps inline-block transition-colors duration-150 hover:text-accent"
        >
          ← Manuali
        </Link>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">
          {manuale.title}
        </h1>
      </header>

      {src ? (
        <ManualReader
          src={src}
          title={manuale.title}
          entries={entries}
          offset={manuale.page_offset}
          initialPage={paginaIniziale}
        />
      ) : (
        <p className="max-w-[60ch] border-t-2 border-rule-strong pt-4 font-prose text-[1.0625rem] leading-relaxed">
          Questo manuale non ha un PDF raggiungibile: il file non è più nel bucket, o il link è
          vuoto. Il DM sistema il link da «Indice e impostazioni»; un file caricato va rimosso e
          ricaricato.
        </p>
      )}

      {member?.role === "dm" ? (
        <div className="mt-10">
          {/* La chiave rimonta il pannello quando l'indice cambia: i campi sono
              `defaultValue`, e dopo un'estrazione mostrerebbero ancora il testo
              vecchio fino a un ricaricamento a mano. */}
          <ImpostazioniManuale
            key={`${manuale.toc.length}-${manuale.page_offset}`}
            id={manuale.id}
            titolo={manuale.title}
            scarto={manuale.page_offset}
            indice={manuale.toc}
            voci={entries.filter((v) => v.page !== null).length}
            link={manuale.kind === "link" ? (manuale.external_url ?? "") : null}
          />
        </div>
      ) : null}
    </main>
  );
}
