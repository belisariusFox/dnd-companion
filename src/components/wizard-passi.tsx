"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  salvaPassoBackground,
  salvaPassoClasse,
  salvaPassoPunteggi,
  salvaPassoSpecie,
} from "@/app/actions";
import { ElencoManuale, Field, inputClass } from "@/components/ui";
import { useTestoSrd } from "@/components/use-testo-srd";
import { classInfo, type Character } from "@/game/character.ts";
import {
  ABILITIES,
  ABILITY_LABEL,
  BACKGROUNDS,
  CLASSES,
  SKILLS,
  SPECIES,
  type Ability,
  type ClassId,
} from "@/game/data.ts";
import {
  ARRAY_STANDARD,
  arrayStandardError,
  valoriLiberi,
  type Assegnazione,
} from "@/game/array-standard.ts";
import { backgroundOf, classFeatures, speciesTraits } from "@/game/manual.ts";
import { abilityScore, armorClass, maxHp, totalLevel } from "@/game/rules.ts";
import { ULTIMO } from "@/components/wizard";

/**
 * I cinque passi della guida alla creazione.
 *
 * Ognuno salva quando lo si lascia, con la sua azione: ricaricare non perde
 * niente e il tasto indietro del browser funziona, perché il passo sta nell'URL
 * e non in stato React.
 *
 * I pannelli dei passi 1, 2 e 4 sono gli stessi che il form di modifica già usa
 * — sono nati lì. Qui cambia la sequenza, non l'informazione.
 */

/** Barra dei comandi in fondo a ogni passo. Indietro è un link: non salva niente. */
function Comandi({
  id,
  passo,
  avanti,
  bloccato,
  inCorso,
  etichetta = "Avanti",
}: {
  id: string;
  passo: number;
  avanti: () => void;
  bloccato?: boolean;
  inCorso: boolean;
  etichetta?: string;
}) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-rule pt-4">
      <button
        type="button"
        onClick={avanti}
        disabled={bloccato || inCorso}
        className="min-h-12 flex-1 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent transition-opacity duration-150 disabled:opacity-50"
      >
        {inCorso ? "Salvo…" : etichetta}
      </button>
      {passo > 1 ? (
        <Link
          href={`/scheda/${id}/crea?passo=${passo - 1}`}
          className="flex min-h-12 items-center rounded-md border border-rule-strong px-4 text-[0.9375rem] font-semibold"
        >
          Indietro
        </Link>
      ) : null}
    </div>
  );
}

/** Salvataggio del passo e avanzamento, uguale per tutti e quattro. */
function usePasso(id: string, passo: number) {
  const router = useRouter();
  const [errore, setErrore] = useState<string | null>(null);
  const [inCorso, avvia] = useTransition();

  const vai = (azione: () => Promise<{ errore?: string }>) => {
    setErrore(null);
    avvia(async () => {
      const esito = await azione();
      if (esito.errore) return setErrore(esito.errore);
      router.push(passo < ULTIMO ? `/scheda/${id}/crea?passo=${passo + 1}` : `/scheda/${id}`);
    });
  };

  return { errore, inCorso, vai };
}

function Errore({ testo }: { testo: string | null }) {
  if (!testo) return null;
  return (
    <p role="alert" className="mt-3 text-[0.875rem] text-danger">
      {testo}
    </p>
  );
}

/** Chiave dell'etichetta salvata nella scheda: la scheda tiene «Dragonide», non «dragonide». */
function chiaveDa(tabella: Record<string, string>, label?: string) {
  return Object.entries(tabella).find(([, v]) => v === label)?.[0] ?? "";
}

// --- Passo 1: specie ------------------------------------------------------

export function PassoSpecie({ id, c }: { id: string; c: Character }) {
  const [specie, setSpecie] = useState(chiaveDa(SPECIES, c.species));
  const { errore, inCorso, vai } = usePasso(id, 1);
  const testo = useTestoSrd();
  const dati = specie ? speciesTraits(specie) : null;

  return (
    <>
      <Field label="Specie" htmlFor="specie">
        <select
          id="specie"
          value={specie}
          onChange={(e) => setSpecie(e.target.value)}
          className={inputClass}
        >
          <option value="">— scegli —</option>
          {Object.entries(SPECIES).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </Field>

      {dati ? (
        <div className="mt-4 flex flex-col gap-2 rounded-md bg-paper-sunken p-3">
          <p className="label-caps">
            {dati.taglia} · {dati.velocita}
          </p>
          <ElencoManuale
            group={{
              source: SPECIES[specie as keyof typeof SPECIES] ?? specie,
              term: SPECIES[specie as keyof typeof SPECIES] ?? specie,
              items: dati.tratti,
            }}
            testoDi={testo ? (k) => testo[k] : undefined}
          />
        </div>
      ) : (
        <p className="mt-4 max-w-[60ch] font-prose text-[1.0625rem] leading-relaxed">
          Scegli una specie e qui sotto compare cosa ti dà: tratti, taglia e velocità. Toccando un
          tratto si apre il testo del manuale.
        </p>
      )}

      <Errore testo={errore} />
      <Comandi
        id={id}
        passo={1}
        inCorso={inCorso}
        avanti={() => vai(() => salvaPassoSpecie(id, specie))}
      />
    </>
  );
}

// --- Passo 2: classe ------------------------------------------------------

/** Le progressioni da lanciatore, in italiano: `caster` è una chiave, non testo. */
const INCANTATORE: Record<string, string> = {
  none: "non incantatore",
  full: "incantatore pieno",
  half: "mezzo incantatore",
  third: "incantatore di un terzo",
  pact: "Magia del Patto",
};

export function PassoClasse({ id, c }: { id: string; c: Character }) {
  const prima = c.classes[0];
  const [classe, setClasse] = useState(prima && prima.classId in CLASSES ? prima.classId : "");
  const { errore, inCorso, vai } = usePasso(id, 2);
  const testo = useTestoSrd();

  const dati = classe ? CLASSES[classe as ClassId] : undefined;
  // Il livello è quello che il personaggio ha già: il wizard gira anche su
  // schede esistenti, e l'anteprima deve mostrare i privilegi che gli spettano.
  const livello = prima?.level ?? 1;

  return (
    <>
      <Field label="Classe" htmlFor="classe">
        <select
          id="classe"
          value={classe}
          onChange={(e) => setClasse(e.target.value)}
          className={inputClass}
        >
          <option value="">— scegli —</option>
          {(Object.keys(CLASSES) as ClassId[]).map((k) => (
            <option key={k} value={k}>
              {CLASSES[k].label}
            </option>
          ))}
        </select>
      </Field>

      {dati ? (
        <div className="mt-4 flex flex-col gap-2 rounded-md bg-paper-sunken p-3">
          <p className="label-caps">
            {`d${dati.hitDie} · ${
              dati.saves.length > 0
                ? `TS ${dati.saves.map((s) => s.toUpperCase()).join(", ")} · `
                : ""
            }${INCANTATORE[dati.caster]}`}
          </p>
          <ElencoManuale
            group={{
              source: `${dati.label} ${livello}`,
              term: dati.label,
              items: classFeatures(classe, livello),
            }}
            testoDi={testo ? (k) => testo[k] : undefined}
          />
        </div>
      ) : (
        <p className="mt-4 max-w-[60ch] font-prose text-[1.0625rem] leading-relaxed">
          Scegli una classe e qui sotto compaiono i privilegi che hai al livello {livello}, col
          testo del manuale dentro ognuno.
        </p>
      )}

      <p className="mt-3 text-[0.8125rem] text-ink-muted">
        Livello e sottoclasse si mettono dalla scheda: la guida non li tocca, così cambiare classe a
        un personaggio già avviato non lo riporta al primo livello.
      </p>

      <Errore testo={errore} />
      <Comandi
        id={id}
        passo={2}
        inCorso={inCorso}
        bloccato={!classe}
        avanti={() => vai(() => salvaPassoClasse(id, classe))}
      />
    </>
  );
}

// --- Passo 3: punteggi ----------------------------------------------------

export function PassoPunteggi({ id, c }: { id: string; c: Character }) {
  const [assegnazione, setAssegnazione] = useState<Assegnazione>({});
  const [usaArray, setUsaArray] = useState(false);
  const { errore, inCorso, vai } = usePasso(id, 3);

  const problema = arrayStandardError(assegnazione);
  const liberi = valoriLiberi(assegnazione);
  const iniziato = Object.keys(assegnazione).length > 0;

  const info = classInfo(c.classes[0] ?? { classId: "guerriero", level: 1 });

  /**
   * A cosa serve una caratteristica **a questo personaggio**.
   *
   * L'SRD non ha testo per le caratteristiche (`/v2/abilities` torna zero voci),
   * e inventarlo vorrebbe dire mettere in un'app di regole una frase che non
   * viene dalle regole. Al suo posto, fatti ricavati da quello che c'è: il tiro
   * salvezza che la classe dichiara, la caratteristica da incantatore, quante
   * abilità ne dipendono, e i due valori che l'app calcola da sé.
   */
  const rilevanza = (ab: Ability): string => {
    const parti: string[] = [];
    if (info.saves.includes(ab)) parti.push("tiro salvezza competente");
    if (info.spellcastingAbility === ab) parti.push("incantesimi");
    if (ab === "cos") parti.push("punti ferita");
    if (ab === "des") parti.push("CA e iniziativa");
    const n = Object.values(SKILLS).filter((s) => s.ability === ab).length;
    if (n > 0) parti.push(`${n} abilità`);
    return parti.join(" · ");
  };

  return (
    <>
      <p className="max-w-[60ch] font-prose text-[1.0625rem] leading-relaxed">
        Questi sono i punteggi che il personaggio ha adesso. Puoi lasciarli come sono e andare
        avanti, oppure assegnare l&apos;array standard del manuale.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {ABILITIES.map((ab) => (
          <div key={ab} className="border-b border-rule py-2">
            <span className="label-caps">{ABILITY_LABEL[ab]}</span>
            <p className="num text-[1.5rem] leading-none font-bold tabular-nums">
              {usaArray ? (assegnazione[ab] ?? "—") : c.abilities[ab]}
            </p>
            <p className="mt-1 text-[0.75rem] text-ink-muted">{rilevanza(ab)}</p>
          </div>
        ))}
      </div>

      {usaArray ? (
        <div className="mt-4 flex flex-col gap-3 rounded-md bg-paper-sunken p-3">
          <p className="label-caps">
            {liberi.length > 0 ? `restano da assegnare: ${liberi.join(", ")}` : "tutti assegnati"}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {ABILITIES.map((ab) => (
              <Field key={ab} label={ABILITY_LABEL[ab]} htmlFor={`arr.${ab}`}>
                <select
                  id={`arr.${ab}`}
                  value={String(assegnazione[ab] ?? "")}
                  onChange={(e) =>
                    setAssegnazione({
                      ...assegnazione,
                      [ab]: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  className={inputClass}
                >
                  <option value="">—</option>
                  {ARRAY_STANDARD.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
            ))}
          </div>
          {/* Tre stati, non due: un'assegnazione **vuota** è valida — il passo è
              facoltativo — ma dire «pronto» quando non hai assegnato niente
              sarebbe una bugia. `problema === null` non basta a distinguerli. */}
          {problema ? (
            <p className="text-[0.875rem] text-danger" role="alert">
              {problema}
            </p>
          ) : iniziato ? (
            <p className="text-[0.875rem] text-ink-muted">
              Pronto: {ARRAY_STANDARD.join(", ")} assegnati.
            </p>
          ) : (
            <p className="text-[0.875rem] text-ink-muted">
              Scegli un valore per ogni caratteristica, oppure vai avanti e lasciali come sono.
            </p>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setUsaArray(true)}
          className="mt-4 min-h-12 self-start rounded-md border border-rule-strong px-4 text-[0.9375rem] font-semibold hover:border-accent hover:text-accent"
        >
          Assegna l&apos;array standard (15, 14, 13, 12, 10, 8)
        </button>
      )}

      <Errore testo={errore} />
      <Comandi
        id={id}
        passo={3}
        inCorso={inCorso}
        // Bloccato solo se hai iniziato ad assegnare e lasciato a metà: chi non
        // tocca l'array passa senza problemi, coi punteggi che aveva.
        bloccato={usaArray && iniziato && problema !== null}
        etichetta={usaArray && iniziato ? "Salva e avanti" : "Lascia come sono"}
        avanti={() =>
          usaArray && iniziato
            ? vai(() => salvaPassoPunteggi(id, assegnazione))
            : vai(async () => ({}))
        }
      />
    </>
  );
}

// --- Passo 4: origine -----------------------------------------------------

export function PassoOrigine({ id, c }: { id: string; c: Character }) {
  const [background, setBackground] = useState(chiaveDa(BACKGROUNDS, c.background));
  const [punti, setPunti] = useState(c.originBoosts ?? {});
  const { errore, inCorso, vai } = usePasso(id, 4);

  const dati = background ? backgroundOf(background) : null;
  const totale = Object.values(punti).reduce((n, v) => n + (v ?? 0), 0);

  return (
    <>
      <Field label="Background" htmlFor="background">
        <select
          id="background"
          value={background}
          onChange={(e) => {
            setBackground(e.target.value);
            // I punti vecchi non valgono per l'origine nuova: si riparte.
            setPunti({});
          }}
          className={inputClass}
        >
          <option value="">— scegli —</option>
          {Object.entries(BACKGROUNDS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </Field>

      {dati ? (
        <div className="mt-4 flex flex-col gap-3 rounded-md bg-paper-sunken p-3">
          <dl className="flex flex-col gap-1">
            <Concessione label="Competenze" value={dati.skills.map((s) => SKILLS[s].label).join(", ")} />
            <Concessione label="Strumento" value={dati.tool} />
            <Concessione label="Talento" value={dati.feat} />
          </dl>

          <div className="border-t border-rule pt-3">
            <p className="label-caps">Punti dell&apos;origine</p>
            <p className="mt-1 max-w-[62ch] text-[0.8125rem] text-ink-muted">
              {dati.label} dà <strong>3 punti</strong>: +2 e +1 su due caratteristiche, oppure +1 su
              tutte tre. Si sommano ai punteggi del passo prima, che restano il valore base.
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              {dati.abilities.map((ab) => (
                <Field key={ab} label={ABILITY_LABEL[ab]} htmlFor={`or.${ab}`}>
                  <select
                    id={`or.${ab}`}
                    value={String(punti[ab] ?? 0)}
                    onChange={(e) => setPunti({ ...punti, [ab]: Number(e.target.value) })}
                    className={`${inputClass} w-24`}
                  >
                    <option value="0">—</option>
                    <option value="1">+1</option>
                    <option value="2">+2</option>
                  </select>
                </Field>
              ))}
            </div>
            <p className="mt-2 text-[0.875rem] text-ink-muted">
              Distribuiti {totale} punti su 3.
            </p>
          </div>
        </div>
      ) : (
        <p className="mt-4 max-w-[60ch] font-prose text-[1.0625rem] leading-relaxed">
          Scegli un background: dà due competenze, uno strumento, un talento e tre punti da
          distribuire fra le caratteristiche che indica lui.
        </p>
      )}

      <Errore testo={errore} />
      <Comandi
        id={id}
        passo={4}
        inCorso={inCorso}
        avanti={() => vai(() => salvaPassoBackground(id, background, punti))}
      />
    </>
  );
}

function Concessione({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="flex flex-wrap gap-x-2">
      <dt className="label-caps">{label}</dt>
      <dd className="text-[0.9375rem]">{value}</dd>
    </div>
  );
}

// --- Passo 5: riepilogo ---------------------------------------------------

/**
 * Rilettura, non riassunto: i numeri vengono dalla scheda **salvata** e passano
 * dagli stessi calcoli della scheda vera (`abilityScore`, `maxHp`, `armorClass`).
 * Un riepilogo che ricopia quello che hai digitato non dice se il salvataggio è
 * andato a buon fine.
 */
export function PassoRiepilogo({ id, c }: { id: string; c: Character }) {
  const router = useRouter();
  const [inCorso, avvia] = useTransition();

  const righe = [
    { label: "Nome", value: c.name },
    { label: "Specie", value: c.species ?? "—" },
    {
      label: "Classe",
      value: c.classes.map((cl) => `${classInfo(cl).label} ${cl.level}`).join(" / "),
    },
    { label: "Livello", value: String(totalLevel(c)) },
    { label: "Background", value: c.background ?? "—" },
    { label: "Punti ferita", value: String(maxHp(c).value) },
    { label: "Classe Armatura", value: String(armorClass(c).value) },
  ];

  return (
    <>
      <p className="max-w-[60ch] font-prose text-[1.0625rem] leading-relaxed">
        Questo è come è venuto, riletto dalla scheda salvata. I punteggi hanno già dentro i punti
        dell&apos;origine.
      </p>

      <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
        {ABILITIES.map((ab) => (
          <div key={ab} className="flex flex-col items-center border-b border-rule py-2">
            <span className="label-caps">{ABILITY_LABEL[ab].slice(0, 3)}</span>
            <span className="num text-[1.5rem] leading-none font-bold tabular-nums">
              {abilityScore(c, ab)}
            </span>
            {c.originBoosts?.[ab] ? (
              <span className="label-caps text-accent">+{c.originBoosts[ab]} orig.</span>
            ) : null}
          </div>
        ))}
      </div>

      <dl className="mt-4 flex flex-col">
        {righe.map((r) => (
          <div
            key={r.label}
            className="flex min-h-11 items-center justify-between gap-3 border-b border-rule py-1.5"
          >
            <dt className="text-[0.9375rem]">{r.label}</dt>
            <dd className="text-[0.9375rem] font-semibold">{r.value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 max-w-[60ch] text-[0.8125rem] text-ink-muted">
        Restano da mettere a mano dalla scheda: competenze in abilità, equipaggiamento e
        incantesimi. La guida non li chiede ancora.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-rule pt-4">
        <button
          type="button"
          disabled={inCorso}
          onClick={() => avvia(() => void router.push(`/scheda/${id}`))}
          className="min-h-12 flex-1 rounded-md bg-accent px-4 text-[0.9375rem] font-semibold text-on-accent disabled:opacity-50"
        >
          Apri la scheda
        </button>
        <Link
          href={`/scheda/${id}/crea?passo=4`}
          className="flex min-h-12 items-center rounded-md border border-rule-strong px-4 text-[0.9375rem] font-semibold"
        >
          Indietro
        </Link>
      </div>
    </>
  );
}
