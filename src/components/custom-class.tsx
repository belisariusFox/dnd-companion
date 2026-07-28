"use client";

import { Field, inputClass } from "@/components/ui";
import type { CustomClass } from "@/game/character.ts";
import { ABILITIES, ABILITY_LABEL, type Ability } from "@/game/data.ts";

/**
 * Le classi fuori dal manuale del giocatore: il Pugilist e simili.
 *
 * Sta in un file suo perché lo usano in due — le righe delle classi nel form di
 * modifica e il passo 2 del wizard — e nel wizard serviva perché senza di esso
 * chi ha una classe di terze parti restava bloccato: il select accettava solo le
 * dodici ufficiali e «Avanti» non si accendeva.
 */

/** Valore del select per una classe che non sta nel manuale. */
export const FUORI_MANUALE = "__custom";

/** ponytail: id fisso e non uno slug del nome. `classInfo` risolve dai dati nella riga, non dall'id. */
export const CUSTOM_ID = "fuori-manuale";

export const CLASSE_VUOTA: CustomClass = {
  label: "",
  hitDie: 8,
  saves: [],
  caster: "none",
  spellcastingAbility: null,
};

/**
 * I numeri di una classe di terze parti, non il testo dei suoi privilegi: quelli
 * vanno nell'elenco Privilegi, con il manuale sullo scaffale per il testo pieno.
 * Qui stanno solo i valori che entrano nei calcoli.
 */
export function CustomClassFields({
  custom,
  onChange,
}: {
  custom: CustomClass;
  onChange: (c: CustomClass) => void;
}) {
  const toggleSave = (ab: Ability) =>
    onChange({
      ...custom,
      saves: custom.saves.includes(ab)
        ? custom.saves.filter((s) => s !== ab)
        : [...custom.saves, ab],
    });

  return (
    <div className="flex flex-col gap-3 rounded-md bg-paper-sunken p-3">
      <p className="label-caps">Numeri della classe fuori manuale</p>

      <div className="flex flex-wrap items-end gap-2">
        <Field label="Nome" className="min-w-40 flex-1">
          <input
            value={custom.label}
            placeholder="Pugilist"
            onChange={(e) => onChange({ ...custom, label: e.target.value })}
            className={inputClass}
          />
        </Field>

        <Field label="Dado Vita" className="w-28">
          <select
            value={custom.hitDie}
            onChange={(e) => onChange({ ...custom, hitDie: Number(e.target.value) })}
            className={inputClass}
          >
            {[6, 8, 10, 12].map((d) => (
              <option key={d} value={d}>
                d{d}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Incantatore" className="w-40" hint="Decide gli slot.">
          <select
            value={custom.caster}
            onChange={(e) =>
              onChange({ ...custom, caster: e.target.value as CustomClass["caster"] })
            }
            className={inputClass}
          >
            <option value="none">Nessuno</option>
            <option value="full">Pieno</option>
            <option value="half">Metà</option>
            <option value="third">Un terzo</option>
            <option value="pact">Magia del Patto</option>
          </select>
        </Field>

        {custom.caster !== "none" ? (
          <Field label="Attributo" className="w-40">
            <select
              value={custom.spellcastingAbility ?? ""}
              onChange={(e) =>
                onChange({
                  ...custom,
                  spellcastingAbility: (e.target.value || null) as Ability | null,
                })
              }
              className={inputClass}
            >
              <option value="">—</option>
              {ABILITIES.map((ab) => (
                <option key={ab} value={ab}>
                  {ABILITY_LABEL[ab]}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
      </div>

      <fieldset>
        <legend className="label-caps mb-1">Tiri salvezza competenti</legend>
        <div className="flex flex-wrap gap-x-4">
          {ABILITIES.map((ab) => (
            <label key={ab} className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={custom.saves.includes(ab)}
                onChange={() => toggleSave(ab)}
                className="size-5 accent-[var(--color-accent)]"
              />
              <span className="text-[0.8125rem]">{ABILITY_LABEL[ab].slice(0, 3)}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
