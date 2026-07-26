import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Character } from "../game/character.ts";
import { classInfo } from "../game/character.ts";
import { ABILITIES, ABILITY_LABEL } from "../game/data.ts";
import {
  abilityMod,
  armorClass,
  attackBonus,
  hitDice,
  initiative,
  maxHp,
  passivePerception,
  proficiencyBonus,
  skillBonus,
  totalLevel,
} from "../game/rules.ts";

/**
 * Compila il modulo ufficiale D&D 2024.
 *
 * Il PDF non ha campi modulo (`Form: none`): le due pagine sono immagini, quindi
 * i valori si **disegnano sopra** a coordinate assolute. Le posizioni vengono
 * dalle etichette stampate, estratte con `pdftotext -bbox`, più una verifica a
 * occhio sul foglio renderizzato.
 *
 * Le coordinate qui sotto hanno origine in alto a sinistra, come le legge
 * `pdftotext`; `draw()` le converte nel sistema del PDF, che parte dal basso.
 */

const PAGE_H = 774;

/** Modulo vuoto, compresso da 15,6 a 3,4 MB: la qualità basta per la stampa. */
export const BLANK_SHEET = "public/scheda-ufficiale.pdf";

type Align = "left" | "center";

export async function fillOfficialSheet(c: Character, blank: Uint8Array): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(blank);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const [page1] = pdf.getPages();

  /** `y` è la distanza dal bordo superiore, come nelle misure delle etichette. */
  const draw = (
    text: string | number,
    x: number,
    y: number,
    { size = 9, align = "left" as Align, grassetto = false } = {},
  ) => {
    const s = String(text ?? "").trim();
    if (!s) return;
    const f = grassetto ? bold : font;
    const larghezza = f.widthOfTextAtSize(s, size);
    page1.drawText(s, {
      x: align === "center" ? x - larghezza / 2 : x,
      y: PAGE_H - y,
      size,
      font: f,
      color: rgb(0.11, 0.1, 0.09),
    });
  };

  const pb = proficiencyBonus(c);
  const hp = maxHp(c);
  const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

  // --- Intestazione: il valore va a destra della sua etichetta -------------
  draw(c.name, 100, 37, { size: 11, grassetto: true });
  draw(c.background ?? "", 85, 59);
  draw(c.classes.map((cl) => `${classInfo(cl).label} ${cl.level}`).join(" / "), 180, 59);
  draw(c.species ?? "", 62, 80);
  draw(c.classes.map((cl) => cl.subclass).filter(Boolean).join(" / "), 192, 80);

  // Livello ed esperienza stanno dentro la sagoma a destra del nome.
  draw(totalLevel(c), 276, 44, { size: 12, align: "center", grassetto: true });
  draw(c.xp ?? 0, 277, 62, { size: 8, align: "center" });

  // --- Difesa e punti ferita ------------------------------------------------
  draw(armorClass(c).value, 338, 48, { size: 16, align: "center", grassetto: true });
  draw(c.hp.current, 400, 68, { size: 14, align: "center", grassetto: true });
  draw(hp.value, 454, 68, { size: 14, align: "center" });
  draw(c.hp.temp > 0 ? c.hp.temp : "", 459, 46, { size: 10, align: "center" });

  // Nel riquadro dei Dadi Vita il totale sta in basso ("max") e gli spesi in alto.
  const dadi = hitDice(c);
  draw(dadi.map((d) => `${d.total}d${d.die}`).join(" "), 508, 66, { size: 9, align: "center" });
  draw(dadi.reduce((n, d) => n + d.used, 0) || "", 513, 46, { size: 9, align: "center" });

  // --- Riga dei valori derivati --------------------------------------------
  draw(sign(pb), 58, 150, { size: 15, align: "center", grassetto: true });
  draw(sign(initiative(c).value), 262, 140, { size: 13, align: "center", grassetto: true });
  draw(`${c.baseSpeed} m`, 356, 140, { size: 13, align: "center" });
  draw("Media", 451, 140, { size: 11, align: "center" });
  draw(passivePerception(c).value, 546, 140, { size: 13, align: "center", grassetto: true });

  // --- Caratteristiche: modificatore nel cerchio, punteggio nella casella ---
  // Misurate sul foglio renderizzato a 100 dpi e convertite in punti (×0,72).
  const riquadri: Record<string, { mod: [number, number]; score: [number, number] }> = {
    for: { mod: [55, 227], score: [84, 225] },
    des: { mod: [55, 346], score: [84, 344] },
    cos: { mod: [55, 490], score: [84, 488] },
    int: { mod: [144, 144], score: [175, 142] },
    sag: { mod: [144, 321], score: [175, 319] },
    car: { mod: [144, 492], score: [175, 490] },
  };

  for (const ab of ABILITIES) {
    const box = riquadri[ab];
    if (!box) continue;
    draw(sign(abilityMod(c.abilities[ab])), box.mod[0], box.mod[1], {
      size: 15,
      align: "center",
      grassetto: true,
    });
    draw(c.abilities[ab], box.score[0], box.score[1], { size: 9, align: "center" });
  }

  // --- Armi: nome, bonus di attacco, danni ---------------------------------
  c.attacks.slice(0, 6).forEach((a, i) => {
    const y = 205 + i * 21;
    draw(a.name, 230, y, { size: 8.5 });
    draw(sign(attackBonus(c, a)), 348, y, { size: 8.5 });
    draw([a.damage, a.damageType].filter(Boolean).join(" "), 390, y, { size: 8.5 });
  });

  // --- Privilegi di classe: il testo che il giocatore ha scritto -----------
  const privilegi = c.features
    .map((f) => `${f.name}${f.uses ? ` (${f.uses.max - f.uses.used}/${f.uses.max})` : ""}`)
    .join(" · ");
  wrap(privilegi, 60).forEach((riga, i) => draw(riga, 228, 360 + i * 11, { size: 8 }));

  // --- Competenze in fondo a sinistra --------------------------------------
  wrap(c.proficiencies.armi.join(", "), 34).forEach((riga, i) =>
    draw(riga, 20, 673 + i * 10, { size: 7.5 }),
  );
  wrap(c.proficiencies.strumenti.join(", "), 34).forEach((riga, i) =>
    draw(riga, 20, 733 + i * 10, { size: 7.5 }),
  );

  // Abilità: il bonus accanto al nome stampato sul foglio.
  const abilitaSuFoglio: Record<string, { x: number; y: number }> = {
    atletica: { x: 27, y: 286 },
    acrobazia: { x: 27, y: 404 },
    rapiditaDiMano: { x: 27, y: 418 },
    furtivita: { x: 27, y: 432 },
    arcano: { x: 133, y: 208 },
    storia: { x: 133, y: 222 },
    indagare: { x: 133, y: 236 },
    natura: { x: 133, y: 250 },
    religione: { x: 133, y: 264 },
    addestrareAnimali: { x: 133, y: 382 },
    intuizione: { x: 133, y: 396 },
    medicina: { x: 133, y: 410 },
    percezione: { x: 133, y: 424 },
    sopravvivenza: { x: 133, y: 438 },
    inganno: { x: 133, y: 556 },
    intimidire: { x: 133, y: 570 },
    intrattenere: { x: 133, y: 584 },
    persuasione: { x: 133, y: 598 },
  };

  for (const [skill, box] of Object.entries(abilitaSuFoglio)) {
    draw(sign(skillBonus(c, skill as never).value), box.x, box.y, { size: 7.5 });
  }

  return pdf.save();
}

/** Spezza il testo in righe di al più `max` caratteri, senza tagliare le parole. */
function wrap(text: string, max: number): string[] {
  if (!text) return [];
  const righe: string[] = [];
  let riga = "";
  for (const parola of text.split(/\s+/)) {
    if ((riga + " " + parola).trim().length > max) {
      if (riga) righe.push(riga);
      riga = parola;
    } else {
      riga = (riga + " " + parola).trim();
    }
  }
  if (riga) righe.push(riga);
  return righe.slice(0, 20);
}

export { ABILITY_LABEL };
