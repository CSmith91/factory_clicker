# Target architecture

> Where the code is heading. The shapes below are **proposals**: field names may change, and any game *value* is the user's call (D9).
> The decisions they rely on (D1–D11) and the open questions (Q*.*) are in [CLAUDE_JOURNAL.md](CLAUDE_JOURNAL.md).

## 1. Data flow

```
 src/data/*.js  (static definitions: items, recipes, machines, research; never saved)
        │
        ▼
 Redux store (state that changes: counts, reservations, sites, progress; saved)
   ▲        │
   │        ▼  selectors (derived values: storage caps, "can craft?", power satisfaction)
   │     React components (display + dispatch player actions)
   │
 useGameLoop ──► simulateTick()  (fixed-step clock; the ONLY timer in the game)
```

> **Why this is good practice:** data flows **one way**. Components never change state directly. They *dispatch* an intention ("craft Gear"), and the store decides what happens.
> - That makes every change traceable in Redux DevTools and testable without a browser.
> - It is the same split games make between the *simulation* and the *renderer*. The renderer only draws whatever the simulation says is true.

## 2. Static data versus state

| Static (in `src/data/`) | State (in the Redux store) |
|---|---|
| `items`: name, group, stack/storage category, fuelValue, sprite key | `inventory[item].count`, `reserved` |
| `recipes`: id, inputs, outputs (with the multiplier), time, category (`handcraft`, `smelting`, `crafting`, `mining`) | `craftQueue` jobs |
| `machines`: speed, energy type (burner or electric), energy draw, recipe categories, input capacity | `sites[]`, `patches[ore].drills` |
| `research`: cost, `effects`, `visibleWhen` | `research[id].visible`, `unlocked` |

Today the two are mixed together inside `oresSlice` and `ingredientsSlice`. Separating them is Phase 2 (gate Q2.1). **No values change in the move.**

## 3. The tick contract

`useGameLoop` (`src/app/engine/`) adds real elapsed time to an accumulator and runs `simulateTick()` once for each whole `TICK_MS`:
- **20 ticks per second,** so `TICK_MS` = 50 (D14);
- **no catch-up (D34):** the game pauses while the tab is hidden, the clock restarts when it returns, and a gap longer than `MAX_FRAME_GAP_MS` (1 s, for ordinary hiccups) is never made up. There is no offline progress;
- at most 1,000 ticks run per frame (a safety limit for the debug speeds).

Durations are converted with `secondsToTicks` (rounded up). Each tick runs the following **in this order**:

1. **Player actions in progress**: mining clicks (including "Find Wood") and tree-clearing clicks (Phase 6, built: `advanceTreeClearing`). Advance their progress and pay out when complete. The weapon's shot cooldown also counts down here (stage 11.5+, `advanceShotCooldown`, D47); a shot itself is instant, on click (`shootTrees`).
2. **Hand-craft queue** (Phase 4, built): advance the first job by one tick. When a craft finishes, move to the next craft or group; a final craft hands the product (× multiplier) to the player; when the job ends, its surplus is handed over too.
3. **Power** (Phase 8, D20): total the demand from last tick's active machines and the supply from generators, then compute `satisfaction`.
4. **Inserters** (Phase 7b, built: `advanceInserters`): move items from the inventory into the input and fuel buffers of their site or patch. Priority (D21): own fuel, then the turrets' ammo slot where turrets are placed (D53), then the machine's single fuel slot (the loaded fuel, or the best fuel in stock), then input. They fill only to `INSERTER_FILL_FRACTION` (20%) of the limit, leaving the rest in the inventory.
5. **Machines**: run `machineStep` for every active site (`advanceSites`) and `drillStep` for every patch drill (`advanceDrills`).
5b. **Pollution** (stage 11.1, built: `advancePollution`, D41; absorption, evolution and attacks come in 11.2–11.4): add what the machines that worked this tick polluted to the pool, subtract what the trees absorb, raise evolution, and check whether an attack forms. After machines (it needs to know what worked), before belts.
(Step 1 also runs `advancePlayer` (stage 11.9c): the death penalty's countdown and health regeneration; hand actions advance by `handSpeed`, a quarter while recovering.)
5c. **Swarms** (stage 11.6b, D48; approach, turrets and walls D53, built: `advanceSwarms` in `features/swarms/swarms.js`). Two passes, in this order:
   1. **Turrets fire** (`fireTurrets`, once per place with a swarm): turrets × `fireRate` rounds a second, spread over the ticks by the tick count (`turretRoundsThisTick`), at the weakest enemy of the place's engaged swarms, through its resistances (`afterResistance`, `combat/damage.js`). Rounds come from the place's ammo slot (`spendTurretRounds`, magazine roll-over). A swarm wiped out here sends "Your turrets killed the swarm at X".
   2. **Each swarm steps** (`stepSwarm`):
      - **approaching:** `approachTicks` counts down (`APPROACH_SECONDS`, 10). Only the amber "Swarm approaching" badge shows; no alert, and Fight Back is refused.
      - **engaged:** on arrival each enemy gets its own `closeTicks` = (turret range 18 − its range) ÷ its speed + the partial-wall delay (`closingSeconds`), and the swarm notes `wallsAhead` (complete layers standing). Each tick, enemies still closing count down. An enemy in place whose range is within `rangeNeeded(layersAhead)` hits a wall (`wallTarget`); the rest hit the unit target, turrets first (`pickUnit`). Damage is per enemy type (damage × attack rate), into `health.damaged`. The first damage sends "Attack! {mix} attacked X" (`beginAttack`, `started`). A destroyed wall lowers `wallsAhead` by one ("The biters broke through a wall layer at X").
      - Units reach 0 HP and are destroyed through the hand-removal thunks in destroy mode (nothing refunded). Once nothing but walls is left, the swarm lingers `SWARM_LINGER_SECONDS`, then moves on (polluters first, else any) and closes in again there (no second approach), or leaves.
   - Each destruction records a ghost (`ghosts` slice, 11.6c) that the add thunks count down; badges past `GHOST_BADGE_SECONDS` of game time are expired at the end of this step. Damaged enemies regenerate at their own rate (`regenerated`). Fight Back (`fightBack`, a player action, not a tick step) hits the weakest enemy with the magazine's damage, using the Shoot Trees weapon, ammo and cooldown.
5d. **The raid** (stage 11.9b, built: `advanceRaid`, D51; rebuilt D57 step 4): the fight is the site's guard. While it runs, every nest, unit and worm heals at its own rate; each nest spawns from its own spawn table (`rollNestUnit`, `waveMix.js`) on its timer, up to 7 alive per living nest; the equipped gun fires at the first group in `raid.priority` (default `RAID_PRIORITY`: units, worms, nests) with anything alive, weakest first, shells spreading within that group, through each target's resistances; every unit and worm hurts the player through armour; all three groups dead is victory (`clearNest`, +0.002 evolution per nest, none per worm), 0 health is death. `retreatRaid` ends it, keeping the kit and health, with the 30 s slowdown.
6. **Belts** (stage 8.8, built: `advanceBelts`): the Belt Lanes attached to each patch or site carry its bank into the inventory at the sum of their `beltSpeed`s (items per second).
7. **Unlock checks** (Phase 5, built): `checkResearchVisibility` reveals any research whose `visibleWhen` conditions all hold, and applies its `onReveal` effects.
8. `tickCount += 1`.

**Never inside the tick:** UI-only state (open menus, the selected tab, hover) and sound playback. Alert expiry may use its own UI timer.

> **Why this is good practice:** a **fixed order** makes the simulation *deterministic*: the same starting state always produces the same result.
> - Bugs can be reproduced.
> - Tests can say "after 80 ticks, there are 5 Iron Plates".
> - Debug speed is simply "run N ticks per frame".
>
> Inserters run *before* machines, so a machine can use an item in the same tick it arrived. Belts run *after*, so output reaches the inventory the same tick it's made. Choices like these are invisible to players but decide whether the factory feels responsive.

## 4. Models (proposed shapes)

### Site (Phase 6, built)
```js
// state.sites = { list: [site, …], clearing: { siteId: 2, ticksDone: 3, ticksNeeded: 10 } | null }
{
  id: 2,
  status: 'active',             // 'blocked' → 'empty' → 'active'
  clearProgress: 113,           // tree-clearing clicks made; site n needs treesForSite(n) (D18)
  purpose: 'furnace',           // later: 'power' (Phase 8), 'lab' (Phase 9), 'assembler' (Phase 10) (D20)
  machineType: 'Stone Furnace', // one type per site (D18)
  machines: 3,                  // max selectSiteMachineCap (10 for now, upgradeable later)
  recipeId: 'Iron Plate',       // one recipe per site; input = first entry of its cost
  inserters: {},                // Phase 7 (D5)
  input: 12,                    // up to 10 × machines
  fuel: { Wood: 3.5, Coal: 2 }, // each up to 10 × machines; fractions are part-burnt fuel
  output: { 'Iron Plate': 4 },  // the site's bank; click it to bank (belts in Phase 7)
  cycle: { work: 40 },          // or null. Its input and fuel were taken when it started.
}
```
- Balance numbers (starting layout, tree formula, machine cap, buffer size, Find Wood ×2, furnace recipes) live in `src/data/sites.js`.
- **Removing a machine** loses the cycle in progress and refunds anything over the new limit, whole items only (D18).
- **Repurposing (D8)** is allowed only with 0 machines, 0 inserters and an empty output bank.

### Patch (ore) (Phase 7a/7b, built)
```js
state.ores.Stone.patch.size                  // what is left (shrinks with every mine)
state.patches.banks.Stone                    // mined, waiting to be banked
state.drills.Stone['Burner Drill'] = { machines: 3, fuel: { Coal: 2.5 }, cycle: { work: 12, selfFeed: false } }
state.inserters['patch:Stone']['Burner Inserter'] = { count: 1, fuel: { Wood: 0.965 }, swing: null }
```
- Drill cap: floor(size ÷ 1000) in total (D19). Space promised in a bank is derived (`selectPatchReserved`), never stored.

### Inserters (Phase 7b, built)
- `state.inserters[location][type] = { count, fuel, swing }`, where location is `site:<id>` or `patch:<ore>`.
- `features/inserters/locations.js` is the only code that knows what a location holds (`feedTarget`) and how to fill it (`deliver`). A new kind of location (a lab in Phase 9, an assembler in Phase 10) is one more branch there.
- **Bands and the cap (D55).** Each inserter's `inserterBand` (items.js: 1 burner/inserter/fast/stack, 2 long, 3 filter/stack filter; `bandOf`). `locations.fedUnits(state, loc)` counts an active site's `machines` (a Power site: Boilers, not engines), a patch's Burner Drills, and Gun Turrets. `inserterCap` = `INSERTERS_PER_UNIT_PER_BAND` (data/sites.js, 2) × fedUnits, the same for every band and never stored. `addInserter` refuses when `bandCount` has reached it; a place already over (an old save, a machine removed) keeps its inserters. `whereOf` ("Site #2") lives here too, shared with swarms.

### Belts (stage 8.8; the Phase 7c bus is retired)
```js
state.attachments['patch:Stone'] = { 'Belt Lane': 2, 'Fast Belt Lane': 1 }   // saved: 7.5 items/s
state.belts.progress['patch:Stone'] = 0.4                                    // NOT saved: part of the next item
```
- `features/belts/beltsThunks.js`. Lanes stack: rate = Σ count × `beltSpeed` of the lane's `beltOf` belt. Where: patches whose ore has `canBus`, and furnace sites (assemblers in Phase 10).
- Save v3 migrates old `bus.lanes`: belts back to the idle pool, items mid-trip delivered.

### Recipe (static)
```js
{ id: 'iron-plate', category: 'smelting', time: 3.2,
  inputs: { 'Iron Ore': 1 }, outputs: { 'Iron Plate': 1 } }
```

### `machineStep(siteId)` (Phase 6, built for furnaces)
```
work needed = secondsToTicks(recipe.craftTime / machine.machineSpeed)     // e.g. Iron Plate in a Stone Furnace: 64
each tick:   cycle.work += machines                                       // n machines finish n× faster (as the old timer did)
when work ≥ needed: output += multiplier; cycle ends
then, if no cycle: start one only if machines > 0, input ≥ recipe amount, fuel > 0 (burner),
                   and output + multiplier ≤ the item's storage limit.
                   Starting takes the input and 1 / fuelValue of the first fuel (Wood 0.5, Coal 0.25).
```
Power (Phase 8) will scale the work added per tick by `satisfaction` for electric machines.
It is one function for every furnace, drill, boiler, lab and assembler.

### Craft job (Phase 4, built)
```js
{ id: 3, product: 'Electronic Circuit', units: 5, bulk: true,
  steps: [{ item: 'Wire', crafts: 8 }, { item: 'Electronic Circuit', crafts: 5 }],   // grouped, intermediates first
  stepIndex: 0, craftsDone: 2, ticksDone: 4, delivered: 0,
  consumed: { 'Copper Plate': 8, 'Iron Plate': 5 },    // taken from the inventory when queued
  surplus: { Wire: 1 },                                 // handed over when the job ends
  hammerCost: 19.5,                                     // paid when queued
  prefix: [ { consumed, surplus, hammerCost }, … ] }    // cumulative per unit, for exact part-refunds
```
- `planCraft` (`features/crafting/planner.js`) is a pure function that builds the plan; `queueCraft`, `cancelCraft` and `advanceCrafting` (`craftingThunks.js`) apply it.
- What a job took is **out of the inventory**, so it can't be spent twice. **Cancelling** (D15) returns it all plus the hammer wear, minus the share of any units a batch already delivered.
- Craft times are read from `src/data` each tick, never stored in the job, so a balance change applies to crafts already queued.
- `selectIncoming` (what the queue will still deliver) replaces the old `tempCount` field in storage checks.

### Research (Phase 5, built)
```js
// src/data/research.js (static)
axe2: { cost: { Wood: 5, 'Iron Plate': 4 }, title, desc,
        effects: [{ mineTime: { Wood: 0.5 } }],                 // applied once, when researched
        visibleWhen: [{ harvestedAtLeast: ['Wood', 20] }] }     // all must hold; checked every tick
// state.unlockables.axe2 = { isVisible, unlocked }
// state.modifiers = { mineTime: { Wood: 0.5 } }               // N5.1: upgrades are multipliers in state
```
- Effect types are `unlock`, `reveal`, `unlockTool`, `addStorage` and `mineTime`. Condition types are `harvestedAtLeast`, `patchSizeAtMost` and `countAtLeast`.
- A new *type* is a few lines in `researchThunks.js`. A new *research* is only a data entry.
- An effective value is the base value from `src/data` multiplied by the modifier, worked out by a selector (`selectMineTime`).

### Machine ports (Phase 8, D26; proposed, applied via D25)
A machine says what it takes and gives in data, not in code:
```js
"Boiler":        { isMachine: true, isBurner: true, energyUse: 1800,          // kW of fuel at full load
                   fluidIn: { Water: 60 }, fluidOut: { Steam: 60 } },        // units per second
"Steam Engine":  { isMachine: true, fluidIn: { Steam: 30 }, powerOut: 900 },  // kW
"Offshore Pump": { isMachine: true, fluidOut: { Water: 1200 } },              // infinite source, on the Water patch
```
- `Boolean(def.fluidIn)` answers "does it take a fluid?". The map also says which fluid and how much, which a `takesFluid` boolean could not.
- Units: power **kW**, fuel **MJ** (`fuelValue`), fluids **units/s**.

### Fluids (Phase 8)
- **Water** is a patch with no hand-mining and an infinite source. Offshore pumps are placed on it like drills.
- Its tile is **not clickable**. It shows spare water /s = 1200 × pumps − water drawn this second.
- Fluids are never stored in the inventory. They flow pump → boilers → engines within one tick.
- No buffers in v1.

### Power (Phase 8, D26)
One balance per tick, in tick step 3, for the whole network:
```
demand       = Σ connected consumers (active ? energy.active : energy.idle)        // kW
steamCap     = Σ fuelled boilers × 60, limited by water reachable through pipes     // steam/s
capacity     = min(engines × 900, steamCap × 30)                                    // kW (1 steam = 30 kJ)
output       = min(demand, capacity)
satisfaction = demand === 0 ? 1 : min(1, capacity / demand)
steam used   = output / 30          water drawn = steam used (1:1)
fuel burned  = output / 1000 MJ per second (boilers are 100% efficient)
```
- **Nothing burns and no water is drawn when there is no demand.**
- Built in 8.6 (`features/power/powerThunks.js`): steam and capacity are worked out **per Power site** (steam doesn't move between sites). If the pumps can't supply every boiler, all sites' steam is scaled down by the same fraction. Output is shared between sites by capacity, and each burns its own fuel. `state.power` is recomputed every tick and **not saved**.
- Shortage (Q8.2): Factorio slows every consumer by `satisfaction`.

### Attachments (Phase 8, D26; replaces the belt bus in stage 8.8)
One shape for everything bolted onto a patch or site:
```js
state.attachments['site:2'] = { 'Pipe Lane': 1 }   // built in 8.5; poles (8.7) and belts (8.8) join it
state.attachments['patch:Stone'] = { 'Belt Lane': 1 }
```
- **Inserters** feed machines from the inventory. They exist today, in their own slice, and will move here.
- **Belts** (8.8) carry the bank to the inventory. They **stack** for speed instead of having a required count (Q8.15, D28).
- **Pipe Lanes** (8.5) connect a Power site to the Water patch: 1 lane (100 Pipes) per site, from the idle pool. A crafted "lane" item, like the Belt Lane, so one connection = one count.
- **Poles** connect to the power network.
- Pipes, poles and belts need a **required count**: base × the location's **row** (`selectPipeLanesNeeded`, `selectPoleLanesNeeded`, `selectBeltLanesNeeded`; patches are row 1). Extra Belt Lanes add speed (Q8.12, Q8.14, Q8.16, D30).

### Expansion (stage 8.9, D30)
```js
state.sites.list   // grows by SITES_PER_ROW per found row: sites 4-6 are row 2, unguarded; nests from row 3 (siteRow(id) = ceil(id / 3))
state.storage.Lanes = 2   // lane-cap multiplier from research (lanes1, lanes2); getStorageLimit applies it
```
- `features/expansion/expansionThunks.js`: `findRow` spends `radarsToFindRow(rowsFound)` Radars (5 × 2ⁿ) and adds a row blocked by trees. The Expansion screen appears with the `radar` research.
- Rows 3 and beyond (site 7 onward) are guarded by nests to raid before their trees (D40, D51). Row 2 is not guarded.
- **The guard (D57 step 3, save version 7).** `site.guard = { nests: ['Biter Nest', 'Spitter Nest'], worms: ['Small Worm'] }`, rolled once by `rollGuards()` (`features/nests/nests.js`) right after `findRow` adds a row, with the evolution at that moment, and never re-rolled. The pure roll is `features/nests/guard.js` `rollGuard(siteId, evolution, random)`: `nestsForRow(row)` nests, each a Biter Nest until spitters appear in `SPAWN_WEIGHTS` (past 0.25), then a Spitter Nest `SPITTER_NEST_CHANCE` (0.5) of the time; from `WORM_FIRST_SITE` (9) each nest has a worm `wormChance(evolution)` (0.25 + evolution, at most 1) of the time, sized by `wormSize(row, evolution)` (the biggest `WORM_DEFS` entry its `firstRow` and `evolution` allow). Migration 7 (`withGuards`) rolls older saves' guarded sites with the saved evolution. `nestAt` reads the guard (a site somehow without one reads as Biter Nests and no worms, `defaultGuard`). The raid state (save version 8): `state.raid = { active: null | { siteId, where, nestCount, wormCount, nests: [{ type, hp, cooldown }], units: [{ type, hp }], worms: [{ type, hp }] }, priority: ['units', 'worms', 'nests'] }`. The priority is the player's, kept between raids (`raisePriority`; the `RaidPriority` control on the nest tile and in the raid panel). Migration 8 converts an older raid under way (biters → Small Biter units, nests typed and worms added from the guard).

### Lab research (Phase 9, D32/D33; built in 9.1-9.3)
- **Two kinds of research.** Instant ones have a `cost`, paid from the inventory (as since Phase 5; `labs` is the last, the bootstrap). **Pack researches** have `units`, `unitCost` and `unitTime` instead, and are worked by labs.
- **One active pack research** at a time (`labResearch.active`). A Lab site takes `unitCost` packs from its store when it starts a unit, and runs **one shared cycle** (D33): each tick adds `machines × power satisfaction` work, and a unit needs `unitTime ÷ researchSpeed` s of work. The cycle remembers its research, so switching never loses a started unit. Sites never start more units than are left (units in progress elsewhere count). Progress (`labResearch.unitsDone`) is saved.
- **Engine:** `features/labs/labsThunks.js` `labStep`, called by `machineStep` (tick step 5). Completing applies the research's `effects` like an instant research.
- **Visibility:** roots appear once a Lab site exists (`labSitePlaced`), the rest once everything in `requires` is done (D33). No `visibleWhen`.
- **Packs** are any item with `isSciencePack`, so later colours are just data.

### Pollution, evolution and attacks (Phase 11, D40; built in 11.1-11.4, reworked in D52 and D53)
```js
state.pollution = {
  pool: 0,              // pollution not yet absorbed; spent by attacks
  made: 0, absorbed: 0, // running totals, for the stats screen (built, 11.1-11.2)
  evolution: 0,         // 0 to 1, only rises
  evolutionFrom: { time: 0, pollution: 0, nests: 0 },   // unsquashed shares, for display
  lastAttack: null,     // { tick, loc, where, biters, enemies } (built, 11.4; `enemies` D53)
  attacks: 0,
  armed: false,         // the player has owned a weapon: attacks can begin (D52)
  nextWave: null,       // { size, enemies: { 'Small Biter': 24, 'Small Spitter': 7 } }, rolled ahead (D53)
}
```
- **Made** (tick step 5b, built): `pollutionSources(state)` lists each machine working now with its `pollution` (per minute, Factorio's units, in `items.js`) × machines; electric ones × their power speed, boilers × load (D41). The tick adds the total ÷ 1200 to `pool` and `made`. The Pollution screen shows the same list.
- **Absorbed** (built, 11.2): `CAP × H ÷ (H + ores.Wood.harvested)` per minute (60 and 500 per row, D42/D45), where `CAP = ROW_ABSORB × rows` and `H = ROW_HALF × rows` (`src/data/pollution.js`). It halves at H Wood and never reaches 0; each new row adds forest. Each tick: `pool += made`, then `pool −= min(pool, absorbed)`.
- **Evolution** (built, 11.3, D43; numbers in `src/data/enemies.js`): each tick, and each increase (time 0.000004/s, pollution 0.0000009 per unit made, a destroyed nest 0.002) × (1 − evolution), as in Factorio.
- **Attacks** (built, 11.4, D44; overhauled 2026-12-30, D52; mixed waves 2027-01-01, D53; `features/pollution/attacks.js`): once the player has owned a weapon (`pollution.armed`, the first Pistol) and 60 s have passed since the last wave:
  - the next wave of `waveSize(evolution)` enemies (= min(50, 1 + floor(evolution × 100))) is **rolled ahead** and kept in `nextWave`, so the Pollution screen can name it ("A wave of 24 small biters and 7 small spitters comes when the pool reaches 424"). It is re-rolled only when evolution changes the size;
  - the mix comes from `SPAWN_WEIGHTS` (`src/data/enemies.js`, Factorio 1.1's spawn tables): `spawnOdds(evolution)` (`features/pollution/waveMix.js`) reads each nest's weights, straight-line between the listed evolutions, normalises each table and averages the biter and spitter nests. `rollWave` draws one type per enemy;
  - the wave sets off when the pool passes `ATTACK_REACH_POLLUTION` (300, the pollution reaching the nests) + `waveCost` (Σ each enemy's `pollutionToJoin`: small 4, medium biter 20, big 80, behemoth 400; spitters 4, 12, 30, 200). It spends only `waveCost`, targets a polluting site or patch weighted by pollution per minute, and becomes an **approaching** swarm (no alert yet);
  - the first attack brings back the guide as a combat lesson (`combatStep`, D52).
- Saved through `mergeSaved`, so older saves start with an empty pool and no migration is needed.

### Enemies (static, `src/data/enemies.js`)
- `ENEMY_DEFS`: all eight units (Small, Medium, Big and Behemoth Biter and Spitter), with Factorio 1.1 health, regeneration, speed (km/h), `pollutionToJoin`, damage and type, attack rate, range and resistances. Spitters' area of effect and acid puddles are **comments only** for now (OQ5: they may come into raids).
- `SPAWN_WEIGHTS`: `{ biterNest: { type: [[evolution, weight], …] }, spitterNest: {…} }`.
- The file's order is the display order (`describeEnemies`, the badge). A new unit is a data entry plus a sprite; no code.

### Defences (D53, built: `features/defences/`)
```js
state.defences.byLoc['site:2'] = { walls: 140, turrets: 2, ammo: { item: 'Firearm Magazine', count: 4, rounds: 7 } }
```
- Saved; an entry is dropped when all three are empty. Gun Turrets (capped by `storage.Machines`) and Stone Walls (capped by `storage.Ingredients`) come from the idle pool through `addDefence` / `removeDefence` (bulk-ready; destroy mode leaves ghosts). The Defences section shows on active sites and patches once Turrets or Stone Walls is researched.
- **Walls** are one count; the layers are derived (`walls.js`, pure): layer n holds `WALL_LAYER_FIRST + WALL_LAYER_STEP × (n − 1)` (100, 110, 120…), filled from the inside out. `partialDelaySeconds` = remainder ÷ layer size × 0.5 s. `rangeNeeded(layers)` = 12 + (layers − 1): an enemy needs more range than that to hit past the walls.
- **Ammo:** one magazine slot per place, shared by its turrets, limit turrets × `TURRET_AMMO_PER_TURRET` (10). Loaded by hand (`loadTurretAmmo`) or by inserters (`feedTarget` gains `ammo`). Taking off the last turret refunds whole magazines; a destroyed last turret loses them.
- Patches show their Inserters rows only when `patchNeedsInserters` (burner drills, turrets, or inserters already there), and their power row when they drill or need inserters, so a water patch with turrets can feed and power them.

### Swarms (stage 11.6, D48; reshaped D53, save version 5)
```js
state.swarms = { nextId, panelOpen, list: [{
  id: 3, loc: 'site:2', where: 'Site 2',
  enemies: [{ type: 'Small Biter', hp: 15, closeTicks: 0 }, { type: 'Small Spitter', hp: 10, closeTicks: 9 }],
  phase: 'engaged',            // 'approaching' → 'engaged'
  approachTicks: 0, started: true,   // started: the first damage was dealt (the alert went)
  target: 'Stone Furnace', wallTarget: 'Stone Wall', wallsAhead: 1,
  lingerTicks: null,           // counts down once only walls are left to attack
}] }
```
- A swarm holds a **mix** of types. Each enemy closes in at its own speed and range, so behind one complete layer the biters hit the walls while the spitters fire over them.
- The panel, the Attack button, the red flash and the combat lesson count only started swarms; `swarmStatus` gives the panel's "Approaching / Closing in / At the walls / Inside".

> **Why this is good practice:** the pool is a single number that links cause (machines) to effect (attacks), so it is easy to show, test and tune. Keeping the curve's two numbers in a data file means balancing never touches the logic.

### Time of day (Phase 8.10)
- Built in 8.10 (D31). `timeOfDay = (state.game.tickCount mod 12,000) / 12,000`, derived, not stored: the tick count is already saved and advances with debug speed (it pauses with the game; no catch-up, D34). 0 = start of the day.
- `features/daylight/daylight.js`: `darknessAt(t)` (pure, smoothstep fades), `shownDarkness(t, softer)`. Numbers in `src/data/daylight.js`.
- `Night.jsx`: a fixed CSS layer (z-index 800) with a radial-gradient hole at `--light-x/--light-y`, set from pointer and focus events without re-rendering. "Softer nights" (a `useUiPref` held in App) caps the darkness at 50%.
- Solar output (later) reads the same value.

## 5. Saving (Phase 2)
```js
localStorage['factory-clicker-save'] = JSON.stringify({
  saveVersion: 5, savedAt: Date.now(), state: { /* only the changing slices */ } })
// v2 (Phase 4): saves the craft queue; the migration removes `tempCount` from v1 saves.
// v3 (stage 8.8): the belt bus is retired; lane belts go back to the idle pool.
// v4 (stage 9.4): the 'automation' research is renamed 'automation1'.
// v5 (D53 step 5): one-type swarms ({ enemy, biters }) become mixed ({ enemies }), engaged.
```
- New saved fields that have a safe default (an empty slice, `null`, `false`) need no migration: `mergeSaved` fills them in. A migration is only for data whose **shape** changed.
- **When:** every N seconds and on `beforeunload`.
- **On load:** run `migrations[v]` in order up to the current version, then hydrate the store.
- **`savedAt`** records when the save was made. It is **not** used to simulate time away (no offline progress, D34).

> **Why this is good practice:**
> - Save only *state*, never definitions. Then a balance patch (changing a recipe time) takes effect on old saves automatically.
> - A version number with migrations is how games keep old saves working after the save format changes.
