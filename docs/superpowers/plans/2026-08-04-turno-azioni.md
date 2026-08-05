# Economia del turno — piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** segnare azione, azione bonus e reazione consumate nel turno, visibili anche al DM, e mostrare quanti attacchi dà l'azione di Attacco.

**Architecture:** lo stato sta in `encounters.combatants[]` e muore con lo scontro, al contrario dei PF che vivono nella scheda perché le sopravvivono. L'azzeramento è una funzione pura in `encounter.ts` chiamata da `avanzaTurno`/`indietroTurno`. Un giocatore scrive tramite una funzione `security definer` gemella di `set_own_initiative`, perché `encounters_write` è solo-DM. Il numero di attacchi si deriva dai privilegi già in tabella, non da una lista scritta a mano.

**Tech Stack:** Next.js 16 (App Router), React 19, Supabase (Postgres + RLS + Realtime), TypeScript.

## Global Constraints

- **Node 22.18+.** La shell parte su Node 18 e `next build` si rifiuta. Prima di ogni `pnpm`: `source ~/.nvm/nvm.sh && nvm use`.
- **Interfaccia e commenti in italiano.**
- **La regola sta nel database, non in un `if`**: chi può scrivere lo decide la RLS o la funzione `security definer`, e la UI si limita a non mostrare comandi che verrebbero rifiutati.
- **`src/game/` resta puro**: niente Supabase, niente React. È la condizione perché `pnpm check` lo verifichi senza browser.
- **DESIGN.md**: solo `transform` e `opacity`, 120ms sui micro-stati.
- Un commit per task, in italiano.

## Struttura dei file

| File | Responsabilità | Task |
|---|---|---|
| `src/game/encounter.ts` | modifica — `usato` su `Combatant`, `clearTurnUse`, parsing | 1 |
| `src/game/encounter.check.ts` | modifica — azzeramento e parsing dei valori sporchi | 1 |
| `src/game/rules.ts` | modifica — `attacksPerAction` | 2 |
| `src/game/rules.check.ts` | modifica — attacchi per classe, livello e multiclasse | 2 |
| `supabase/schema.sql` | modifica — `set_own_turn_use` | 3 |
| `src/app/actions.ts` | modifica — azzeramento nel giro, azione `segnaUso` | 3 |
| `src/components/turno.tsx` | modifica — le tre caselle nel banner | 4 |
| `src/components/encounter-board.tsx` | modifica — i tre puntini per riga | 4 |

---

### Task 1: Lo stato e il suo azzeramento

**Files:** `src/game/encounter.ts`, `src/game/encounter.check.ts`

**Interfaces:**
- Produces: `type UsoTurno = { azione?: boolean; bonus?: boolean; reazione?: boolean }`, il campo `usato?: UsoTurno` su `Combatant`, e `clearTurnUse(combatants: Combatant[], turn: number): Combatant[]`.

- [ ] **Step 1: Il tipo e il campo**

In `src/game/encounter.ts`, sopra `Combatant`:

```ts
/**
 * Cosa è già stato speso nel turno corrente.
 *
 * Sta qui e non nella scheda perché fuori da un combattimento non vuole dire
 * niente e deve morire con lo scontro — al contrario dei PF, che stanno nella
 * scheda proprio perché gli sopravvivono.
 *
 * Tre booleani opzionali e non un contatore: la domanda al tavolo è «l'ho già
 * usata?», non «quante me ne restano».
 */
export type UsoTurno = { azione?: boolean; bonus?: boolean; reazione?: boolean };

/** Le tre voci ammesse, in un posto solo: le usano il parser, l'azione e la funzione SQL. */
export const USI = ["azione", "bonus", "reazione"] as const;
export type Uso = (typeof USI)[number];
```

e dentro `Combatant`, dopo `ac`:

```ts
  /** Consumato in questo turno. Assente = niente speso. */
  usato?: UsoTurno;
```

- [ ] **Step 2: L'azzeramento, funzione pura**

```ts
/**
 * Svuota il `usato` di chi sta entrando nel turno.
 *
 * Vale **in entrambe le direzioni**: anche tornando indietro il turno si
 * riapre pulito. «Entrare in un turno» è un evento solo, e la regola semplice
 * è quella che non sorprende alle undici di sera.
 *
 * La reazione si azzera con il proprio turno come le altre due — è la regola
 * 2024 — ma si *spende* nel turno di un altro, e per questo l'interfaccia la
 * lascia spuntare sempre.
 */
export function clearTurnUse(combatants: Combatant[], turn: number): Combatant[] {
  if (turn < 0 || turn >= combatants.length) return combatants;
  return combatants.map((c, i) => (i === turn ? { ...c, usato: {} } : c));
}
```

- [ ] **Step 3: Il parser**

In `parseCombatants`, dopo la riga di `ac`:

```ts
        ...(usoTurno(r.usato) ? { usato: usoTurno(r.usato) } : {}),
```

e la funzione accanto:

```ts
/**
 * `usato` come arriva dal database: solo le tre chiavi note e solo `true`.
 * Un `"si"` o un `1` scritti da un client diventano falso invece di essere
 * creduti — stessa regola di `bool` in parse.ts.
 */
function usoTurno(raw: unknown): UsoTurno | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const out: UsoTurno = {};
  for (const k of USI) if (r[k] === true) out[k] = true;
  return Object.keys(out).length > 0 ? out : null;
}
```

- [ ] **Step 4: I controlli**

In `src/game/encounter.check.ts`:

```ts
// Entrare in un turno lo riapre pulito, e non tocca gli altri.
const sporchi: Combatant[] = [
  { id: "a", name: "A", initiative: 10, kind: "pg", usato: { azione: true, bonus: true } },
  { id: "b", name: "B", initiative: 5, kind: "png", usato: { reazione: true } },
];
assert.deepEqual(clearTurnUse(sporchi, 0)[0].usato, {}, "chi entra riparte da zero");
assert.deepEqual(clearTurnUse(sporchi, 0)[1].usato, { reazione: true }, "gli altri non si toccano");
assert.equal(clearTurnUse(sporchi, -1), sporchi, "turno non iniziato: niente da azzerare");
assert.equal(clearTurnUse(sporchi, 9), sporchi, "indice fuori scala: nessun errore");

// Il parser crede solo a `true`, e solo sulle tre chiavi note.
const letto = parseCombatants([
  { id: "x", name: "X", initiative: 3, usato: { azione: true, bonus: "si", volo: true } },
]);
assert.deepEqual(letto[0].usato, { azione: true }, "solo true, solo le chiavi note");
assert.equal("usato" in parseCombatants([{ id: "y", name: "Y", initiative: 1 }])[0], false);
```

- [ ] **Step 5: Verifica**

```bash
source ~/.nvm/nvm.sh && nvm use && pnpm check && pnpm build && pnpm lint
```

Atteso: tutto verde. `✓ scontro ok` copre il file appena toccato.

- [ ] **Step 6: Commit**

```bash
git add src/game/encounter.ts src/game/encounter.check.ts
git commit -m "feat: lo scontro ricorda cosa è stato speso nel turno"
```

---

### Task 2: Quanti attacchi

**Files:** `src/game/rules.ts`, `src/game/rules.check.ts`

**Interfaces:**
- Consumes: `classFeatures(classId, level)` da `manual.ts`, già esistente.
- Produces: `attacksPerAction(c: Character): number`.

- [ ] **Step 1: La funzione**

In `src/game/rules.ts`:

```ts
/**
 * Quanti colpi dà l'azione di Attacco.
 *
 * Non c'è una tabella scritta a mano: i nomi stanno già nei privilegi di classe,
 * e sono tre in tutto l'SRD — «Extra Attack» al 5° per Barbaro, Monaco,
 * Paladino, Ranger e Pugilist, e per il Guerriero anche «Two Extra Attacks»
 * all'11° e «Three Extra Attacks» al 20°. Derivarli tiene il numero giusto se
 * un giorno i dati cambiano; una tabella accanto ai dati diverge e nessuno se
 * ne accorge.
 *
 * In multiclasse **non si sommano**: vince la migliore, com'è la regola.
 */
export function attacksPerAction(c: Character): number {
  let migliore = 1;

  for (const cl of c.classes) {
    let n = 1;
    for (const f of classFeatures(cl.classId, cl.level)) {
      if (f.name === "Three Extra Attacks") n = Math.max(n, 4);
      else if (f.name === "Two Extra Attacks") n = Math.max(n, 3);
      else if (f.name === "Extra Attack") n = Math.max(n, 2);
    }
    migliore = Math.max(migliore, n);
  }

  return migliore;
}
```

`rules.ts` importa già da `./manual.ts`? **No**: aggiungere `import { classFeatures } from "./manual.ts";`. Nessun ciclo — `manual.ts` importa `character.ts` e i dati generati, non `rules.ts`.

- [ ] **Step 2: I controlli**

In `src/game/rules.check.ts`:

```ts
// Attacchi per azione: derivati dai privilegi, non da una tabella a mano.
const attacchiDi = (classes: Character["classes"]) => attacksPerAction(make({ classes }));
assert.equal(attacchiDi([{ classId: "mago", level: 20 }]), 1, "il Mago non ha Extra Attack");
assert.equal(attacchiDi([{ classId: "guerriero", level: 4 }]), 1, "arriva al 5°, non prima");
assert.equal(attacchiDi([{ classId: "guerriero", level: 5 }]), 2);
assert.equal(attacchiDi([{ classId: "guerriero", level: 11 }]), 3);
assert.equal(attacchiDi([{ classId: "guerriero", level: 20 }]), 4);
assert.equal(attacchiDi([{ classId: "pugilist", level: 5 }]), 2, "anche fuori dall'SRD");
assert.equal(
  attacchiDi([
    { classId: "ranger", level: 5 },
    { classId: "ladro", level: 5 },
  ]),
  2,
  "multiclasse: vince la migliore, non si somma",
);
assert.equal(
  attacchiDi([
    { classId: "guerriero", level: 11 },
    { classId: "monaco", level: 5 },
  ]),
  3,
  "3 del Guerriero, non 3+2",
);
```

- [ ] **Step 3: Verifica e commit**

```bash
source ~/.nvm/nvm.sh && nvm use && pnpm check && pnpm build && pnpm lint
git add src/game/rules.ts src/game/rules.check.ts
git commit -m "feat: attacchi per azione derivati dai privilegi"
```

---

### Task 3: Scrittura — RLS e azioni

**Files:** `supabase/schema.sql`, `src/app/actions.ts`

**Interfaces:**
- Consumes: `clearTurnUse` (Task 1).
- Produces: la funzione SQL `set_own_turn_use(uuid, text, boolean)` e la server action `segnaUso(characterId: string, uso: Uso, usato: boolean)`.

- [ ] **Step 1: La funzione SQL**

Subito dopo `set_own_initiative` in `supabase/schema.sql`, con lo stesso `revoke`/`grant` in coda:

```sql
-- Seconda crepa nel muro di `encounters_write`, per la stessa ragione della
-- prima: l'azione bonus la spende il giocatore, e col solo DM a poter scrivere
-- finirebbe lui a spuntare sei caselle dettate a voce.
--
-- **Nessun controllo che sia il tuo turno**: la reazione si spende nel turno di
-- un altro, ed è proprio il caso per cui questo serve.
create or replace function public.set_own_turn_use(
  p_character_id uuid, p_kind text, p_used boolean
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.encounters%rowtype;
begin
  if p_kind not in ('azione', 'bonus', 'reazione') then
    raise exception 'Uso sconosciuto.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.characters
    where id = p_character_id
      and campaign_id = public.my_campaign()
      and (owner_id = auth.uid() or public.is_dm())
  ) then
    raise exception 'Non è la tua scheda.' using errcode = '42501';
  end if;

  -- `security definer` scavalca la RLS: senza questo pescherebbe lo scontro
  -- attivo di un altro tavolo.
  select * into e from public.encounters
   where active and campaign_id = public.my_campaign() limit 1;
  if not found then
    raise exception 'Nessun combattimento in corso.' using errcode = 'P0002';
  end if;

  update public.encounters set
    combatants = coalesce((
      select jsonb_agg(
        case when c ->> 'characterId' = p_character_id::text
             then jsonb_set(c, array['usato', p_kind], to_jsonb(p_used), true)
             else c end
        order by (c ->> 'initiative')::int desc, c ->> 'name'
      )
      from jsonb_array_elements(e.combatants) as c
    ), '[]'::jsonb),
    updated_at = now()
  where id = e.id;
end $$;

revoke all on function public.set_own_turn_use(uuid, text, boolean) from public;
grant execute on function public.set_own_turn_use(uuid, text, boolean) to authenticated;
```

L'ordinamento nell'`jsonb_agg` è lo stesso di `set_own_initiative` e di `sortByInitiative`: senza, l'aggregazione rimescolerebbe la fila a ogni spunta.

- [ ] **Step 2: L'azzeramento nel giro**

In `src/app/actions.ts`, `avanzaTurno` e `indietroTurno` passano da due righe a tre:

```ts
export async function avanzaTurno(id: string) {
  const e = await readEncounter(id);
  const giro = advance(e);
  // Chi entra nel turno lo trova pulito: è l'unico posto dove l'azzeramento
  // può stare senza un timer o un secondo evento da inventare.
  await writeEncounter(id, { ...giro, combatants: clearTurnUse(e.combatants, giro.turn) });
}

export async function indietroTurno(id: string) {
  const e = await readEncounter(id);
  const giro = rewind(e);
  await writeEncounter(id, { ...giro, combatants: clearTurnUse(e.combatants, giro.turn) });
}
```

- [ ] **Step 3: L'azione del giocatore**

```ts
/**
 * Segna o toglie un uso del turno sulla propria riga dello scontro.
 *
 * Passa dalla funzione `set_own_turn_use` e non da un update: `encounters_write`
 * è solo-DM, e il controllo su di chi sia la scheda sta là dentro, non qui.
 */
export async function segnaUso(characterId: string, uso: Uso, usato: boolean) {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("set_own_turn_use", {
    p_character_id: characterId,
    p_kind: uso,
    p_used: usato,
  });
  if (error) throw new Error(`Non è stato possibile segnarlo: ${error.message}`);

  revalidatePath("/combattimento");
  revalidatePath(`/scheda/${characterId}`);
}

/** Lo stesso, per il DM dal tabellone: anche sui mostri, che una scheda non ce l'hanno. */
export async function segnaUsoCombattente(
  id: string,
  combatantId: string,
  uso: Uso,
  usato: boolean,
) {
  const e = await readEncounter(id);
  await writeEncounter(id, {
    combatants: e.combatants.map((c) =>
      c.id === combatantId ? { ...c, usato: { ...c.usato, [uso]: usato } } : c,
    ),
  });
}
```

- [ ] **Step 4: Verifica**

```bash
source ~/.nvm/nvm.sh && nvm use && pnpm check && pnpm build && pnpm lint
```

La funzione SQL **non** è verificabile da qui: va incollata nel SQL Editor di Supabase insieme al resto del file, che è rieseguibile.

- [ ] **Step 5: Commit**

```bash
git add supabase/schema.sql src/app/actions.ts
git commit -m "feat: segnare gli usi del turno, con la stessa crepa dell'iniziativa"
```

---

### Task 4: L'interfaccia

**Files:** `src/components/turno.tsx`, `src/components/encounter-board.tsx`

**Interfaces:**
- Consumes: `segnaUso`, `segnaUsoCombattente` (Task 3), `attacksPerAction` (Task 2), `USI` (Task 1).

- [ ] **Step 1: Le tre caselle nel banner della scheda**

`BannerTurno` riceve due prop nuove — `usato: UsoTurno` e `attacchi: number` — e sotto la riga del turno mostra tre bottoni `aria-pressed`, più `× N` quando `attacchi > 1`.

Il banner compare già solo durante uno scontro, quindi non aggiunge niente fuori dal combattimento. I bottoni si vedono solo con `canEdit`.

```tsx
const ETICHETTE: Record<Uso, string> = { azione: "Azione", bonus: "Bonus", reazione: "Reazione" };
```

Ogni bottone: `min-h-11`, acceso `bg-accent text-on-accent`, spento `border border-rule text-ink-faint`, `transition-colors duration-150`.

- [ ] **Step 2: I tre puntini sul tabellone**

In `encounter-board.tsx`, sulla riga di ogni combattente: tre pallini `size-2 rounded-full`, `bg-accent` se speso e `bg-rule` se no, con un `title` che dice quale è quale. Per il DM (`canControl`) sono bottoni che chiamano `segnaUsoCombattente`; per i giocatori restano `<span>`.

Puntini e non tre bottoni etichettati: sono sei righe, e l'informazione serve a colpo d'occhio.

- [ ] **Step 3: Passare i dati**

`src/app/scheda/[id]/page.tsx` calcola `attacksPerAction(row.data)` e pesca il proprio `usato` dallo scontro attivo (`activeCombatant` non basta: serve il combattente con `characterId === row.id`, anche quando non è il suo turno).

- [ ] **Step 4: Verifica nel browser**

```bash
source ~/.nvm/nvm.sh && nvm use && pnpm build
```

Con due account e uno scontro in corso, throttling Slow 4G:

- il giocatore spunta «Bonus», il puntino compare sul tabellone del DM;
- il DM fa «Turno successivo»: chi entra nel turno trova le tre caselle vuote, gli altri no;
- «Indietro» azzera anche lui;
- un Guerriero di 11° vede `× 3`, un Mago non vede niente;
- la reazione si spunta anche quando non è il proprio turno.

- [ ] **Step 5: Commit**

```bash
git add src/components/turno.tsx src/components/encounter-board.tsx "src/app/scheda/[id]/page.tsx"
git commit -m "feat: azione, bonus e reazione sulla scheda e sul tabellone"
```

---

## Cosa resta fuori

- **Contatore degli attacchi consumati.** Il numero dice quanti ne hai; tenerne il conto per dieci secondi non vale sei contatori sullo schermo.
- **Movimento.** Si misura sul tavolo, non sul telefono.
- **Azione preparata**, concentrazione legata alla reazione, azioni gratuite.
- **La progressione di livello con le scelte**: è l'altro sottosistema, con la sua spec.
