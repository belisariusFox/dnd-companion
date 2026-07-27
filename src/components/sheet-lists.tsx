"use client";

import { CheckField, RepeatableList } from "@/components/repeatable";
import { Field, inputClass, numClass } from "@/components/ui";
import { ABILITIES, ABILITY_LABEL, DAMAGE_TYPES, FEATURE_SOURCES } from "@/game/data.ts";
import type { Attack, Feature, InventoryItem, Recharge, Spell } from "@/game/character.ts";

type Uses = NonNullable<Feature["uses"]>;

/** Estratto per non perdere il restringimento di tipo dentro le closure. */
function UsesFields({ uses, patch }: { uses: Uses; patch: (change: Partial<Feature>) => void }) {
  return (
    <>
      <Field label="Spesi" className="w-20">
        <input
          type="number"
          min={0}
          max={uses.max}
          value={uses.used}
          onChange={(e) => patch({ uses: { ...uses, used: Math.min(Number(e.target.value) || 0, uses.max) } })}
          className={numClass}
        />
      </Field>
      <Field label="Recupero" className="w-32">
        <select
          value={uses.recharge}
          onChange={(e) => patch({ uses: { ...uses, recharge: e.target.value as Recharge } })}
          className={inputClass}
        >
          <option value="breve">Riposo breve</option>
          <option value="lungo">Riposo lungo</option>
          <option value="nessuno">Nessuno</option>
        </select>
      </Field>
    </>
  );
}

const newId = () => crypto.randomUUID();

export function InventoryRows({ items }: { items: InventoryItem[] }) {
  return (
    <RepeatableList<InventoryItem>
      name="inventario"
      initial={items}
      empty={() => ({ id: newId(), name: "", qty: 1 })}
      addLabel="Oggetto"
      labelOf={(it) => it.name || "oggetto"}
      renderRow={(it, patch) => (
        <>
          <Field label="Oggetto" className="min-w-40 flex-1">
            <input value={it.name} onChange={(e) => patch({ name: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Quantità" className="w-20">
            <input
              type="number"
              min={0}
              value={it.qty}
              onChange={(e) => patch({ qty: Number(e.target.value) || 0 })}
              className={numClass}
            />
          </Field>
          <Field label="Peso (lb)" className="w-24">
            <input
              type="number"
              min={0}
              step="0.1"
              value={it.weight ?? 0}
              onChange={(e) => patch({ weight: Number(e.target.value) || 0 })}
              className={numClass}
            />
          </Field>
          <CheckField
            label="Indossato"
            checked={it.equipped ?? false}
            onChange={(v) => patch({ equipped: v })}
          />
        </>
      )}
    />
  );
}

export function AttackRows({ attacks }: { attacks: Attack[] }) {
  return (
    <RepeatableList<Attack>
      name="attacchi"
      initial={attacks}
      empty={() => ({ id: newId(), name: "", ability: "for", proficient: true })}
      addLabel="Attacco"
      labelOf={(a) => a.name || "attacco"}
      renderRow={(a, patch) => (
        <>
          <Field label="Nome" className="min-w-36 flex-1">
            <input value={a.name} onChange={(e) => patch({ name: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Caratteristica" className="w-32">
            <select
              value={a.ability}
              onChange={(e) => patch({ ability: e.target.value as Attack["ability"] })}
              className={inputClass}
            >
              {ABILITIES.map((ab) => (
                <option key={ab} value={ab}>
                  {ABILITY_LABEL[ab]}
                </option>
              ))}
            </select>
          </Field>
          {/* L'app non somma niente ai danni: qui va il totale, modificatore
              compreso. Il bonus qui sotto vale solo per il tiro di attacco. */}
          <Field label="Danni" className="w-28" hint="totale, mod. compreso">
            <input
              value={a.damage ?? ""}
              placeholder="1d8+3"
              onChange={(e) => patch({ damage: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Tipo" className="w-36">
            <select
              value={a.damageType ?? ""}
              onChange={(e) => patch({ damageType: e.target.value })}
              className={inputClass}
            >
              <option value="">—</option>
              {DAMAGE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Bonus" className="w-20">
            <input
              type="number"
              value={a.bonus ?? 0}
              onChange={(e) => patch({ bonus: Number(e.target.value) || 0 })}
              className={numClass}
            />
          </Field>
          <CheckField
            label="Competente"
            checked={a.proficient}
            onChange={(v) => patch({ proficient: v })}
          />
        </>
      )}
    />
  );
}

export function SpellRows({ spells }: { spells: Spell[] }) {
  return (
    <RepeatableList<Spell>
      name="incantesimi"
      initial={spells}
      empty={() => ({ id: newId(), name: "", level: 1, prepared: true })}
      addLabel="Incantesimo"
      labelOf={(s) => s.name || "incantesimo"}
      renderRow={(s, patch) => (
        <>
          <Field label="Nome" className="min-w-40 flex-1">
            <input value={s.name} onChange={(e) => patch({ name: e.target.value })} className={inputClass} />
          </Field>
          <Field label="Livello" className="w-28">
            <select
              value={s.level}
              onChange={(e) => patch({ level: Number(e.target.value) })}
              className={inputClass}
            >
              <option value={0}>Trucchetto</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <option key={n} value={n}>
                  {n}°
                </option>
              ))}
            </select>
          </Field>
          <CheckField label="Preparato" checked={s.prepared ?? false} onChange={(v) => patch({ prepared: v })} />
          <CheckField
            label="Concentrazione"
            checked={s.concentration ?? false}
            onChange={(v) => patch({ concentration: v })}
          />
          <CheckField label="Rituale" checked={s.ritual ?? false} onChange={(v) => patch({ ritual: v })} />

          <Field label="Testo" className="w-full" hint="Effetto in breve, scritto da te.">
            <textarea
              value={s.notes ?? ""}
              rows={2}
              onChange={(e) => patch({ notes: e.target.value })}
              className={`${inputClass} min-h-16 py-2 font-prose leading-relaxed`}
            />
          </Field>
        </>
      )}
    />
  );
}

export function FeatureRows({ features }: { features: Feature[] }) {
  return (
    <RepeatableList<Feature>
      name="privilegi"
      initial={features}
      empty={() => ({ id: newId(), name: "" })}
      addLabel="Privilegio"
      labelOf={(f) => f.name || "privilegio"}
      renderRow={(f, patch) => (
        <>
          <Field label="Nome" className="min-w-40 flex-1">
            <input value={f.name} onChange={(e) => patch({ name: e.target.value })} className={inputClass} />
          </Field>
          {/* `datalist` e non un select: l'origine raggruppa le voci sulla scheda,
              quindi conviene suggerire quelle standard, ma una classe di terze
              parti deve poter scrivere la sua. */}
          <Field label="Origine" className="w-36">
            <input
              value={f.source ?? ""}
              list="origini-privilegio"
              placeholder="Classe, Specie…"
              onChange={(e) => patch({ source: e.target.value })}
              className={inputClass}
            />
            <datalist id="origini-privilegio">
              {FEATURE_SOURCES.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          {/* Usi limitati: 0 in "massimo" significa capacità senza contatore. */}
          <Field label="Usi max" className="w-20">
            <input
              type="number"
              min={0}
              value={f.uses?.max ?? 0}
              onChange={(e) => {
                const max = Number(e.target.value) || 0;
                patch({
                  uses: max > 0 ? { max, used: Math.min(f.uses?.used ?? 0, max), recharge: f.uses?.recharge ?? "lungo" } : undefined,
                });
              }}
              className={numClass}
            />
          </Field>
          {f.uses ? <UsesFields uses={f.uses} patch={patch} /> : null}

          {/* Il testo lo scrivi tu: il manuale resta sullo scaffale, qui sta
              quello che ti serve leggere al tavolo senza aprirlo. */}
          <Field label="Testo" className="w-full" hint="Quello che ti serve durante il gioco.">
            <textarea
              value={f.notes ?? ""}
              rows={2}
              onChange={(e) => patch({ notes: e.target.value })}
              className={`${inputClass} min-h-16 py-2 font-prose leading-relaxed`}
            />
          </Field>
        </>
      )}
    />
  );
}
