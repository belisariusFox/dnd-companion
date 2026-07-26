import Link from "next/link";
import { notFound } from "next/navigation";
import { CharacterSheet } from "@/components/character-sheet";
import { Realtime } from "@/components/realtime";
import { getCharacter } from "@/lib/data";

export default async function SchedaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await getCharacter(id);
  if (!row) notFound();

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-6">
      {/* La chiave rimonta il contatore PF quando arriva una modifica da un altro dispositivo. */}
      <Realtime />

      <Link
        href="/"
        data-print="hide"
        className="label-caps mb-4 inline-block transition-colors duration-150 hover:text-accent"
      >
        ← Party
      </Link>

      <CharacterSheet key={row.updated_at} id={row.id} c={row.data} />
    </main>
  );
}
