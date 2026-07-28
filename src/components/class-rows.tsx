"use client";

import { useState } from "react";
import { ElencoManuale, Field, inputClass, numClass } from "@/components/ui";
import { RepeatableList } from "@/components/repeatable";
import {
  CLASSE_VUOTA,
  CUSTOM_ID,
  CustomClassFields,
  FUORI_MANUALE,
} from "@/components/custom-class";
import { useTestoSrd } from "@/components/use-testo-srd";
import { classInfo, type ClassInfo, type ClassLevel } from "@/game/character.ts";
import { CASTER_LABEL, CLASSES, type ClassId } from "@/game/data.ts";
import { classFeatures } from "@/game/manual.ts";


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
                          ? { classId: CUSTOM_ID, custom: row.custom ?? CLASSE_VUOTA }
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
                  custom={row.custom ?? CLASSE_VUOTA}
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
    CASTER_LABEL[dati.caster],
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
