import Link from "next/link";
import { HpTrack, ProviderPf } from "@/components/hp-track";
import { BannerTurno, BarraAzioni } from "@/components/turno";
import {
  AbilityBlock,
  ConditionPill,
  CreditiSrd,
  DerivedStat,
  ProficiencyDot,
  Row,
  Section,
  WikiLink,
  sign,
} from "@/components/ui";
import { DeathRollEntry, RollCalculator, type RollOption } from "@/components/roll-entry";
import { PrintButton } from "@/components/print-button";
import { Ritratto } from "@/components/portrait";
import {
  Concentrazione,
  DeathSaves,
  FeatureRow,
  HitDieRow,
  Ispirazione,
  RestButtons,
  SlotDots,
  ToggleConcentrazione,
} from "@/components/sheet-resources";
import { ABILITIES, ABILITY_LABEL, SKILLS, type SkillId } from "@/game/data.ts";
import { deathOutcome } from "@/game/resources.ts";
import type { TurnStatus } from "@/game/encounter.ts";
import { classInfo, groupFeatures, type Character } from "@/game/character.ts";
import {
  attacksPerAction,
  backgroundGrants,
  classGroups,
  fromBackground,
  speciesGroup,
  type ManualGroup,
} from "@/game/manual.ts";
import { wikiUrl } from "@/lib/wiki";
import {
  abilityMod,
  abilityScore,
  armorClass,
  attackBonus,
  carriedWeight,
  carryCapacity,
  hitDice,
  initiative,
  maxHp,
  passivePerception,
  pactMagic,
  proficiencyBonus,
  saveBonus,
  skillBonus,
  spellAttackBonus,
  spellSaveDC,
  spellSlots,
  totalLevel,
  wornGear,
} from "@/game/rules.ts";

export function CharacterSheet({
  id,
  c,
  canEdit = false,
  turno = null,
}: {
  id: string;
  c: Character;
  canEdit?: boolean;
  /** Presente solo se questo personaggio è in fila in uno scontro aperto. */
  turno?: TurnStatus | null;
}) {
  const pb = proficiencyBonus(c);

  // Tutti i bonus che l'app già calcola, pronti per il tiro dichiarato a mano.
  const rollOptions: RollOption[] = [
    ...c.attacks.map((a) => ({
      label: a.name,
      bonus: attackBonus(c, a),
      kind: "attacco" as const,
      group: "Attacchi",
    })),
    ...ABILITIES.map((ab) => ({
      label: ABILITY_LABEL[ab],
      bonus: saveBonus(c, ab).value,
      kind: "salvezza" as const,
      group: "Tiri Salvezza",
    })),
    ...(Object.keys(SKILLS) as SkillId[]).map((s) => ({
      label: SKILLS[s].label,
      bonus: skillBonus(c, s).value,
      kind: "abilita" as const,
      group: "Abilità",
    })),
  ];
  const hpMax = maxHp(c);
  const slots = spellSlots(c);
  const dice = hitDice(c);
  const patto = pactMagic(c);
  const indossato = wornGear(c);
  // La colonna dei pesi compare se qualcosa pesa: l'armatura pesa sempre, il suo
  // peso lo sa il manuale e non lo digita nessuno.
  const pesoTracciato = c.inventory.some((it) => (it.weight ?? 0) > 0) || indossato.length > 0;
  const classLine = c.classes
    .map((cl) => `${classInfo(cl).label} ${cl.level}${cl.subclass ? ` · ${cl.subclass}` : ""}`)
    .join(" / ");

  return (
    <ProviderPf characterId={id} initial={c.hp.current} max={hpMax.value} temp={c.hp.temp}>
      <header className="mb-6 border-b-2 border-ink pb-4">
        {/* Il ritratto a sinistra, il resto dell'intestazione a destra.
            `flex-wrap` due volte per due motivi: fuori, perché al telefono il
            ritratto va a capo sopra il nome invece di stringerlo; dentro, perché
            i tre bottoni non stanno in riga accanto al nome e finivano sopra il
            titolo, fuori dallo schermo. */}
        <div className="flex flex-wrap items-start gap-4">
          {/* Nessuna condizione sul `kind`: questa scheda serve anche i PNG,
              quindi il DM può disegnare la faccia del mostro invece di
              descriverla. */}
          <Ritratto characterId={id} portrait={c.portrait} name={c.name} canEdit={canEdit} />

          <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="label-caps">Scheda personaggio · D&amp;D 5.5e</p>
            <h1 className="mt-1 text-[1.75rem] leading-tight font-bold sm:text-[2.25rem]">{c.name}</h1>
            <p className="mt-1 text-[0.9375rem] text-ink-muted">
              {[c.species, classLine, c.background].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2" data-print="hide">
            {/* Il modulo ufficiale compilato: `a` normale, non Link, perché è un
                file da scaricare e non una pagina da navigare. */}
            <a
              href={`/scheda/${id}/pdf`}
              title="Il modulo ufficiale D&D 2024 compilato: intestazione, caratteristiche, CA, punti ferita, armi, privilegi e competenze."
              className="flex min-h-11 shrink-0 items-center rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
            >
              Modulo ufficiale
            </a>
            <PrintButton />
            {/* La guida vale anche su una scheda già avviata: è ciò che la rende
                utile a un gruppo a livello 5 invece che solo ai personaggi nuovi. */}
            {canEdit ? (
              <Link
                href={`/scheda/${id}/crea?passo=1`}
                title="Ripercorri specie, classe, punteggi e origine un passo per volta."
                className="flex min-h-11 shrink-0 items-center rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
              >
                Guidami
              </Link>
            ) : null}
            {canEdit ? (
              <Link
                href={`/scheda/${id}/modifica`}
                className="flex min-h-11 shrink-0 items-center rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
              >
                Modifica
              </Link>
            ) : null}
          </div>
          </div>
        </div>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
          <Meta label="Livello" value={totalLevel(c)} />
          <Meta label="Competenza" value={sign(pb)} />
          <Meta label="Allineamento" value={c.alignment ?? "—"} />
          <Meta label="PX" value={c.xp ?? 0} />
          <Meta label="Giocatore" value={c.playerName ?? "—"} />
        </dl>
      </header>

      {/* Durante uno scontro la scheda resta aperta: il turno va detto qui, non
          solo sulla pagina del combattimento. */}
      {turno ? (
        <BannerTurno
          stato={turno}
          characterId={id}
          bonus={initiative(c).value}
          attacchi={attacksPerAction(c)}
          canEdit={canEdit}
        />
      ) : null}

      {/* `data-print="colonne"`: su A4 il breakpoint `lg` non scatta (la carta è
          larga ~794px) e la scheda usciva in colonna singola su tre pagine, con
          l'equipaggiamento in fondo alla terza. Le due colonne le prende la
          stampa da globals.css. */}
      <div
        data-print="colonne"
        className="grid gap-8 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] lg:gap-10"
      >
        {/* Colonna sinistra: ciò che serve durante il combattimento. */}
        <div className="flex flex-col gap-8">
          <Section title="Vitali">
            <HpTrack />
            <div className="mt-4 grid grid-cols-4 gap-1 border-t border-rule pt-3">
              {/* La sigla dice con quale caratteristica è calcolata: con Iron Chin
                  la CA nasce dalla Costituzione e senza scritta sembra un errore. */}
              <DerivedStat label="CA" d={armorClass(c)} format={String} />
              <DerivedStat label="Iniziativa" d={initiative(c)} />
              <DerivedStat
                label="Velocità"
                d={{ value: c.baseSpeed, computed: c.baseSpeed, overridden: false, breakdown: ["metri"] }}
                format={(n) => `${n}m`}
              />
              <DerivedStat label="Perc. passiva" d={passivePerception(c)} format={String} />
            </div>

            {/* La composizione della CA era dentro un `<details>` da aprire: al
                tavolo la domanda «da cosa viene 18?» arriva subito, e la risposta
                deve essere già lì. */}
            <p className="mt-1 text-center text-[0.75rem] text-ink-muted">
              CA {armorClass(c).value} = {armorClass(c).breakdown.join(" ")}
            </p>

            {/* La concentrazione è uno stato vitale come i PF: se sta fra gli
                incantesimi, sparisce dallo schermo proprio quando arriva il colpo. */}
            {c.concentratingOn ? (
              <Concentrazione
                characterId={id}
                spell={c.concentratingOn}
                tsCostituzione={saveBonus(c, "cos").value}
              />
            ) : null}

            <Ispirazione
              characterId={id}
              attiva={c.heroicInspiration ?? false}
              canEdit={canEdit}
            />

            {canEdit ? <RestButtons characterId={id} /> : null}
          </Section>

          {/* I dadi li tira il tavolo: qui si dichiara il numero e si leggono le
              conseguenze. Su carta non serve a niente, quindi non si stampa. */}
          <Section title="Tiro" aside="dado a mano, conti automatici" className="[&]:print:hidden">
            <RollCalculator options={rollOptions} />
          </Section>

          <Section title="Dadi Vita" aside={dice.map((d) => `d${d.die}`).join(" ")}>
            {dice.map((d) =>
              canEdit ? (
                <HitDieRow key={d.die} characterId={id} die={d.die} total={d.total} used={d.used} />
              ) : (
                <Row
                  key={d.die}
                  label={`d${d.die}`}
                  hint={`${d.used} spesi`}
                  value={`${d.total - d.used}/${d.total}`}
                />
              ),
            )}
          </Section>

          {/* I tiri contro la morte compaiono quando servono, non prima. */}
          {c.hp.current === 0 || c.deathSaves.successes > 0 || c.deathSaves.failures > 0 ? (
            <Section title="Tiri Salvezza contro la Morte">
              {canEdit ? (
                <>
                  <DeathSaves
                    characterId={id}
                    successes={c.deathSaves.successes}
                    failures={c.deathSaves.failures}
                    outcome={deathOutcome(c)}
                  />
                  <DeathRollEntry characterId={id} />
                </>
              ) : (
                <>
                  <Row label="Successi" value={`${c.deathSaves.successes}/3`} />
                  <Row label="Fallimenti" value={`${c.deathSaves.failures}/3`} />
                </>
              )}
            </Section>
          ) : null}

          {c.conditions.length > 0 || c.exhaustion > 0 ? (
            <Section title="Stato">
              <div className="flex flex-wrap gap-2">
                {c.conditions.map((cond) => (
                  <ConditionPill key={cond} name={cond} />
                ))}
                {c.exhaustion > 0 ? <ConditionPill name={`Esaurimento ${c.exhaustion}`} /> : null}
              </div>
            </Section>
          ) : null}

          <Section title="Caratteristiche">
            <div className="grid grid-cols-6 gap-1">
              {ABILITIES.map((a) => (
                <AbilityBlock
                  key={a}
                  label={ABILITY_LABEL[a]}
                  score={abilityScore(c, a)}
                  mod={abilityMod(abilityScore(c, a))}
                  origine={c.originBoosts?.[a]}
                />
              ))}
            </div>
          </Section>

          <Section title="Tiri Salvezza">
            {ABILITIES.map((a) => (
              <Row
                key={a}
                label={
                  <span className="flex items-center gap-2.5">
                    <ProficiencyDot level={c.saves[a]} />
                    {ABILITY_LABEL[a]}
                  </span>
                }
                value={sign(saveBonus(c, a).value)}
                emphasis={c.saves[a] > 0}
              />
            ))}
          </Section>
        </div>

        {/* Colonna destra: consultazione. */}
        <div className="flex flex-col gap-8">
          <Section title="Abilità" aside={`competenza ${sign(pb)}`}>
            <div className="sm:grid sm:grid-cols-2 sm:gap-x-8">
              {(Object.keys(SKILLS) as SkillId[]).map((s) => (
                <Row
                  key={s}
                  label={
                    <span className="flex items-center gap-2.5">
                      <ProficiencyDot level={c.skills[s] ?? 0} />
                      {SKILLS[s].label}
                    </span>
                  }
                  // «origine» dice che quella competenza te la dà il background:
                  // senza, l'unico modo di saperlo è riaprire il manuale.
                  hint={[SKILLS[s].ability, fromBackground(c, s) ? "origine" : null]
                    .filter(Boolean)
                    .join(" · ")}
                  value={sign(skillBonus(c, s).value)}
                  emphasis={(c.skills[s] ?? 0) > 0}
                />
              ))}
            </div>
          </Section>

          {c.attacks.length > 0 ? (
            <Section title="Attacchi">
              {c.attacks.map((a) => (
                <Row
                  key={a.id}
                  label={a.name}
                  hint={`${a.damage ?? ""} ${a.damageType ?? ""}`}
                  // `attackBonus` e non la somma a mano: quella dimenticava
                  // l'esaurimento e mostrava un numero diverso dal calcolatore.
                  value={sign(attackBonus(c, a))}
                />
              ))}
            </Section>
          ) : null}

          {/* Un Warlock puro non ha slot nella tabella normale: senza il patto
              qui, la sezione non compariva affatto e la sua risorsa principale
              era invisibile. */}
          {slots.some((n) => n > 0) || patto ? (
            <Section
              title="Incantesimi"
              aside={`CD ${spellSaveDC(c).value} · attacco ${sign(spellAttackBonus(c).value)}`}
            >
              <div className="mb-3 flex flex-wrap gap-x-5 gap-y-3 border-b border-rule pb-3">
                {slots.map((n, i) =>
                  n === 0 ? null : canEdit ? (
                    <SlotDots
                      key={i}
                      characterId={id}
                      level={i + 1}
                      total={n}
                      used={c.spellSlotsUsed[i + 1] ?? 0}
                    />
                  ) : (
                    <SlotGroup key={i} level={i + 1} total={n} used={c.spellSlotsUsed[i + 1] ?? 0} />
                  ),
                )}

                {patto ? (
                  canEdit ? (
                    <SlotDots
                      patto
                      characterId={id}
                      level={patto.level}
                      total={patto.slots}
                      used={c.pactSlotsUsed ?? 0}
                    />
                  ) : (
                    <SlotGroup
                      etichetta={`Patto ${patto.level}°`}
                      level={patto.level}
                      total={patto.slots}
                      used={c.pactSlotsUsed ?? 0}
                    />
                  )
                ) : null}
              </div>

              {patto ? (
                <p className="mb-3 text-[0.75rem] text-ink-faint">
                  Gli slot del patto sono tutti di {patto.level}° livello e tornano con il riposo
                  breve, non col lungo.
                </p>
              ) : null}
              {c.spells.map((s) => (
                <div key={s.id}>
                  <Row
                    label={
                      <span className="flex items-center gap-2">
                        {s.name}
                        <WikiLink name={s.name} category="incantesimo" />
                        {/* La concentrazione si dichiara da qui: è il momento in
                            cui la si inizia davvero, cioè quando si lancia. */}
                        {s.concentration && canEdit ? (
                          <ToggleConcentrazione
                            characterId={id}
                            spell={s.name}
                            attiva={c.concentratingOn === s.name}
                          />
                        ) : null}
                      </span>
                    }
                    // Per chi non può toccare niente (e sulla carta stampata) la
                    // concentrazione resta scritta, visto che non c'è il pulsante.
                    hint={[
                      s.prepared ? "preparato" : null,
                      s.concentration && !canEdit ? "conc." : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    value={`${s.level}°`}
                  />
                  <Testo value={s.notes} />
                </div>
              ))}
            </Section>
          ) : null}

          {/* Tutto ciò che il personaggio sa fare, diviso per provenienza: un
              giocatore non chiede «quali privilegi ho», chiede «cosa mi dà la
              classe» o «cosa faceva quel talento». Il testo si apre toccando la
              riga, così la lista resta un indice invece di un muro di prosa. */}
          <Section
            title="Privilegi e talenti"
            aside={
              c.features.length > 0
                ? `${c.features.length} ${c.features.length === 1 ? "voce" : "voci"} · tocca per il testo`
                : undefined
            }
          >
            {c.features.length > 0 ? (
              groupFeatures(c.features).map((gruppo) => (
                <div key={gruppo.source} className="avoid-break mb-5 last:mb-0">
                  <h3 className="label-caps mb-1 border-b-2 border-rule-strong pb-1 text-ink">
                    {gruppo.source}
                  </h3>
                  {gruppo.features.map((f) => (
                    <FeatureRow key={f.id} characterId={id} feature={f} canEdit={canEdit} />
                  ))}
                </div>
              ))
            ) : (
              <p className="max-w-[60ch] font-prose text-[0.9375rem] leading-relaxed text-ink-muted">
                Non hai scritto nessun privilegio tuo. Qui sotto c&apos;è quello che il manuale ti
                dà; il testo di ognuno si aggiunge{" "}
                {canEdit ? "da «Modifica»" : "dalla pagina di modifica"}, quando ti serve averlo
                sotto gli occhi al tavolo.
              </p>
            )}

            {/* Ciò che spetta al personaggio per classe, specie e background: non
                è salvato da nessuna parte, si ricava dai campi che ci sono già.
                Salire di livello allunga l'elenco da sé. */}
            <DalManuale c={c} />
          </Section>

          {/* Il peso è una regola vera (Forza × 15) ma quasi nessun tavolo la usa:
              se nessun oggetto ha un peso, la capacità è solo rumore e sparisce. */}
          <Section
            title="Equipaggiamento"
            aside={pesoTracciato ? `${carriedWeight(c)} / ${carryCapacity(c).value} lb` : undefined}
          >
            {/* Prima l'armatura e lo scudo: stanno in campi propri perché entrano
                nella CA, ma sono roba che si porta addosso e in un elenco
                dell'equipaggiamento uno se le aspetta. */}
            {indossato.map((g) => (
              <Row key={g.name} label={g.name} hint="indossato" value={`${g.weight} lb`} />
            ))}
            {c.inventory.map((it) => (
              <Row
                key={it.id}
                label={it.name}
                hint={it.equipped ? "indossato" : undefined}
                value={pesoTracciato ? `${(it.weight ?? 0) * it.qty} lb` : `×${it.qty}`}
              />
            ))}
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-rule pt-3">
              {Object.entries(c.currency).map(([k, v]) => (
                <span key={k} className="label-caps">
                  {k.toUpperCase()} <span className="num text-[1rem] text-ink">{v}</span>
                </span>
              ))}
            </div>
          </Section>

          <Section title="Personaggio">
            <dl className="flex flex-col gap-3 font-prose text-[1.0625rem] leading-relaxed">
              <Trait label="Tratti" value={c.personality} />
              <Trait label="Ideali" value={c.ideals} />
              <Trait label="Legami" value={c.bonds} />
              <Trait label="Difetti" value={c.flaws} />
            </dl>
          </Section>
        </div>
      </div>

      {/* I nomi dei privilegi che questa scheda mostra vengono dall'SRD, quindi
          l'attribuzione va anche qui — anche se il testo, qui, non si apre. */}
      <CreditiSrd />

      {/* Sul telefono i PF restano sotto il pollice anche in fondo alla scheda. */}
      {canEdit ? <BarraAzioni stato={turno} /> : null}
    </ProviderPf>
  );
}

/**
 * Quello che il manuale concede: privilegi di classe fino al livello raggiunto,
 * tratti di specie, e cosa porta il background.
 *
 * Solo nomi, con il link alla pagina che li spiega. I nomi vengono dalle pagine
 * del wiki (scripts/manual-data.ts), non dalla memoria di nessuno, e non finiscono
 * nel database: si ricalcolano dai campi della scheda.
 */
function DalManuale({ c }: { c: Character }) {
  const gruppi = [...classGroups(c), speciesGroup(c)].filter((g): g is ManualGroup => g !== null);
  const origine = backgroundGrants(c);
  if (gruppi.length === 0 && !origine) return null;

  return (
    <div className="mt-4 border-t border-rule pt-3">
      <p className="label-caps mb-2">Dal manuale</p>

      {gruppi.map((g) => (
        <div key={g.source} className="avoid-break mb-3 last:mb-0">
          <p className="mb-1 flex items-center gap-2">
            <span className="text-[0.9375rem] font-semibold">{g.source}</span>
            <a
              href={wikiUrl(g.term)}
              target="_blank"
              rel="noreferrer noopener"
              data-print="hide"
              className="label-caps rounded-md border border-rule px-1.5 py-1 transition-colors duration-150 hover:border-accent hover:text-accent"
            >
              wiki
            </a>
          </p>
          {/* In riga e non una per riga: sono nomi da riconoscere, non da leggere. */}
          <p className="text-[0.875rem] leading-relaxed text-ink-muted">
            {g.items.map((i, n) => (
              <span key={`${i.name}-${n}`}>
                {n > 0 ? " · " : ""}
                {i.name}
                {i.level ? <span className="num text-ink-faint"> {i.level}</span> : null}
              </span>
            ))}
          </p>
        </div>
      ))}

      {origine ? (
        <div className="avoid-break mt-3 border-t border-rule pt-3">
          <p className="mb-1 flex items-center gap-2">
            <span className="text-[0.9375rem] font-semibold">{origine.label}</span>
            <a
              href={wikiUrl(origine.label)}
              target="_blank"
              rel="noreferrer noopener"
              data-print="hide"
              className="label-caps rounded-md border border-rule px-1.5 py-1 transition-colors duration-150 hover:border-accent hover:text-accent"
            >
              wiki
            </a>
          </p>
          <dl className="flex flex-col gap-0.5 text-[0.875rem] text-ink-muted">
            <Concede
              label="Abilità"
              value={origine.skills.map((s) => SKILLS[s].label).join(", ")}
            />
            <Concede label="Talento" value={origine.feat} termine={origine.feat} />
            <Concede label="Strumento" value={origine.tool} />
            {/* La regola dei punti dell'origine è quella che sfugge: tre punti,
                e solo su queste tre caratteristiche. */}
            <Concede
              label="Punti origine"
              value={`3 fra ${origine.abilities.map((a) => ABILITY_LABEL[a]).join(", ")} — +2 e +1, oppure +1 a tutte tre`}
            />
          </dl>
        </div>
      ) : null}
    </div>
  );
}

function Concede({ label, value, termine }: { label: string; value: string; termine?: string }) {
  if (!value.trim()) return null;
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <dt className="label-caps">{label}</dt>
      <dd className="flex items-center gap-1.5">
        {value}
        {termine ? <WikiLink name={termine} /> : null}
      </dd>
    </div>
  );
}

/**
 * Il testo che il giocatore ha scritto per un privilegio o un incantesimo.
 * Serif e larghezza contenuta: è prosa da leggere, non un dato da consultare.
 */
function Testo({ value }: { value?: string }) {
  if (!value?.trim()) return null;
  return (
    <p className="mb-2 max-w-[68ch] font-prose text-[0.9375rem] leading-relaxed text-ink-muted">
      {value}
    </p>
  );
}

function Meta({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="label-caps">{label}</dt>
      <dd className="num text-[1rem] font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function Trait({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div>
      <dt className="label-caps font-display">{label}</dt>
      <dd className="max-w-[68ch]">{value}</dd>
    </div>
  );
}

/** Slot fino a 6 a pallini, oltre in cifre: contare nove pallini è più lento che leggere "7/9". */
function SlotGroup({
  level,
  total,
  used,
  etichetta,
}: {
  level: number;
  total: number;
  used: number;
  etichetta?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="label-caps">{etichetta ?? `${level}°`}</span>
      {total <= 6 ? (
        <span className="flex gap-1">
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={`size-3 rounded-full border ${
                i < total - used ? "border-magic bg-magic" : "border-rule-strong"
              }`}
            />
          ))}
          <span className="sr-only">
            {total - used} slot su {total} disponibili
          </span>
        </span>
      ) : (
        <span className="num text-[1rem] font-semibold tabular-nums">
          {total - used}/{total}
        </span>
      )}
    </div>
  );
}
