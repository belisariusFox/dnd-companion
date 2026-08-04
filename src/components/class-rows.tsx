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
import { classFeatures, subclassFeatures, subclassesFor } from "@/game/manual.ts";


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

                <Sottoclasse
                  classId={row.classId}
                  valore={row.subclass ?? ""}
                  onChange={(subclass) => patch({ subclass })}
                />
              </div>

              {fuoriManuale ? (
                <CustomClassFields
                  custom={row.custom ?? CLASSE_VUOTA}
                  onChange={(custom) => patch({ custom })}
                />
              ) : (
                <PannelloClasse
                  classId={row.classId}
                  level={row.level}
                  subclass={row.subclass ?? ""}
                />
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
function PannelloClasse({
  classId,
  level,
  subclass,
}: {
  classId: string;
  level: number;
  /** Scelta adesso nel select accanto: i suoi privilegi compaiono qui sotto. */
  subclass: string;
}) {
  const [tuttiLivelli, setTuttiLivelli] = useState(false);
  const testo = useTestoSrd();

  // Stessa lettura difensiva di `classInfo`: qui `classId` può essere qualsiasi
  // stringa, comprese quelle delle classi fuori manuale.
  const dati = (CLASSES as Record<string, ClassInfo | undefined>)[classId];
  if (!dati) return null;

  // Classe e sottoclasse insieme, come sulla scheda: è il pannello che serve a
  // decidere, e «cosa mi dà questa scelta» è la domanda che si sta facendo.
  const fino = tuttiLivelli ? 20 : level;
  const voci = [
    ...classFeatures(classId, fino),
    ...subclassFeatures(classId, subclass, fino),
  ].sort((a, b) => (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name, "en"));
  if (voci.length === 0) return null;

  const totale = classFeatures(classId, 20).length + subclassFeatures(classId, subclass, 20).length;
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
        group={{
          source: `${dati.label} ${level}${subclass ? ` · ${subclass}` : ""}`,
          term: dati.label,
          items: voci,
        }}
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

/** Valore del select per una sottoclasse che l'app non conosce. */
const ALTRA = "__altra";

/**
 * La sottoclasse: un select delle note, più il campo libero per le altre.
 *
 * L'SRD copre **una sottoclasse per classe** e il PHB ne ha quattro, quindi un
 * select chiuso taglierebbe fuori tre giocatori su quattro. Il campo libero
 * resta la strada per tutte le altre, e chi sceglie una nota si porta dietro i
 * suoi privilegi nell'elenco «Dal manuale».
 *
 * Il valore salvato è sempre l'**etichetta**, non una chiave: le schede scritte
 * prima di questa tabella continuano a funzionare senza migrazione, e
 * `subclassFeatures` le riabbina per nome.
 */
function Sottoclasse({
  classId,
  valore,
  onChange,
}: {
  classId: string;
  valore: string;
  onChange: (v: string) => void;
}) {
  const note = subclassesFor(classId);
  const conosciuta = note.some((s) => s.name.trim().toLowerCase() === valore.trim().toLowerCase());
  // Fuori elenco *e* non vuoto: una scheda che ha già «College of Swords» dentro
  // deve aprirsi sul campo libero con il testo, non su «— nessuna —».
  const [libera, setLibera] = useState(valore !== "" && !conosciuta);

  if (note.length === 0) {
    return (
      <Field label="Sottoclasse" className="min-w-36 flex-1">
        {/* Nessun dato per questa classe: resta com'era. */}
        <input value={valore} onChange={(e) => onChange(e.target.value)} className={inputClass} />
      </Field>
    );
  }

  return (
    <Field label="Sottoclasse" className="min-w-36 flex-1">
      {libera ? (
        <div className="flex gap-2">
          <input
            value={valore}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Nome della sottoclasse"
            className={inputClass}
          />
          <button
            type="button"
            onClick={() => {
              setLibera(false);
              onChange("");
            }}
            className="label-caps min-h-11 shrink-0 rounded-md border border-rule px-2 transition-colors duration-150 hover:border-accent hover:text-accent"
          >
            elenco
          </button>
        </div>
      ) : (
        <select
          value={conosciuta ? valore : ""}
          onChange={(e) => {
            if (e.target.value === ALTRA) {
              setLibera(true);
              onChange("");
              return;
            }
            onChange(e.target.value);
          }}
          className={inputClass}
        >
          <option value="">— nessuna —</option>
          {note.map((s) => (
            <option key={s.key} value={s.name}>
              {s.name}
            </option>
          ))}
          {/* L'SRD ne dà una per classe: senza questa voce le altre tre del
              manuale non sarebbero scrivibili in nessun modo. */}
          <option value={ALTRA}>altra, la scrivo io…</option>
        </select>
      )}
    </Field>
  );
}

