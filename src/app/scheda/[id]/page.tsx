import Link from "next/link";
import { notFound } from "next/navigation";
import { CharacterSheet } from "@/components/character-sheet";
import { Realtime } from "@/components/realtime";
import { currentMember, getCharacter } from "@/lib/data";

export default async function SchedaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row, member] = await Promise.all([getCharacter(id), currentMember()]);
  if (!row) notFound();

  // Stessa regola della RLS: proprietario o DM. Qui serve solo a non mostrare
  // un bottone che porterebbe a un salvataggio rifiutato dal database.
  const canEdit = member?.role === "dm" || row.owner_id === member?.user_id;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-6">
      <Realtime />

      <Link
        href="/"
        data-print="hide"
        className="label-caps mb-4 inline-block transition-colors duration-150 hover:text-accent"
      >
        ← Party
      </Link>

      {/* La chiave rimonta il contatore PF quando arriva una modifica da un altro dispositivo. */}
      <CharacterSheet key={row.updated_at} id={row.id} c={row.data} canEdit={canEdit} />
    </main>
  );
}
