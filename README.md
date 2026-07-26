# Companion D&D 5.5e (2024)

Schede personaggio e strumenti da tavolo per un gruppo fisso: i giocatori sul telefono, il DM sul laptop.
Interfaccia in italiano, regole 2024.

Stack: Next.js 16 (App Router) · React 19 · Tailwind 4 · Supabase (Postgres + Auth + Realtime).

## Com'è organizzato

```
src/game/          regole e dati di gioco, TypeScript puro senza React
  data.ts          tabelle dal manuale: dadi vita, TS di classe, armature, slot
  character.ts     forma della scheda
  rules.ts         calcoli derivati, tutti forzabili a mano
  rules.check.ts   verifica delle regole (pnpm check)
src/lib/           accesso ai dati e client Supabase
src/components/    primitive visive e scheda
src/app/           pagine e server action
src/proxy.ts       sessione e redirect al login (in Next 16 il middleware si chiama proxy)
supabase/schema.sql  tabelle, RLS, realtime
PRODUCT.md         per chi è, cosa non deve sembrare
DESIGN.md          colori, tipografia, componenti, stampa
```

I calcoli non stanno nei componenti: la UI legge `src/game/rules.ts` e non ricalcola nulla.

## Avvio

Serve **Node 20 o più** (Next 16 non gira su Node 18):

```bash
nvm use 22
```

### 1. Progetto Supabase

1. Crea un progetto free su [supabase.com](https://supabase.com).
2. **Database → SQL Editor → New query**: incolla `supabase/schema.sql` ed esegui.
3. **Authentication → Sign In / Providers**: disattiva l'iscrizione pubblica ("Allow new users to sign up"). Gli account li crea il DM, la porta non resta aperta a chiunque abbia la chiave anon.
4. **Authentication → Users → Add user → Create new user**: un account per persona, con *Auto Confirm User* spuntato. L'email non deve essere reale (`gianni@tavolo.local` va bene) se non ti serve il recupero password.

L'accesso è con email e password, non con magic link: l'invio email del piano gratuito è limitato a poche email l'ora, e a inizio sessione i giocatori entrano tutti insieme.

### 2. Variabili d'ambiente

```bash
cp .env.example .env.local
```

Riempi `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` da **Project Settings → API Keys**.

Non serve la password del database: quella vale solo per `psql` o la CLI. La chiave `service_role` non va mai in questo file, bypassa la RLS.

### 3. Diventa DM

Dopo il primo accesso, una volta sola nel SQL Editor:

```sql
update public.members set role = 'dm'
where user_id = (select id from auth.users where email = 'tua@email.it');
```

### 4. Vai

```bash
pnpm install
pnpm dev
```

## Comandi

| Comando | Cosa fa |
|---|---|
| `pnpm dev` | Sviluppo su http://localhost:3000 |
| `pnpm build` | Build di produzione, con typecheck |
| `pnpm check` | Verifica dei calcoli delle regole |
| `pnpm lint` | ESLint |

`pnpm check` gira i calcoli senza browser né framework di test: CA con limite di Destrezza, Difesa senza Armatura, PF multiclasse, slot dei mezzi lanciatori, maestria, esaurimento, riposo lungo.

## Sicurezza dei dati

La protezione vera è la **RLS** in `supabase/schema.sql`, non il `proxy.ts`: la chiave anon sta nel browser per definizione, quindi ogni tabella nega tutto a chi non è nel gruppo. Il proxy serve solo a non mostrare pagine vuote a chi non ha sessione.

Chi può scrivere una scheda: il proprietario e il DM. Le note di sessione le legge e scrive tutto il gruppo.

## Regole del 2024, non del 2014

Alcune differenze già implementate, da non "correggere" a memoria:

- **Esaurimento**: −2 a ogni tiro di d20 per livello, non la scaletta di condizioni del 2014.
- **Multiclasse, mezzi lanciatori**: livelli di Paladino e Ranger arrotondati **per eccesso** (PHB 2024, capitolo sul multiclasse). Nel 2014 erano per difetto.
- **PF per livello**: valore fisso `dado/2 + 1`.

## Stato

Fatto: schema e RLS, accesso via link per email, vista party, scheda in lettura con tutti i calcoli, realtime, stampa in PDF via CSS.

Da fare: modifica della scheda con select dal manuale, tracker iniziativa, riposi dalla UI, roller di dadi, note di sessione, tracker PNG.
