import Link from "next/link";
import { notFound } from "next/navigation";
import { CharacterSheet } from "@/components/character-sheet";
import { Realtime } from "@/components/realtime";
import { turnStatus } from "@/game/encounter.ts";
import { activeEncounter, currentMember, getCharacter } from "@/lib/data";

export default async function SchedaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row, member, scontro] = await Promise.all([
    getCharacter(id),
    currentMember(),
    activeEncounter(),
  ]);
  if (!row) notFound();

  // Stessa regola della RLS: proprietario o DM. Qui serve solo a non mostrare
  // un bottone che porterebbe a un salvataggio rifiutato dal database.
  const canEdit = member?.role === "dm" || row.owner_id === member?.user_id;

  return (
    // Spazio in fondo per la barra fissa del telefono: senza, l'ultima riga
    // della scheda finisce sotto i pulsanti dei punti ferita.
    <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-32 sm:px-6 lg:pb-16">
      {/* Le schede cambiano dal tavolo, e il turno cambia sul laptop del DM.
          Un componente solo per entrambe: due `<Realtime>` avrebbero due timer,
          e un evento per tabella tornerebbe a fare due refresh invece di uno. */}
      <Realtime tabelle="characters,encounters" />

      <Link
        href="/"
        data-print="hide"
        className="label-caps mb-4 inline-block transition-colors duration-150 hover:text-accent"
      >
        ← Party
      </Link>

      {/* La chiave rimonta il contatore PF quando arriva una modifica da un altro dispositivo. */}
      <CharacterSheet
        key={row.updated_at}
        id={row.id}
        c={row.data}
        canEdit={canEdit}
        turno={turnStatus(scontro, row.id)}
      />
    </main>
  );
}
