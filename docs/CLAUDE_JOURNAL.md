# Claude Project Journal: Factory Clicker

> This is Claude's working log, written to be read by humans too. Claude reads it **before every action**
> and adds to it **after every action**. If the project is shelved, this file is where to start again.
> See also: [ROADMAP](ROADMAP.md) · [LEGACY_CODE](LEGACY_CODE.md) · [ARCHITECTURE](ARCHITECTURE.md)

---

## 1. Status snapshot *(rewritten at the end of every session)*

| | |
|---|---|
| **Last updated** | 2026-12-13 |
| **Current phase** | Phase 1: stabilise (done). Phase 2 is next, gated by Q2.1. |
| **Branch** | `power`. The docs were committed by the user (`c98028b`). `main` is the live site and is untouched. |
| **Compiles?** | **Yes.** Clean compile and clean lint on everything in the build. |
| **Playable?** | `main`: yes (live). `power`: yes for mining, banking, the Sites menus and alerts. Crafting shows "being rebuilt" until Phase 4. |
| **Uncommitted work** | The Phase 1 code changes (see the session log), the user's Express belt data fix, and this journal update. |
| **Next action** | Ask whether to commit Phase 1. Then start Phase 2 by asking Q2.1 and the always-ask questions. |

---

## 2. Operating protocol *(every task, however small)*

1. **Read** this journal: the snapshot, the open questions and the latest session entries.
2. **Write an Intent entry** in the session log. It says what will be done, why, which files will be touched, and includes a **"Why this is good practice"** note (D11). The same note goes in the reply to the user.
3. **Ask the always-ask questions** (section 3). If a phase is starting, also ask its phase-gate questions (section 4).
4. **Do the work.** Keep steps small, and leave the game compiling and playable after each one.
5. **Write an Outcome entry:** what changed, how it was verified, what is left over, and any new questions.
6. **Update the status snapshot.**

> **Why this is good practice:** this is a lightweight version of what engineering teams call a *decision log* or *dev diary*.
> - Code shows **what** the game does. It rarely shows **why** it does it, or what was tried and rejected. Months later, the "why" is the first thing that's lost.
> - Writing the intent down before acting also catches bad plans early: if the reason is hard to write, the plan probably isn't ready.

---

## 3. Always-ask questions *(before every task)*

1. **Roadmap fit.** Is this the next roadmap item, or a deviation? A deviation is logged here with its reason.
2. **Branch.** Which branch should this go on? Confirm it is **not** `main` or the live site.
3. **Scope.** Here are the files I expect to touch. Is anything outside the stated scope OK?
4. **Gameplay.** Does this involve a gameplay decision (a mechanic, number, unlock or balance)? If so, the user decides. Claude never invents one.
5. **Data.** Does this need a new or changed item or recipe? If so, use the **D9 prompt** and stop.
6. **Git.** Should I commit or push afterwards? (The default is no.)

> **Why this is good practice:** each question guards against a different, common way that AI-assisted (or rushed human) work goes wrong:
> - working on the wrong thing;
> - working on the live branch;
> - scope creep;
> - quietly changing the game's design;
> - corrupting the game data;
> - surprise commits.
>
> A checklist turns "remember to be careful" into something that can be checked off. Pilots and surgeons use checklists for the same reason.

---

## 4. Phase-gate questions *(asked when a phase starts; the phase waits for answers)*

### Phase 2
- **Q2.1** May item and recipe definitions be moved out of the slices into data files, with values unchanged? This is a location change only.
  > **Why this is good practice:** games separate *definitions* ("an Iron Plate takes 3.2 s and costs 1 Iron Ore", which never changes) from *state* ("you own 37 Iron Plates", which changes constantly). This is called *data-driven design*. Factorio itself defines every item and recipe in separate data files (its "prototypes") that the engine reads.
  >
  > Keeping definitions out of Redux state means:
  > - save files hold only what changed, so they are small, and rebalancing a recipe never breaks an old save;
  > - there is a single source of truth: a recipe is defined in one place, rather than copied into every slice that needs it;
  > - adding an item is a one-line data entry, not a code change, which is exactly what the D9 prompt relies on.

### Phase 3
- **Q3.1** Tick rate. Keep 8 per second (125 ms), or use something else? Factorio runs 60 updates a second.
  > **Why this is good practice:** the tick rate is the game's heartbeat.
  > - Faster ticks give smoother progress bars and finer timing, but cost more CPU and more Redux updates per second.
  > - Many games run the *simulation* at a fixed, modest rate and let the *display* animate smoothly in between. That keeps the game's results identical on every machine.
  > - Choosing the rate up front matters because every timing value (craft times, machine speeds) gets converted into ticks.

### Phase 5
- **Q5.1** Does wood from tree-clearing count towards `Wood.harvested`? That counter unlocks `axe2` at 20, `storage1` at 30 and `copper1` at 45. If not, those three unlocks need new trigger conditions.
  > **Why this is good practice:** unlock triggers are *progression pacing*, the curve of when new things appear for the player. Changing where wood comes from silently changes that curve. Deciding on purpose keeps the early game's rhythm the way you designed it.

### Phase 6
- **Q6.1** Can a cleared site ever become blocked again, for example if trees regrow? Is 100 clicks fixed for every site?
- **Q6.2** If the Axe breaks or wood storage fills partway through clearing, are the clicks already made kept? (Assumption: yes.)
- **Q6.3** A machine is removed mid-craft. Are its ingredients lost or refunded? Are loaded input and fuel refunded? If a refund would overflow inventory storage, is it blocked, partly refunded, or is the excess lost? (The old code does none of this. See LEGACY_CODE, MachineOnSite.)
- **Q6.4** Can a site hold more than one machine type, or more than one recipe? Is there a maximum number of machines per site?
  > **Why this is good practice:** these are *edge cases*, the unusual moments players always find.
  > - Deciding them before coding means the rules are designed rather than discovered as bugs.
  > - Refunds that overflow storage are a classic way for an incremental game to **create or destroy resources by accident**. Players exploit created resources ("dupes"), and destroyed resources feel unfair.

### Phase 7
- **Q7.1** Inserter feed rate. What does each inserter type add (for example `machineSpeed × maxCarry` items per second)? Does a burner inserter need its own fuel?
- **Q7.2** When inserters are taken off a site or patch, is any fuel or item they hold refunded?
- **Q7.3** Belt lanes. Keep the current per-item lanes (8 lanes, each with a "clear lane" cost and wood gain), or revise them? Which belt tiers are in scope?
  > **Why this is good practice:** inserters and belts are the game's *automation economy*. They are how the player turns clicking into watching numbers go up, which is the core reward loop of an incremental game. Their rates decide how fast the mid-game feels, so they are design numbers, not code details.

### Phase 8
- **Q8.1** Do assemblers follow the same placement and inserter rules as furnaces? (This comes after the D9 prompt for the assembling machines.)

### Phase 9
- **Q9.1** The site menu's "Turbine" option: rename it to **Steam engine**? In Factorio, early power is boiler plus steam engine, and the steam turbine belongs to nuclear power.
- **Q9.2** What happens with no power: do machines stop, or run slower in proportion to supply, as in Factorio?
  > **Why this is good practice:** power is a *shared constraint*, one resource that every electric machine competes for. Deciding how a shortage behaves defines the whole power mini-game. Factorio's "everything slows down evenly" is gentle and easy to read. "Things stop" is harsher but clearer.

### Phase 11
- **Q11.1** What are the rules for enemy-nest sites?

---

## 5. Decision log

| ID | Date | Decision | By | Why |
|---|---|---|---|---|
| D1 | 2026-12-13 | Stabilise `power` first, then move one feature at a time. `main` and the live site stay untouched until the new version matches them. | User | Keeps a playable game at every step, and the live site stays safe. |
| D2 | 2026-12-13 | Docs and the journal live in the repo. A root `CLAUDE.md` points to them. | User | Versioned with the code. Survives shelving. Loaded automatically by Claude. |
| D3 | 2026-12-13 | Save/load to localStorage comes early. Offline progress comes later, so the tick is designed for catch-up. | User | Redux makes saving nearly free. Designing the tick for catch-up avoids a rewrite later. |
| D4 | 2026-12-13 | Sites are for processing only (furnaces, assemblers, power). Drills stay on ore patches. | User | Smallest change to existing behaviour. |
| D5 | 2026-12-13 | **Inserters** attach to a site or patch (not to a machine) and feed its machines from the inventory. More inserters means a faster feed. **Belts** move items from the local banks into the inventory, so the player no longer banks by hand. The lane structure may be revised. | User | Separate jobs: inserters automate *feeding*, belts automate *banking*. |
| D6 | 2026-12-13 | Start with one row of 3 sites: site 1 open, sites 2 and 3 blocked by trees. Clearing takes 100 clicks. Each click works like the original "Get Wood" (same delay, Axe use and wear). The wood goes straight into the inventory, and clearing stops while wood storage is full. Later sites are guarded by enemy nests (much later). | User | Turns site expansion into early gameplay, and pushes the player to burn wood. |
| D7 | 2026-12-13 | The Wood patch is hidden while any site is blocked. Afterwards it appears with a **"Find Wood"** button at twice the original "Get Wood" time. | User | Clearing sites becomes the main wood source. Wood stays available afterwards, but more slowly. |
| D8 | 2026-12-13 | A site can be repurposed only after every machine and inserter has been removed from it by hand. | User | Makes switching a site's purpose a deliberate choice. |
| D9 | 2026-12-13 | Claude never adds or amends items, recipes or values. It gives a prompt instead (name, location, format) and reports data errors without fixing them. | User | The user owns the game data and its faithfulness to Factorio. |
| D10 | 2026-12-13 | Missing sprites get a default placeholder icon. The user wires real sprites in by hand and is responsible for them. | User | Claude does not source or distribute third-party art. |
| D11 | 2026-12-13 | Every action and question from Claude includes a "Why this is good practice" note covering both game design and coding. | User | The project is also for learning. |

---

## 6. Open questions *(not tied to a phase)*

- **OQ1** Should `main` be tagged `v1-live-baseline` before any merges? (Waiting for the user's approval.)
- **OQ2** Data errors found (reported per D9, not fixed by Claude):
  - ~~In `ingredientsSlice.js`, "Express Transport Belt" costs `"Advanced Transport Belt"`~~. **Fixed by the user on 2026-12-13** (it now costs Fast Transport Belt; not yet committed).
  - In `ingredientsSlice.js`, "Plastic" costs `"Petroleum"`. Factorio calls it Petroleum Gas, and there is no Petroleum item in the data yet. **Still open.**
- ~~**OQ3** Should the docs be committed?~~ **Resolved:** the user committed them to `power` (`c98028b`).

---

## 7. Session log *(newest first)*

### 2026-12-13: Phase 1, stabilise `power`
**Intent.** Get `power` compiling and playable as it stands, following ROADMAP Phase 1.

Always-ask answers, taken from the user's instruction ("roll out phase 1") plus the defaults:
- roadmap item: yes;
- branch: `power`;
- data changes: none;
- gameplay change: only the roadmap-approved "crafting not yet ported" alert;
- git: no commit.

Files to touch:
- `src/Components/Inventory.jsx`
- `src/Components/CraftQueue.jsx`
- `src/Components/Messages.jsx`
- `src/Components/AudioPlayer.jsx`
- `src/hooks/useAlerts.js`
- `src/hooks/useCraftingQueue.js`
- `src/App.js`

**Outcome.** Phase 1 acceptance met.

Changes:
- **`Inventory.jsx`**
  - No longer imports `utils/craftCore` or `utils/craftBulk`.
  - Craft clicks (left and right) show the alert "Crafting is being rebuilt and isn't available yet".
  - The queue check now reads `state.craftQueue.craftQueue` (the array).
  - Removed the empty `({})` props pattern, which was a lint warning.
- **`CraftQueue.jsx`**
  - Reads the queue and the debug flag from the store, not from props.
  - Cancel shows a "being rebuilt" alert.
  - The image import path is tidied to `./Images/images`.
- **`Messages.jsx`, `AudioPlayer.jsx`**: read `notifications` from the store.
- **`useAlerts.js`**: import path fixed, and the hook is mounted in `App.js`, so alerts expire after 5 s and the sound flag resets.
- **`useCraftingQueue.js`**: import path fixed. It is still unused, as noted in the file.
- **`Machines.jsx`, `RepairTools.jsx`**: no change needed. Nothing imports them, so they are already outside the build.

Verified:
- ESLint (the CRA config) is clean across every built file.
- `react-scripts start`: "Compiled successfully!" with no warnings, and the page is served.
- A temporary Jest smoke test, deleted afterwards, rendered the real app and store, and checked:
  - the tick counter reaches 8 after 1 s;
  - Get Wood → bank = 1 after 0.5 s;
  - banking moves the wood to the inventory;
  - the Site #1 menu opens and shows Furnace → Stone Furnace;
  - an alert appears and expires after 5 s;
  - the crafting placeholder alert appears;
  - the game logs no console errors.

Noticed, for later (not fixed, out of scope):
- **F1** `useAlerts` only times out the *newest* alert, so older alerts can stay longer than 5 s when several arrive together. The old game gave each alert its own 5 s. Fix in Phase 2 or 3.
- **F2** In `Site.jsx`, choosing "Basic Assembler" or "Steam Boiler" shows a broken image, because the keys `basic_assembler` and `steam_boiler` aren't in `images.js`. Fixed by the Phase 2 placeholder fallback (D10).
- **F3** `src/App.test.js` is still the Create React App starter test ("learn react") and fails, so `npm test` is red. It gets replaced in Phase 2.
- **F4** `utils/craftCore.js` and `utils/craftBulk.js` still fail lint if linted directly. They are harmless while unimported, and retired in Phase 4.

The user made two changes during this session: they committed the docs (`c98028b`) and fixed the Express Transport Belt cost in `ingredientsSlice.js` (uncommitted). See OQ2.

> **Why this is good practice:** the fix is to *disconnect* the half-moved crafting code rather than patch it. Patching it would mean writing throwaway glue for code that Phase 4 replaces anyway. In refactoring this is called *isolating the broken part behind a seam*: the rest of the game runs, and the broken part waits, clearly labelled, for its proper rebuild.

### 2026-12-13: Phase 0, documentation
**Intent.** Survey the codebase and write the roadmap, legacy reference, architecture notes, this journal and `CLAUDE.md`. No game code changes.

> **Why this is good practice:** before restarting a stalled project, take stock of what exists. Rewriting without understanding the old code throws away hard-won fixes. The commit history alone records about 50 crafting and refund edge cases. Writing it down first is cheap, and losing it is expensive.

**Outcome.**
- Found that the Redux migration had already started on `power`: 10 slices, a tick counter, and a Sites grid held in component state.
- Found that `power` doesn't compile, because the crafting code was moved into `utils/` but not rewired.
- Mapped `pre-redux/OldApp.js` by line range.
- Found that the old machine and inserter removal code does not refund loaded input or fuel. This is recorded as Q6.3 and Q7.2.
- User decisions D1–D11 recorded.
- Files created: `CLAUDE.md`, `docs/CLAUDE_JOURNAL.md`, `docs/ROADMAP.md`, `docs/LEGACY_CODE.md`, `docs/ARCHITECTURE.md`. Nothing committed.

---

## 8. Resume-from-shelf checklist

1. `git status` and `git branch`. Note the branch and any uncommitted work.
2. Read section 1 (Status snapshot) and section 6 (Open questions).
3. `npm install` (if `node_modules` is missing), then `npm start`. Does it compile and play?
4. `npm test`, once tests exist (from Phase 2).
5. Read the latest session log entry, then the current phase in [ROADMAP.md](ROADMAP.md).
6. Ask the always-ask questions, and resume.
