import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { EliminaPersonaggio } from "@/components/character-delete";
import { ProprietarioScheda } from "@/components/character-owner";
import { SheetForm } from "@/components/sheet-form";
import { currentMember, getCharacter, listMembers } from "@/lib/data";

export default async function ModificaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row, member, membri] = await Promise.all([getCharacter(id), currentMember(), listMembers()]);
  if (!row) notFound();

  // Chi non può scrivere non compila un form per poi sbattere contro la RLS.
  // Il controllo che conta resta quello del database.
  if (member?.role !== "dm" && row.owner_id !== member?.user_id) redirect(`/scheda/${id}`);

  return (
    // `pb-28` qui e non dentro il form: la barra di salvataggio è fissa in fondo e
    // copre tutta la pagina, quindi lo spazio lo deve riservare la pagina. Prima
    // stava nel form, e il blocco di eliminazione — che viene dopo — finiva sotto
    // la barra, col campo di conferma inaccessibile.
    <main className="mx-auto w-full max-w-4xl px-4 pt-6 pb-28 sm:px-6">
      <header className="mb-6 border-b-2 border-ink pb-4">
        <Link href={`/scheda/${id}`} className="label-caps transition-colors duration-150 hover:text-accent">
          ← {row.data.name}
        </Link>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">Modifica scheda</h1>
        <p className="mt-1 text-[0.9375rem] text-ink-muted">
          I valori derivati (CA, PF massimi, competenza, CD incantesimi) si calcolano da soli: qui si
          inseriscono solo i dati di partenza.
        </p>
      </header>

      <SheetForm id={row.id} c={row.data} kind={row.kind} />

      {/* Solo al DM, e solo per i PG: un PNG è suo per definizione, e a un
          giocatore la RLS rifiuterebbe comunque il cambio — un controllo che
          porta a un rifiuto è un controllo che non va mostrato. */}
      {member?.role === "dm" && row.kind === "pg" ? (
        <ProprietarioScheda id={row.id} attuale={row.owner_id} membri={membri} />
      ) : null}

      {/* Chi può modificare può anche cancellare: il proprietario il proprio PG, il
          DM tutti. È la stessa regola della RLS, che già lo permetteva — prima era
          solo la UI a nasconderlo al giocatore.
          Il rischio della scheda persa per distrazione lo tiene la conferma, non
          il ruolo: va scritto il nome esatto, e lo ricontrolla anche il server. */}
      <EliminaPersonaggio id={row.id} nome={row.data.name || row.name} />
    </main>
  );
}
