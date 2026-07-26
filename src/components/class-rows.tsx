"use client";

import { useState } from "react";
import { Field, inputClass, numClass } from "@/components/ui";
import { RepeatableList } from "@/components/repeatable";
import { CLASSES, type ClassId } from "@/game/data.ts";
import type { ClassLevel } from "@/game/character.ts";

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
        labelOf={(row) => CLASSES[row.classId].label}
        onChange={setRows}
        renderRow={(row, patch) => (
          <>
            <Field label="Classe" className="min-w-40 flex-1">
              <select
                value={row.classId}
                onChange={(e) => patch({ classId: e.target.value as ClassId })}
                className={inputClass}
              >
                {(Object.keys(CLASSES) as ClassId[]).map((id) => (
                  <option key={id} value={id}>
                    {CLASSES[id].label}
                  </option>
                ))}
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

            <Field label="Sottoclasse" className="min-w-40 flex-1">
              {/* Testo libero: i nomi cambiano fra edizione inglese e italiana. */}
              <input
                value={row.subclass ?? ""}
                onChange={(e) => patch({ subclass: e.target.value })}
                className={inputClass}
              />
            </Field>
          </>
        )}
      />

      <span className={`label-caps self-end ${total > 20 ? "text-danger" : ""}`}>
        {total > 20 ? `${total} livelli: oltre il massimo di 20` : `${total} livelli in totale`}
      </span>
    </div>
  );
}
