import Link from "next/link";
import { creaPersonaggio, esci } from "@/app/actions";
import { SenzaCampagna } from "@/components/campagna";
import { CreaPersonaggio } from "@/components/create-character";
import { RiposoParty } from "@/components/party-rest";
import { Realtime } from "@/components/realtime";
import { ConditionToggles, HpStepper, IspirazioneToggle } from "@/components/table-controls";
import { Avatar, ConditionPill, sign } from "@/components/ui";
import { classInfo } from "@/game/character.ts";
import { activeCombatant } from "@/game/encounter.ts";
import { armorClass, initiative, maxHp, passivePerception, totalLevel } from "@/game/rules.ts";
import { activeEncounter, currentCampaign, currentMember, listCharacters } from "@/lib/data";

export default async function PartyPage() {
  const member = await currentMember();

  // Chi non ha ancora un tavolo si ferma qui, ed è l'unico controllo di tutta
  // l'app: la navigazione vive in questa pagina, quindi senza campagna non c'è
  // un link da cliccare, e le altre pagine sarebbero comunque vuote per RLS.
  // Metterlo nel proxy costerebbe una query su ogni richiesta, incluse le RSC,
  // per un caso che capita una volta per persona.
  if (!member?.campaign_id) return <SenzaCampagna nome={member?.display_name || "tu"} />;

  const [characters, scontro, campagna] = await Promise.all([
    listCharacters(),
    activeEncounter(),
    currentCampaign(),
  ]);
  const isDm = member.role === "dm";
  const diTurno = scontro ? activeCombatant(scontro) : null;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pt-6 pb-16 sm:px-6">
      <Realtime />

      <header className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-4">
        <div>
          <p className="label-caps">{campagna?.name ?? (isDm ? "Vista Dungeon Master" : "Il gruppo")}</p>
          <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">Party</h1>
          {/* Solo al DM: è lui che invita, e a un giocatore il codice non serve
              a niente — non può creare account per nessuno. */}
          {isDm && campagna ? (
            <p className="mt-1 text-[0.8125rem] text-ink-muted" data-print="hide">
              Codice d&apos;invito{" "}
              <span className="font-mono tracking-[0.2em] text-ink">{campagna.invite_code}</span>
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2" data-print="hide">
          {/* Quando c'è uno scontro il collegamento dice già di chi è il turno. */}
          <Link
            href="/combattimento"
            className={`flex min-h-11 items-center rounded-md px-3 text-[0.875rem] font-semibold transition-colors duration-150 ${
              scontro
                ? "bg-accent text-on-accent"
                : "border border-rule-strong hover:border-accent hover:text-accent"
            }`}
          >
            {diTurno ? `Turno: ${diTurno.name}` : scontro ? "Combattimento in corso" : "Combattimento"}
          </Link>
          <Link
            href="/incontrati"
            className="flex min-h-11 items-center rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
          >
            Incontrati
          </Link>
          <Link
            href="/manuali"
            className="flex min-h-11 items-center rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
          >
            Manuali
          </Link>
          {/* Solo al DM: la pagina rimanda comunque i giocatori al party, ma un
              link che porta a un rimbalzo è un link che non va mostrato. */}
          {isDm ? (
            <Link
              href="/png"
              className="flex min-h-11 items-center rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
            >
              PNG
            </Link>
          ) : null}
          {/* Il recupero di fine sessione su sei schede, in un colpo solo. */}
          {isDm && characters.length > 0 ? <RiposoParty /> : null}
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
            // Stessa regola della RLS: chi non può scrivere vede i numeri, non i controlli.
            const canEdit = isDm || row.owner_id === member.user_id;

            return (
              <li key={row.id} className="border-b border-rule py-3">
                <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <Link
                    href={`/scheda/${row.id}`}
                    className="flex min-w-0 items-center gap-3 transition-colors duration-150 hover:text-accent"
                  >
                    <Avatar name={c.name} portrait={c.portrait} />
                    {/* `span` e non `p`: un <a> non può contenere paragrafi, e
                        qui dentro ce n'erano due. */}
                    <span className="min-w-0">
                      {/* Il nome del giocatore sopra quello del PG: risponde a
                          «di chi è questa scheda», che è la domanda del DM. In
                          coda alla riga sotto sarebbe il primo a sparire sotto
                          il `truncate` su telefono. */}
                      {c.playerName ? (
                        <span className="label-caps block truncate">{c.playerName}</span>
                      ) : null}
                      <span className="block truncate text-[1.0625rem] font-semibold">{c.name}</span>
                      <span className="block truncate text-[0.8125rem] text-ink-muted">
                        {[
                          c.species,
                          c.classes.map((cl) => `${classInfo(cl).label} ${cl.level}`).join(" / "),
                          `liv. ${totalLevel(c)}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </Link>

                  <div className="flex shrink-0 items-center gap-4">
                    {canEdit ? (
                      <HpStepper
                        key={row.updated_at}
                        characterId={row.id}
                        initial={c.hp.current}
                        max={hp.value}
                        temp={c.hp.temp}
                      />
                    ) : (
                      <Stat label="PF">
                        <span className={ratio <= 0.25 ? "text-danger" : undefined}>{c.hp.current}</span>
                        <span className="text-[0.875rem] text-ink-faint">/{hp.value}</span>
                      </Stat>
                    )}
                    <Stat label="CA">{armorClass(c).value}</Stat>
                    <Stat label="Iniz.">{sign(initiative(c).value)}</Stat>
                    <Stat label="Perc.">{passivePerception(c).value}</Stat>
                  </div>
                </div>

                {canEdit ? (
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <ConditionToggles
                      characterId={row.id}
                      name={c.name}
                      active={c.conditions}
                      exhaustion={c.exhaustion}
                    />
                    <IspirazioneToggle
                      characterId={row.id}
                      name={c.name}
                      attiva={c.heroicInspiration ?? false}
                    />
                    <Concentrazione su={c.concentratingOn} />
                  </div>
                ) : c.conditions.length > 0 || c.exhaustion > 0 || c.heroicInspiration || c.concentratingOn ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {c.conditions.map((cond) => (
                      <ConditionPill key={cond} name={cond} />
                    ))}
                    {c.exhaustion > 0 ? <ConditionPill name={`Esaurimento ${c.exhaustion}`} /> : null}
                    {c.heroicInspiration ? (
                      <span className="label-caps text-accent">ispirazione</span>
                    ) : null}
                    <Concentrazione su={c.concentratingOn} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <CreaPersonaggio action={creaPersonaggio} />
    </main>
  );
}

/**
 * Chi sta tenendo una concentrazione, visto dal DM: è il bersaglio da colpire
 * per far cadere l'incantesimo, quindi vale una riga anche nella lista.
 */
function Concentrazione({ su }: { su?: string | null }) {
  if (!su) return null;
  return <span className="label-caps min-w-0 truncate text-magic">concentrazione: {su}</span>;
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-end">
      <span className="label-caps">{label}</span>
      <span className="num text-[1.25rem] leading-none font-semibold tabular-nums">{children}</span>
    </div>
  );
}
