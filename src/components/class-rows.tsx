"use client";

import { useEffect, useState } from "react";
import { ElencoManuale, Field, inputClass, numClass } from "@/components/ui";
import { RepeatableList } from "@/components/repeatable";
import {
  classInfo,
  type ClassInfo,
  type ClassLevel,
  type CustomClass,
} from "@/game/character.ts";
import { ABILITIES, ABILITY_LABEL, CLASSES, type Ability, type ClassId } from "@/game/data.ts";
import { classFeatures } from "@/game/manual.ts";

/** Valore del select per una classe che non sta nel manuale. */
const FUORI_MANUALE = "__custom";

/** ponytail: id fisso e non uno slug del nome. `classInfo` risolve dai dati nella riga, non dall'id. */
const CUSTOM_ID = "fuori-manuale";

const VUOTA: CustomClass = {
  label: "",
  hitDie: 8,
  saves: [],
  caster: "none",
  spellcastingAbility: null,
};

/**
 * Classi e livelli. Il totale deve aggiornarsi mentre si digita, quindi le
 * righe stanno in stato qui e non dentro RepeatableList: serve leggerle per
 * mostrare l'avviso sul massimo di 20 livelli.
 */
export function ClassRows({ classes }: { classes: ClassLevel[] }) {
  const [rows, setRows] = useState<ClassLevel[]>(
    classes.length > 0 ? classes : [{ classId: "guerriero", level: 1 }],
  );

  const total = rows.reduce((sum, r) => sum + r.level, 0);

  return (
    <div className="flex flex-col gap-2">
      <RepeatableList<ClassLevel>
        name="classi"
        initial={rows}
        empty={() => ({ classId: "guerriero", level: 1 })}
        addLabel="Multiclasse"
        labelOf={(row) => classInfo(row).label}
        onChange={setRows}
        renderRow={(row, patch) => {
          const fuoriManuale = !(row.classId in CLASSES);

          return (
            <div className="flex w-full flex-col gap-3">
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Classe" className="min-w-40 flex-1">
                  <select
                    value={fuoriManuale ? FUORI_MANUALE : row.classId}
                    onChange={(e) =>
                      patch(
                        e.target.value === FUORI_MANUALE
                          ? { classId: CUSTOM_ID, custom: row.custom ?? VUOTA }
                          : { classId: e.target.value, custom: undefined },
                      )
                    }
                    className={inputClass}
                  >
                    {(Object.keys(CLASSES) as ClassId[]).map((id) => (
                      <option key={id} value={id}>
                        {CLASSES[id].label}
                      </option>
                    ))}
                    <option value={FUORI_MANUALE}>Fuori manuale…</option>
                  </select>
                </Field>

                <Field label="Livello" className="w-20">
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={row.level}
                    onChange={(e) => patch({ level: Number(e.target.value) || 1 })}
                    className={numClass}
                  />
                </Field>

                <Field label="Sottoclasse" className="min-w-36 flex-1">
                  {/* Testo libero: i nomi cambiano fra edizione inglese e italiana. */}
                  <input
                    value={row.subclass ?? ""}
                    onChange={(e) => patch({ subclass: e.target.value })}
                    className={inputClass}
                  />
                </Field>
              </div>

              {fuoriManuale ? (
                <CustomClassFields
                  custom={row.custom ?? VUOTA}
                  onChange={(custom) => patch({ custom })}
                />
              ) : (
                <PannelloClasse classId={row.classId} level={row.level} />
              )}
            </div>
          );
        }}
      />

      <span className={`label-caps self-end ${total > 20 ? "text-danger" : ""}`}>
        {total > 20 ? `${total} livelli: oltre il massimo di 20` : `${total} livelli in totale`}
      </span>
    </div>
  );
}

/**
 * I numeri di una classe di terze parti, non il testo dei suoi privilegi: quelli
 * vanno nell'elenco Privilegi, con il manuale sullo scaffale per il testo pieno.
 * Qui stanno solo i valori che entrano nei calcoli.
 */
function CustomClassFields({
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

/**
 * Il testo dei privilegi, caricato solo quando serve.
 *
 * Sono ~90 KB: in un componente client un import normale li spedirebbe a chiunque
 * apra il form. Con `import()` il bundler li mette in un chunk suo e il browser lo
 * scarica quando il pannello compare. Nessuna configurazione: è una funzione del
 * linguaggio.
 *
 * Finché lo stato è `null` le voci restano righe semplici — i nomi si vedono
 * subito, il testo arriva un attimo dopo.
 */
function useTestoSrd() {
  const [testo, setTesto] = useState<Record<string, string> | null>(null);

  useEffect(() => {
    if (testo) return;
    let vivo = true;
    void import("@/game/srd-text.generated.ts").then((m) => {
      if (vivo) setTesto(m.SRD_TEXT);
    });
    return () => {
      vivo = false;
    };
  }, [testo]);

  return testo;
}

/** Le progressioni da lanciatore, in italiano: `caster` è una chiave, non testo. */
const INCANTATORE: Record<string, string> = {
  none: "non incantatore",
  full: "incantatore pieno",
  half: "mezzo incantatore",
  third: "incantatore di un terzo",
  pact: "Magia del Patto",
};

/**
 * Cosa dà questa classe a questo livello, mentre la si scegli.
 *
 * I numeri vengono da `CLASSES` in data.ts — già in italiano e già verificati — e
 * non dall'SRD, che li tiene dentro una tabella markdown e li lascia vuoti sulle
 * sottoclassi.
 */
function PannelloClasse({ classId, level }: { classId: string; level: number }) {
  const [tuttiLivelli, setTuttiLivelli] = useState(false);
  const testo = useTestoSrd();

  // Stessa lettura difensiva di `classInfo`: qui `classId` può essere qualsiasi
  // stringa, comprese quelle delle classi fuori manuale.
  const dati = (CLASSES as Record<string, ClassInfo | undefined>)[classId];
  if (!dati) return null;

  const voci = classFeatures(classId, tuttiLivelli ? 20 : level);
  if (voci.length === 0) return null;

  const totale = classFeatures(classId, 20).length;
  const numeri = [
    `d${dati.hitDie}`,
    dati.saves.length > 0 ? `TS ${dati.saves.map((s) => s.toUpperCase()).join(", ")}` : null,
    INCANTATORE[dati.caster],
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-col gap-2 rounded-md bg-paper-sunken p-3">
      <p className="label-caps">{numeri}</p>

      <ElencoManuale
        group={{ source: `${dati.label} ${level}`, term: dati.label, items: voci }}
        testoDi={testo ? (k) => testo[k] : undefined}
      />

      {totale > voci.length || tuttiLivelli ? (
        <button
          type="button"
          onClick={() => setTuttiLivelli((v) => !v)}
          className="label-caps self-start hover:text-accent"
        >
          {tuttiLivelli ? `◂ solo fino al livello ${level}` : `▸ mostra tutti i ${totale} livelli`}
        </button>
      ) : null}
    </div>
  );
}
