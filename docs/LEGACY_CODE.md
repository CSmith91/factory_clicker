# Legacy code reference

> What each existing file does, what state it is in, and what happens to it on the roadmap.
> **Verdicts:**
> - **Keep**: use it as it is, or with small fixes.
> - **Port**: same behaviour, moved onto Redux and the tick.
> - **Overhaul**: rebuild the behaviour on a new design, using the old code as a reference.
> - **Scrap**: delete it once it has been replaced.
>
> Line numbers are as of 2026-12-13 on the `power` branch.

> **Why this is good practice:** an *inventory of legacy code with verdicts* stops two opposite mistakes:
> - throwing away code that holds hard-won knowledge (edge cases, balance numbers);
> - keeping code alive just because it exists.
>
> Writing down *why* each file was kept or scrapped means nobody has to rediscover it later.

## Background: how the old game was built
`pre-redux/OldApp.js` (about 1,600 lines) held **all** game state in `useState` and passed it down as props: ores, ingredients, networks, lanes, storage, unlockables, expandables, tools, messages and the craft queue. Every machine component (`MachineOnSite`, `InserterOnSite`, `Bus`) also kept its own local state and ran its own `setTimeout` loops, triggered by `useEffect`.

- **Why it hit a wall:** no component could see the whole factory. Power needs to total the demand of *every* machine at once. With state spread across dozens of components and timers, there was no single place to do that.
- **The Redux migration** (started on `power`) moves the state into one store. The **tick** (Phase 3) gives the store one clock.

---

## `pre-redux/OldApp.js`: Reference only (never imported)

| Lines | Section | Goes to |
|---|---|---|
| 22–26 | `testMode`, `speedMode`, `cheat` flags | Already in `src/config.js` |
| 32–40 | `ores` initial state | Already in `oresSlice` → `data/items.js` (Phase 2) |
| 42–65 | `ingredients` initial state | Already in `ingredientsSlice` → `data/` (Phase 2) |
| 67–71 | `networks` (Belt Lane items, max 4) | Phase 7 (belts) |
| 73–108 | `basicBus` lanes and `createLanes` (8 lanes for each bus-able item, with clear costs) | Phase 7, Q7.3 |
| 110–133 | `storage` and `getStorage` | Already in `storageSlice` and `useStorageHelpers` → selector (Phase 2) |
| 136–280 | `unlockables` (research) | Already in `researchSlice` → `data/research.js` (Phase 5) |
| 282–290 | `expandables` (the "Larger Bus" research) | Phase 7; **reference for stage 8.9 (expansion breaks connections)** |
| 303–307 | `tools` | Already in `toolsSlice` |
| 314–326 | `onAlert` | Already in `notificationsSlice` and `useAlerts` |
| 329–351 | `onCheat` (+50 of an item) | ✅ Ported: `cheatAdd` + `Components/Cheats.jsx` (Phase 5) |
| 354–579 | `onUnlock` and its 220-line `switch` of unlock effects | ✅ Now data `effects` in `data/research.js` + `applyResearch` (Phase 5). The `beltLanes1` expandable and the `Belt Lane` network unlock wait for Phase 7 |
| 582–635 | `handleBeltUnlock` (pay a cost to clear a lane, gain wood) | Phase 7, Q7.3 |
| 638–672 | `onRepair` | ✅ Ported: `repairTool` (Phase 5) |
| 675–900 | `checkCraft` (`smartBuild`, `smartCost`, `checkHammer`) | **Overhaul** (Phase 4) |
| 902–1000 | `craftDeductions` (consume or refund, hammer) | **Overhaul** (Phase 4) |
| 1002–1069 | `onCraft` and `buildCraftArray` | **Overhaul** (Phase 4) |
| 1071–1111 | craft-queue state and `addToCraftQueue` | **Overhaul** (Phase 4) |
| 1114–1168 | queue watcher (`useEffect` + `setTimeout`) | **Scrap**. The tick replaces it (Phase 3/4) |
| 1170–1251 | `craftPayout`, including the first-furnace unlock trigger (1199–1216) | ✅ Phase 4. The trigger is now `smelt1.visibleWhen` + `onReveal` (Phase 5) |
| 1258–1297 | `cancelCraft` (4 cancel modes) | **Overhaul** (Phase 4) |
| 1299–1355 | `deleteQueueByGroup`, the `deleteBulkQueueByOne` and `singleBulkRefund` wrappers | **Overhaul** (Phase 4) |
| 1356–1520 | `bulkCheck` and `reorderBulk` | **Overhaul** (Phase 4) |
| 1522–1613 | render tree | Reference for layout |

---

## `src/app/`: the Redux store and slices

| File | Purpose | State | Verdict | Why |
|---|---|---|---|---|
| `store.js` | Combines 10 slices | Works | **Keep** (+ save/load, Phase 2) | It's the single source of truth everything else builds on. |
| `features/game/gameSlice.js` | `tickCount` | Only counts | **Keep, extend** (Phase 3) | Becomes the home of `simulateTick`. |
| `features/debug/debugSlice.js` | Debug toggle | Works | **Keep** | Small and correct. |
| `features/notifications/notificationsSlice.js` | Alerts and the sound flag | Works. `id: Date.now()` can collide if two alerts fire in the same millisecond. | **Keep**, switch the id to `nanoid` | `nanoid` (included with Redux Toolkit) guarantees unique ids. |
| `features/storage/storageSlice.js` | Storage caps by category | Works | **Keep** | Research effects will change it (Phase 5). |
| `features/tools/toolsSlice.js` | Axe, Pickaxe, Hammer durability | Works | **Keep** | Correct as it is. |
| `features/ores/oresSlice.js` | Ore definitions and counts mixed together | Works | **Port** (Phase 2): split into data and state | Definitions and changing state should live apart (see Q2.1). |
| `features/ingredients/ingredientsSlice.js` | Item and recipe definitions and counts mixed together. `idleCount` lives on machines. | Works. Has 2 data errors (journal OQ2). | **Port** (Phase 2): split | Same as above. `idleCount` becomes part of the machine and site model. |
| `features/research/researchSlice.js` | Unlockables (isVisible, unlocked) | ✅ Effects and visibility in `data/research.js`, applied by `researchThunks.js` | **Done** (Phase 5) | Unlocks described as data. |
| `features/queue/craftQueueSlice.js` | Queue array, current item, animating flag | ✅ Rewritten as a list of jobs, advanced by the tick | **Done** (Phase 4) | See `features/crafting/` (planner + thunks). |
| ~~`features/sites/sitesSlice.js`~~ → `features/patches/patchesSlice.js` | Patch bank counts (`banks`, `pendingMachineOutput`) | ✅ Renamed in Phase 2 | **Done** (Phase 2) | The name clashes with the new Sectors/Sites concept. Clear names prevent bugs. |

## `src/Components/`

| File | Purpose | State | Verdict | Why |
|---|---|---|---|---|
| `Patches.jsx` | Ore patch list, bank tile, mine button | Works | **Keep** (Phase 6: hide Wood while sites are blocked, D7) | Already on Redux. |
| `OreButton.jsx` | "Get X" button | ✅ Phase 3: no timer. It dispatches `startMining`, and the fill is drawn from `patches.mining` progress. | **Done** (Phase 3) | Removed a component timer. |
| `Inventory.jsx` | Inventory grid and craft clicks | Imports the unported crafting code, so the **build breaks**. Checks `craftQueue.length` on the slice object. `IngredientList` and `OreList` are defined inside the component, so they remount on every render. | **Keep**: fix in Phase 1, lift the inner components out | Defining components inside other components resets their state and wastes renders. |
| `CraftQueue.jsx` | Queue display and cancel clicks | ✅ Rewritten: tiles drawn from the jobs, progress from state, click/right-click cancel | **Done** (Phase 4) | The grouping idea was kept. |
| `Debug.jsx` | Debug toggle button | Works | **Keep**, extend (Phase 3) | Pause, step and speed controls go here. |
| `Messages.jsx`, `AudioPlayer.jsx` | Alert list and sound | Expect props that `App.js` doesn't pass | **Fix** (Phase 1): read from the store | Components should get global data from the store, not by guessing at props. |
| `Site.jsx`, `Sites.jsx` | 3×3 grid; purpose → type menu held in local `useState` | ✅ Phase 6: one row of 3 sites from `sitesSlice` (saved). Blocked, empty and active (furnace) views. | **Done** (Phase 6) | State that other systems need (the tick, saves) must live in the store. |
| `Site.css`, `Sites.css` | Styles | — | **Keep** | — |
| `Machines.jsx` | Wrapper that renders `pre-redux/MachineOnSite` | Not rendered; superseded by `machineStep` and `Site.jsx` | **Scrap** (Phase 6; can be deleted, or kept for Phase 7 drill reference) | Replaced by `machineStep` and the Site UI. |
| `RepairTools.jsx` | Repair list | ✅ Rewritten on Redux (Phase 5). Since 2026-12-13 it is the **Tools & Repairs** panel, which also shows each tool's condition (the old `Tools.jsx` readout) | **Done** | — |
| `Images/images.js` | Name → sprite map | Works. Water is missing. | **Keep** + placeholder fallback (Phase 2, D10) | Missing sprites shouldn't break the UI. |
| `Images/unsorted-images/` | About 200 32px sprites | Unused | Leave alone (D10) | The user decides which to wire in. |

## `src/hooks/` and `src/utils/`

| File | Purpose | State | Verdict | Why |
|---|---|---|---|---|
| `hooks/useAlerts.js` | Auto-expires alerts and stops the sound | Wrong import path; never mounted | **Fix** (Phase 1) | — |
| ~~`hooks/useCraftingQueue.js`~~ | Redux version of the queue watcher | ✅ Deleted | **Done** (Phase 4) | The tick replaces timer-driven queues. |
| ~~`hooks/useStorageHelpers.js`~~ | `getStorage`, `isStorageFull` | ✅ Deleted; now `getStorageLimit` and friends in `app/selectors.js` | **Done** (Phase 2) | Derived data belongs in memoised selectors. |
| ~~`hooks/useSiteHelpers.js`~~ | `handleBank`, `updateSiteCounts`, tool wear on mining | ✅ Deleted; now `bankItem` and `addToBank` in `features/patches/patchesThunks.js` | **Done** (Phase 2) | They change several slices at once. **Reference for tree-clearing:** the Axe check and wear, and `harvested`. |
| `pre-redux/utils/craftCore.js` (moved from `src/utils/` in Phase 4) | `checkCraft`, `craftDeductions`, `onCraft`, cut from OldApp | **51 undefined variables. Breaks the build.** | **Overhaul** (Phase 4). Keep as reference. | Written against OldApp's closure variables, so it can't run on its own. |
| `pre-redux/utils/craftBulk.js` | `bulkCheck`, `reorderBulk` | Same | Reference only. Replaced by `features/crafting/planner.js` | — |
| `pre-redux/utils/craftQueueAdd.js` | Builds queue items | Reference only | Replaced (Phase 4) | — |
| `pre-redux/utils/singleBulkRefund.js` | Refunding one item from a bulk craft | Reference only | Replaced by `cancelCraft` (Phase 4) | Known edge-case bugs (see below). |
| `pre-redux/utils/deleteBulkQueueByOne.js` | Queue cleanup after a single-from-bulk refund | Reference only | Replaced (Phase 4) | — |

## `pre-redux/Components/` (never imported by the live build)

| File | Purpose | Verdict | Notes to keep |
|---|---|---|---|
| `MachineOnSite.jsx` (533) | A furnace or drill on a patch: +/- machines, manual add of input and fuel, `checkProduction`, `payout`, timers | **Overhaul** → `machineStep`. ✅ Furnace half ported in Phase 6 (`features/sites/sitesThunks.js`); drill half in Phase 7a (`features/drills/`) | See **Business rules** below. |
| `InserterOnSite.jsx` (665) | Inserters attached to *one machine*: `checkInserter`, fuel, payout, undeploy | ✅ **Overhauled** in Phase 7b (`features/inserters/`): attached to a site or patch (D5), with the old rates and fuel | Undeploy pattern at lines 570–623. |
| `Inserters.jsx` | Inserter list for a machine | **Scrap** (Phase 7) | — |
| `Bus.jsx` (446), `BusLane.jsx` | Belt lanes moving bank items to the inventory: `addBelt`, `sortLanes`, load and unload lane | **Review** (Phase 7, Q7.3) | The **purpose stays** (D5). The lane structure may change. ✅ Ported in Phase 7c as one shared bus (`features/bus/`, `Components/Bus.jsx`, D19). |
| `Networks.jsx` | Crafting "Belt Lane" network items (50 belts each) | **Review** (Phase 7) | — |
| `Expansion.jsx` | "Clear lane" buttons (cost and gain) and expandables | **Review** (Phase 7) | Reference for **stage 8.9**: requirements grow, and expansion breaks connections (D26). |
| `Power.jsx`, `Power.css` | Static power panel (consumed, generated, stored) | **Reuse the layout** (Phase 8, power; D20) | Becomes the **Power screen** opened from the top-bar ⚡ gauge (stage 8.6, D26). |
| `ResourceSection.jsx` | The old patches section and banking (lines 118–250: unlock triggers) | Already ported to `Patches` and `useSiteHelpers`. Triggers go to Phase 5. | Triggers are also copied in `pre-redux/snippets.js`. |
| `Furnaces.jsx`, `OresAndDrills.jsx`, `Machines.jsx`, `MachineAddButton.jsx`, `FactorySection.jsx` | Layout wrappers | **Scrap** | Superseded by Sites and Patches. |
| `Research.jsx`, `CompletedResearch.jsx`, `RepairButton.jsx`, `RepairTools.jsx`, `Tools.jsx`, `TestMode.jsx`, `CraftButton.jsx` | Small UI pieces | ✅ Research, CompletedResearch, RepairTools (+RepairButton) and TestMode (as `Cheats.jsx`) ported in Phase 5. `Tools.jsx` (the "X Condition: N%" readout) **was** rendered by the live game, through `FactorySection`. An earlier note here wrongly said it wasn't, and the readout was missed in Phase 5. It is now restored inside Tools & Repairs. `CraftButton.jsx` is superseded by Inventory. | — |
| `Site.jsx`, `Sites.jsx` (pre-redux copies) | Early drafts of Sites | **Scrap** | Superseded by the `src/` versions. |
| `../snippets.js` | Unlock visibility triggers (`harvested` and patch-size thresholds) | ✅ Ported to `visibleWhen` (Phase 5) | Thresholds: axe2 at Wood harvested 20, storage1 at 30, copper1 at 45; pick2 when Stone patch ≤ 119988; and so on. |

---

## Business rules to keep (from `MachineOnSite.jsx`)
These are design knowledge, not just code. The new `machineStep` must reproduce them unless the user decides otherwise.

1. **Production time** = `recipe craftTime / machineCount / machineSpeed`.
   - Drills use the *ore's* craftTime; furnaces use the *output's*.
   - The output multiplier applies (lines 55–79).
2. **Order of checks before starting** (`checkProduction`, lines 239–312):
   1. there is at least one machine;
   2. the output has room (`bank + pending < storage`);
   3. it isn't already running;
   4. enough input is loaded;
   5. if it's a burner, some fuel is loaded.
   Electric machines currently skip the power check, marked "NOT YET CODED".
3. **Pending output** is reserved when production starts, so machines can never overfill storage (lines 314–338).
4. **Fuel** is consumed per cycle from the first available fuel type (lines 359–395).
5. **The burner drill on coal feeds itself:** with no fuel, it can burn its own coal output (lines 397–427).
6. **Drills reduce the patch size** on payout (lines 436–450).
7. **Input capacity** = `machineCount × 10` (lines 116–118).

## Known gaps and bugs in legacy behaviour
- **Removing a machine** (`handleMachineChange` decrement, lines 122–153) only returns it to idle.
  - It does **not** clear or refund that machine's loaded input or fuel.
  - If it was mid-cycle, the pending payout **still fires**.
  - `inputMax` shrinks without trimming input already above the new limit.

  → Decided by **Q6.3**.
- **Inserter undeploy** (`InserterOnSite.jsx` 570–623) returns inserters to idle and **wipes their fuel without a refund**. → **Q7.2**.
- **Crafting refunds.** The commit history records unresolved issues:
  - a "floating leftover" after partial-intermediate refunds (commit `9a6b995`);
  - bulk-cancelling a bulk group is not implemented (`cancelCraft` returns early);
  - an earlier "too much recursion" error during single-from-bulk cancels (`b9f5008`, `634cd02`).

  → These became Phase 4 test cases (`src/app/features/crafting/crafting.test.js`). The new model has no "floating" counts: a job holds exactly what it took, so a cancel returns exactly that.
- **Data errors** (reported per D9, not fixed): Express Transport Belt's cost uses "Advanced Transport Belt"; Plastic's cost uses "Petroleum".
