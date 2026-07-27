"use client";

import { useTransition } from "react";
import {
  recuperaDadoVita,
  riposoBreve,
  riposoLungo,
  segnaTiroMorte,
  spendiDadoVita,
  usaPrivilegio,
  usaSlot,
  usaSlotPatto,
} from "@/app/actions";
import type { Feature } from "@/game/character.ts";
import type { DeathOutcome } from "@/game/resources.ts";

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

/** Usi di un privilegio. Senza contatore resta una riga di sola lettura. */
export function UsesCounter({
  characterId,
  feature,
}: {
  characterId: string;
  feature: Feature;
}) {
  const [inCorso, azione] = useAzione();
  const uses = feature.uses;

  return (
    <div className="flex min-h-12 items-center justify-between gap-3 border-b border-rule py-1.5">
      <span className="min-w-0">
        <span className="block truncate text-[0.9375rem]">{feature.name}</span>
        {uses ? <span className="label-caps">riposo {uses.recharge}</span> : null}
      </span>

      {uses ? (
        <span className="flex shrink-0 items-center gap-1.5" data-print="hide">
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
        </span>
      ) : (
        <span className="num text-[1.25rem] text-ink-faint">—</span>
      )}
    </div>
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
