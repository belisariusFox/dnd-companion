/**
 * Punto d'ingresso dei controlli: `pnpm check`.
 * Ogni file di verifica esegue i suoi assert all'import, quindi qui basta
 * elencarli: aggiungerne uno è una riga, non un altro comando in package.json.
 */
import "./game/rules.check.ts";
import "./game/parse.check.ts";
import "./game/encounter.check.ts";
import "./game/resources.check.ts";
import "./game/manual.check.ts";
import "./game/bestiario.check.ts";
import "./game/d20.check.ts";
import "./lib/manual-index.check.ts";
import "./lib/wiki.check.ts";
import "./lib/portrait.check.ts";
import "./lib/campagna.check.ts";
import "./lib/mappe.check.ts";
import "./lib/quest.check.ts";
