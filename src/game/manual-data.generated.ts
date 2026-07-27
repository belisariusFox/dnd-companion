// Generato da scripts/manual-data.ts — non modificare a mano.
// Solo fatti presi dalle pagine di http://dnd2024.wikidot.com: nomi dei privilegi con il loro
// livello, nomi dei tratti, cosa concede un background. Nessuna descrizione.
// Rigenera con: pnpm manuale:dati

/** Privilegi di classe: [livello, nome]. */
export const CLASS_FEATURES: Record<string, readonly (readonly [number, string])[]> = {
  barbaro: [[1, "Rage"], [1, "Unarmored Defense"], [1, "Weapon Mastery"], [2, "Danger Sense"], [2, "Reckless Attack"], [3, "Barbarian Subclass"], [3, "Primal Knowledge"], [4, "Ability Score Improvement"], [5, "Extra Attack"], [5, "Fast Movement"], [6, "Subclass feature"], [7, "Feral Instinct"], [7, "Instinctive Pounce"], [8, "Ability Score Improvement"], [9, "Brutal Strike"], [10, "Subclass feature"], [11, "Relentless Rage"], [12, "Ability Score Improvement"], [13, "Improved Brutal Strike"], [14, "Subclass feature"], [15, "Persistent Rage"], [16, "Ability Score Improvement"], [17, "Improved Brutal Strike"], [18, "Indomitable Might"], [19, "Epic Boon"], [20, "Primal Champion"]],
  bardo: [[1, "Bardic Inspiration"], [1, "Spellcasting"], [2, "Expertise"], [2, "Jack of all Trades"], [3, "Bard Subclass"], [4, "Ability Score Improvement"], [5, "Font of Inspiration"], [6, "Subclass feature"], [7, "Countercharm"], [8, "Ability Score Improvement"], [9, "Expertise"], [10, "Magical Secrets"], [12, "Ability Score Improvement"], [14, "Subclass feature"], [16, "Ability Score Improvement"], [18, "Superior Inspiration"], [19, "Epic Boon"], [20, "Words of Creation"]],
  chierico: [[1, "Spellcasting"], [1, "Divine Order"], [2, "Channel Divinity"], [3, "Cleric Subclass"], [4, "Ability Score Improvement"], [5, "Sear Undead"], [6, "Subclass Feature"], [7, "Blessed Strikes"], [8, "Ability Score Improvement"], [10, "Divine Intervention"], [12, "Ability Score Improvement"], [14, "Improved Blessed Strikes"], [16, "Ability Score Improvement"], [17, "Subclass Feature"], [19, "Epic Boon"], [20, "Greater Divine Intervention"]],
  druido: [[1, "Spellcasting"], [1, "Druidic"], [1, "Primal Order"], [2, "Wild Shape"], [2, "Wild Companion"], [3, "Druid Subclass"], [4, "Ability Score Improvement"], [5, "Wild Resurgence"], [6, "Subclass Feature"], [7, "Elemental Fury"], [8, "Ability Score Improvement"], [10, "Subclass Feature"], [12, "Ability Score Improvement"], [14, "Subclass Feature"], [15, "Improved Elemental Fury"], [16, "Ability Score Improvement"], [18, "Beast Spells"], [19, "Epic Boon"], [20, "Archdruid"]],
  guerriero: [[1, "Fighting Style"], [1, "Second Wind"], [1, "Weapon Mastery"], [2, "Action Surge (One Use)"], [2, "Tactical Mind"], [3, "Fighter Subclass"], [4, "Ability Score Improvement"], [5, "Extra Attack"], [5, "Tactical Shift"], [6, "Ability Score Improvement"], [7, "Subclass Feature"], [8, "Ability Score Improvement"], [9, "Indomitable (One Use)"], [9, "Tactical Master"], [10, "Subclass Feature"], [11, "Two Extra Attacks"], [12, "Ability Score Improvement"], [13, "Indomitable (Two Uses)"], [13, "Studied Attacks"], [14, "Ability Score Improvement"], [15, "Subclass Feature"], [16, "Ability Score Improvement"], [17, "Action Surge (Two Uses)"], [17, "Indomitable (Three Uses)"], [18, "Subclass Feature"], [19, "Epic Boon"], [20, "Three Extra Attacks"]],
  ladro: [[1, "Expertise"], [1, "Sneak Attack"], [1, "Thieves' Cant"], [1, "Weapon Mastery"], [2, "Cunning Action"], [3, "Rogue Subclass"], [3, "Steady Aim"], [4, "Ability Score Improvement"], [5, "Cunning Strike"], [5, "Uncanny Dodge"], [6, "Expertise"], [7, "Evasion"], [7, "Reliable Talent"], [8, "Ability Score Improvement"], [9, "Subclass Feature"], [10, "Ability Score Improvement"], [11, "Improved Cunning Strike"], [12, "Ability Score Improvement"], [13, "Subclass Feature"], [14, "Devious Strikes"], [15, "Slippery Mind"], [16, "Ability Score Improvement"], [17, "Subclass Feature"], [18, "Elusive"], [19, "Epic Boon"], [20, "Stroke of Luck"]],
  mago: [[1, "Spellcasting"], [1, "Ritual Adept"], [1, "Arcane Recovery"], [2, "Scholar"], [3, "Wizard Subclass"], [4, "Ability Score Improvement"], [5, "Memorize Spell"], [6, "Subclass feature"], [8, "Ability Score Improvement"], [10, "Subclass feature"], [12, "Ability Score Improvement"], [14, "Subclass feature"], [16, "Ability Score Improvement"], [18, "Spell Mastery"], [19, "Epic Boon"], [20, "Signature Spells"]],
  monaco: [[1, "Martial Arts"], [1, "Unarmored Defense"], [2, "Monk's Focus"], [2, "Unarmored Movement"], [2, "Uncanny Metabolism"], [3, "Deflect Attacks"], [3, "Monk Subclass"], [4, "Ability Score Improvement"], [4, "Slow Fall"], [5, "Extra Attack"], [5, "Stunning Strike"], [6, "Empowered Strikes"], [6, "Subclass Feature"], [7, "Evasion"], [8, "Ability Score Improvement"], [9, "Acrobatic Movement"], [10, "Heightened Focus"], [10, "Self-Restoration"], [11, "Subclass Feature"], [12, "Ability Score Improvement"], [13, "Deflect Energy"], [14, "Disciplined Survivor"], [15, "Perfect Focus"], [16, "Ability Score Improvement"], [17, "Subclass Feature"], [18, "Superior Defense"], [19, "Epic Boon"], [20, "Body and Mind"]],
  paladino: [[1, "Lay On Hands"], [1, "Spellcasting"], [1, "Weapon Mastery"], [2, "Fighting Style"], [2, "Paladin's Smite"], [3, "Channel Divinity"], [3, "Paladin Subclass"], [4, "Ability Score Improvement"], [5, "Extra Attack"], [5, "Faithful Steed"], [6, "Aura of Protection"], [7, "Subclass Feature"], [8, "Ability Score Improvement"], [9, "Abjure Foes"], [10, "Aura of Courage"], [11, "Radiant Strikes"], [12, "Ability Score Improvement"], [14, "Restoring Touch"], [15, "Subclass Feature"], [16, "Ability Score Improvement"], [18, "Aura Expansion"], [19, "Epic Boon"], [20, "Subclass Feature"]],
  ranger: [[1, "Spellcasting"], [1, "Favored Enemy"], [1, "Weapon Mastery"], [2, "Deft Explorer"], [2, "Fighting Style"], [3, "Ranger Subclass"], [4, "Ability Score Improvement"], [5, "Extra Attack"], [6, "Roving"], [7, "Subclass Feature"], [8, "Ability Score Improvement"], [9, "Expertise"], [10, "Tireless"], [11, "Subclass Feature"], [12, "Ability Score Improvement"], [13, "Relentless Hunter"], [14, "Nature's Veil"], [15, "Subclass Feature"], [16, "Ability Score Improvement"], [17, "Precise Hunter"], [18, "Feral Senses"], [19, "Epic Boon"], [20, "Foe Slayer"]],
  stregone: [[1, "Spellcasting"], [1, "Innate Sorcery"], [2, "Font of Magic"], [2, "Metamagic"], [3, "Sorcerer Subclass"], [4, "Ability Score Improvement"], [5, "Sorcerous Restoration"], [6, "Subclass feature"], [7, "Sorcery Incarnate"], [8, "Ability Score Improvement"], [10, "Metamagic"], [12, "Ability Score Improvement"], [14, "Subclass feature"], [16, "Ability Score Improvement"], [17, "Metamagic"], [18, "Subclass feature"], [19, "Epic Boon"], [20, "Arcane Apotheosis"]],
  warlock: [[1, "Eldritch Invocations"], [1, "Pact Magic"], [2, "Magical Cunning"], [3, "Warlock Subclass"], [4, "Ability Score Improvement"], [6, "Subclass Feature"], [8, "Ability Score Improvement"], [9, "Contact Patron"], [10, "Subclass Feature"], [11, "Mystic Arcanum (Level 6 Spell)"], [12, "Ability Score Improvement"], [13, "Mystic Arcanum (Level 7 Spell)"], [14, "Subclass Feature"], [15, "Mystic Arcanum (Level 8 Spell)"], [16, "Ability Score Improvement"], [17, "Mystic Arcanum (Level 9 Spell)"], [19, "Epic Boon"], [20, "Eldritch Master"]],
};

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
