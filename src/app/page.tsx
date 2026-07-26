import Link from "next/link";
import { creaPersonaggio, esci } from "@/app/actions";
import { Realtime } from "@/components/realtime";
import { ConditionPill, sign } from "@/components/ui";
import { CLASSES } from "@/game/data.ts";
import { armorClass, initiative, maxHp, passivePerception, totalLevel } from "@/game/rules.ts";
import { currentMember, listCharacters } from "@/lib/data";

export default async function PartyPage() {
  const [member, characters] = await Promise.all([currentMember(), listCharacters()]);
  const isDm = member?.role === "dm";

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pt-6 pb-16 sm:px-6">
      <Realtime />

      <header className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-4">
        <div>
          <p className="label-caps">{isDm ? "Vista Dungeon Master" : "Il gruppo"}</p>
          <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">Party</h1>
        </div>
        <div className="flex items-center gap-2" data-print="hide">
          <Link
            href="/manuali"
            className="flex min-h-11 items-center rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
          >
            Manuali
          </Link>
          <form action={esci}>
            <button
              type="submit"
              className="min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
            >
              Esci
            </button>
          </form>
        </div>
      </header>

      {characters.length === 0 ? (
        <div className="border-t-2 border-rule-strong pt-4">
          <p className="max-w-[60ch] font-prose text-[1.0625rem] leading-relaxed">
            Nessun personaggio, per ora. Creane uno: parte a livello 1 come Guerriero con
            caratteristiche a 10, poi si sistema tutto dalla scheda.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col">
          {characters.map((row) => {
            const c = row.data;
            const hp = maxHp(c);
            const ratio = hp.value > 0 ? c.hp.current / hp.value : 0;

            return (
              <li key={row.id} className="border-b border-rule">
                <Link
                  href={`/scheda/${row.id}`}
                  className="flex min-h-16 flex-col gap-1.5 py-3 transition-colors duration-150 hover:bg-paper-sunken sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[1.0625rem] font-semibold">{c.name}</p>
                    <p className="truncate text-[0.8125rem] text-ink-muted">
                      {[
                        c.species,
                        c.classes.map((cl) => `${CLASSES[cl.classId].label} ${cl.level}`).join(" / "),
                        `liv. ${totalLevel(c)}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-baseline gap-4">
                    <Stat label="PF">
                      <span className={ratio <= 0.25 ? "text-danger" : undefined}>{c.hp.current}</span>
                      <span className="text-[0.875rem] text-ink-faint">/{hp.value}</span>
                      {c.hp.temp > 0 ? (
                        <span className="text-[0.875rem] text-heal">+{c.hp.temp}</span>
                      ) : null}
                    </Stat>
                    <Stat label="CA">{armorClass(c).value}</Stat>
                    <Stat label="Iniz.">{sign(initiative(c).value)}</Stat>
                    <Stat label="Perc.">{passivePerception(c).value}</Stat>
                  </div>
                </Link>

                {c.conditions.length > 0 || c.exhaustion > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pb-3">
                    {c.conditions.map((cond) => (
                      <ConditionPill key={cond} name={cond} />
                    ))}
                    {c.exhaustion > 0 ? <ConditionPill name={`Esaurimento ${c.exhaustion}`} /> : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <form action={creaPersonaggio} className="mt-8 flex flex-wrap gap-2" data-print="hide">
        <input
          name="name"
          placeholder="Nome del personaggio"
          aria-label="Nome del nuovo personaggio"
          className="min-h-12 min-w-0 flex-1 rounded-md border-0 border-b-2 border-rule-strong bg-paper-sunken px-3 text-[1rem] focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          className="min-h-12 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent"
        >
          Nuovo personaggio
        </button>
      </form>
    </main>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-end">
      <span className="label-caps">{label}</span>
      <span className="num text-[1.25rem] leading-none font-semibold tabular-nums">{children}</span>
    </div>
  );
}
