// Generato da scripts/manual-data.ts — non modificare a mano.
// Solo fatti presi dalle pagine di http://dnd2024.wikidot.com: nomi dei tratti, cosa concede un
// background, pesi delle armature. Nessuna descrizione.
// I privilegi di classe stanno in srd-data.generated.ts, dall'SRD sotto CC BY.
// Rigenera con: pnpm manuale:dati

/** Tratti di specie, più taglia e velocità come li scrive il manuale. */
export const SPECIES_TRAITS: Record<
  string,
  { readonly tratti: readonly string[]; readonly taglia: string; readonly velocita: string }
> = {
  aasimar: { tratti: ["Celestial Resistance", "Darkvision", "Healing Hands", "Light Bearer", "Celestial Revelation", "Heavenly Wings", "Inner Radiance", "Necrotic Shroud"], taglia: "Medium (about 4-7 feet tall) or Small (about 2-4 feet tall), chosen when you select this species", velocita: "30 feet" },
  dragonide: { tratti: ["Draconic Ancestry", "Breath Weapon", "Damage Resistance", "Darkvision", "Draconic Flight"], taglia: "Medium (about 5-7 feet tall)", velocita: "30 feet" },
  nano: { tratti: ["Darkvision", "Dwarven Resilience", "Dwarven Toughness", "Stonecunning"], taglia: "Medium (about 4-5 feet tall)", velocita: "30 feet" },
  elfo: { tratti: ["Darkvision", "Elven Lineage", "Fey Ancestry", "Keen Senses", "Trance"], taglia: "Medium (about 5-6 feet tall)", velocita: "30 feet" },
  gnomo: { tratti: ["Darkvision", "Gnomish Cunning", "Gnomish Lineage", "Forest Gnome", "Rock Gnome"], taglia: "Small (about 3-4 feet tall)", velocita: "30 feet" },
  golia: { tratti: ["Giant Ancestry", "Cloud's Jaunt (Cloud Giant)", "Fire's Burn (Fire Giant)", "Frost's Chill (Frost Giant)", "Hill's Tumble (Hill Giant)", "Stone's Endurance (Stone Giant)", "Storm's Thunder (Storm Giant)", "Large Form", "Powerful Build"], taglia: "Medium (about 7-8 feet tall)", velocita: "35 feet" },
  halfling: { tratti: ["Brave", "Halfling Nimbleness", "Luck", "Naturally Stealthy"], taglia: "Small (about 2-3 feet tall)", velocita: "30 feet" },
  umano: { tratti: ["Resourceful", "Skillful", "Versatile"], taglia: "Medium (about 4-7 feet tall) or Small (about 2-4 feet tall), chosen when you select this species", velocita: "30 feet" },
  orco: { tratti: ["Adrenaline Rush", "Darkvision", "Relentless Endurance"], taglia: "Medium (about 6-7 feet tall)", velocita: "30 feet" },
  tiefling: { tratti: ["Darkvision", "Fiendish Legacy", "Otherworldly Presence"], taglia: "Medium (about 4-7 feet tall) or Small (about 3-4 feet tall), chosen when you select this species", velocita: "30 feet" },
};

/**
 * Cosa concede un background: le tre caratteristiche fra cui distribuire i punti
 * dell'origine (regola 2024: +2 e +1, oppure +1 a tutte tre), il talento, le
 * competenze in abilità e lo strumento.
 */
export const BACKGROUND_GRANTS: Record<
  string,
  {
    readonly caratteristiche: readonly string[];
    readonly talento: string;
    readonly abilita: readonly string[];
    readonly strumento: string;
  }
> = {
  accolito: { caratteristiche: ["int", "sag", "car"], talento: "Magic Initiate (Cleric)", abilita: ["intuizione", "religione"], strumento: "Calligrapher's Supplies" },
  artigiano: { caratteristiche: ["for", "des", "int"], talento: "Crafter", abilita: ["indagare", "persuasione"], strumento: "Choose one kind of Artisan’s Tools" },
  ciarlatano: { caratteristiche: ["des", "cos", "car"], talento: "Skilled", abilita: ["inganno", "rapiditaDiMano"], strumento: "Forgery Kit" },
  contadino: { caratteristiche: ["for", "cos", "sag"], talento: "Tough", abilita: ["addestrareAnimali", "natura"], strumento: "Carpenter's Tools" },
  criminale: { caratteristiche: ["des", "cos", "int"], talento: "Alert", abilita: ["rapiditaDiMano", "furtivita"], strumento: "Thieves' Tools" },
  eremita: { caratteristiche: ["cos", "sag", "car"], talento: "Healer", abilita: ["medicina", "religione"], strumento: "Herbalism Kit" },
  guardia: { caratteristiche: ["for", "int", "sag"], talento: "Alert", abilita: ["atletica", "percezione"], strumento: "Choose one kind of Gaming Set" },
  guida: { caratteristiche: ["des", "cos", "sag"], talento: "Magic Initiate (Druid)", abilita: ["furtivita", "sopravvivenza"], strumento: "Cartographer's Tools" },
  intrattenitore: { caratteristiche: ["for", "des", "car"], talento: "Musician", abilita: ["acrobazia", "intrattenere"], strumento: "Choose one kind of Musical Instrument" },
  marinaio: { caratteristiche: ["for", "des", "sag"], talento: "Tavern Brawler", abilita: ["acrobazia", "percezione"], strumento: "Navigator's Tools" },
  mercante: { caratteristiche: ["cos", "int", "car"], talento: "Lucky", abilita: ["addestrareAnimali", "persuasione"], strumento: "Navigator's Tools" },
  nobile: { caratteristiche: ["for", "int", "car"], talento: "Skilled", abilita: ["storia", "persuasione"], strumento: "Choose one kind of Gaming Set" },
  saggio: { caratteristiche: ["cos", "int", "sag"], talento: "Magic Initiate (Wizard)", abilita: ["arcano", "storia"], strumento: "Calligrapher's Supplies" },
  scriba: { caratteristiche: ["des", "int", "sag"], talento: "Skilled", abilita: ["indagare", "percezione"], strumento: "Calligrapher's Supplies" },
  soldato: { caratteristiche: ["for", "des", "cos"], talento: "Savage Attacker", abilita: ["atletica", "intimidire"], strumento: "Choose one kind of Gaming Set" },
  viandante: { caratteristiche: ["des", "sag", "car"], talento: "Lucky", abilita: ["intuizione", "furtivita"], strumento: "Thieves' Tools" },
};

/** Peso in libbre delle armature, dalla tabella del manuale. Lo scudo a parte. */
export const ARMOR_WEIGHTS: Record<string, number> = {
  imbottita: 8,
  cuoio: 10,
  cuoioBorchiato: 13,
  pelle: 12,
  camicaDiMaglia: 20,
  cottaDiScaglie: 45,
  corazzaDiPiastre: 20,
  mezzaArmatura: 40,
  maglaDiAnelli: 40,
  cottaDiMaglia: 55,
  corazzaDiStrisce: 60,
  armaturaCompleta: 65,
};

export const SHIELD_WEIGHT = 6;
