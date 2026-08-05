"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { salvaModifiche, type StatoSalvataggio } from "@/app/actions";
import { ClassRows } from "@/components/class-rows";
import { AttackRows, FeatureRows, InventoryRows, SpellRows } from "@/components/sheet-lists";
import {
  CreditiSrd,
  ElencoManuale,
  Field,
  ProficiencySelect,
  Section,
  inputClass,
  numClass,
} from "@/components/ui";
import { useTestoSrd } from "@/components/use-testo-srd";
import {
  ABILITIES,
  ABILITY_LABEL,
  ALIGNMENTS,
  ARMORS,
  BACKGROUNDS,
  CONDITIONS,
  CURRENCY,
  EXHAUSTION_MAX,
  LANGUAGES,
  SKILLS,
  SPECIES,
  type Ability,
  type ArmorId,
  type CurrencyId,
  type SkillId,
} from "@/game/data.ts";
import type { Character } from "@/game/character.ts";
import { acAbilities } from "@/game/rules.ts";
import {
  backgroundOf,
  chiavePerEtichetta,
  originBoostsError,
  speciesTraits,
  type OriginBoosts,
} from "@/game/manual.ts";
import { AsiRows } from "@/components/asi-rows";
import { BACKGROUND_GRANTS } from "@/game/manual-data.generated.ts";

export function SheetForm({
  id,
  c,
  kind = "pg",
}: {
  id: string;
  c: Character;
  /** Le note pubbliche esistono solo per i PNG: su un PG sarebbero fuorvianti. */
  kind?: "pg" | "png";
}) {
  const [stato, azione, inCorso] = useActionState<StatoSalvataggio, FormData>(
    salvaModifiche.bind(null, id),
    {},
  );

  // Le schede vecchie portano ancora `unarmoredDefense`: il form parte da come
  // il calcolo la legge oggi, così salvando si passa ai campi nuovi da sé.
  const caAbilities = acAbilities(c);

  // Il background sta in stato perché i punti dell'origine dipendono da lui:
  // cambiandolo, cambiano le tre caratteristiche su cui si possono mettere.
  const [background, setBackground] = useState(chiavePerEtichetta(BACKGROUNDS, c.background));
  const [punti, setPunti] = useState<OriginBoosts>(c.originBoosts ?? {});
  // La specie in stato per la stessa ragione: il pannello dei tratti deve
  // aggiornarsi mentre la si sceglie, non dopo il salvataggio.
  const [specie, setSpecie] = useState(chiavePerEtichetta(SPECIES, c.species));

  const origine = background ? BACKGROUND_GRANTS[background] : undefined;
  const origineLabel = BACKGROUNDS[background as keyof typeof BACKGROUNDS] ?? "Il background";
  const totaleOrigine = Object.values(punti).reduce((n, v) => n + (v ?? 0), 0);
  // La validazione gira sulla scheda come sarebbe salvata, non su quella vecchia:
  // altrimenti cambiando background direbbe la cosa sbagliata.
  const erroreOrigine = originBoostsError({ ...c, background: origineLabel }, punti);

  return (
    // Lo spazio per la barra fissa lo riserva la **pagina**, non questo form: la
    // barra copre tutto il fondo, e un `pb` qui dentro lascerebbe sotto di lei
    // qualunque cosa venga renderizzata dopo il form — come il blocco di
    // eliminazione, che infatti ci finiva.
    <form action={azione} className="flex flex-col gap-8">
      <Section title="Identità">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" htmlFor="nome">
            <input id="nome" name="nome" defaultValue={c.name} required className={inputClass} />
          </Field>
          <Field label="Giocatore" htmlFor="giocatore">
            <input id="giocatore" name="giocatore" defaultValue={c.playerName ?? ""} className={inputClass} />
          </Field>
          <Field label="Specie" htmlFor="specie">
            <select
              id="specie"
              name="specie"
              value={specie}
              onChange={(e) => setSpecie(e.target.value)}
              className={inputClass}
            >
              <option value="">—</option>
              {Object.entries(SPECIES).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Background" htmlFor="background">
            <select
              id="background"
              name="background"
              value={background}
              onChange={(e) => setBackground(e.target.value)}
              className={inputClass}
            >
              <option value="">—</option>
              {Object.entries(BACKGROUNDS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Allineamento" htmlFor="allineamento">
            <select id="allineamento" name="allineamento" defaultValue={c.alignment ?? ""} className={inputClass}>
              <option value="">—</option>
              {ALIGNMENTS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Punti Esperienza" htmlFor="px">
            <input id="px" name="px" type="number" min={0} defaultValue={c.xp ?? 0} className={numClass} />
          </Field>
        </div>

        <PannelloSpecie speciesId={specie} />
      </Section>

      <Section title="Classi e livelli">
        <ClassRows classes={c.classes} />
      </Section>

      <Section title="Caratteristiche" aside="punteggio base, senza i punti dell'origine">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {ABILITIES.map((a) => (
            <Field key={a} label={ABILITY_LABEL[a]} htmlFor={`car.${a}`}>
              <input
                id={`car.${a}`}
                name={`car.${a}`}
                type="number"
                min={1}
                max={30}
                defaultValue={c.abilities[a]}
                className={numClass}
              />
            </Field>
          ))}
        </div>

        {/* I tre punti dell'origine si indicano qui e li somma l'app. Le caselle
            sopra tengono il punteggio **base**: chi aveva già sommato i punti a
            mano deve togliergliili, altrimenti si contano due volte. */}
        <div className="mt-5 border-t border-rule pt-3">
          <p className="label-caps">Punti dell&apos;origine</p>
          {origine ? (
            <>
              <p className="mt-1 max-w-[62ch] text-[0.8125rem] text-ink-muted">
                {origineLabel} dà <strong>3 punti</strong>: +2 e +1 su due caratteristiche, oppure +1
                su tutte tre. Le caselle qui sopra sono il punteggio <strong>base</strong>: se ce li
                avevi già sommati dentro, togliglieli e indicali qui.
              </p>

              <ConcessioniOrigine backgroundId={background} />
              <div className="mt-3 flex flex-wrap gap-3">
                {origine.caratteristiche.map((a) => (
                  <Field key={a} label={ABILITY_LABEL[a as Ability]} htmlFor={`origine.${a}`}>
                    <select
                      id={`origine.${a}`}
                      name={`origine.${a}`}
                      value={String(punti[a as Ability] ?? 0)}
                      onChange={(e) =>
                        setPunti({ ...punti, [a]: Number(e.target.value) })
                      }
                      className={`${inputClass} w-24`}
                    >
                      <option value="0">—</option>
                      <option value="1">+1</option>
                      <option value="2">+2</option>
                    </select>
                  </Field>
                ))}
              </div>
              {/* Il conto lo dice mentre si compila: scoprirlo al salvataggio
                  vuol dire tornare su e ricontare. */}
              <p
                className={`mt-2 text-[0.875rem] ${erroreOrigine ? "text-danger" : "text-ink-muted"}`}
                role={erroreOrigine ? "alert" : undefined}
              >
                {erroreOrigine ?? `Distribuiti ${totaleOrigine} punti su 3.`}
              </p>
            </>
          ) : (
            <p className="mt-1 max-w-[62ch] text-[0.8125rem] text-ink-muted">
              Scegli un background: i tre punti dell&apos;origine si distribuiscono fra le
              caratteristiche che indica lui.
            </p>
          )}
        </div>
      </Section>

      {/* Dopo i punteggi e prima dei tiri salvezza: è l'ordine in cui si
          compila, e gli ASI cambiano proprio i numeri di sopra. Il blocco non
          compare finché non si arriva al 4°. */}
      <Section title="Aumenti dei punteggi">
        <AsiRows c={c} />
        <p className="mt-2 max-w-[62ch] text-[0.8125rem] text-ink-muted">
          Uno per ogni livello che lo concede: 4°, 8°, 12° e 16°, e per il Guerriero anche 6° e 14°.
          A ognuno si mettono <strong>+2 su una caratteristica o +1 su due</strong>, oppure si
          scrive il talento preso al loro posto.
        </p>
      </Section>

      <Section title="Tiri Salvezza">
        <div className="grid gap-3 sm:grid-cols-2">
          {ABILITIES.map((a) => (
            <div key={a} className="flex items-center justify-between gap-3 border-b border-rule pb-2">
              <span className="text-[0.9375rem]">{ABILITY_LABEL[a]}</span>
              <ProficiencySelect name={`ts.${a}`} value={c.saves[a]} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Abilità">
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-x-8">
          {(Object.keys(SKILLS) as SkillId[]).map((s) => (
            <div key={s} className="flex items-center justify-between gap-3 border-b border-rule pb-2">
              <span className="text-[0.9375rem]">
                {SKILLS[s].label} <span className="label-caps">{SKILLS[s].ability}</span>
              </span>
              <ProficiencySelect name={`skill.${s}`} value={c.skills[s] ?? 0} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Difesa e movimento">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Armatura" htmlFor="armatura">
            <select id="armatura" name="armatura" defaultValue={c.armor ?? ""} className={inputClass}>
              <option value="">Nessuna</option>
              {(Object.keys(ARMORS) as ArmorId[]).map((k) => (
                <option key={k} value={k}>
                  {ARMORS[k].label} ({ARMORS[k].type})
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Caratteristica per la CA"
            htmlFor="caCaratteristica"
            hint="Di norma Destrezza. Iron Chin del Pugilist usa Costituzione al suo posto."
          >
            <select
              id="caCaratteristica"
              name="caCaratteristica"
              defaultValue={caAbilities.primary}
              className={inputClass}
            >
              {ABILITIES.map((ab) => (
                <option key={ab} value={ab}>
                  {ABILITY_LABEL[ab]}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Difesa senza Armatura"
            htmlFor="caExtra"
            hint="Seconda caratteristica sommata solo a torso nudo. Barbaro: Costituzione. Monaco: Saggezza."
          >
            <select
              id="caExtra"
              name="caExtra"
              defaultValue={caAbilities.extra ?? ""}
              className={inputClass}
            >
              <option value="">Nessuna</option>
              {ABILITIES.map((ab) => (
                <option key={ab} value={ab}>
                  {ABILITY_LABEL[ab]}
                </option>
              ))}
            </select>
          </Field>

          <label className="flex min-h-11 items-center gap-2.5 self-end">
            <input
              name="caExtraSenzaScudo"
              type="checkbox"
              defaultChecked={caAbilities.extraNoShield}
              className="size-5 accent-[var(--color-accent)]"
            />
            <span className="text-[0.9375rem]">Decade con lo scudo (Monaco)</span>
          </label>

          <Field label="Bonus CA" htmlFor="bonusCa" hint="Incantesimi, oggetti, capacità.">
            <input id="bonusCa" name="bonusCa" type="number" defaultValue={c.acBonus ?? 0} className={numClass} />
          </Field>

          <Field label="Velocità (metri)" htmlFor="velocita">
            <input
              id="velocita"
              name="velocita"
              type="number"
              min={0}
              defaultValue={c.baseSpeed}
              className={numClass}
            />
          </Field>

          <label className="flex min-h-11 items-center gap-2.5 self-end">
            <input
              name="scudo"
              type="checkbox"
              defaultChecked={c.shield}
              className="size-5 accent-[var(--color-accent)]"
            />
            <span className="text-[0.9375rem]">Scudo impugnato</span>
          </label>
        </div>
      </Section>

      <Section title="Punti Ferita">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Attuali" htmlFor="pfAttuali">
            <input
              id="pfAttuali"
              name="pfAttuali"
              type="number"
              min={0}
              defaultValue={c.hp.current}
              className={numClass}
            />
          </Field>
          <Field label="Temporanei" htmlFor="pfTemporanei">
            <input
              id="pfTemporanei"
              name="pfTemporanei"
              type="number"
              min={0}
              defaultValue={c.hp.temp}
              className={numClass}
            />
          </Field>
          <Field label="Massimi tirati" htmlFor="pfTirati" hint="Lascia 0 per usare il calcolo automatico.">
            <input
              id="pfTirati"
              name="pfTirati"
              type="number"
              min={0}
              defaultValue={c.hp.rolledMax ?? 0}
              className={numClass}
            />
          </Field>
        </div>
      </Section>

      <Section title="Stato">
        <Field label="Esaurimento" htmlFor="esaurimento" hint="Ogni livello: −2 ai tiri di d20. A 6 il personaggio muore.">
          <input
            id="esaurimento"
            name="esaurimento"
            type="number"
            min={0}
            max={EXHAUSTION_MAX}
            defaultValue={c.exhaustion}
            className={`${numClass} max-w-24`}
          />
        </Field>

        <fieldset className="mt-4">
          <legend className="label-caps mb-2">Condizioni attive</legend>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
            {CONDITIONS.map((cond) => (
              <label key={cond} className="flex min-h-11 items-center gap-2.5">
                <input
                  name="condizione"
                  type="checkbox"
                  value={cond}
                  defaultChecked={c.conditions.includes(cond)}
                  className="size-5 accent-[var(--color-accent)]"
                />
                <span className="text-[0.875rem]">{cond}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      <Section title="Competenze">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Armi" htmlFor="armi" hint="Una per riga.">
            <textarea
              id="armi"
              name="armi"
              rows={4}
              defaultValue={c.proficiencies.armi.join("\n")}
              className={`${inputClass} min-h-24 py-2`}
            />
          </Field>
          <Field label="Armature" htmlFor="armature" hint="Una per riga.">
            <textarea
              id="armature"
              name="armature"
              rows={4}
              defaultValue={c.proficiencies.armature.join("\n")}
              className={`${inputClass} min-h-24 py-2`}
            />
          </Field>
          <Field label="Strumenti" htmlFor="strumenti" hint="Uno per riga.">
            <textarea
              id="strumenti"
              name="strumenti"
              rows={4}
              defaultValue={c.proficiencies.strumenti.join("\n")}
              className={`${inputClass} min-h-24 py-2`}
            />
          </Field>
        </div>

        <fieldset className="mt-4">
          <legend className="label-caps mb-2">Lingue</legend>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
            {[...LANGUAGES.standard, ...LANGUAGES.rare].map((lang) => (
              <label key={lang} className="flex min-h-11 items-center gap-2.5">
                <input
                  name="lingua"
                  type="checkbox"
                  value={lang}
                  defaultChecked={c.proficiencies.lingue.includes(lang)}
                  className="size-5 accent-[var(--color-accent)]"
                />
                <span className="text-[0.875rem]">{lang}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </Section>

      <Section title="Attacchi">
        <AttackRows attacks={c.attacks} />
      </Section>

      <Section title="Incantesimi" aside="slot e CD si calcolano dalla classe">
        <SpellRows spells={c.spells} />
      </Section>

      <Section title="Privilegi e capacità">
        <FeatureRows features={c.features} />
      </Section>

      <Section title="Equipaggiamento">
        <InventoryRows items={c.inventory} />
      </Section>

      <Section title="Valuta">
        <div className="grid grid-cols-5 gap-2">
          {(Object.keys(CURRENCY) as CurrencyId[]).map((k) => (
            <Field key={k} label={k.toUpperCase()} htmlFor={`valuta.${k}`}>
              <input
                id={`valuta.${k}`}
                name={`valuta.${k}`}
                type="number"
                min={0}
                defaultValue={c.currency[k] ?? 0}
                className={numClass}
              />
            </Field>
          ))}
        </div>
      </Section>

      <Section title="Personaggio">
        <div className="grid gap-4 sm:grid-cols-2">
          <Testo name="tratti" label="Tratti della personalità" value={c.personality} />
          <Testo name="ideali" label="Ideali" value={c.ideals} />
          <Testo name="legami" label="Legami" value={c.bonds} />
          <Testo name="difetti" label="Difetti" value={c.flaws} />
          <Testo name="storia" label="Storia" value={c.backstory} rows={6} className="sm:col-span-2" />
          <Testo name="alleati" label="Alleati e organizzazioni" value={c.allies} />
          <Testo name="note" label="Note" value={c.notes} />
          {/* Solo per i PNG. Su una scheda di giocatore un campo «note pubbliche»
              sarebbe peggio che inutile: farebbe credere che le proprie note
              siano condivise col party. */}
          {kind === "png" ? (
            <Testo
              name="notePubbliche"
              label="Note pubbliche — le vedono i giocatori"
              value={c.publicNotes}
              rows={4}
              className="sm:col-span-2"
            />
          ) : null}
        </div>
      </Section>

      <CreditiSrd />

      {/* Barra fissa: su mobile il salvataggio non deve richiedere di scorrere fino in fondo. */}
      <div className="fixed inset-x-0 bottom-0 border-t-2 border-ink bg-paper px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          <button
            type="submit"
            disabled={inCorso}
            className="min-h-12 flex-1 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
          >
            {inCorso ? "Salvo…" : "Salva"}
          </button>
          <Link
            href={`/scheda/${id}`}
            className="flex min-h-12 items-center rounded-md border border-rule-strong px-4 text-[0.9375rem] font-semibold"
          >
            Annulla
          </Link>
        </div>
        {stato.errore ? (
          <p role="alert" className="mx-auto mt-2 max-w-4xl text-[0.875rem] text-danger">
            {stato.errore}
          </p>
        ) : null}
      </div>
    </form>
  );
}

function Testo({
  name,
  label,
  value,
  rows = 3,
  className = "",
}: {
  name: string;
  label: string;
  value?: string;
  rows?: number;
  className?: string;
}) {
  return (
    <Field label={label} htmlFor={name} className={className}>
      <textarea
        id={name}
        name={name}
        rows={rows}
        defaultValue={value ?? ""}
        className={`${inputClass} min-h-20 py-2 font-prose leading-relaxed`}
      />
    </Field>
  );
}

/**
 * I tratti della specie scelta, con taglia e velocità.
 *
 * L'Aasimar non è nell'SRD e i suoi tratti arrivano coi soli nomi: `ElencoManuale`
 * li rende come righe non apribili da sé, quindi qui non serve distinguere.
 */
function PannelloSpecie({ speciesId }: { speciesId: string }) {
  const testo = useTestoSrd();

  if (!speciesId) return null;
  const dati = speciesTraits(speciesId);
  if (!dati) return null;

  const label = SPECIES[speciesId as keyof typeof SPECIES] ?? speciesId;

  return (
    <div className="mt-4 flex flex-col gap-2 rounded-md bg-paper-sunken p-3">
      <p className="label-caps">
        {dati.taglia} · {dati.velocita}
      </p>
      <ElencoManuale
        group={{ source: label, term: label, items: dati.tratti }}
        testoDi={testo ? (k) => testo[k] : undefined}
      />
    </div>
  );
}

/**
 * Cosa concede il background, oltre ai punti d'origine che il blocco intorno fa
 * già distribuire.
 *
 * Sono dati che il form aveva già in mano e non leggeva: `origine` era di fatto
 * `BACKGROUND_GRANTS[background]`, con `abilita`, `strumento` e `talento` dentro.
 */
function ConcessioniOrigine({ backgroundId }: { backgroundId: string }) {
  const dati = backgroundId ? backgroundOf(backgroundId) : null;
  if (!dati) return null;

  const righe = [
    dati.skills.length > 0
      ? { label: "Competenze", value: dati.skills.map((s) => SKILLS[s].label).join(", ") }
      : null,
    dati.tool ? { label: "Strumento", value: dati.tool } : null,
    dati.feat ? { label: "Talento", value: dati.feat } : null,
  ].filter((r): r is { label: string; value: string } => r !== null);

  if (righe.length === 0) return null;

  return (
    <dl className="mt-3 flex flex-col gap-1 rounded-md bg-paper-sunken p-3">
      {righe.map((r) => (
        <div key={r.label} className="flex flex-wrap gap-x-2">
          <dt className="label-caps">{r.label}</dt>
          <dd className="text-[0.9375rem]">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}
