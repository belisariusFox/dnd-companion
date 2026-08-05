"use client";

import { useState } from "react";
import { Field, inputClass, numClass } from "@/components/ui";
import { classInfo, type AsiScelta, type Character } from "@/game/character.ts";
import { ABILITIES, ABILITY_LABEL, type Ability } from "@/game/data.ts";
import { asiBoostsError, asiSlots } from "@/game/manual.ts";

/**
 * Gli Aumenti dei Punteggi di Caratteristica, uno per livello raggiunto.
 *
 * I livelli non si scelgono: li deriva `asiSlots` dai privilegi di classe, e
 * salendo di livello ne compare uno nuovo da sé — come già succede all'elenco
 * «Dal manuale». Scendendo sparisce, e i suoi punti con lui, perché
 * `abilityScore` somma solo quello che resta nella lista salvata.
 *
 * Regola 2024: a quel livello si prende **il talento Ability Score Improvement
 * oppure un altro talento**. Qui le due strade sono due campi: i punti entrano
 * nei calcoli, il talento è testo libero perché l'SRD ne copre due su una
 * quindicina, e un elenco di due sembrerebbe completo senza esserlo.
 */
export function AsiRows({ c }: { c: Character }) {
  const slots = asiSlots(c);
  const [scelte, setScelte] = useState<AsiScelta[]>(c.asi ?? []);

  if (slots.length === 0) return null;

  const perSlot = (classId: string, level: number) =>
    scelte.find((s) => s.classId === classId && s.level === level);

  const aggiorna = (classId: string, level: number, patch: Partial<AsiScelta>) =>
    setScelte((prima) => {
      const resto = prima.filter((s) => !(s.classId === classId && s.level === level));
      const corrente = prima.find((s) => s.classId === classId && s.level === level);
      const nuova: AsiScelta = { classId, level, ...corrente, ...patch };

      // Una voce svuotata esce dalla lista invece di restare come oggetto vuoto:
      // è la stessa regola che applica `parseAsi` leggendo dal database.
      const vuota = !nuova.feat?.trim() && Object.values(nuova.boosts ?? {}).every((v) => !v);
      return vuota ? resto : [...resto, nuova];
    });

  return (
    <div className="flex flex-col gap-3">
      {/* Un campo solo per tutta la lista, come per classi e inventario: il
          server la rilegge con `parseAsi`, che non si fida di niente. */}
      <input type="hidden" name="asi" value={JSON.stringify(scelte)} />

      {slots.map(({ classId, level }) => {
        const scelta = perSlot(classId, level);
        const boosts = scelta?.boosts ?? {};
        const errore = asiBoostsError(boosts);
        const totale = Object.values(boosts).reduce((n, v) => n + (v ?? 0), 0);
        const etichetta = classInfo({ classId, level }).label;

        return (
          <div
            key={`${classId}:${level}`}
            className="flex flex-col gap-2 rounded-md bg-paper-sunken p-3"
          >
            <p className="label-caps text-ink">
              {etichetta} {level}
              <span className="ml-2 font-normal text-ink-muted">
                {totale > 0 ? `${totale} su 2 punti` : scelta?.feat ? "talento" : "da scegliere"}
              </span>
            </p>

            <div className="flex flex-wrap gap-2">
              {/* La sigla e non il nome per esteso: sei campi da `w-20` e
                  «INTELLIGENZA» sopra uno di essi finiva addosso a «SAGGEZZA».
                  Le sigle sono già quelle che la scheda mostra accanto alla CA,
                  e il nome intero resta nell'`aria-label`. */}
              {ABILITIES.map((a) => (
                <Field key={a} label={a.toUpperCase()} className="w-20">
                  <input
                    type="number"
                    min={0}
                    max={2}
                    inputMode="numeric"
                    aria-label={`${ABILITY_LABEL[a]}, ${etichetta} ${level}`}
                    value={boosts[a] ?? ""}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      const puliti: Partial<Record<Ability, number>> = { ...boosts };
                      if (n === 1 || n === 2) puliti[a] = n;
                      else delete puliti[a];
                      aggiorna(classId, level, { boosts: puliti });
                    }}
                    placeholder="—"
                    className={numClass}
                  />
                </Field>
              ))}
            </div>

            <Field label="Oppure un talento" className="max-w-sm">
              <input
                value={scelta?.feat ?? ""}
                onChange={(e) => aggiorna(classId, level, { feat: e.target.value })}
                placeholder="Nome del talento"
                className={inputClass}
              />
            </Field>

            {errore ? (
              <p role="alert" className="text-[0.875rem] text-danger">
                {errore}
              </p>
            ) : null}
            {/* Non è un errore da bloccare: le regole dicono «l'uno o l'altro»,
                ma chi sta compilando può passare da una strada all'altra e
                vedersele entrambe per un attimo. */}
            {totale > 0 && scelta?.feat?.trim() ? (
              <p className="text-[0.875rem] text-warn">
                Hai messo sia i punti sia un talento: al tavolo se ne prende uno solo.
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
