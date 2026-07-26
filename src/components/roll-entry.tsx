"use client";

import { useState, useTransition } from "react";
import { applicaTiroMorte } from "@/app/actions";
import { inputClass, numClass, sign } from "@/components/ui";
import { isValidD20, resolveRoll, type RollKind } from "@/game/d20.ts";

/**
 * I dadi si tirano sul tavolo: qui si dichiara il numero uscito.
 *
 * L'app somma i bonus, che conosce già, e dice cosa comporta il tiro. Il valore
 * aggiunto non è la somma, è ricordarsi degli 1 e dei 20 quando la stanza urla.
 */

export type RollOption = { label: string; bonus: number; kind: RollKind; group: string };

export function RollCalculator({ options }: { options: RollOption[] }) {
  const [scelta, setScelta] = useState(0);
  const [dado, setDado] = useState("");

  const opzione = options[scelta] ?? options[0];
  const naturale = Number(dado);
  const valido = dado !== "" && isValidD20(naturale);
  const esito = valido && opzione ? resolveRoll(opzione.kind, naturale, opzione.bonus) : null;

  if (options.length === 0) return null;

  // Le voci arrivano già raggruppate: un `select` con optgroup è più veloce da
  // scorrere al telefono di quaranta righe piatte.
  const gruppi = [...new Set(options.map((o) => o.group))];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-44 flex-1 flex-col gap-1">
          <span className="label-caps">Cosa tiri</span>
          <select
            value={scelta}
            onChange={(e) => setScelta(Number(e.target.value))}
            className={inputClass}
          >
            {gruppi.map((g) => (
              <optgroup key={g} label={g}>
                {options.map((o, i) =>
                  o.group === g ? (
                    <option key={i} value={i}>
                      {o.label} ({sign(o.bonus)})
                    </option>
                  ) : null,
                )}
              </optgroup>
            ))}
          </select>
        </label>

        <label className="flex w-24 flex-col gap-1">
          <span className="label-caps">Il d20</span>
          <input
            type="number"
            min={1}
            max={20}
            inputMode="numeric"
            value={dado}
            onChange={(e) => setDado(e.target.value)}
            placeholder="—"
            className={numClass}
          />
        </label>

        {dado !== "" ? (
          <button
            type="button"
            onClick={() => setDado("")}
            className="min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold"
          >
            Pulisci
          </button>
        ) : null}
      </div>

      {dado !== "" && !valido ? (
        <p role="alert" className="text-[0.875rem] text-danger">
          Un d20 dà un numero da 1 a 20.
        </p>
      ) : null}

      {esito ? (
        <div
          className={`border-t-2 pt-2 ${
            esito.critical ? "border-heal" : esito.fumble ? "border-danger" : "border-rule-strong"
          }`}
        >
          <p className="num flex items-baseline gap-2">
            <span className="text-[2.75rem] leading-none font-bold tabular-nums">{esito.total}</span>
            <span className="text-[0.875rem] text-ink-muted">
              {esito.natural} sul dado {sign(esito.bonus)}
            </span>
          </p>
          {/* L'esito è una frase: "20" da solo non dice cosa fare dei danni. */}
          <p className="mt-1 text-[0.9375rem] font-semibold">{esito.note}</p>
        </div>
      ) : null}
    </div>
  );
}

/** Tiro contro la morte: scritto qui, applicato alla scheda dal server. */
export function DeathRollEntry({ characterId }: { characterId: string }) {
  const [dado, setDado] = useState("");
  const [inCorso, start] = useTransition();

  const naturale = Number(dado);
  const valido = dado !== "" && isValidD20(naturale);

  return (
    <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-rule pt-3" data-print="hide">
      <label className="flex w-28 flex-col gap-1">
        <span className="label-caps">Il d20</span>
        <input
          type="number"
          min={1}
          max={20}
          inputMode="numeric"
          value={dado}
          onChange={(e) => setDado(e.target.value)}
          placeholder="—"
          className={numClass}
        />
      </label>
      <button
        type="button"
        disabled={!valido || inCorso}
        onClick={() =>
          start(() => {
            void applicaTiroMorte(characterId, naturale);
            setDado("");
          })
        }
        className="min-h-11 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent disabled:opacity-40"
      >
        Registra il tiro
      </button>
      <p className="w-full text-[0.75rem] text-ink-faint">
        Il 20 riporta a 1 punto ferita, l&apos;1 conta come due fallimenti, e l&apos;esaurimento
        penalizza anche questo tiro.
      </p>
    </div>
  );
}
