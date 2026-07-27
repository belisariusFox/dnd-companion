import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { EliminaPersonaggio } from "@/components/character-delete";
import { SheetForm } from "@/components/sheet-form";
import { currentMember, getCharacter } from "@/lib/data";

export default async function ModificaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row, member] = await Promise.all([getCharacter(id), currentMember()]);
  if (!row) notFound();

  // Chi non può scrivere non compila un form per poi sbattere contro la RLS.
  // Il controllo che conta resta quello del database.
  if (member?.role !== "dm" && row.owner_id !== member?.user_id) redirect(`/scheda/${id}`);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pt-6 sm:px-6">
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

      <SheetForm id={row.id} c={row.data} />

      {/* Solo al DM: la RLS lascerebbe cancellare anche al proprietario, ma una
          scheda cancellata da un giocatore distratto è persa per tutto il tavolo. */}
      {member?.role === "dm" ? (
        <EliminaPersonaggio id={row.id} nome={row.data.name || row.name} />
      ) : null}
    </main>
  );
}
