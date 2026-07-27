import { notFound, redirect } from "next/navigation";
import { CreditiSrd } from "@/components/ui";
import { BarraPassi, passoValido } from "@/components/wizard";
import {
  PassoClasse,
  PassoOrigine,
  PassoPunteggi,
  PassoRiepilogo,
  PassoSpecie,
} from "@/components/wizard-passi";
import { currentMember, getCharacter } from "@/lib/data";

/**
 * La guida passo a passo. Il passo sta nell'URL (`?passo=2`) e non in stato
 * React: il tasto indietro del browser fa quello che uno si aspetta, e un
 * ricaricamento non perde niente perché ogni passo ha già salvato.
 *
 * Modifica un personaggio **vero**, non una bozza: `creaPersonaggio` crea la riga
 * e manda qui. Vale anche su una scheda esistente, che è ciò che rende la guida
 * utile a un gruppo già a livello 5 invece che solo al prossimo personaggio nuovo.
 */
export default async function CreaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ passo?: string }>;
}) {
  const [{ id }, { passo: passoRaw }] = await Promise.all([params, searchParams]);
  const [row, member] = await Promise.all([getCharacter(id), currentMember()]);
  if (!row) notFound();

  // Stessa regola di /modifica: chi non può scrivere non compila cinque schermate
  // per poi sbattere contro la RLS. Il controllo che conta resta il database.
  if (member?.role !== "dm" && row.owner_id !== member?.user_id) redirect(`/scheda/${id}`);

  const passo = passoValido(passoRaw);
  const c = row.data;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-16 sm:px-6">
      <BarraPassi passo={passo} id={id} />

      {passo === 1 ? <PassoSpecie id={id} c={c} /> : null}
      {passo === 2 ? <PassoClasse id={id} c={c} /> : null}
      {passo === 3 ? <PassoPunteggi id={id} c={c} /> : null}
      {passo === 4 ? <PassoOrigine id={id} c={c} /> : null}
      {passo === 5 ? <PassoRiepilogo id={id} c={c} /> : null}

      <CreditiSrd />
    </main>
  );
}
