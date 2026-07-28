import Link from "next/link";
import { redirect } from "next/navigation";
import { creaPng } from "@/app/actions";
import { CreaPersonaggio } from "@/components/create-character";
import { Narrativo, Rivelato } from "@/components/png-narrativo";
import { Avatar } from "@/components/ui";
import { classInfo } from "@/game/character.ts";
import { totalLevel } from "@/game/rules.ts";
import { currentMember, listMonsters } from "@/lib/data";

/**
 * I PNG del DM: il capitano dei banditi, l'oste.
 *
 * Righe `characters` con `kind = 'png'`, che lo schema prevedeva da mesi e
 * nessuna azione poteva creare — `listMonsters()` non ha mai avuto niente da
 * elencare, e il gruppo «PNG e mostri» nella creazione dello scontro era sempre
 * vuoto.
 *
 * Non sono i mostri improvvisati: quelli vivono dentro `encounters.combatants` e
 * spariscono con lo scontro. Questi hanno una scheda vera e tornano la sessione
 * dopo.
 */
export default async function PngPage() {
  const [member, png] = await Promise.all([currentMember(), listMonsters()]);

  // I giocatori non li vedrebbero comunque — la RLS su `characters_select` dà i
  // PNG solo al DM — ma una pagina vuota senza spiegazione sembra un guasto.
  if (member?.role !== "dm") redirect("/");

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pt-6 pb-16 sm:px-6">
      <header className="mb-6 border-b-2 border-ink pb-4">
        <Link
          href="/"
          className="label-caps inline-block transition-colors duration-150 hover:text-accent"
        >
          ← Party
        </Link>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">PNG</h1>
        <p className="mt-1 max-w-[60ch] text-[0.9375rem] text-ink-muted">
          Li vedi solo tu. Hanno una scheda come i personaggi, quindi entrano nel combattimento coi
          loro numeri e restano fra una sessione e l&apos;altra — al contrario dei mostri
          improvvisati, che vivono dentro lo scontro e spariscono con lui.
        </p>
      </header>

      {png.length === 0 ? (
        <p className="max-w-[60ch] border-t-2 border-rule-strong pt-4 font-prose text-[1.0625rem] leading-relaxed">
          Ancora nessuno. Creane uno qui sotto: nasce come una scheda vuota, e da lì gli metti quello
          che serve — un ritratto e due note bastano per un oste, il resto per chi combatte.
        </p>
      ) : (
        <ul className="flex flex-col">
          {png.map((row) => {
            const c = row.data;
            const classe = c.classes.map((cl) => `${classInfo(cl).label} ${cl.level}`).join(" / ");

            return (
              <li
                key={row.id}
                className="flex min-h-14 flex-wrap items-center gap-2 border-b border-rule py-3"
              >
                <Link
                  href={`/scheda/${row.id}`}
                  className="flex min-w-0 flex-1 items-center gap-3 transition-colors duration-150 hover:text-accent"
                >
                  <Avatar name={c.name} portrait={c.portrait} />
                  <span className="min-w-0">
                    <span className="block truncate text-[1.0625rem] font-semibold">{c.name}</span>
                    <span className="block truncate text-[0.8125rem] text-ink-muted">
                      {[c.species, classe, `liv. ${totalLevel(c)}`].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </Link>

                <Rivelato id={row.id} attivo={c.revealed ?? false} />
                <Narrativo id={row.id} c={c} />
              </li>
            );
          })}
        </ul>
      )}

      <CreaPersonaggio action={creaPng} etichetta="Nuovo PNG" segnaposto="Nome del PNG" />
    </main>
  );
}
