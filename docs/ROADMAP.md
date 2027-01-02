# Factory Clicker: roadmap to restore the project

> Status and decisions are kept in [CLAUDE_JOURNAL.md](CLAUDE_JOURNAL.md). Decision IDs (D1–D11) and question IDs (Q*.*) refer to that file.
> Every phase starts by asking its **phase-gate questions** (journal section 4) and ends when its **acceptance criteria** are met.

## Overview

| Phase | Goal | Playable at end? |
|---|---|---|
| 0 | Documentation and baseline | — |
| 1 | Get `power` compiling and playable as it stands | ✅ (crafting paused) |
| 2 | Foundations: separate data from state, selectors, saving, tests | ✅ |
| 3 | Tick engine: one clock drives everything | ✅ |
| 4 | Hand crafting, rebuilt | ✅ (crafting back) |
| 5 | Research, unlocks and tools | ✅ |
| 6 | Sites, the generic machine model, recipe choice, tree-clearing | ✅ |
| 7 | Drills, inserters and belts → **parity with live, merge to `main`** | ✅ |
| 8 | Power, fluids, attachments, day/night (stages 8.0–8.10, D26) | ✅ after each stage |
| 9 | Labs and first science (red science) (stages 9.1–9.4, done) | ✅ |
| 10 | Assemblers | ✅ |
| 11 | Pollution, evolution, attacks, repairs, military, nests, defences (stages 11.0–11.10, D40, D53) | ✅ after each stage |
| 12 | Expansion map, mobile, art. *(Offline progress removed, D34)* | ✅ |

> **Why this is good practice:** this ordering is sometimes called the *strangler fig* approach. The new system grows around the old one a piece at a time until the old one can be removed.
> - Every phase ends with a working game, so mistakes show up immediately and you can always stop and ship.
> - The order follows dependencies: nothing is built on a foundation that doesn't exist yet. Power needs every machine to report to one place, which only exists after Phases 3 and 6.
> - **Reordered on 2026-12-13 (D20):** power (8) → labs and red science (9) → assemblers (10). Assemblers are unlocked by red science and need power to run, and labs need power too. Building in that order means each phase can be played as soon as it is done.

---

## Phase 0: documentation and baseline ✅
- Write `CLAUDE.md`, the journal, this roadmap, the legacy-code reference and the architecture doc.
- *(Optional, needs the user's approval)* Tag `main` as `v1-live-baseline`.

**Acceptance:** the docs exist; no code has changed.

---

## Phase 1: stabilise `power` ✅ (2026-12-13; see the journal session log)
**Goal:** `power` compiles and runs, with everything that is already ported working.

Tasks:
1. Stop `Inventory.jsx` importing `utils/craftCore` and `utils/craftBulk`. Clicking a craftable item shows a "crafting not yet ported" alert until Phase 4.
2. `Messages.jsx` and `AudioPlayer.jsx` should read `notifications` from the store instead of expecting props that `App.js` doesn't pass.
3. `hooks/useAlerts.js`: fix the import path (`../app/features/notifications/...`) and mount it in `App.js`, so alerts expire.
4. `hooks/useCraftingQueue.js`: fix the import path or leave it unused. It is replaced in Phase 3/4 either way.
5. `Inventory.jsx` checks `craftQueue.length`, but `state.craftQueue` is the slice object. Use `state.craftQueue.craftQueue`.
6. `Components/Machines.jsx` and `Components/RepairTools.jsx` import from `pre-redux/`. Stop rendering them (they aren't rendered today) or keep them out of the build.

**Acceptance:**
- `npm start` shows no compile errors and no console errors on load.
- Mining and banking work, the tick counter increments, and the Sectors menus open.

> **Why this is good practice:** never build on a broken base. A project that doesn't compile hides every *new* error behind the old ones. Getting back to "green" first means every later problem is clearly caused by the latest change.

---

## Phase 2: foundations ✅ (2026-12-13; see the journal session log)
Gate: **Q2.1**.

Tasks:
1. **Static data moves to `src/data/`** (`items.js`, `recipes.js`, `machines.js`, `research.js`). Values stay *identical* (D9). The slices then hold only changing values: counts, reservations, progress, unlocked flags.
2. **Selectors.** `useStorageHelpers.getStorage` and `isStorageFull` become selectors (`createSelector`). `useSiteHelpers.handleBank` and `updateSiteCounts` become thunks.
3. **Rename** `features/sites/sitesSlice.js` (which holds patch *bank* counts) to `features/patches/patchesSlice.js`. That frees `sites` for Sectors (Phase 6).
4. **Placeholder sprite fallback** (D10). `images[name] ?? placeholder` lives in one helper, so any item without a sprite still renders.
5. **Save/load** to localStorage. Save only the changing state, with a `saveVersion` number and a migration function for each version. Provide a "wipe save" debug button.
6. **Tests.** Jest tests for the reducers and selectors (`npm test`).
7. **Report** the data errors in journal OQ2 to the user. Do not fix them.

**Acceptance:**
- The game plays exactly as in Phase 1.
- A refresh keeps progress.
- `npm test` passes.

> **Why this is good practice:**
> - *Selectors* mean each derived value (such as "how much storage does Coal have?") is calculated in one place, instead of each component working it out slightly differently.
> - *Thunks* hold actions that touch several slices at once ("bank ore": the patch goes down, the inventory goes up).
> - *Versioned saves* are how real games keep old save files loading after an update. Without them, every update risks wiping your players' progress.

---

## Phase 3: tick engine ✅ (2026-12-13; see the journal session log)
Gate: **Q3.1** (tick rate).

Tasks:
1. A `useGameLoop` hook uses `requestAnimationFrame` (or one `setInterval`) and `performance.now()`. It adds real elapsed time to an **accumulator** and runs N fixed steps of `TICK_MS`.
2. Each step dispatches **`simulateTick()`**. One action advances everything that changes over time. The order is in [ARCHITECTURE.md](ARCHITECTURE.md#the-tick-contract).
3. Convert **OreButton** mining into a tick-driven "action in progress" with its progress held in state. That removes its `setTimeout`.
4. Progress bars and animations render from the `progress` values in state, not from CSS timers started by clicks.
5. Debug panel: pause, step, and 1×, 10× or 100× speed.

**Acceptance:**
- The only timer in the codebase is the game loop. (Check with `grep setTimeout`/`setInterval`. Alert expiry may stay as UI-only.)
- Mining feels the same as before.
- 10× speed works.

> **Why this is good practice:** this is *the* core game-programming pattern, the **fixed-timestep game loop**.
> - In the old code, every machine ran its own `setTimeout`. Timers drift, pile up, keep running after a component disappears, and can't be paused or sped up. No single place knows what is happening "right now", and that is exactly why power couldn't be built: power needs to total every machine's demand *at the same moment*.
> - With one clock, the whole world moves forward together, one step at a time. Pausing, speeding up and saving mid-craft all come for free. (Catch-up of time away was built, then removed by D34: the player must be present.)
> - Factorio runs exactly like this, at 60 ticks per second. That is how its huge factories stay in sync.

---

## Phase 4: hand crafting, rebuilt ✅ (2026-12-13; see the journal session log)

> **As built (decision D15 changed points 1–3 below; the original text is kept for the record):**
> - A craft's resources and hammer wear are **taken from the inventory when it is queued** and held by the job, rather than "reserved" item by item. Same effect, fewer moving parts.
> - **Cancel** gives a **full refund**, hammer included, whatever the progress, as in the live game. Refunds may go over the storage cap.
> - **Right-click ×5** is **one batch**, planned together with pooled surplus, grouped like Factorio (all intermediates, then all finals). A batch is cancelled whole. If some of its units were already delivered, they are kept, and the refund is exactly the cost of the rest.
> - `tempCount` is gone. Space the queue will fill is worked out from the queue (`selectIncoming`).

Tasks (original plan):
1. **The new model.**
   - Queueing a craft expands its recipe tree into ordered **steps** (for example Wire, Wire, Electronic Circuit).
   - The ingredients are **reserved** in state, which replaces `tempCount` and "leftover".
   - The tick advances the first step. When it finishes, its reserved inputs are consumed and its output is added.
2. **Cancelling** refunds the reservations of steps that haven't finished. Items already crafted stay in the inventory.
3. **Bulk** (right-click ×5) means 5 jobs. Bulk cancel cancels up to 5 jobs.
4. **Keep:**
   - hammer durability cost and refund;
   - multipliers (Wire ×2);
   - smart crafting (use intermediates you already have first);
   - the grouped queue display;
   - storage-full and hammer-broken checks.
5. **Tests from the commit history's bug cases.** Examples:
   - 2 Wire, then craft an Electronic Circuit;
   - craft 5 Advanced Circuits in bulk, then cancel one at a time;
   - a partial-wire bulk craft with a full refund;
   - crafting the same item twice in a row.

**Acceptance:**
- All crafting tests pass.
- Craft, cancel and bulk work in play.
- Retire `utils/craftCore.js`, `craftBulk.js`, `singleBulkRefund.js`, `deleteBulkQueueByOne.js` and `craftQueueAdd.js`. Keep them in git history and move them under `pre-redux/` for reference.

> **Why this is good practice:** the old crafting code tracked "borrowed" ingredients with `tempCount` and patched each refund edge case one by one, which added up to about 1,200 lines and over 50 commits of bug fixes.
> - **Reservations** are how inventory systems (and banks) avoid this. An item is either free, reserved for a job, or consumed, and every move between those three is a single, testable operation.
> - Fewer states means fewer bugs. Tests written from your real bug history stop those bugs coming back.

---

## Phase 5: research, unlocks and tools ✅ (2026-12-13; see the journal session log)
Gate: **Q5.1** (answered: D17).

> **As built:**
> - Effects and visibility are data in `src/data/research.js`, copied exactly from the old code (D17). A golden-table test checks them.
> - One engine, `features/research/researchThunks.js`, applies them. Research upgrades are stored modifiers (`modifiersSlice`, N5.1).
> - **Acceptance, partly met:** every unlock that doesn't need smelting can be played through. Furnace Stack (`smelt1`) costs 3 Brick, and Bricks need a working furnace. Furnaces come in Phase 6, so on `power` the path past `smelt1` can only be reached with the test-mode cheats for now.

Tasks:
1. Each research entry in `data/research.js` gets:
   - `effects`: a list of actions such as `{ unlockItem: 'Gear' }` or `{ addStorage: { Ores: 20 } }`;
   - `visibleWhen`: conditions such as `{ harvested: ['Wood', 20] }` or `{ patchMinedAtLeast: ['Stone', 12] }`.
2. One generic `applyResearch` thunk replaces the 220-line `switch` in `OldApp.onUnlock`.
3. The tick (or relevant actions) checks `visibleWhen` instead of the big `useEffect` in `pre-redux/snippets.js`.
4. Port the Research, CompletedResearch and RepairTools UI, and the TestMode/speedMode cheats into the debug panel.
5. Port the first-furnace trigger from `craftPayout` (crafting the first Stone Furnace reveals `smelt1` and Brick).

**Acceptance:** the whole early-game unlock path from the live game can be played through on `power`.

> **Why this is good practice:** a `switch` with one `case` per unlock means adding an unlock is a code change. Every case is copy-pasted, and a typo breaks the game. *Describing* unlocks as data (cost, effects, when visible) and having one small engine apply them is data-driven design again. Designers can rebalance progression without touching logic, and the engine only has to be tested once.

---

## Phase 6: Sites, the generic machine model, recipe choice, tree-clearing ✅ (2026-12-13; see the journal session log)
Gate: **Q6.1–Q6.4** (answered: D18).

> **As built:**
> - Tree counts follow the user's formula (site 2 = 113, site 3 = 128), not a flat 100 (D18). All balance numbers are in `src/data/sites.js`.
> - One tree-clearing click runs at a time across all sites, like the single old "Get Wood" button.
> - A cycle's input and fuel are taken when it **starts** (the old code took them at payout), so that "removing a machine loses the smelt" (D18) means something.
> - Recipes come from the old `getOutput` mapping (Brick, Iron Plate, Copper Plate, Steel). There is no recipe `category` field in the data yet; assemblers (now Phase 10, D20) will need one, via the D9 prompt.
> - The Assembler and Power menu entries are shown greyed out until their machines exist.
> - **Acceptance met.** Phase 5's leftover (Furnace Stack needs Bricks) can now be played without cheats.

Tasks:
1. **A `sitesSlice`** (the new meaning of "sites"). A list of sites, each with:
   - `status`: `blocked`, `empty` or `active`;
   - `clearProgress`;
   - `purpose`, `machineType` and `recipeId`;
   - `machines` (a count of each type) and `inserters` (a count of each type);
   - `buffers` (input, fuel and output);
   - `progress`.
   The shape is in [ARCHITECTURE.md](ARCHITECTURE.md).
2. **The starting layout (D6).** One row of 3 sites: site 1 is `empty`, sites 2 and 3 are `blocked`. Replace the hard-coded 3×3 grid in `Sites.jsx`.
3. **Tree-clearing (D6).** Clicking a blocked site starts a clearing action.
   - The duration equals the "Get Wood" time (`Wood.craftTime`, which `axe2` changes).
   - It uses and wears the Axe the same way, and is blocked when the Axe is broken.
   - It adds +1 Wood **straight to the inventory**, and is blocked while inventory Wood is full.
   - After 100 clicks the site becomes `empty`.
4. **The Wood patch (D7).** Hidden while any site is `blocked`. Afterwards it shows a **"Find Wood"** button that takes `2 × Wood.craftTime`.
5. **Purpose and type** are chosen through the existing menu, but stored in Redux. The menu should only offer machine types that are unlocked.
6. **Recipe choice** (the missing layer). Once a type is chosen, list the recipes whose `category` matches the machine (smelting for furnaces, crafting for assemblers). The recipe can be changed only when the site's buffers are empty.
7. **`machineStep(site, dt)`**, one function for every machine:
   - effective speed = `machineSpeed × count`;
   - it checks inputs, fuel (burner) or power (electric, Phase 8 since D20), and room for output;
   - it advances `progress` and pays out at 100%.
   The **furnace** is the first user.
8. **Placing and removing machines.** +/- moves machines between the inventory's idle pool and the site (the old `handleMachineChange` pattern). The removal rules come from Q6.3.
9. **Manual "Add x"** buttons load input and fuel into the site's buffers, as the old `addItem` did.
10. **Repurposing (D8)** is allowed only when the site has 0 machines and 0 inserters.

**Acceptance:**
- Sites can be cleared, assigned, given a recipe, filled, and produce plates.
- Repurposing works.
- Saves keep the state of every site.

> **Why this is good practice:**
> - **One generic `machineStep`** instead of separate furnace, drill and assembler code is *composition over special cases*. In Factorio, a stone furnace and an assembler are the same kind of entity (a "crafting machine") with different numbers. Write the behaviour once and test it once, and every new machine is just data.
> - **Recipe choice as a separate layer** is what makes Sites modular: the *building* (how fast, what energy it uses) is kept apart from the *job* (what it makes).
> - **Clearing trees as the source of wood** is *diegetic progression*: expansion happens through the game world itself rather than through a menu button.

---

## Phase 7: drills, inserters, belts → parity
Gate: **Q7.1–Q7.3** (answered: D19).

> **Progress (2026-12-13):**
> - ✅ **7a drills** on patches: cap floor(remaining ÷ 1000), Coal self-feed, glow.
> - ✅ **7b inserters** on sites and patches, with the old rates and fuel, through one location adapter.
> - ✅ **7c belt bus.** A separate section beneath Sectors with 8 lanes (1–2 clearable at the start; 3–8 wait for OQ4), each taking from a chosen origin bank at beltSpeed (D19).
> - ⏳ **Parity play-test** by the user, then the merge to `main` **with the user's approval**.

Tasks:
1. **Drills** on ore patches use `machineStep` with a **mining recipe**, and the same glow as furnace sites (`siteStatus`: amber bank full, red input or fuel needed). They keep:
   - patch depletion;
   - writing output to the patch's **bank**;
   - the burner drill on coal feeding itself (from `MachineOnSite.payout`).
2. **Inserters (D5).**
   - They attach to a **site or patch** as counts for each type: `{ 'Burner Inserter': 2, 'Inserter': 1 }`.
   - Each tick they move items from the **inventory** into that location's input and fuel buffers.
   - The rate is the sum of each type's rate (Q7.1).
   - Burner inserters burn fuel (if Q7.1 says so), and electric inserters draw power (Phase 8 since D20).
   - They are taken off by hand before repurposing.
3. **Belts (D5).** They move items from a **patch or site bank → inventory** at belt speed (the old `beltSpeed` values). Review `Bus.jsx` and `BusLane.jsx` (the lane model, the "clear lane" cost and gain), then keep or revise them (Q7.3).
4. **Parity check** against the live game: mining, drills, furnaces, belts, inserters, crafting, research and tools.
5. With the user's approval: merge `power` → `main` and deploy.

**Acceptance:**
- The parity checklist passes.
- The user approves the merge.

> **Why this is good practice:** inserters and belts are now *rates* computed by the tick, not separate animated components. That is how simulation games scale. A thousand inserters cost no more to simulate than one, because they are just a count multiplied by a rate. Factorio does a similar trick for belts, treating each belt segment as a single unit rather than tracking each item.

---

## Phase 8: power, fluids, attachments, day/night (D26) ✅ (2026-12-16)
*(Was Phase 9 before D20. Restaged on 2026-12-15 (D26) because it grew into the largest part of the game so far.)*

> **Phases 9 (labs), 10 (assemblers) and 11 are unchanged.** They keep their numbers, content and gate questions, and simply start after Phase 8's last stage. Labs and assemblers both need power, so building power first means each can be played the moment it exists.

**Numbers (D26):** Factorio's, with the pre-2.0.7 water ratio.

| Machine | Takes | Gives |
|---|---|---|
| Offshore pump | — (infinite water source) | 1200 water/s |
| Boiler | 1.8 MW of fuel + 60 water/s | 60 steam/s |
| Steam engine | 30 steam/s | up to 900 kW |

That is **1 pump : 20 boilers : 40 engines.** Units: power kW, fuel MJ, fluids units/s. One unit of steam = 30 kJ, so the fuel burned equals the energy delivered.

**Stages.** Each ends with a playable game that the user commits. Questions are in journal section 4.

### 8.0 Docs and protocol ✅
D25 (data changes by proposal) and D26 (this staging), plus the data review findings F15–F22.

### 8.1 Housekeeping ✅ (2026-12-15)
> The two stale comments in `research.js` are a data file (D25), so they move to an 8.2 proposal.

- Fix the stale phase numbers in code comments (F13).
- The site function menu shows **only unlocked purposes**: Furnace at the start, Power after the `boiler` research, Assembler hidden until Phase 10. The "(later)" entries are removed.
- Add the new item groups to the Inventory tabs: `l4` (Pipe) under Logistics, `p2` (Boiler, Steam Engine) under Production, both shown once `boiler` is researched (F21).

**Acceptance:** a new game's menu lists Furnace only. After the `boiler` research, Power appears.

### 8.2 Data review (D25 proposals, one at a time) ✅ (2026-12-15)
> All 8 proposals accepted (log in the journal). Q8.9: two steps. The comments moved from 8.1 were proposal 8.
1. Slice entries for Pipe, Boiler, Steam Engine and Offshore Pump. **This fixes the F15 crash.**
2. A Steam fluid definition (F20).
3. The **ports schema** (F16–F19, F22):
   - Boiler: `{ isMachine, isBurner, energyUse: 1800, fluidIn: { Water: 60 }, fluidOut: { Steam: 60 } }`;
   - Steam Engine: `{ isMachine, fluidIn: { Steam: 30 }, powerOut: 900 }`;
   - Offshore Pump: `{ isMachine, fluidOut: { Water: 1200 } }`.
4. Unit comments in `items.js`.
5. The `water` research (Q8.9).

**Acceptance:** researching Boilers unlocks every item without errors. Every value was accepted by the user.

### 8.3 Water patch and offshore pumps ✅ (2026-12-15)
> Q8.10: pumps need no power or fuel; no pump cap. Draw stays 0 until boilers connect (8.5/8.6).
- The Water card: a pump stepper (like drills) and a **non-clickable** tile showing spare water /s = 1200 × pumps − current draw.
- No hand-mining; the source never runs out (Q8.10).

**Acceptance:** placing 1 pump shows 1200; removing it shows 0.

### 8.4 Power site ✅ (2026-12-15)
> Q8.11: 10 Boilers and 10 Steam Engines per site; boiler fuel 10 per boiler. Nothing burns until 8.5/8.6.
- The "Power" purpose holds Boiler **and** Steam Engine counts, an exception to D18's one type per site (Q8.11).
- Boilers use the single fuel slot (D21); inserters feed it; glow states as for furnaces.

**Acceptance:** boilers and engines can be placed and removed, and boilers can be fuelled by hand and by inserters.

### 8.5 Pipes (the first attachment) ✅ (2026-12-16)
> Built as **Pipe Lanes** (100 Pipes each, max 4 owned): 1 per Power site, per site, no throughput cap. Boilers glow amber ("ready, no demand") once piped and pumped.
- A power site receives water only with its required Pipe count attached (Q8.12).
- Every connected site shares the Water patch's pumps.

**Acceptance:** without enough pipes, the site shows "no water". With them, its boilers can draw water.

### 8.6 Power network and the Power screen ✅ (2026-12-16)
> Q8.2: slow in proportion. Gauge = load (demand ÷ capacity): green < 90%, amber 90–100%, red over 100%. "Stored" dropped until accumulators. Demand is a test-mode test load until 8.7.
- One balance per tick, in tick step 3 (see ARCHITECTURE §4 "Power"):
  - `capacity` = min(engines × 900, steam from fuelled, watered boilers × 30 kJ);
  - `output` = min(demand, capacity), `satisfaction` = min(1, capacity ÷ demand).
- Only `output` burns fuel and draws water. **No demand means nothing burns.**
- Shortage behaviour: Q8.2.
- A top-bar **⚡ gauge** (green/amber/red) opens a **Power screen** (button or **P**), with the layout from legacy `Power.jsx`: generated, demand, satisfaction, boilers, engines and water use.

**Acceptance:**
- with no consumers, fuel and water stay untouched;
- adding demand burns fuel and lowers the Water tile;
- adding consumers beyond capacity turns the gauge amber or red.

### 8.7 Poles and the first consumers ✅ (2026-12-16)
> Pole Lanes (50 Small Electric Poles, max 4) connect patches and non-Power sites. Electric Drills and Inserters run only when connected, at the satisfaction. `pole1` (50 Wire) appears with the first capacity. `inserters2` appears when a Burner Inserter is on a site; `drill2` keeps its Coal trigger.
- The user adds Small Electric Pole (D25 proposal). It is revealed after a first successful power setup (Q8.13) and costs 50 Copper Wire.
- Pole attachments connect a site or patch to the network: **50 poles per connection**, as a pole lane like the Pipe Lane (Q8.14, user 2026-12-16). Upgraded poles lower the requirement. The power site needs none.
- The first electric consumers (Inserter, Electric Drill) are switched on through the `inserters2` / `drill2` research effects (Q8.5, Q8.8).

**Acceptance:** an electric drill on a pole-connected patch runs at `speed × satisfaction` (or stops, per Q8.2).

### 8.8 Belts as attachments (bus overhaul) ✅ (2026-12-16)
> Belt Lanes attach to canBus patches and furnace sites from the idle pool and stack (each adds its belt's beltSpeed). Lane clearing and `data/bus.js` are gone (OQ4 closed, D28). Save v3 returns lane belts to the idle pool.
- Retire the 8-lane bus. Belt Lane attachments on a patch or site carry its bank to the inventory (Q8.15).
- A save migration returns lane belts to the idle pool.

**Acceptance:** an old save loads with no lost belts, and a patch with a Belt Lane attached empties its bank into the inventory.

### 8.9 Expansion ✅ (2026-12-16, D30)
> Radar (Military tab) and the `radar` research (all sites active, 50 Electronic Circuits) open the **Expansion** screen. Spending 5 × 2ⁿ Radars finds a new row of 3 tree-covered sites. *Per site distance:* a row-r location needs r Pipe, Pole and Belt Lanes (patches are row 1); nothing already connected breaks. `lanes1` (100 Brick) and `lanes2` (500 Brick) double every lane cap once one is maxed out.
- Earmarked: `lanes3` (100 Concrete, once Concrete exists), and further cap rows with Refined Concrete (cost to decide).
- Moved to Phase 11: biter nests, military equipment, the strength test, the quarter-speed penalty and the map (Q11.1–Q11.5).

**Acceptance (met):** a found row's sites appear blocked by trees; a row-2 site needs 2 Belt (and Pipe/Pole) Lanes before it connects, and each extra Belt Lane adds speed.

### 8.10 Day/night ✅ (2026-12-16, D31)
> The clock is the saved tick count (12,000 ticks a day). Factorio's split; 95% dark at night with smooth fades; a 100px light follows the mouse, focus or last tap; "Softer nights" (top bar) caps it at 50%. The section headers, the Power button and a day/night HUD (a wave with a dot) stay lit; everything else darkens.
- The time of day is game state, saved (it pauses with the game: no catch-up, D34). 24h = 10 minutes, with gradual darkening and lightening.
- At darkest, a 30px light around the mouse, done with a CSS mask overlay (Q8.17).
- A **"Softer nights"** accessibility setting (`useUiPref`).

**Acceptance:**
- a full cycle takes 10 minutes at 1× and scales with debug speed;
- with "Softer nights" on, the page is never fully dark.

**Earmarked (not in Phase 8):**
- lights for sites, patches and the Hub;
- solar power (output follows daylight);
- renaming Inventory to **"Hub"**;
- steam and water buffers;
- nuclear temperatures.

> **Why this is good practice:** power touches every machine, so it is broken into stages that each add one *visible* thing and end in a playable build:
> - water;
> - then the site;
> - then pipes;
> - then the balance;
> - then consumers.
>
> If something feels wrong it shows up in the smallest possible change. The maths lives in one place at the top of the tick, because a shared resource needs one place that sees every producer and consumer at once: the exact problem that stalled the old code.

---

## Phase 9: labs and first science
*(Was Phase 10 before D20. **Labs are a new, fourth site purpose:** Furnace, Power, Lab, Assembler.)*
Gate answered 2026-12-18 (**D32**). Staged like Phase 8; each stage ends playable and the user commits.

**The chain (user's `research.js`):** `redScience` (20 Copper Plate + 20 Brick, appears at the Green Chips point) unlocks crafting **Red Science** (1 Copper Plate + 1 Gear, 5 s). `labs` ("Advanced Research", was `redPack`, visible from the start) is paid **instantly** with 1 Red Science and unlocks the **Lab** (10 Electronic Circuit + 10 Gear + 4 Transport Belt, 2 s, 60 kW) and the Lab site purpose. After that, **pack researches** are done by labs, Factorio style.

### 9.1 Data and unlocks ✅ (2026-12-18)
- D25 proposals 1–8 (journal): the F23/F24 fixes, the Red Science and Lab items and slice entries, the research slice entries, and the pack-research **template** in the `research.js` header.
- Inventory tabs: `i6` (science packs) under Intermediate Products once `redScience` is done; `p5` (Lab) under Production once `labs` is done.

**Acceptance:** a player can research Red Science, craft it, research Advanced Research with one pack, and craft a Lab.

### 9.2 Lab sites ✅ (2026-12-18)
> Packs: 10 per lab, per pack type (user's choice). Layout as previewed.
- "Lab" in the site menu once `labs` is researched. Phase 6 site model: Labs from the idle pool, the shared machine cap, repurposing (D8).
- Input: science packs only, by hand (+) and by inserters (one more branch in `features/inserters/locations.js`, 20% fill, D21). No fuel, no output bank, no belts (D28).
- Power: 60 kW per working lab, via Pole Lanes like other electric machines; slows with satisfaction (Q8.2).

**Acceptance:** a Lab site can be built, fed and powered (it has nothing to research until 9.3).

### 9.3 The lab research engine ✅ (2026-12-18)
> D33: shared cycle per site; a started unit finishes for its own research; roots appear once a Lab site is placed. Automation added (D25). The `requires` rule moved here from 9.4.
- **One active pack research**, picked with a Start button on the Research screen; switching keeps progress; labs idle with none active.
- A research needs `units`; each unit costs `unitCost` packs and takes `unitTime` s at lab speed 1. Labs take a unit's packs when they start it; more labs = more units at once. Progress and the active choice live in a new saved slice.
- Removing a lab mid-unit loses that unit (D18 Q6.3); loaded packs above the new limit are refunded; finished units are kept.
- Research screen: a progress bar (units done / units) and the per-unit cost.

### 9.4 The tree ✅ (2026-12-19, D35)
> The user wrote 7 root lab researches (effects empty with Factorio comments until their items exist). Steel Processing unlocks Steel, Automation (`automation1`) unlocks Long Inserter, Steel Tools makes the Hammer last 5×. Electronics and Steel Tools are the first researches with `requires`. **Steel Chests** (pre-Factorio, user's design): once an ore in the inventory is at its cap; 128 Steel; caps 5,000 / 10,000. A data-integrity test guards every research entry.
- *(The `requires` rule was built in 9.3: roots appear once a Lab site is placed, D33; the rest once everything in `requires` is done.)*
- The user writes the first pack researches (Automation first; Factorio's roots: Automation, Logistics, Military, Optics, Stone Walls, Turrets...) from the template.

**Phase acceptance:** the player can craft Red Science, feed a powered Lab site, and complete a pack research such as Automation.

> **Why this is good practice:** a lab is just another site whose "recipe" turns packs into research progress. Reusing the site and machine model means the new purpose is mostly an adapter, not a new system. Labs before assemblers matches Factorio's own tech tree, where Automation (assemblers) is the first research a lab completes. Staging it keeps each commit small enough to read.

---

## Phase 10: assemblers
*(D35: the user wants to build the **results** of research. Assemblers first, because everything later (ammo, walls, belts) can then be automated; light (Optics → Lamps), defences (Stone Walls, Turrets) and military follow, order to be set.)*
*(Was Phase 8 before D20.)* **Done 2026-12-19 (10.1–10.4). Gate: D36 (Q10.1–Q10.6), D37 (Q10.7).**

### 10.1 Data (D25 proposals, one at a time) ✅ (2026-12-19)
> All 3 accepted; the item went in group `p5` before the Lab (user's change), so no new tab.
- Assembling Machine 1 in `items.js` (Factorio: 3 Electronic Circuit + 5 Gear + 9 Iron Plate, 0.5 s; crafting speed 0.5; 75 kW) and its `ingredientsSlice` entry.
- Automation (`automation1`) gains the effect `{ unlock: 'Assembling Machine 1' }`.
- Its Inventory group/tab, if it gets a new group.

**Acceptance:** researching Automation unlocks Assembling Machine 1 and it can be hand-crafted.

### 10.2 Assembler sites ✅ (2026-12-19)
> Built as planned; a site does not run, glow or take inserter input until 10.3/10.4.
- An "Assembler" purpose in the site menu once Assembling Machine 1 is unlocked; up to 10 machines (Q10.1).
- Recipe choice: every unlocked hand-craftable (`isCraftable`) item whose recipe has no fluid ingredient (Assembling Machine 1 takes no fluids, Q10.3). Changed only when the site's buffers are empty.
- One input slot per ingredient, each holding **machines × that ingredient's amount per craft** (Q10.6), with an "Add" button per ingredient, as Labs do (Q10.5). Saved; older saves read missing slots as empty.

**Acceptance:** an assembler site can be set up, given Gear, and loaded with Iron Plate by hand.

### 10.3 Assembling ✅ (2026-12-19)
- `machineStep` crafts: time = the item's `craftTime` ÷ the machine's crafting speed, work shared by the machines (the furnace and lab model). It takes one craft's ingredients when it starts, and pays the item's `multiplier` (default 1) into the site's **bank** (Q10.4).
- Electric: needs the site powered (Pole Lanes); speed scales with power satisfaction; adds its demand to the network. Glow states as for Labs.
- Bank button, as on furnace sites.

**Acceptance:** a powered assembler site makes Gears from hand-loaded Iron Plate; the Gears can be banked.

### 10.4 Inserters and belts ✅ (2026-12-19)
> Q10.7 (D37): inserters fill each slot to 20% of its limit, but never less than one craft.
- Inserters fill each ingredient slot from the inventory, one after another (the Lab packs model, Q10.5).
- Belt Lanes carry an assembler site's bank to the inventory (D28).

**Acceptance (Phase 10):** a powered assembler site makes Gears from Iron Plate using inserter feed.

> **Why this is good practice:** if Phase 6 was done well, this phase is mostly *data*. That is the payoff of a generic machine model, and a good test of whether the architecture really is modular.

---

## Phase 11: pollution, enemies, attacks, repairs, military (stages 11.0–11.9, D40)
*(Restaged 2026-12-22. Nests guard rows 3 and beyond (site 7 onward); row 2 (sites 4–6) is not guarded. Every number goes through D25 proposals at its stage. Pollution, evolution and attacks all run in the tick, so they stop when the game is paused or hidden (D34, D38).)*

| Stage | What | Gate questions (asked at the stage) |
|---|---|---|
| 11.0 | Docs (this plan) | none |
| 11.1 | Pollution made by machines; the Pollution stats button | Where the button goes; are electric machines scaled by power satisfaction? |
| 11.2 | Forest absorption (half-point curve) | `ROW_ABSORB`, `ROW_HALF` |
| 11.3 | Evolution (squashed, Factorio) | none (Factorio factors) |
| 11.4 | Attack waves, harmless (alert only) | The pool threshold; how the target is chosen; warning time |
| 11.5 | Hardcore Metal Work and its five items | Factorio recipe check; sprites (D29) |
| 11.6 | Health and damage | Attack length; what happens at 0 HP; does damage stop a site? |
| 11.7 | Repairs (Repair Pack) | Healing rate; manual or automatic |
| 11.8 | Player equipment (armour, gun, ammo) and defending | How the player's shots meet a wave; ammo use |
| 11.9 | Nests (site 7+) and raids | Q11.2–Q11.5, nest stats |
| 11.10 | Bulk +10, turrets, walls, the approach, mixed waves (D53) | Wall layers, turret ammo, the four phases, the wave mix |

### 11.0 Docs ✅ (2026-12-22)
- D40 records the answers; this table; ARCHITECTURE gains the pollution, evolution and attack model.

### 11.1 Pollution made ✅ (2026-12-22, D41)
- D25 proposals: a `pollution` value on each polluting machine in `items.js`, in **Factorio's units (per minute)**. Factorio: Stone Furnace 2, Steel Furnace 4, Burner Mining Drill 12, Electric Mining Drill 10, Boiler 30, Assembling Machine 1 4; Steam Engine, Lab and Offshore Pump 0.
- Tick step 5b: only machines that **worked** this tick pollute (per minute ÷ 1200 per tick).
- New saved `pollution` slice: the pool and running totals.
- A **Pollution** button in the top bar (always shown, with the rate; or O) opens a screen like the Power screen: made and absorbed per minute, the pool, the total, and each polluter. Electric machines × power speed; boilers × load (D41).

**Acceptance:** a working Stone Furnace adds 2 pollution a minute to the pool; an idle one adds nothing; the numbers show on the screen.

### 11.2 Forest absorption ✅ (2026-12-22, D42: 500 Wood per row; D45: 60 /min per row, was 15)
- `absorbed per minute = CAP × H ÷ (H + Wood harvested)`, with `CAP = ROW_ABSORB × rows` and `H = ROW_HALF × rows` (rows found, 1 at the start). New `src/data/pollution.js` (D25).
- Each tick: `pool += made`, then `pool −= min(pool, absorbed)`.

**Acceptance:** with 0 Wood harvested the trees absorb at CAP; at H Wood, half; finding a row raises both.

### 11.3 Evolution ✅ (2026-12-22, D43)
- Saved; only rises. Each increase × (1 − evolution) (Factorio's squash). Sources: time 0.000004/s, pollution made 0.0000009 per unit, nests destroyed 0.002 (wired in 11.9).
- Shown on the Pollution screen, with each source's share of the total.

**Acceptance:** evolution rises slowly with time alone, faster with pollution, and never reaches 1.

### 11.4 Attack waves (harmless) ✅ (2026-12-22, D44)
> D44: a wave is at most (sites cleared)² biters, capped at 50, and sets off only when the pool can buy a full one (4 each; the rest stays). Weighted by pollution; no warning.
- New `src/data/enemies.js` (D25): the small biter (15 HP, 0.6 HP/s regeneration, 43.2 km/h, 4 pollution to join an attack, 7 physical damage, 1.71 attacks/s, range 0.5, no resistances).
- When the pool reaches the threshold, it is **spent** on a wave of floor(pool ÷ 4) small biters. Not before the tutorial ends (`craft1`), and at least **60 s** between attacks.
- A wave picks a site or patch, preferring polluters. In this stage it only raises an alert.

**Acceptance:** a polluting base gets an alert naming the target and size; no two waves within 60 s; none before Gears.

### 11.5 Hardcore Metal Work ✅ (2026-12-23, D46: groups m1 Pistol, m2 Magazine, m4 Light Armour, p1 Repair Pack, i5 Iron Stick)
- A pre-lab research: 20 Iron Plate, appears when **site 3 is cleared** (a new `siteCleared` condition). It unlocks Firearm Magazine, Iron Stick, Light Armour, Pistol and Repair Pack (Factorio recipes; D25 proposals).
- These go in the Military craft tab.
- Attacks may come before this research; the user accepted that (D40). Re-check at 11.6.

### 11.5+ Settings, bulk add, player kit, Shoot Trees ✅ (D47, the user's proposals)
- **A. Settings** ✅ (2026-12-27): a top-bar dropdown, dark at night; Softer nights moves into it.
- **B. Bulk add** ✅ (2026-12-27): research `bulkManualAdd1` (pre-lab, 20 Inserter, visible at 1 Firearm Magazine). Extra `[−5]`/`[+5]` buttons on every site and patch stepper, slot row and the ammo slot; a bulk press does what it can, and if it can do none it acts exactly like the single button. Settings gains the amount (5; later 10, 100, MAX) and a show/hide switch.
- **C. Player kit** ✅ (2026-12-27): **Weapons, Tools & Repairs** gets armour, weapon and ammo slots (ammo 50 magazines, one type each); Pistol and Light Armour at most 1 each; player health 250, shown only below full; Firearm Magazine `magazineSize` 10, Pistol `fireRate` 4.
- **D. Shoot Trees** ✅ (2026-12-27) (row 2 onward): 2 trees and 2 Wood per shot (Wood over the cap is lost), counts as harvested, no Axe wear, 0.25 s cooldown, an orange rounds bar.

> **Why this is good practice:** the player gets a body (health and kit) before anything can hurt it, so 11.6–11.9 build on parts that already work. Bulk buttons sit beside the single ones instead of switching a hidden mode, so a click always does what its label says.

### 11.6 Health, swarms and destruction (D48) ✅
- **a. Health** ✅ (2026-12-28): Factorio's max health for every targetable entity (furnaces, drills, inserters, assemblers, labs, boilers, steam engines, offshore pumps; never lanes). Damaged health is tracked; healthy machines come off first.
- **b. Swarms** ✅ (2026-12-28): a wave stays as a swarm until killed, attacking one random entity at a time (7 × 1.71/s per biter). At 0 HP the entity is destroyed (its excess contents lost; banks never). A wiped site: the swarm lingers 60 s, then moves on (polluters first). The target flashes red with a swarm icon.
- **c. Ghost badges** ✅ (2026-12-28): what was destroyed, on sites and patches, for 10 minutes of game time after the latest loss, counted down as the same type is placed back in the same place.
- **d. Swarm panel and Fight Back** ✅ (2026-12-28): under the top bar with a red Attack button; shoot a swarm one biter at a time (biters regenerate). The player is never hurt by base attacks.

> **Why this is good practice:** each step can be seen working before the next relies on it: health first (testable with no enemies), then what lowers it, then what tells the player what was lost, then how to fight back.

### 11.7 Repairs ✅ (2026-12-28, D49)
- A Repair button on each damage note heals the most damaged unit of that type by 50, from a 600-health Repair Pack (a part-used pack is kept).
- Repair Packs never heal the player (answered: Fish will, later).

### 11.8 Player equipment ✅ folded into 11.9 (2026-12-28, D50)
- The slots, equipping, ammo, magazine size and fire rate came early in 11.5+, and Fight Back (11.6d) covers the gun against attack waves. What was left (Light Armour's effect and the watched autobattle) moves to 11.9, where raids first give them something to act on.

### 11.9 Nests and raids (D51) ✅
- Nests sit on the new sites of rows 3+ (site 7 onward): one more nest per site each row (row 3: 1, row 4: 2...), Factorio nest stats. No map yet; no drops; nests never return.
- The raid is a watched autobattle in a panel (the base keeps running). The equipped gun fires on its own: biters first (weakest first), then nests. Nests start with 7 biters and spawn on Factorio's timer (6 s → 2.5 s with evolution), up to 7 alive. No retreat. Winning opens the site (tree-blocked) and adds 0.002 evolution per nest.
- Dying: the kit slots are lost (weapon, armour, loaded magazines), home at quarter speed for 30 s (D30), respawn at full health. Health regenerates as in Factorio.
- **a. Nest sites** ✅ (2026-12-28): nest data (D25), nests on row-3+ sites, shown on the tile; guarded sites can't be cleared or shot.
- **b. The raid** ✅ (2026-12-28): the panel, the autobattle, Light Armour's resistances (D25), winning; one raid at a time, the gun busy meanwhile.
- **c. Dying and healing** ✅ (2026-12-28): kit loss, the player's hands at a quarter speed for 30 game seconds (no raid meanwhile), respawn at full health, regeneration 9/s after 10 s (D25).

### 11.10 Defences and the approach (D53) ✅ (2026-12-31 to 2027-01-01)
Five steps, each committed by the user:
1. **Bulk +10** ✅: research `bulkManualAdd2` (20 Long Inserters, visible once Automation is researched); Settings offers 5 or 10.
2. **Turrets and walls you can place** ✅: Gun Turret and Stone Wall (D25, the user's groups and wall resistances), unlocked by the Turrets and Stone Walls researches. A Defences section on active sites and patches. Walls are one count, with layers of 100, 110, 120… worked out from it; destroyed ones leave ghosts.
3. **Turret ammo** ✅: one shared magazine slot per place (turrets × 10), loaded by hand or by inserters, which check it first and fill it to 20%. Turrets sit above walls.
4. **The approach** ✅: swarms approach for 10 s (an amber "Swarm approaching" badge, no alert), then close in while turrets fire at the weakest enemy. Walls hold back enemies without the range; one wall lost breaks a layer. Inside, turrets are attacked first. The alert comes with the first damage. Patches show inserters only when something there needs feeding.
5. **Mixed waves** ✅: all eight biter and spitter sizes (Factorio 1.1, D25), Factorio's spawn table by evolution, the next wave rolled ahead and named on the Pollution screen, each enemy at its own pollution cost. One swarm holds the mix: biters hit walls while spitters fire over them. Save version 5. Water and oil patches with turrets get their inserters and power row.

**Acceptance:** turrets with ammo can kill a wave before it deals damage; a Small Spitter fires over one complete layer but not two; the Pollution screen names the next wave. These are covered by tests (`approach.test.js`, `attacks.test.js`), not yet by a play-test. A mixed swarm, with biters held at a wall while spitters fire over it, has its own test (2027-01-02).

> **Why this is good practice:** defences were built bottom-up, each step usable before the next: things you can place (no effect), then what feeds them, then the fight that uses them, then the enemies that test them. The swarm's saved shape was changed once, in step 5, when the user named the future need (mixed sizes), rather than after several more features had built on the old shape.

### 11.11 Shoot Trees, inserter bands, raid rework and worms (D55–D57)
1. **Shoot Trees revamp** ✅ (D56): the Shoot row cycles the kit's gun (the ammo slot swaps to match; a part-fired magazine is kept aside). Pistol and SMG 2 trees a shot, Shotgun 12, each at its own cooldown; better ammo clears more in proportion to its damage.
2. **Inserter bands** ✅ (D55): each place's cap per band is 2 per unit inserters feed. Band 1 burner/inserter/fast/stack, band 2 long-handed, band 3 filter/stack filter (new items; the Filter Inserter comes with the Fast Inserter research). Replaces D19's "no cap". The inserter panel heads each band with "count / cap".
3. **Raid data and the row roll** ✅ (D57): the Spitter Nest and four worms (Factorio 1.1; worm attack speed 0.65/s from the wiki); each guarded site rolled once when its row is found. Nests are Biter Nests until spitters appear in the spawn table (past evolution 0.25), then 50/50. Sites 7 and 8 have no worms; from site 9 each nest has a worm 0.25 + evolution of the time, the biggest its row and evolution allow. The nest tile lists the nests and worms. Save version 7 rolls older saves' rows.
4. **The raid engine** (D57; save version 8 converts an active raid to typed units): units from the spawn table, worms fire from the start and must die, a target priority (biters → worms → nests by default), a retreat button.

### Later
- **Flamethrower** (user's idea): one shot sets a site's forest burning; it burns down slowly over time and gives no Wood.
- **Better ammo clears more trees** (D56 rule, built): e.g. Piercing Rounds against Firearm Magazines; arrives with each new ammo type.
- **Acid puddles and the slow** (OQ5): left out of raids for now. They may suit player vehicles later (driving through puddles, being slowed). **Area of effect:** later for base attacks (a spitter hit also damaging a neighbouring unit).
- **Nest cooldown** (360 → 150 ticks with evolution).
- **Stack Inserter research** (D55 step 2, user's choice): the Stack and Stack Filter Inserters stay locked until green science exists. Factorio 1.1's stack-inserter technology is 150 × (red + green), 30 s, after Fast Inserter, Logistics 2 and Advanced Electronics.
- **Spitter acid puddles and area of effect in raids** (OQ5): the stats are comments in `enemies.js`; questions to ask when raids come up again.
- **Stronger turret ammo:** Firearm Magazines barely scratch the bigger units (a Behemoth Biter's 12 flat physical resistance leaves about 0.1 damage a round, below its 6/s regeneration). Piercing ammo and other turrets come by proposal.
- **Bots repair walls and turrets** (with D49's bot repairs).
- **Bandolier** (post-lab research, D47): 3 weapon slots and 6 ammo slots.
- **Fish** (D49): farmed by hand on water patches; they heal the player. Shown once the player first loses health.
- **Bots repair** (D49): automated repairs after the bot research and a logistic network.
- **Stronger kit for rows 4+** (11.9b balance check): with the Pistol and Light Armour, row 4 (2 nests) can't be won. The SMG, piercing ammo and heavy armour come by proposal (turrets defend the base, not raids).
- **More bulk** (D47): researches adding 100 and MAX (10 is built, D53) to the Settings bulk amount; bots later replace most manual handling.
- **Lane caps, stage 3+** (D30): `lanes3` 100 Concrete (needs Concrete), then rows using Refined Concrete.

> **Why this is good practice:** the stages follow cause and effect: pollution first, then what removes it, then what it causes. Each stage can be watched working on the stats screen before the next depends on it. Harmless waves come before damage so the trigger rules (threshold, cooldown, tutorial) can be tuned without wrecking anyone's factory, the same way games test a nest before giving it teeth.

---

## Phase 12: later work
- ~~Offline progress~~ **Removed (D34, 2026-12-19):** the player must be present, because enemies will attack. No idle-tab catch-up and no offline progress; the game pauses while its tab is hidden.
- The expansion map (Q11.4): dwarf-fortress meets Factorio; a smaller first version is fine.
- Mobile layout.
- Art: the user replaces placeholders and any third-party sprites (D10).
