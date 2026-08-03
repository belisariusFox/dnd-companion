import Link from "next/link";
import { avviaScontro } from "@/app/actions";
import { EncounterBoard } from "@/components/encounter-board";
import { Realtime } from "@/components/realtime";
import { classInfo } from "@/game/character.ts";
import { maxHp, totalLevel } from "@/game/rules.ts";
import { activeEncounter, currentMember, listCharacters, listMonsters } from "@/lib/data";

export default async function CombattimentoPage() {
  // Le schede servono al tabellone: un combattente PG porta la CA, fotografata
  // all'avvio, ma **non i punti ferita** — quelli vivono nella scheda e cambiano
  // durante lo scontro. Prima questa pagina non le leggeva affatto, e i giocatori
  // comparivano senza PF mentre i mostri li mostravano.
  //
  // Si chiedono entrambe le liste e si lascia decidere alla RLS: a un giocatore
  // `listMonsters()` torna vuota, quindi i PF dei mostri non gli arrivano nemmeno
  // — che è la regola voluta, ottenuta dal database invece che da un `if`.
  const [member, scontro, pg, png] = await Promise.all([
    currentMember(),
    activeEncounter(),
    listCharacters(),
    listMonsters(),
  ]);
  const isDm = member?.role === "dm";

  const pf = new Map(
    [...pg, ...png].map((row) => [
      row.id,
      { hp: row.data.hp.current, maxHp: maxHp(row.data).value },
    ]),
  );

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-16 sm:px-6">
      {/* Il turno cambia sul laptop del DM e deve comparire sui telefoni. */}
      <Realtime tabelle="encounters" />

      <header className="mb-6 border-b-2 border-ink pb-4">
        <Link
          href="/"
          data-print="hide"
          className="label-caps inline-block transition-colors duration-150 hover:text-accent"
        >
          ← Party
        </Link>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">
          {scontro ? scontro.name : "Combattimento"}
        </h1>
      </header>

      {scontro ? (
        <EncounterBoard e={scontro} canControl={isDm} pf={pf} />
      ) : isDm ? (
        <NuovoScontro />
      ) : (
        <p className="max-w-[60ch] font-prose text-[1.0625rem] leading-relaxed">
          Nessun combattimento in corso. Quando il DM lo apre, questa pagina si riempie da sola e
          vedrai quando tocca a te.
        </p>
      )}
    </main>
  );
}

/** Scelta dei combattenti. Ai PNG l'iniziativa la tira il server, ai PG la dettano loro. */
async function NuovoScontro() {
  const [party, mostri] = await Promise.all([listCharacters(), listMonsters()]);

  if (party.length === 0 && mostri.length === 0) {
    return (
      <p className="max-w-[60ch] font-prose text-[1.0625rem] leading-relaxed">
        Non c&apos;è nessuno da mettere in fila: crea prima almeno un personaggio.
      </p>
    );
  }

  return (
    <form action={avviaScontro} className="flex flex-col gap-6">
      <label className="flex max-w-sm flex-col gap-1">
        <span className="label-caps">Nome dello scontro</span>
        <input
          name="nome"
          placeholder="Imboscata sulla strada"
          className="min-h-11 w-full rounded-md border-0 border-b-2 border-rule bg-paper-sunken px-2.5 text-[1rem] focus:border-accent focus:outline-none"
        />
      </label>

      <Gruppo titolo="Party" righe={party} nota="Iniziativa a 0: la scrivi tu quando tirano." />
      <Gruppo titolo="PNG e mostri" righe={mostri} nota="A questi tira il server: d20 + Destrezza." />

      <button
        type="submit"
        className="min-h-12 self-start rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent"
      >
        Apri lo scontro
      </button>
    </form>
  );
}

function Gruppo({
  titolo,
  righe,
  nota,
}: {
  titolo: string;
  righe: Awaited<ReturnType<typeof listCharacters>>;
  nota: string;
}) {
  if (righe.length === 0) return null;

  return (
    <fieldset className="border-t-2 border-rule-strong pt-3">
      <legend className="label-caps text-ink">{titolo}</legend>
      <p className="label-caps mb-2">{nota}</p>
      <div className="flex flex-col">
        {righe.map((row) => {
          const c = row.data;
          return (
            <label key={row.id} className="flex min-h-12 items-center gap-3 border-b border-rule">
              <input
                name="combattente"
                type="checkbox"
                value={row.id}
                defaultChecked={row.kind === "pg"}
                className="size-5 accent-[var(--color-accent)]"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[1rem]">{c.name}</span>
                <span className="label-caps">
                  {[
                    c.classes.map((cl) => `${classInfo(cl).label} ${cl.level}`).join(" / "),
                    `liv. ${totalLevel(c)}`,
                    `PF ${c.hp.current}/${maxHp(c).value}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
