/**
 * Cosa fanno i privilegi del Pugilist, in italiano.
 *
 * **Riassunti meccanici riscritti, non il testo del PDF tradotto.** Qui ci sono
 * i numeri e le condizioni che servono al tavolo — cosa si spende, cosa si tira,
 * quando torna — e non la prosa dell'originale, che resta sua: «The Pugilist
 * Class» è di Sterling Vermin (sterlingvermin.com), non è SRD e non è sotto una
 * licenza che permetta di copiarla qui. Chi vuole leggerla per intero apre il
 * PDF; questa è la scheda, non il manuale.
 *
 * Se una regola qui sotto non torna, vince il PDF: correggere questo file, non
 * il ricordo.
 *
 * Sta in un modulo suo perché lo carica `use-testo-srd.ts` con un `import()`,
 * come i 93 KB dell'SRD: dentro `pugilist.ts` finirebbe nel bundle di chiunque
 * apra il form, Pugilist o no.
 */

export const PUGILIST_TEXT: Record<string, string> = {
  pugilist_fisticuffs: `Vale disarmato o con sole **armi da pugilista** (armi da mischia semplici senza la proprietà a due mani, fruste e armi improvvisate), con armatura leggera o nessuna, e senza scudo. Con un'arma da pugilista non puoi usarne la proprietà accurata.

Il danno del colpo senza armi o dell'arma da pugilista può essere **1d6** al posto del suo normale. Il dado sale con i livelli di classe: **d8** dal 5°, **d10** dal 10°, **d12** dal 17°.

Quando fai l'azione di Attacco con un colpo senza armi o un'arma da pugilista, puoi fare **un colpo senza armi o una lotta come azione bonus**.`,

  "pugilist_iron-chin": `Con armatura leggera o senza armatura, e senza scudo, la Classe Armatura usa il modificatore di **Costituzione** al posto di quello di Destrezza.

Sulla scheda si imposta dai campi della Difesa senza Armatura: non è un calcolo a parte.`,

  pugilist_moxie: `Punti **moxie** pari alla colonna della tabella: 2 al 2° livello, fino a 12 al 20°. Tornano tutti con un **riposo breve o lungo**.

Guadagni 1 punto moxie, fino al tuo massimo, quando un nemico ti fa perdere punti ferita pari o superiori a **metà del tuo livello** (i punti ferita temporanei non contano).

Si parte con tre modi di spenderli:

**Brace Up.** Azione bonus, 1 punto: punti ferita temporanei pari al dado dei Fisticuffs + modificatore di Costituzione + bonus di competenza.

**The Old One-Two.** Subito dopo l'azione di Attacco nel tuo turno, 1 punto: due colpi senza armi come azione bonus.

**Stick and Move.** Azione bonus, 1 punto: un attacco di spinta oppure l'azione di Scatto.`,

  "pugilist_street-smart": `Baldoria, shadowboxing e sparring contano come **attività leggera** ai fini del riposo.

Dopo un riposo lungo passato in una città, la conosci come se ci fossi nato e cresciuto, e finché ci sei dentro non puoi perderti con mezzi non magici.`,

  "pugilist_bloodied-but-unbowed": `Quando scendi **sotto metà** dei tuoi punti ferita massimi, guadagni punti ferita temporanei pari al tuo livello da Pugilist + il modificatore di Costituzione. Non si riusa finché non completi un riposo breve o lungo.

**Dal 9° livello**, quando scatta aggiungi anche **metà del bonus di competenza** ai danni dei colpi senza armi e delle armi da pugilista, per 1 minuto.`,

  "pugilist_fight-club": `Scegli il tuo stile — Bloodhound Bruisers, Salt & Vinegar, the Squared Circle o the Sweet Science. Dà privilegi al **3°, 6°, 11° e 17°** livello.

I privilegi delle sottoclassi non sono in questa scheda, come per tutte le altre classi: stanno sul PDF.`,

  pugilist_asi: `Al 4°, 8°, 12°, 16° e 19° livello: +2 a una caratteristica, oppure +1 a due. Con questo privilegio non si supera 20.`,

  "pugilist_dig-deep": `Azione bonus: **resistenza** ai danni contundenti, perforanti e taglienti per 1 minuto. Alla fine del minuto prendi **un livello di esaurimento**.`,

  "pugilist_extra-attack": `Due attacchi invece di uno, ogni volta che fai l'azione di Attacco nel tuo turno.`,

  pugilist_haymaker: `Prima di un tiro per colpire con un colpo senza armi o un'arma da mischia da pugilista puoi dichiarare che stai tirando **haymaker**.

Fino alla fine del turno tutti i tuoi tiri per colpire hanno **svantaggio**, ma i danni non si tirano: si prende il **risultato massimo** del dado.`,

  "pugilist_moxie-fueled-fists": `I tuoi colpi senza armi contano come **magici** per superare resistenza e immunità ai danni non magici.`,

  "pugilist_fancy-footwork": `Competenza nei **tiri salvezza di Destrezza**.`,

  "pugilist_shake-it-off": `Con un'azione, fai terminare su di te un effetto che ti sta rendendo **affascinato** o **spaventato**.`,

  "pugilist_school-of-hard-knocks": `**Resistenza** ai danni psichici, e **vantaggio** ai tiri salvezza contro gli effetti che stordiscono o fanno perdere i sensi.`,

  "pugilist_rabble-rouser": `Dopo un riposo lungo passato a far baldoria in un insediamento, hai **vantaggio** alle prove di Carisma (Persuasione) e Carisma (Intimidire) contro chi ci vive.`,

  pugilist_unbreakable: `**Vantaggio** ai tiri salvezza di Forza, Destrezza e Costituzione.

Quando fallisci un tiro salvezza puoi spendere **1 punto moxie** per ritirarlo, e tieni il secondo risultato.`,

  pugilist_herculean: `Capacità di carico **raddoppiata**, altezza e distanza dei salti **raddoppiate**, e danni **raddoppiati** contro gli oggetti inanimati.`,

  "pugilist_fighting-spirit": `Quando scendi a **0 punti ferita**, ne recuperi fino a metà del tuo massimo e recuperi fino a metà dei tuoi punti moxie massimi, poi prendi **un livello di esaurimento**. Non si riusa finché non completi un riposo lungo.`,

  "pugilist_peak-physical-condition": `Forza e Costituzione salgono di **2**, fino a un massimo di **22**.

Inoltre un riposo lungo toglie **2 livelli di esaurimento** invece di 1, e ti ridà **tutti** i dadi vita spesi invece della metà.`,
};
