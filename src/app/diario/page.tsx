import { AggiungiMappa, ControlliMappa } from "@/components/mappe";
import { AggiungiQuest, ControlliQuest } from "@/components/quest";
import { Realtime } from "@/components/realtime";
import { Section } from "@/components/ui";
import { currentMember } from "@/lib/data";
import { listMappe, listNoteQuest, listQuest, type Quest } from "@/lib/diario";
import { urlMappa } from "@/lib/mappe";
import { ETICHETTA_QUEST, raggruppa, riepilogo } from "@/lib/quest";

/**
 * Il diario della campagna: le mappe appese e le quest.
 *
 * Una pagina sola per due cose, e non due voci di menù, perché è una domanda
 * sola: dove siamo e cosa dobbiamo fare. Al tavolo si apre mentre qualcun altro
 * sta parlando, e due tap per rispondere a mezza domanda sono un tap di troppo.
 *
 * Cosa si vede lo decide la RLS, non questa pagina: una mappa non appesa esce
 * solo per il DM, le quest le legge tutto il tavolo. Qui si decide solo cosa si
 * **tocca**, e lo tocca il DM.
 */
export default async function DiarioPage() {
  // `listNoteQuest` per un giocatore torna vuota, e non perché la pagina lo
  // chieda: la politica `quest_notes_dm` non gli lascia leggere nemmeno una riga.
  const [io, mappe, quest, retroscena] = await Promise.all([
    currentMember(),
    listMappe(),
    listQuest(),
    listNoteQuest(),
  ]);
  const isDm = io?.role === "dm";
  // Le aperte si disegnano aperte, le chiuse dentro un `<details>`: sono due
  // cose diverse, quindi si prendono per nome e non per posizione — `raggruppa`
  // decide l'ordine, questa pagina non deve saperlo a memoria.
  const gruppi = raggruppa(quest);
  const aperte = gruppi.find((g) => g.stato === "aperta")?.voci ?? [];
  const chiuse = gruppi.filter((g) => g.stato !== "aperta");

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pt-6 pb-16 sm:px-6">
      {/* Il DM segna una quest fatta sul laptop, i telefoni del tavolo lo vedono
          senza che nessuno ricarichi. Le mappe cambiano di rado, ma stanno nello
          stesso canale: un timer condiviso invece di due. */}
      <Realtime tabelle="quests,maps" />

      <header className="mb-6 border-b-2 border-ink pb-4">
        <p className="label-caps">Mappe e quest</p>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">Diario</h1>
        <p className="mt-1 max-w-[60ch] text-[0.9375rem] text-ink-muted">
          Dove siete stati e cosa vi resta da fare.
        </p>
      </header>

      <Section title="Mappe" className="mb-10">
        {mappe.length === 0 ? (
          <p className="max-w-[60ch] font-prose text-[1.0625rem] leading-relaxed">
            {isDm
              ? "Nessuna mappa appesa. Caricane una qui sotto: la vede tutto il tavolo, e chi la apre può ingrandirla col pollice."
              : "Il DM non ha ancora appeso nessuna mappa."}
          </p>
        ) : (
          <ul className="flex flex-col gap-8">
            {mappe.map((m) => (
              <li key={m.id}>
                <figure className="flex flex-col gap-2">
                  {/* Il link apre l'immagine da sola: lo zoom con due dita, il
                      salvataggio e la rotazione li sa già fare il visualizzatore
                      del telefono, come per i PDF dei manuali. Un visore scritto
                      qui dentro farebbe peggio la stessa cosa. */}
                  <a
                    href={urlMappa(m.storage_path)}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="block rounded-md border border-rule bg-paper-sunken transition-colors duration-150 hover:border-accent"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={urlMappa(m.storage_path)}
                      // Vuoto di proposito: il nome della mappa è nella didascalia
                      // qui sotto, e ripeterlo allo screen reader è rumore — la
                      // stessa scelta di `Avatar`.
                      alt=""
                      // Le misure sono in `maps` per questa riga: con `h-auto` il
                      // browser conosce il rapporto e tiene lo spazio prima che
                      // l'immagine arrivi, così il diario non salta mentre si legge.
                      width={m.width || undefined}
                      height={m.height || undefined}
                      loading="lazy"
                      className="h-auto max-h-[70vh] w-full rounded-md object-contain"
                    />
                  </a>

                  <figcaption className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-[1.0625rem] font-semibold">{m.title}</span>
                    {/* Lo stato «non appesa» è scritto, non affidato a un colore
                        più spento: la vede solo il DM ed è una cosa da sapere. */}
                    {!m.visible ? <span className="label-caps text-accent">solo tu la vedi</span> : null}
                    <a
                      href={urlMappa(m.storage_path)}
                      target="_blank"
                      rel="noreferrer noopener"
                      data-print="hide"
                      className="label-caps ml-auto transition-colors duration-150 hover:text-accent"
                    >
                      apri intera
                    </a>
                  </figcaption>
                </figure>

                {isDm ? <ControlliMappa id={m.id} titolo={m.title} visibile={m.visible} /> : null}
              </li>
            ))}
          </ul>
        )}

        {isDm ? (
          <details className="mt-8 border-t border-rule pt-3" data-print="hide">
            <summary className="label-caps cursor-pointer list-none text-ink [&::-webkit-details-marker]:hidden">
              Appendi una mappa ▸
            </summary>
            <div className="mt-4">
              <AggiungiMappa />
            </div>
          </details>
        ) : null}
      </Section>

      <Section title="Quest" aside={riepilogo(quest)}>
        {quest.length === 0 ? (
          <p className="max-w-[60ch] font-prose text-[1.0625rem] leading-relaxed">
            {isDm
              ? "Nessuna quest. Scrivine una qui sotto: nasce aperta, e da lì la segni fatta o fallita con un tocco."
              : "Il DM non ha ancora scritto nessuna quest. Compariranno qui, con quelle che avete chiuso."}
          </p>
        ) : (
          <>
            <h3 className="label-caps mb-2 text-ink">Aperte</h3>
            {aperte.length === 0 ? (
              <p className="mb-6 font-prose text-[1.0625rem] leading-relaxed">
                Niente in sospeso. Per ora.
              </p>
            ) : (
              <ul className="mb-8 flex flex-col">
                {aperte.map((q) => (
                  <li key={q.id} className="avoid-break border-b border-rule py-3 last:border-b-0">
                    <VoceQuest q={q} isDm={isDm} retroscena={retroscena[q.id] ?? ""} />
                  </li>
                ))}
              </ul>
            )}

            {/* Chiuse, cioè storia: si aprono quando servono e non occupano lo
                schermo mentre si gioca. Il numero sta nel riassunto, così si sa
                che c'è qualcosa dentro senza doverlo aprire. */}
            {chiuse.map(({ stato, voci }) =>
              voci.length === 0 ? null : (
                <details key={stato} className="border-t border-rule pt-2">
                  <summary className="label-caps min-h-11 cursor-pointer list-none py-2 text-ink [&::-webkit-details-marker]:hidden">
                    {ETICHETTA_QUEST[stato].molte} · {voci.length} ▸
                  </summary>
                  <ul className="flex flex-col pb-2">
                    {voci.map((q) => (
                      <li
                        key={q.id}
                        className="avoid-break border-b border-rule py-3 last:border-b-0"
                      >
                        <VoceQuest
                          q={q}
                          isDm={isDm}
                          retroscena={retroscena[q.id] ?? ""}
                          chiusaIl={q.status_at}
                        />
                      </li>
                    ))}
                  </ul>
                </details>
              ),
            )}
          </>
        )}

        {isDm ? (
          <details className="mt-8 border-t border-rule pt-3" data-print="hide">
            <summary className="label-caps cursor-pointer list-none text-ink [&::-webkit-details-marker]:hidden">
              Aggiungi una quest ▸
            </summary>
            <div className="mt-4">
              <AggiungiQuest />
            </div>
          </details>
        ) : null}
      </Section>
    </main>
  );
}

/** Una quest come la legge il tavolo, più i controlli se chi guarda è il DM. */
function VoceQuest({
  q,
  isDm,
  retroscena,
  chiusaIl,
}: {
  q: Quest;
  isDm: boolean;
  /** Il retroscena del DM, vuoto per chiunque altro: lo decide la RLS. */
  retroscena: string;
  /** Solo per le chiuse: quando è successo. Per un'aperta non vorrebbe dire niente. */
  chiusaIl?: string;
}) {
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-2 text-[1.0625rem] font-semibold">
        {q.title}
        {/* Solo il DM può vedere una quest non visibile — la RLS non la fa
            uscire — ma deve *sapere* che il party non la vede, e a parole: una
            riga più spenta non dice niente a nessuno. */}
        {!q.visible ? <span className="label-caps text-accent">solo tu la vedi</span> : null}
      </p>

      {chiusaIl ? (
        <p className="label-caps mt-0.5">
          {ETICHETTA_QUEST[q.status].una} il{" "}
          {new Date(chiusaIl).toLocaleDateString("it-IT", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </p>
      ) : null}

      {q.body ? (
        <p className="mt-2 max-w-[60ch] font-prose text-[1rem] leading-relaxed whitespace-pre-line">
          {q.body}
        </p>
      ) : null}

      {isDm ? (
        <ControlliQuest
          id={q.id}
          titolo={q.title}
          testo={q.body}
          stato={q.status}
          visibile={q.visible}
          retroscena={retroscena}
        />
      ) : null}
    </>
  );
}
