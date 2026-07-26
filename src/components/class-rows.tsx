"use client";

import { useState } from "react";
import { Field, inputClass, numClass } from "@/components/ui";
import { CLASSES, type ClassId } from "@/game/data.ts";
import type { ClassLevel } from "@/game/character.ts";

/**
 * Righe di classe per il multiclasse. Tre array paralleli nel form
 * (`classeId`, `classeLivello`, `classeSottoclasse`): `getAll` li restituisce
 * in ordine, quindi si ricompongono per indice senza nomi indicizzati.
 *
 * I campi sono controllati, non uncontrolled: il totale dei livelli deve
 * cambiare mentre si digita, altrimenti l'avviso sul massimo di 20 non serve
 * a niente.
 */
export function ClassRows({ classes }: { classes: ClassLevel[] }) {
  const [rows, setRows] = useState<ClassLevel[]>(
    classes.length > 0 ? classes : [{ classId: "guerriero", level: 1 }],
  );

  const patch = (i: number, change: Partial<ClassLevel>) =>
    setRows((r) => r.map((row, j) => (j === i ? { ...row, ...change } : row)));

  const add = () => setRows((r) => [...r, { classId: "guerriero", level: 1 }]);
  const remove = (i: number) => setRows((r) => (r.length > 1 ? r.filter((_, j) => j !== i) : r));

  const total = rows.reduce((sum, r) => sum + r.level, 0);

  return (
    <div className="flex flex-col gap-3">
      {rows.map((row, i) => (
        <div key={i} className="flex flex-wrap items-end gap-2 border-b border-rule pb-3 last:border-b-0">
          <Field label="Classe" className="min-w-40 flex-1">
            <select
              name="classeId"
              value={row.classId}
              onChange={(e) => patch(i, { classId: e.target.value as ClassId })}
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
              name="classeLivello"
              type="number"
              min={1}
              max={20}
              value={row.level}
              onChange={(e) => patch(i, { level: Number(e.target.value) || 1 })}
              className={numClass}
            />
          </Field>

          <Field label="Sottoclasse" className="min-w-40 flex-1">
            {/* Testo libero: i nomi delle sottoclassi cambiano fra edizione inglese e italiana. */}
            <input
              name="classeSottoclasse"
              value={row.subclass ?? ""}
              onChange={(e) => patch(i, { subclass: e.target.value })}
              className={inputClass}
            />
          </Field>

          {rows.length > 1 ? (
            <button
              type="button"
              onClick={() => remove(i)}
              aria-label={`Rimuovi ${CLASSES[row.classId].label}`}
              className="size-11 shrink-0 rounded-md border border-rule-strong text-[1.125rem] transition-colors duration-150 hover:border-danger hover:text-danger"
            >
              −
            </button>
          ) : null}
        </div>
      ))}

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={add}
          className="min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
        >
          + Multiclasse
        </button>
        <span className={`label-caps ${total > 20 ? "text-danger" : ""}`}>
          {total > 20 ? `${total} livelli: oltre il massimo di 20` : `${total} livelli in totale`}
        </span>
      </div>
    </div>
  );
}
