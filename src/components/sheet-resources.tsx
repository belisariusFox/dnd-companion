"use client";

import { useState, useTransition } from "react";
import {
  impostaConcentrazione,
  impostaIspirazione,
  recuperaDadoVita,
  riposoBreve,
  riposoLungo,
  segnaTiroMorte,
  spendiDadoVita,
  usaPrivilegio,
  usaSlot,
  usaSlotPatto,
} from "@/app/actions";
import { WikiLink, numClass, sign } from "@/components/ui";
import type { Feature } from "@/game/character.ts";
import type { DeathOutcome } from "@/game/resources.ts";
import { concentrationDC } from "@/game/rules.ts";

/**
 * Consumo delle risorse durante il gioco. Ogni controllo scrive subito: qui non
 * serve il ritardo dei PF, perché uno slot si spende una volta e non sette di fila.
 */

function useAzione() {
  const [inCorso, start] = useTransition();
  return [inCorso, (fn: () => Promise<unknown>) => start(() => void fn())] as const;
}

/**
 * Slot di un livello. Fino a sei si toccano i pallini: il pieno si spende, il
 * vuoto si recupera. Oltre sei conviene un contatore, contarli sarebbe più lento.
 */
export function SlotDots({
  characterId,
  level,
  total,
  used,
  patto = false,
}: {
  characterId: string;
  level: number;
  total: number;
  used: number;
  /** Magia del Patto: stessi pallini, altra tabella e altro riposo. */
  patto?: boolean;
}) {
  const [inCorso, azione] = useAzione();
  const disponibili = total - used;

  // Un solo interruttore fra le due tabelle: il resto del componente è identico.
  const spendi = (delta: number) =>
    patto ? usaSlotPatto(characterId, delta) : usaSlot(characterId, level, delta);
  const etichetta = patto ? `Patto ${level}°` : `${level}°`;
  const descrizione = patto ? `del patto (${level}° livello)` : `di ${level}° livello`;

  if (total > 6) {
    return (
      <div className="flex items-center gap-1.5">
        <span className="label-caps">{etichetta}</span>
        <MiniButton
          disabled={inCorso || disponibili === 0}
          onClick={() => azione(() => spendi(1))}
          label={`Spendi uno slot ${descrizione}`}
        >
          −
        </MiniButton>
        <span className="num text-[1rem] font-semibold tabular-nums">
          {disponibili}/{total}
        </span>
        <MiniButton
          disabled={inCorso || used === 0}
          onClick={() => azione(() => spendi(-1))}
          label={`Recupera uno slot ${descrizione}`}
        >
          +
        </MiniButton>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="label-caps">{etichetta}</span>
      <span className="flex gap-1">
        {Array.from({ length: total }, (_, i) => {
          const pieno = i < disponibili;
          return (
            <button
              key={i}
              type="button"
              disabled={inCorso}
              onClick={() => azione(() => spendi(pieno ? 1 : -1))}
              aria-label={
                pieno ? `Spendi uno slot ${descrizione}` : `Recupera uno slot ${descrizione}`
              }
              className={`size-6 rounded-full border transition-colors duration-150 disabled:opacity-50 ${
                pieno ? "border-magic bg-magic" : "border-rule-strong hover:border-magic"
              }`}
            />
          );
        })}
      </span>
      <span className="sr-only">
        {disponibili} slot su {total} disponibili
      </span>
    </div>
  );
}

/**
 * Un privilegio: nome, usi, e il testo che si apre toccandolo.
 *
 * Il testo prima stava sempre aperto, e con venti privilegi la scheda diventava
 * un muro di prosa da scorrere per trovare il nome che si cercava. Chiuso, la
 * lista torna un indice: si legge tutto in un colpo d'occhio e si apre solo
 * quello che serve adesso.
 *
 * `<details>` nativo: nessuno stato da gestire, funziona senza JavaScript e resta
 * aperto durante un aggiornamento della pagina.
 */
export function FeatureRow({
  characterId,
  feature,
  canEdit,
}: {
  characterId: string;
  feature: Feature;
  canEdit: boolean;
}) {
  const [inCorso, azione] = useAzione();
  const uses = feature.uses;
  const testo = feature.notes?.trim();

  const destra = (
    // I comandi stanno dentro il summary, dove il pollice li trova: `preventDefault`
    // impedisce che spendere un uso apra o chiuda anche la descrizione.
    <span
      className="flex shrink-0 items-center gap-1.5"
      onClick={(e) => e.preventDefault()}
    >
      {uses && canEdit ? (
        <>
          <MiniButton
            disabled={inCorso || uses.used >= uses.max}
            onClick={() => azione(() => usaPrivilegio(characterId, feature.id, 1))}
            label={`Usa ${feature.name}`}
          >
            −
          </MiniButton>
          <span className="num min-w-14 text-center text-[1.125rem] font-semibold tabular-nums">
            {uses.max - uses.used}/{uses.max}
          </span>
          <MiniButton
            disabled={inCorso || uses.used === 0}
            onClick={() => azione(() => usaPrivilegio(characterId, feature.id, -1))}
            label={`Recupera un uso di ${feature.name}`}
          >
            +
          </MiniButton>
        </>
      ) : uses ? (
        <span className="num text-[1.125rem] font-semibold tabular-nums">
          {uses.max - uses.used}/{uses.max}
        </span>
      ) : null}
      <WikiLink name={feature.name} />
    </span>
  );

  const nome = (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[0.9375rem]">{feature.name}</span>
      {uses ? <span className="label-caps">riposo {uses.recharge}</span> : null}
    </span>
  );

  // Senza testo non c'è niente da aprire: un `<details>` vuoto sarebbe un
  // comando che non fa nulla.
  if (!testo) {
    return (
      <div className="flex min-h-12 items-center justify-between gap-3 border-b border-rule py-1.5">
        {nome}
        {destra}
      </div>
    );
  }

  return (
    <details className="group border-b border-rule">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-1.5 transition-colors duration-150 hover:text-accent [&::-webkit-details-marker]:hidden">
        {nome}
        {destra}
        <span aria-hidden className="label-caps w-3 shrink-0 text-right">
          <span className="group-open:hidden">+</span>
          <span className="hidden group-open:inline">−</span>
        </span>
      </summary>
      <p className="mb-2 max-w-[68ch] font-prose text-[0.9375rem] leading-relaxed text-ink-muted">
        {testo}
      </p>
    </details>
  );
}

/**
 * Dadi Vita. Il tiro lo fa il server e i PF si aggiornano da soli: al tavolo si
 * tocca "Tira", non si fa la somma a mente.
 */
export function HitDieRow({
  characterId,
  die,
  total,
  used,
}: {
  characterId: string;
  die: number;
  total: number;
  used: number;
}) {
  const [inCorso, azione] = useAzione();
  const disponibili = total - used;

  return (
    <div className="flex min-h-12 items-center justify-between gap-3 border-b border-rule py-1.5">
      <span className="text-[0.9375rem]">d{die}</span>
      <span className="flex items-center gap-2" data-print="hide">
        <span className="num text-[1.25rem] font-semibold tabular-nums">
          {disponibili}/{total}
        </span>
        <button
          type="button"
          disabled={inCorso || disponibili === 0}
          onClick={() => azione(() => spendiDadoVita(characterId, die))}
          className="min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-heal hover:text-heal disabled:opacity-40"
        >
          Tira e cura
        </button>
        <MiniButton
          disabled={inCorso || used === 0}
          onClick={() => azione(() => recuperaDadoVita(characterId, die))}
          label={`Recupera un dado d${die}`}
        >
          +
        </MiniButton>
      </span>
    </div>
  );
}

/**
 * Tiri salvezza contro la morte. Tre segni per parte; l'esito è scritto a
 * parole, perché "tre pallini rossi" non è un'informazione.
 */
export function DeathSaves({
  characterId,
  successes,
  failures,
  outcome,
}: {
  characterId: string;
  successes: number;
  failures: number;
  outcome: DeathOutcome;
}) {
  const [inCorso, azione] = useAzione();

  const riga = (kind: "successi" | "fallimenti", valore: number) => (
    <div className="flex min-h-12 items-center justify-between gap-3 border-b border-rule py-1.5">
      <span className="text-[0.9375rem] capitalize">{kind}</span>
      <span className="flex gap-1.5" data-print="hide">
        {[0, 1, 2].map((i) => {
          const segnato = i < valore;
          return (
            <button
              key={i}
              type="button"
              disabled={inCorso}
              onClick={() => azione(() => segnaTiroMorte(characterId, kind, segnato ? -1 : 1))}
              aria-label={`${segnato ? "Cancella" : "Segna"} un ${kind === "successi" ? "successo" : "fallimento"}`}
              className={`size-7 rounded-full border transition-colors duration-150 disabled:opacity-50 ${
                segnato
                  ? kind === "successi"
                    ? "border-heal bg-heal"
                    : "border-danger bg-danger"
                  : "border-rule-strong"
              }`}
            />
          );
        })}
      </span>
    </div>
  );

  return (
    <div>
      {riga("successi", successes)}
      {riga("fallimenti", failures)}
      <p className="mt-2 text-[0.9375rem] font-semibold">
        {outcome === "morto"
          ? "Tre fallimenti: il personaggio muore."
          : outcome === "stabile"
            ? "Tre successi: stabile, incosciente ma non in pericolo."
            : "A terra. Un tiro all'inizio di ogni suo turno."}
      </p>
    </div>
  );
}

/**
 * Riposi. Fino a ieri il recupero di fine sessione si faceva campo per campo
 * dal form di modifica, per sei schede: era il momento peggiore dell'app.
 *
 * Il breve non chiede conferma perché aggiunge soltanto. Il lungo sì: rimette
 * tutto a posto, e farlo per sbaglio a metà combattimento cancella lo stato
 * della scena senza modo di tornare indietro.
 */
export function RestButtons({ characterId }: { characterId: string }) {
  const [inCorso, azione] = useAzione();

  return (
    <div className="mt-4 flex flex-wrap gap-2 border-t border-rule pt-3" data-print="hide">
      <button
        type="button"
        disabled={inCorso}
        onClick={() => azione(() => riposoBreve(characterId))}
        className="min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-40"
      >
        Riposo breve
      </button>
      <button
        type="button"
        disabled={inCorso}
        onClick={() => {
          if (confirm("Riposo lungo: PF pieni, slot e capacità ripristinati, un livello di esaurimento in meno. Procedo?")) {
            azione(() => riposoLungo(characterId));
          }
        }}
        className="min-h-11 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-heal hover:text-heal disabled:opacity-40"
      >
        Riposo lungo
      </button>
      <p className="w-full text-[0.75rem] text-ink-faint">
        Il breve ridà gli slot del patto e le capacità che si recuperano così. I PF no: quelli si
        riprendono spendendo Dadi Vita.
      </p>
    </div>
  );
}

/**
 * Concentrazione in corso.
 *
 * Compare solo quando c'è qualcosa da tenere. La parte utile non è il nome, che
 * si ricorda: è la CD del tiro salvezza quando arriva un colpo, perché «10 o
 * metà dei danni» al tavolo diventa sempre «metà dei danni» e con un colpo da 9
 * il conto viene sbagliato.
 */
export function Concentrazione({
  characterId,
  spell,
  tsCostituzione,
}: {
  characterId: string;
  spell: string;
  tsCostituzione: number;
}) {
  const [inCorso, azione] = useAzione();
  const [danni, setDanni] = useState("");

  const n = Number(danni);
  const cd = danni !== "" && Number.isFinite(n) && n > 0 ? concentrationDC(n) : null;

  return (
    <div className="mt-4 rounded-md border border-magic px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0">
          <span className="label-caps block">Concentrazione</span>
          <span className="block truncate text-[1.0625rem] font-semibold">{spell}</span>
        </span>
        <button
          type="button"
          disabled={inCorso}
          onClick={() => azione(() => impostaConcentrazione(characterId, null))}
          data-print="hide"
          className="min-h-11 shrink-0 rounded-md border border-rule-strong px-3 text-[0.875rem] font-semibold transition-colors duration-150 hover:border-danger hover:text-danger disabled:opacity-40"
        >
          Interrompi
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-end gap-2 border-t border-rule pt-2" data-print="hide">
        <label className="flex w-24 flex-col gap-1">
          <span className="label-caps">Danni subiti</span>
          <input
            type="number"
            min={0}
            inputMode="numeric"
            value={danni}
            onChange={(e) => setDanni(e.target.value)}
            placeholder="—"
            className={numClass}
          />
        </label>
        <p className="text-[0.9375rem]">
          {cd === null ? (
            <span className="text-ink-faint">CD 10, o metà dei danni se è di più.</span>
          ) : (
            <>
              <span className="num text-[1.25rem] font-semibold">CD {cd}</span>{" "}
              <span className="text-ink-muted">
                su Costituzione ({sign(tsCostituzione)}) per non perderla.
              </span>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

/** Interruttore accanto a un incantesimo che richiede concentrazione. */
export function ToggleConcentrazione({
  characterId,
  spell,
  attiva,
}: {
  characterId: string;
  spell: string;
  attiva: boolean;
}) {
  const [inCorso, azione] = useAzione();

  return (
    <button
      type="button"
      disabled={inCorso}
      onClick={() => azione(() => impostaConcentrazione(characterId, attiva ? null : spell))}
      data-print="hide"
      aria-pressed={attiva}
      className={`label-caps shrink-0 rounded-md border px-1.5 py-1 transition-colors duration-150 disabled:opacity-40 ${
        attiva
          ? "border-magic bg-magic text-on-accent"
          : "border-rule hover:border-magic hover:text-magic"
      }`}
    >
      conc.
    </button>
  );
}

/**
 * Ispirazione Eroica. Ce l'hai o non ce l'hai: nessun contatore, perché la
 * regola 2024 non permette di accumularne due. La dà il DM, la spende chi tira.
 */
export function Ispirazione({
  characterId,
  attiva,
  canEdit,
}: {
  characterId: string;
  attiva: boolean;
  canEdit: boolean;
}) {
  const [inCorso, azione] = useAzione();

  return (
    <div className="mt-3 flex min-h-12 items-center justify-between gap-3 border-t border-rule pt-3">
      <span className="min-w-0">
        <span className="label-caps block">Ispirazione Eroica</span>
        <span className="text-[0.8125rem] text-ink-muted">
          {attiva ? "Ritira un d20, una volta." : "Nessuna: la assegna il DM."}
        </span>
      </span>
      {canEdit ? (
        <button
          type="button"
          disabled={inCorso}
          onClick={() => azione(() => impostaIspirazione(characterId, !attiva))}
          data-print="hide"
          aria-pressed={attiva}
          className={`min-h-11 shrink-0 rounded-md px-3 text-[0.875rem] font-semibold transition-colors duration-150 disabled:opacity-40 ${
            attiva
              ? "bg-accent text-on-accent"
              : "border border-rule-strong hover:border-accent hover:text-accent"
          }`}
        >
          {attiva ? "Spendi" : "Assegna"}
        </button>
      ) : (
        <span className="num text-[1.25rem] font-semibold">{attiva ? "sì" : "—"}</span>
      )}
    </div>
  );
}

function MiniButton({
  onClick,
  label,
  disabled,
  children,
}: {
  onClick: () => void;
  label: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      data-print="hide"
      className="num size-11 shrink-0 rounded-md border border-rule-strong text-[0.9375rem] font-semibold tabular-nums transition-colors duration-150 hover:border-accent hover:text-accent disabled:opacity-40"
    >
      {children}
    </button>
  );
}
