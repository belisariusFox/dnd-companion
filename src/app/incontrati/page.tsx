import Link from "next/link";
import { NotePng } from "@/components/note-png";
import { Avatar } from "@/components/ui";
import { currentMember, listMembers, listNotePng, listPngRivelati } from "@/lib/data";

/**
 * I PNG che il party ha incontrato.
 *
 * Per tutti, DM compreso. I dati arrivano da `png_rivelati()`, una funzione
 * `security definer` che di ogni PNG rivelato fa uscire **cinque colonne**:
 * ritratto, nome, specie e le note che il DM ha reso pubbliche. Punti ferita,
 * classe armatura e attacchi non escono perché nella funzione non sono nominati.
 *
 * Nessun link alla scheda: quella è la riga vera, e resta invisibile ai
 * giocatori. Un link che porta a un rimbalzo è peggio di nessun link.
 */
export default async function IncontratiPage() {
  const [png, note, membri, io] = await Promise.all([
    listPngRivelati(),
    listNotePng(),
    listMembers(),
    currentMember(),
  ]);

  // author_id → nome. `png_notes.author_id` punta a auth.users e non a members,
  // quindi la join non la costruisce Supabase: cinque persone, si associa qui.
  const nomi = Object.fromEntries(
    membri.map((m) => [m.user_id, m.display_name || "senza nome"]),
  );

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-16 sm:px-6">
      <header className="mb-6 border-b-2 border-ink pb-4">
        <h1 className="text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">Incontri</h1>
        <p className="mt-1 max-w-[60ch] text-[0.9375rem] text-ink-muted">
          Chi avete conosciuto, con quello che il DM ha deciso di raccontarvi.
        </p>
      </header>

      {/* Vuota, questa pagina dice due cose diverse a seconda di chi guarda. Al
          party è una promessa: prima o poi si riempie. Al DM è una cosa da fare,
          e senza dirgliela resterebbe a fissare la stessa frase d'attesa di un
          giocatore — su una pagina che si riempie solo se agisce lui. */}
      {png.length === 0 ? (
        <p className="max-w-[60ch] border-t-2 border-rule-strong pt-4 font-prose text-[1.0625rem] leading-relaxed">
          {io?.role === "dm" ? (
            <>
              {/* Vale sia se PNG non ne esistono ancora, sia se ne esistono e
                  nessuno è rivelato: sono due passi, e il messaggio li nomina
                  entrambi invece di indovinare a che punto sei. */}
              Il party non ha ancora conosciuto nessuno. I personaggi da fargli incontrare li crei
              in{" "}
              <Link
                href="/png"
                className="font-semibold underline decoration-rule-strong underline-offset-2 hover:text-accent"
              >
                PNG
              </Link>
              , e ognuno compare qui quando lo segni «rivelato». Il party ne vede ritratto, nome,
              specie e le note che gli lasci — i numeri no.
            </>
          ) : (
            <>
              Non avete ancora incontrato nessuno, o almeno, nessuno che valga la pena ricordare.
              Man mano che conoscete qualcuno, comparirà qui.
            </>
          )}
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {png.map((p) => (
            <li key={p.id} className="flex gap-3 border-b border-rule pb-4">
              <Avatar name={p.name} portrait={p.portrait} />
              <div className="min-w-0 flex-1">
                <p className="text-[1.0625rem] font-semibold">{p.name}</p>
                {p.species ? <p className="label-caps mt-0.5">{p.species}</p> : null}
                {p.note_dm ? (
                  <p className="mt-2 max-w-[60ch] font-prose text-[1rem] leading-relaxed whitespace-pre-line">
                    {p.note_dm}
                  </p>
                ) : null}

                {io ? (
                  <NotePng
                    pngId={p.id}
                    note={note.filter((n) => n.png_id === p.id)}
                    nomi={nomi}
                    utente={io.user_id}
                    isDm={io.role === "dm"}
                  />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
