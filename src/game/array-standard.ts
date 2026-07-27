import { ABILITIES, type Ability } from "./data.ts";

/**
 * L'array standard del manuale 2024: sei valori fissi da distribuire fra le sei
 * caratteristiche, ognuno una volta sola.
 *
 * È l'unico metodo che il wizard offre. Il point buy vorrebbe una tabella di
 * costi, i dadi vorrebbero salvare il risultato perché ritirare finché esce bene
 * non è tirare: per entrambi restano le sei caselle libere del form normale, che
 * servono anche a chi ha tirato al tavolo su carta.
 *
 * Il metodo **non** si salva nella scheda: è una strada per arrivare ai numeri,
 * non un dato del personaggio.
 */
export const ARRAY_STANDARD = [15, 14, 13, 12, 10, 8] as const;

/** Assegnazione in corso: una caratteristica può non avere ancora un valore. */
export type Assegnazione = Partial<Record<Ability, number>>;

/**
 * Controlla l'assegnazione e restituisce la frase da mostrare, oppure `null` se
 * va bene. Come `originBoostsError`: spiega invece di dire solo sì o no, perché
 * «non valido» non dice cosa sistemare.
 *
 * Un'assegnazione **vuota** è valida: al passo 3 l'array è facoltativo, e chi ha
 * punteggi tirati a mano passa avanti senza toccarli.
 */
export function arrayStandardError(a: Assegnazione): string | null {
  const valori = ABILITIES.map((ab) => a[ab]).filter((v): v is number => v !== undefined);
  if (valori.length === 0) return null;

  const fuori = valori.find((v) => !(ARRAY_STANDARD as readonly number[]).includes(v));
  if (fuori !== undefined) return `${fuori} non è uno dei valori dell'array standard.`;

  // Il doppione si nomina: «un valore è ripetuto» costringerebbe a ricontare a mano.
  const visti = new Set<number>();
  for (const v of valori) {
    if (visti.has(v)) return `${v} è assegnato due volte: ogni valore si usa una volta sola.`;
    visti.add(v);
  }

  const mancanti = ABILITIES.length - valori.length;
  if (mancanti > 0) {
    return mancanti === 1
      ? "Manca una caratteristica da assegnare."
      : `Mancano ${mancanti} caratteristiche da assegnare.`;
  }

  return null;
}

/**
 * I valori dell'array ancora liberi, nell'ordine in cui il manuale li elenca.
 * Serve alla riga «restano da assegnare» sotto i select.
 */
export function valoriLiberi(a: Assegnazione): number[] {
  const usati = new Map<number, number>();
  for (const ab of ABILITIES) {
    const v = a[ab];
    if (v !== undefined) usati.set(v, (usati.get(v) ?? 0) + 1);
  }

  const liberi: number[] = [];
  for (const v of ARRAY_STANDARD) {
    const quante = usati.get(v) ?? 0;
    if (quante > 0) usati.set(v, quante - 1);
    else liberi.push(v);
  }
  return liberi;
}

/**
 * Assegnazione completa → i punteggi **base** della scheda.
 *
 * Base e non finali: i tre punti del background vivono in `originBoosts` e li
 * somma `abilityScore()`. È il motivo per cui il passo dei punteggi viene prima
 * di quello del background.
 *
 * Torna `null` se l'assegnazione non è completa e valida: chi chiama non deve
 * poter scrivere mezza assegnazione nella scheda.
 */
export function punteggiBase(a: Assegnazione): Record<Ability, number> | null {
  if (arrayStandardError(a) !== null) return null;
  if (ABILITIES.some((ab) => a[ab] === undefined)) return null;

  return Object.fromEntries(ABILITIES.map((ab) => [ab, a[ab]])) as Record<Ability, number>;
}
