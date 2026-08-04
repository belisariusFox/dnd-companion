/**
 * Privilegi del Pugilist: nomi e livelli, dalla tabella «The Pugilist» del PDF.
 *
 * Scritti a mano e non generati, al contrario di tutto il resto: la fonte è un
 * PDF di terze parti (Sterling Vermin, sterlingvermin.com), non il wiki 2024 e
 * non l'SRD, quindi non c'è una pagina da rileggere con uno script. Chi li
 * corregge riapre il PDF.
 *
 * **Qui non c'è testo**, solo nomi. Il testo sta in `pugilist-testo.ts`, che
 * viene caricato a richiesta: questo modulo lo importa `manual.ts`, che a sua
 * volta è importato da componenti client (sheet-form, wizard-passi, class-rows),
 * quindi tutto ciò che finisce qui dentro finisce anche nel telefono di chiunque
 * apra il form — che abbia un Pugilist o no. È lo stesso motivo per cui il testo
 * dell'SRD sta in un file suo.
 *
 * I «Fight Club improvement» del 6°, 11° e 17° non hanno una voce propria: sono
 * il privilegio della sottoclasse scelta, e le sottoclassi qui non ci sono —
 * come per tutte le altre classi dell'app.
 */

export type PugilistFeature = { readonly level: number; readonly name: string; readonly key: string };

export const PUGILIST_FEATURES: readonly PugilistFeature[] = [
  { level: 1, name: "Fisticuffs", key: "pugilist_fisticuffs" },
  { level: 1, name: "Iron Chin", key: "pugilist_iron-chin" },
  { level: 2, name: "Moxie", key: "pugilist_moxie" },
  { level: 2, name: "Street Smart", key: "pugilist_street-smart" },
  { level: 3, name: "Bloodied but Unbowed", key: "pugilist_bloodied-but-unbowed" },
  { level: 3, name: "Fight Club", key: "pugilist_fight-club" },
  { level: 4, name: "Ability Score Improvement", key: "pugilist_asi" },
  { level: 4, name: "Dig Deep", key: "pugilist_dig-deep" },
  { level: 5, name: "Extra Attack", key: "pugilist_extra-attack" },
  { level: 5, name: "Haymaker", key: "pugilist_haymaker" },
  { level: 6, name: "Moxie-Fueled Fists", key: "pugilist_moxie-fueled-fists" },
  { level: 7, name: "Fancy Footwork", key: "pugilist_fancy-footwork" },
  { level: 7, name: "Shake It Off", key: "pugilist_shake-it-off" },
  { level: 8, name: "Ability Score Improvement", key: "pugilist_asi" },
  { level: 10, name: "School of Hard Knocks", key: "pugilist_school-of-hard-knocks" },
  { level: 12, name: "Ability Score Improvement", key: "pugilist_asi" },
  { level: 13, name: "Rabble Rouser", key: "pugilist_rabble-rouser" },
  { level: 14, name: "Unbreakable", key: "pugilist_unbreakable" },
  { level: 15, name: "Herculean", key: "pugilist_herculean" },
  { level: 16, name: "Ability Score Improvement", key: "pugilist_asi" },
  { level: 18, name: "Fighting Spirit", key: "pugilist_fighting-spirit" },
  { level: 19, name: "Ability Score Improvement", key: "pugilist_asi" },
  { level: 20, name: "Peak Physical Condition", key: "pugilist_peak-physical-condition" },
];

/**
 * Dado dei Fisticuffs per livello di Pugilist: d6, poi d8 dal 5°, d10 dal 10°,
 * d12 dal 17°. Sta qui e non nel testo perché è un numero che entra nei calcoli,
 * non una descrizione.
 */
export function fisticuffsDie(level: number): number {
  if (level >= 17) return 12;
  if (level >= 10) return 10;
  if (level >= 5) return 8;
  return 6;
}

/**
 * Punti moxie per livello, dalla colonna «Moxie Points» della tabella. Al 1°
 * livello la colonna è vuota: Moxie arriva al 2°.
 */
const MOXIE = [0, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 12];

export function moxiePoints(level: number): number {
  return MOXIE[Math.min(Math.max(level, 1), 20) - 1];
}
