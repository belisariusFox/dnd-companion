"use client";

import { useState, type ReactNode } from "react";

/**
 * Lista ripetibile: aggiungi, rimuovi, modifica.
 *
 * Il contenuto viaggia come JSON in un campo nascosto invece che con array
 * paralleli di input: una checkbox non spuntata non viene inviata, quindi gli
 * indici si disallineerebbero appena c'è un booleano nella riga.
 * La server action valida ogni voce: il JSON che arriva è comunque input non
 * fidato, esattamente come un campo di testo.
 */
export function RepeatableList<T>({
  name,
  initial,
  empty,
  addLabel,
  renderRow,
  labelOf,
  onChange,
}: {
  name: string;
  initial: T[];
  empty: () => T;
  addLabel: string;
  renderRow: (item: T, patch: (change: Partial<T>) => void, index: number) => ReactNode;
  labelOf?: (item: T) => string;
  /** Per chi deve leggere le righe mentre si digita (es. totale dei livelli). */
  onChange?: (rows: T[]) => void;
}) {
  const [rows, setRows] = useState<T[]>(initial);

  const update = (next: T[]) => {
    setRows(next);
    onChange?.(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name={name} value={JSON.stringify(rows)} />

      {rows.length === 0 ? (
        <p className="text-[0.875rem] text-ink-faint">Niente, per ora.</p>
      ) : (
        rows.map((row, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2 border-b border-rule pb-3">
            {renderRow(row, (change) => update(rows.map((r, j) => (j === i ? { ...r, ...change } : r))), i)}
            <button
              type="button"
              onClick={() => update(rows.filter((_, j) => j !== i))}
              aria-label={labelOf ? `Rimuovi ${labelOf(row)}` : `Rimuovi riga ${i + 1}`}
              className="size-11 shrink-0 rounded-md border border-rule-strong text-[1.125rem] transition-colors duration-150 hover:border-danger hover:text-danger"
            >
              −
            </button>
          </div>
        ))
      )}

      <button
        type="button"
        onClick={() => update([...rows, empty()])}
        className="min-h-11 self-start rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent"
      >
        + {addLabel}
      </button>
    </div>
  );
}

/** Casella con etichetta a fianco, per i booleani dentro le righe. */
export function CheckField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 shrink-0 items-center gap-2">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-5 accent-[var(--color-accent)]"
      />
      <span className="text-[0.8125rem]">{label}</span>
    </label>
  );
}
