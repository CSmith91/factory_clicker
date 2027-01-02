# Claude Project Journal: Factory Clicker

> This is Claude's working log, written to be read by humans too. Claude reads it **before every action**
> and adds to it **after every action**. If the project is shelved, this file is where to start again.
> See also: [ROADMAP](ROADMAP.md) · [LEGACY_CODE](LEGACY_CODE.md) · [ARCHITECTURE](ARCHITECTURE.md)

---

## 1. Status snapshot *(rewritten at the end of every session)*

| | |
|---|---|
| **Last updated** | 2027-01-02 (later) |
| **Current phase** | **Phase 10 assemblers done** (10.1–10.4, D36–D37), plus pause (D38) and the beginner's guide (D39). **Phase 11** (pollution, enemies, attacks, repairs, military; D40): **11.1 pollution made** (D41), **11.2 forest absorption** (D42) **11.3 evolution** (D43) and **11.4 attack waves, harmless** (D44) done; forest ×4 after playtesting (D45); **11.5 Hardcore Metal Work** (D46) done. **11.5+** (D47: Settings, bulk add, player kit, Shoot Trees): **done** (A Settings, B bulk add, C player kit, D Shoot Trees). **11.6** (D48: swarms, health, destruction) in four steps: **done** (a health, b swarms, c ghost badges, d swarm panel and Fight Back); **11.7 repairs** (D49) done; **11.8 folded into 11.9** (D50); **11.9** (D51) in three steps: **done** (a nest sites, b the raid, c dying and healing): **Phase 11 complete**. **11.10** (D53: Bulk +10, turrets, walls, the approach, mixed waves of all eight units) done. |
| **Branch** | `pollution` at `06bf7ea` (made by the user). `main` and `expansion` are at `e431d15`, before the guide (D39); `power` is behind. The live site still runs the 2025-06-21 legacy build until the user deploys. |
| **Compiles?** | **Yes.** Clean lint (`--ext .js,.jsx`). `npm test`: **574/574 pass** (2027-01-02). Save version **8**. |
| **Playable?** | `main`: yes (live). `power`: mining, banking, alerts, autosave, hand crafting, research, repairs, cheats, tree-clearing, Find Wood, furnace sites, drills, inserters and **Belt Lanes as attachments** (the bus is retired, 8.8), plus water, power, poles, **base expansion** (Radar, rows of sites, 8.9) and **day/night** (8.10). |
| **Uncommitted work** | D57 step 4 of 4 (the raid engine, target order, retreat; save v8). Stage 11.11 is complete once committed. Temporary Reset button T1 is still in the game. |
| **Next action** | The user commits step 4, which completes ROADMAP 11.11. Next work is the user's choice (ROADMAP Later). D1: Claude never touches `main` or deploys unless asked. |

---

## 2. Operating protocol *(every task, however small)*

1. **Read** this journal: the snapshot, the open questions and the latest session entries.
2. **Write an Intent entry** in the session log. It says what will be done, why, which files will be touched, and includes a **"Why this is good practice"** note (D11). The same note goes in the reply to the user.
3. **Ask the always-ask questions** (section 3). If a phase is starting, also ask its phase-gate questions (section 4).
4. **Do the work.** Keep steps small, and leave the game compiling and playable after each one.
   - **Sprite mapping report (D29):** whenever something new needs an image, or an image doesn't show (placeholder or error), tell the user in the reply, for each one:
     1. **what** needs mapping: the exact item name used as the key (e.g. `'Pole Lane'`);
     2. **where:** `src/Components/Images/images.js`: an `import` at the top (in its group: patches / ingredients / networks / scenery) and an entry in the `images` object;
     3. **the convention in use:** PNG files in `src/Components/Images/`, named in snake_case after Factorio's sprite (`small_electric_pole.png`); the import variable is camelCase (`smallElectricPole`), or numbered per tier (`beltLane1`); the object key is the item's exact display name from `src/data/items.js`;
     4. **how to rename:** the key must match the item name in `items.js` (renaming an item is a D25 proposal); the file name and import variable can be anything, but change both the file and its `import` line together.
     If the user has mapped images, Claude checks they compile and resolve (no missing file, key matches an item) and reports the result. Claude still never sources sprites (D10).
   - **Data files (D25):** a change to `src/data/*.js` or a slice `initialState` is *proposed*, one per pop-up with a before/after preview (Accept / Reject / Change it). Only accepted changes are applied, and each is logged in the session entry.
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
6. **Git (D12).** Claude never commits or pushes. At the end of a task, Claude prompts the user to review and commit, suggesting a commit message.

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
- **Q2.1** May item and recipe definitions be moved out of the slices into data files, with values unchanged? This is a location change only. ✅ **Answered: yes (D13).**
  > **Why this is good practice:** games separate *definitions* ("an Iron Plate takes 3.2 s and costs 1 Iron Ore", which never changes) from *state* ("you own 37 Iron Plates", which changes constantly). This is called *data-driven design*. Factorio itself defines every item and recipe in separate data files (its "prototypes") that the engine reads.
  >
  > Keeping definitions out of Redux state means:
  > - save files hold only what changed, so they are small, and rebalancing a recipe never breaks an old save;
  > - there is a single source of truth: a recipe is defined in one place, rather than copied into every slice that needs it;
  > - adding an item is a one-line data entry, not a code change, which is exactly what the D9 prompt relies on.

### Phase 3
- **Q3.1** Tick rate. Keep 8 per second (125 ms), or use something else? Factorio runs 60 updates a second. ✅ **Answered: 20 per second (D14).**
  > **Why this is good practice:** the tick rate is the game's heartbeat.
  > - Faster ticks give smoother progress bars and finer timing, but cost more CPU and more Redux updates per second.
  > - Many games run the *simulation* at a fixed, modest rate and let the *display* animate smoothly in between. That keeps the game's results identical on every machine.
  > - Choosing the rate up front matters because every timing value (craft times, machine speeds) gets converted into ticks.

### Phase 5
- **Q5.1** ✅ **Answered: yes (D17).** Does wood from tree-clearing count towards `Wood.harvested`? That counter unlocks `axe2` at 20, `storage1` at 30 and `copper1` at 45. If not, those three unlocks need new trigger conditions.
  > **Why this is good practice:** unlock triggers are *progression pacing*, the curve of when new things appear for the player. Changing where wood comes from silently changes that curve. Deciding on purpose keeps the early game's rhythm the way you designed it.
- **Note N5.1: research effects are modifiers, never edits to `src/data/`.** (Raised 2026-12-13 while explaining Phase 2.)
  - **The issue.** Since Phase 2, mining time (`craftTime`) lives in the static `ORE_DEFS` (`src/data/items.js`). The old `onUnlock` changed it directly:
    - `axe2` set Wood to 0.25 s;
    - `pick2` set Stone, Iron Ore, Coal and Copper Ore to 0.5 s.

    Static data must never change during play, so in Phase 5 these effects must instead store a **modifier in Redux state**, for example `modifiers: { mineTime: { Wood: 0.5 } }` or a speed multiplier. The game then computes the *effective* value from the base value and the modifier, in a selector.
  - **Exact values (D9).** Whether the modifier reproduces the old values exactly (0.25 s and 0.5 s) is the user's call. The default is to reproduce them exactly.
  - **The same pattern** applies to any future upgrade of a static value: tool wear (`corrodeRate`), machine speed, belt speed, and so on. Storage caps are already state (`storageSlice`), so `storage1` and `storage2` keep adding to state as before.
  - **Nothing is broken today.** Research effects aren't ported yet, so nothing currently modifies these values.
  > **Why this is good practice:** most games keep *base values* fixed in data and stack *modifiers* on top in the save. Factorio's research bonuses (for example "mining productivity +10%") work this way: they are stored per save, not written into the drill's definition. Upgrades stay saveable and stackable, the base value is always visible for balancing, and a balance patch to a base value still applies on top of existing upgrades.

### Phase 6 *(answered: D18)*
- **Q6.1** Can a cleared site ever become blocked again, for example if trees regrow? Is 100 clicks fixed for every site?
- **Q6.2** If the Axe breaks or wood storage fills partway through clearing, are the clicks already made kept? (Assumption: yes.)
- **Q6.3** A machine is removed mid-craft. Are its ingredients lost or refunded? Are loaded input and fuel refunded? If a refund would overflow inventory storage, is it blocked, partly refunded, or is the excess lost? (The old code does none of this. See LEGACY_CODE, MachineOnSite.)
- **Q6.4** Can a site hold more than one machine type, or more than one recipe? Is there a maximum number of machines per site?
  > **Why this is good practice:** these are *edge cases*, the unusual moments players always find.
  > - Deciding them before coding means the rules are designed rather than discovered as bugs.
  > - Refunds that overflow storage are a classic way for an incremental game to **create or destroy resources by accident**. Players exploit created resources ("dupes"), and destroyed resources feel unfair.

### Phase 7 *(answered: D19)*
- **Q7.1** Inserter feed rate. What does each inserter type add (for example `machineSpeed × maxCarry` items per second)? Does a burner inserter need its own fuel?
- **Q7.2** When inserters are taken off a site or patch, is any fuel or item they hold refunded?
- **Q7.3** Belt lanes. Keep the current per-item lanes (8 lanes, each with a "clear lane" cost and wood gain), or revise them? Which belt tiers are in scope?
  > **Why this is good practice:** inserters and belts are the game's *automation economy*. They are how the player turns clicking into watching numbers go up, which is the core reward loop of an incremental game. Their rates decide how fast the mid-game feels, so they are design numbers, not code details.

> **Renumbered by D20.** Power is now Phase 8, labs Phase 9 and assemblers Phase 10. Old IDs are given in brackets. Session entries written before D20 use the old phase numbers.

### Phase 8: power, fluids, attachments, day/night *(restaged by D26; see ROADMAP Phase 8)*
Answered by D26:
- **Q8.1:** the site purpose is called **"Power"**.
- **Q8.3:** one Power site holds Boilers **and** Steam Engines (an exception to D18); offshore pumps sit on the Water patch.
- **Q8.4:** Water is a patch with pumps, and pipes connect it to power sites.
- **Q8.6:** one network, with power poles as attachments.
- **Q8.7:** Factorio units and numbers, with the pre-2.0.7 water ratio.

Still open, each asked at its stage:
| Stage | Question |
|---|---|
| 8.2 | ✅ **Q8.9** *(answered 2026-12-15: two steps. `boiler` reveals `water`; `water` unlocks Water + Offshore Pump.)* What becomes of the `water` research ("Pump water", 40 Stone), now that `boiler` unlocks Water? Remove it, or repurpose it (e.g. it unlocks the Offshore Pump)? |
| 8.3 | ✅ **Q8.10** *(answered 2026-12-15: neither; and no pump cap)* Do offshore pumps need power or fuel? (Factorio: neither.) |
| 8.4 | ✅ **Q8.11** *(answered 2026-12-15: 10 of each type; boiler fuel 10 per boiler)* Does the site machine cap (10) count Boilers + Steam Engines together, or each type separately? |
| 8.5 | ✅ **Q8.12** *(answered 2026-12-16: 1 Pipe Lane = 100 Pipes per Power site; per site; no throughput cap)* How many Pipes connect the Water patch to a site? |
| 8.6 | ✅ **Q8.2** *(answered 2026-12-16: slow in proportion; gauge = load on one scale, red over 100%)* With too little power, do machines slow in proportion (Factorio) or stop? |
| 8.7 | ✅ *(answered 2026-12-16: first capacity; drill2/inserters2 as above; no grace; research 50 Wire + Factorio pole recipe)* **Q8.13** What counts as "a first successful power setup" (it reveals the Small Electric Pole research)? **Q8.14** Poles per connection *(user, 2026-12-16: **50**, as a lane like Pipe Lane; upgraded poles lower it)*. **Q8.8** Existing electric machines in old saves: is a grace period needed? **Q8.5** The effects of `drill2` and `inserters2`, and when `inserters2` becomes visible. |
| 8.8 | ✅ *(answered 2026-12-16, D28)* **Q8.15** Belt Lanes per connection, and the carry rate per Belt Lane. |
| 8.9 | ✅ *(answered 2026-12-16, D30)* **Q8.16** What triggers a base expansion, and how do connection requirements grow? |
| 8.10 | ✅ *(answered 2026-12-16, D31)* **Q8.17** Dawn and dusk lengths and the darkness curve; where the light sits for keyboard or touch players. |
  > **Why this is good practice:** asking each question at the stage that needs it keeps decisions close to the code they shape. Answers given months early tend to be forgotten or overtaken. The answered ones are logged with their reasons, so they don't get re-asked.

### Phase 9: labs and first science *(answered 2026-12-18: D32)*
- **Q9.1** Naming. The `redPack` research costs `"Red Science"`, but Factorio calls the item **Automation science pack**. Which name goes in the data (D9 prompt), and should `redPack`'s cost follow it?
- **Q9.2** How labs research. Factorio style: each research needs N units, each unit costs packs and takes T seconds, and lab speed scales it. Or is a lab simply something that consumes packs? Do the current resource-cost researches stay instant, with only new ones needing labs?
- **Q9.3** Do labs need power? In Factorio a lab draws 60 kW. If so, labs are unusable until Phase 8 power works (which is why they come after it).
- **Q9.4** Red science is hand-craftable (Factorio: 1 Copper Plate + 1 Gear, 5 s). Confirm the recipe for the D9 prompt, and that hand-crafting stays allowed after assemblers arrive.
- **Q9.5** Lab sites and logistics. Inserters feed packs from the inventory (one more location kind). Do labs have an output bank? Is there anything for belts to take?
- **Q9.6** What does `redPack` ("End of Stage 1") unlock? Is it the research that unlocks assemblers (see Q10.2), or something separate?
- **Q9.7** Site pressure. Four purposes (Furnace, Power, Lab, Assembler) share 3 sites until more open, and later sites are guarded by enemy nests (Q11.1). Are more tree-blocked sites needed before then, and with what tree counts (the D18 formula continues: site 4 = 145, site 5 = 164)?
  > **Why this is good practice:** science is the game's long-term *progression currency*. How research consumes packs (instantly, or over time in labs) sets the pacing of everything after Stage 1, so it is a design decision, not an implementation detail.

### Phase 10: assemblers
- ✅ **Answered by D36 (Q10.1–Q10.6) and D37 (Q10.7).**
- **Q10.1** *(was Q8.1)* Do assemblers follow the same placement and inserter rules as furnaces? (This comes after the D9 prompt for the assembling machines.)
- **Q10.2** *(new)* Which research unlocks Assembling machine 1, and what does it cost in red science? (Factorio's Automation costs 10 red science.)
- **Q10.3** *(new)* How are assembler recipes chosen? `items.js` has no recipe `category` (F11). Options: add a category field (D9 prompt), use `isCraftable`, or keep a list as furnaces do.
- **Q10.4** *(new)* Does assembler output go to the site's output bank (so belts can take it, like furnaces), or straight into the inventory?

### Phase 11 *(restaged 2026-12-22, D40; stage table in the ROADMAP)*
- ~~**11.1**~~ answered (D41).
- ~~**11.2**~~ answered (D42).
- ~~**11.4**~~ answered (D44).
- ~~**11.5**~~ answered (D46).
- **11.6:** how long an attack lasts; what happens at 0 HP (lost, refunded, or disabled until repaired); does damage stop a site working? Re-check the early-attack risk: HMW appears only at site 3.
- **11.7:** repair rate; manual or automatic.
- **11.8:** how the player's weapons meet a wave; ammo use.
- ✅ **Q11.1–Q11.5 answered (D51).** **Q11.1** What are the rules for enemy-nest sites? *(Partly answered: D30; D40 moves nests to **site 7 onward**. The raid is an autobattler: the player's weapons and ammo must destroy the nests faster than they replace their biters. Still open: Q11.2–Q11.5 below, at 11.9.)*
- **Q11.2** Military items and equipment slots: which items (Factorio's pistol, SMG, ammo, armour, turrets?), and how is "strength" scored on each side?
- **Q11.3** How does nest strength rise per row (and per site within a row)?
- **Q11.4** The expansion map: what does a scaled-down first version look like (a grid of rows? tiles with terrain?)
- **Q11.5** Does a cleared nest drop anything, and can nests return?

---

## 5. Decision log

| ID | Date | Decision | By | Why |
|---|---|---|---|---|
| D1 | 2026-12-13 | Stabilise `power` first, then move one feature at a time. `main` and the live site stay untouched until the new version matches them. | User | Keeps a playable game at every step, and the live site stays safe. |
| D2 | 2026-12-13 | Docs and the journal live in the repo. A root `CLAUDE.md` points to them. | User | Versioned with the code. Survives shelving. Loaded automatically by Claude. |
| D3 | 2026-12-13 | Save/load to localStorage comes early. Offline progress comes later, so the tick is designed for catch-up. | User | Redux makes saving nearly free. Designing the tick for catch-up avoids a rewrite later. |
| D4 | 2026-12-13 | Sites are for processing only (furnaces, assemblers, power; **labs added by D20**). Drills stay on ore patches. | User | Smallest change to existing behaviour. |
| D5 | 2026-12-13 | **Inserters** attach to a site or patch (not to a machine) and feed its machines from the inventory. More inserters means a faster feed. **Belts** move items from the local banks into the inventory, so the player no longer banks by hand. The lane structure may be revised. | User | Separate jobs: inserters automate *feeding*, belts automate *banking*. |
| D6 | 2026-12-13 | Start with one row of 3 sites: site 1 open, sites 2 and 3 blocked by trees. Clearing takes 100 clicks. Each click works like the original "Get Wood" (same delay, Axe use and wear). The wood goes straight into the inventory, and clearing stops while wood storage is full. Later sites are guarded by enemy nests (much later). | User | Turns site expansion into early gameplay, and pushes the player to burn wood. |
| D7 | 2026-12-13 | The Wood patch is hidden while any site is blocked. Afterwards it appears with a **"Find Wood"** button at twice the original "Get Wood" time. | User | Clearing sites becomes the main wood source. Wood stays available afterwards, but more slowly. |
| D8 | 2026-12-13 | A site can be repurposed only after every machine and inserter has been removed from it by hand. | User | Makes switching a site's purpose a deliberate choice. |
| D9 | 2026-12-13 | Claude never adds or amends items, recipes or values. It gives a prompt instead (name, location, format) and reports data errors without fixing them. | User | The user owns the game data and its faithfulness to Factorio. |
| D10 | 2026-12-13 | Missing sprites get a default placeholder icon. The user wires real sprites in by hand and is responsible for them. | User | Claude does not source or distribute third-party art. |
| D11 | 2026-12-13 | Every action and question from Claude includes a "Why this is good practice" note covering both game design and coding. | User | The project is also for learning. |
| D12 | 2026-12-13 | **Claude never commits or pushes.** It prompts the user to commit at milestones, suggesting a message. The user reviews and commits. | User | Making the user read the change and decide on the commit keeps the user in control of the project's history. |
| D14 | 2026-12-13 | Phase 3: **20 ticks per second** (50 ms per tick). Background tab: **catch up on return, capped at 10 minutes** (the user picked the recommended option, whose example cap was 10 minutes; it is one constant and can be changed). The **tick counter moves into the Debug panel**, hidden from players. | User | Every current duration is an exact number of ticks; the factory keeps working in a background tab; ticks are a developer tool. |
| D15 | 2026-12-13 | Phase 4 crafting rules. **Cancel:** full refund of everything the craft took from the inventory, plus its hammer wear, whatever its progress (as in the live game). **Refunds may go over the storage cap.** **Bulk ×5 is grouped** like Factorio and the old game: all intermediates first, then all finals, and the batch is cancelled as one. | User | Keeps the live game's generous cancel. Never destroys resources on a refund. Familiar Factorio queue. |
| D16 | 2026-12-13 | Phase 4 follow-ups. **(1)** Cancelling a part-finished batch: finished units are kept, and the rest is refunded exactly (cost, hammer wear, plus the finished units' spare intermediates). **(2)** A ×5 batch stops at the storage cap, unit by unit. **(3)** **Any craft, single or batch, may wear the hammer down to exactly 0, never below.** At 0 it counts as broken. (The old game refused a single craft that would reach 0.) **(4)** The queue stacks like Factorio: `a, 2b, c, a, 2b, c` for two singles, `5a, 10b, 5c` for ×5, and a trailing single with nothing to craft first joins the previous same-item tile. | User | No refund exploits; one storage rule; a hammer can be used up completely; familiar queue. |
| D17 | 2026-12-13 | Phase 5. **Q5.1: yes**, wood from tree-clearing (Phase 6) counts towards `Wood.harvested`, so the 20/30/45 triggers stay. **D9 exception:** Claude may write `effects` and `visibleWhen` into `src/data/research.js`, copied exactly from the old code (no numbers changed), with a test proving the match. **Gap entries** (boiler, drill2, water, inserters2, redPack) are ported as-is: no effects, same visibility. **N5.1:** axe2 and pick2 become stored mining-time modifiers (×0.5) that reproduce 0.25 s and 0.5 s exactly. | User | Keeps the live pacing; data-driven unlocks; no invented values. |
| D18 | 2026-12-13 | Phase 6 gate answers. **Q6.1:** trees never regrow. Site *n* (counting from 1) needs `100 + (n² − 1) + 10n − 10` clicks, so site 2 needs 113 and site 3 needs 128. The formula lives in one easy-to-tweak place. **Q6.2:** clicks already made are kept if the Axe breaks or wood storage fills. **Q6.3:** removing a machine mid-cycle loses that cycle's ingredients. Loaded input and fuel are refunded. **Q6.4:** one machine type and one recipe per site, **max 10 machines per site**. The cap will be **upgradeable later**, so it is read through one selector. **Follow-ups:** removing *any* machine mid-cycle loses that cycle, and the remaining machines restart. Input and fuel above the new limit (10 × machines) are refunded at once (may exceed storage, like D15). Fuel refunds are whole items only (fractions are lost, never created). A site can be repurposed only once its output bank is empty. | User | Permanent expansion; no lost clicks; consistent refunds with no dupes; a simple one-recipe site model. |
| D19 | 2026-12-13 | Phase 7 gate answers. **Q7.1:** inserters copy the old game. Each type swings every 1 ÷ machineSpeed s, N inserters are N× faster, and each swing carries maxCarry (1). They feed input first, then fuel. A Burner Inserter burns 7 ÷ (fuelValue × 100) per swing and refuels itself from the inventory when empty. Electric inserters run free until Phase 9. **Q7.2:** removing inserters refunds whole fuel items (as D18). **No cap** on inserters per site or patch. **Q7.3:** keep the old lanes, but as **one bus section beneath Sectors**. Each lane picks an **origin**: any patch bank or site output bank, and several lanes may share one. **8 lanes; 1–2 can be cleared at the start, 3–8 shown locked** (unlock rule open, OQ4). Clearing costs are copied exactly (Stone 20/25/30/35, Brick 20/25/30/35, +30 Wood each). A lane's origin can change at any time, and items already on the belt still deliver. Owned Belt Lanes are capped at **4 per tier**. The 'Belt Lane' items need the D9 prompt. **Q7.4:** drills per patch have **no fixed cap**, but at most **floor(patch remaining ÷ 1000)** (Stone: 120). Drills already placed stay if the patch falls below that, but none can be added above it. | User | Parity with the live game, one bus for every bank, and a drill cap that shrinks as the patch runs out. |
| D20 | 2026-12-13 | **Phase order changed:** Phase 8 is now **power**, Phase 9 **labs and first science**, Phase 10 **assemblers**. Assemblers are unlocked by red science and need power to run; labs come after power and before assemblers. **Lab becomes a fourth site purpose:** Furnace, Power, Lab, Assembler (extends D4). Gate questions were renumbered and new ones added (section 4). Documentation only; no code changed. | User | The build order follows the game's own dependencies, so each phase can be played as soon as it is built. |
| D21 | 2026-12-13 | **Fuel and inserter rules (replace parts of D19).** **(1) Single fuel slot** for furnaces and burner drills: once a fuel is in, no other fuel can be added until it burns out (like Factorio). **(2) Inserter priority:** first check whether the target, *including the inserter itself*, needs fuel. Pick the highest-fuelValue fuel in the inventory (Coal), and fall back to the next best only if it has none. If a fuel already occupies the slot, only that fuel is topped up. Input comes after fuel. **(3) Inserters fill only to 20%** of a machine's input and fuel limit (one setting, easy to tweak). Hand-loading can still fill to 100%. **(4) Bank caps unchanged:** they equal the item's inventory cap, as in the old game. The user had misread the Ingredients cap of 100. Furnace bank tiles get the same size as the patch banks. | User | Stops inserters hoarding Wood (an old bug, see commits 68780c8, 2975267, 1c45971 and da60d5d), so Wood stays free for repairs and crafting. |
| D22 | 2026-12-14 | **Site 1 starts with 5 trees** (amends D6): all three starting sites are blocked; site 1 needs `FIRST_SITE_TREES` = 5 clicks, sites 2 and 3 keep the D18 formula. Existing saves are unaffected (their site 1 is already cleared). | User | The game opens with a quick, hands-on clear that teaches the mechanic before the long ones. |
| D23 | 2026-12-14 | **Restyle before Phase 8.** Factorio-inspired palette (warm dark-grey panels, beige text, orange accent, green working, amber full, red problem); furnace sites become icon rows (−/+ stepper, recipe by item icon, input and fuel as icon + count + small +); Titillium Web bundled via npm (no external request); delivered tokens first (all colours to CSS variables), then one area per commit. Style only, no behaviour change. | User | One meaning per colour and familiar sprites make the UI readable at a glance; small steps keep each diff reviewable (D12). |
| D24 | 2026-12-14 | **Restyle step 3, split into 3a–3d.** (3a) Bank tiles become sunken slots (dark inset, beige border, orange on hover, amber when full). Each resource patch becomes a card with a coloured left edge per ore (UI colours only) and a header (icon, name, amount left), collapsible to a thumbnail: icon and bank count, click to bank, a glow while drills work, state remembered outside the game save. (3b) Research moves to its own screen (button, T key, a "ready" badge); Tools & Repairs moves under the Inventory; the page becomes 3 columns. (3c) Inventory split into Stock (all owned items, counts) beside a collapsible Craft panel (recipes by tab), and each craft tile lists its cost as have/need (red when short); craftable items appear in both. (3d) Remaining type sizes, buttons, bus. | User | Factorio-style separation (research screen, inventory beside the crafting grid, have/need tooltips) answers "can I craft this?" without clicking around. |
| D25 | 2026-12-15 | **Data changes by proposal (amends D9).** Claude may edit `src/data/*.js` and slice `initialState` entries only by proposal: one change per AskUserQuestion pop-up with a before/after preview (Accept / Reject / Change it); only accepted changes are applied, one at a time, each logged in the journal. Never batched or silent; never relying on the editor's accept prompt (auto mode can skip it). Errors found outside a proposal are still only reported. | User | The user keeps control of the game's balance, which is their design, while the slow relay of "add it yourself in this format" is avoided. |
| D27 | 2026-12-16 | **No emojis without review.** Claude never adds an emoji to the game, its UI text or tests on its own: it halts coding, asks in a pop-up, and offers a written alternative. The user decides. Existing emojis are reported with a written alternative. The user replaced the ⚡ gauge label with the word "Power" themselves. | User | Emojis render differently on each system and font, can clash with the Factorio look, and are read aloud oddly by screen readers. The user reviews each one like any other design choice. |
| D28 | 2026-12-16 | Stage 8.8 answers. **Q8.15:** Belt Lanes **stack**: one connects a location, and each extra lane adds its belt's speed (no required count). The carry rate stays the `beltSpeed` of the lane's `beltOf` belt (1.875 / 3.75 / 5.625 items/s). **Lane clearing is dropped and OQ4 closed**; `src/data/bus.js` deleted (D25 proposal accepted). **Where:** any location with a bankable resource: ore patches with `canBus` (so not Wood or Water) and furnace sites; assemblers join in Phase 10; Power sites and Labs never. Save v3 returns every lane belt to the idle pool and delivers items mid-trip. | User | Belts carry at a rate, so more belts = faster is a real choice; one attachment model for pipes, poles and belts. |
| D29 | 2026-12-16 | **Sprite mapping report.** If no image exists for something (or the user's mapping isn't confirmed to work), Claude tells the user what image needs mapping, where, the naming convention used, and where to change the naming (protocol step 4). | User | The user wires sprites by hand (D10), so they need the exact key, file and place, not a guess. |
| D30 | 2026-12-16 | Stage 8.9 answers (Q8.16). **What:** an expansion finds a **new row of 3 sites**, blocked by trees (treesForSite). **Trigger:** player-led, on a separate **Expansion** screen that appears with the **Radar** research; Radar research appears when **all sites are active** and costs 50 Electronic Circuits. Radar is a craftable item (Factorio recipe) in a new **Military** craft tab. Finding row n+2 costs **5 × 2ⁿ Radars** (5, 10, 20...). **Later (Phase 11; D40: rows 3+, site 7 onward):** each new row is guarded by biter nests of rising strength; the player clears them with equipment from the military inventory (spent win or lose); a loss returns to the base at **quarter speed for 30 s**; a map view (dwarf-fortress meets Factorio, may be scaled down). **Requirements:** *per site distance*: a location in row r needs r Pipe, Pole **and Belt** Lanes; patches are row 1; nothing already connected breaks. **Lane caps:** research doubles every lane type's cap when any lane type is maxed out: `lanes1` 100 Brick (4→8), `lanes2` 500 Brick (8→16), `lanes3` 100 Concrete (earmarked: Concrete doesn't exist yet), further rows with Refined Concrete (cost undecided). | User | A player-paced, visible growth loop that later hooks into combat; distance makes far sites cost more without breaking the home row. |
| D31 | 2026-12-16 | Stage 8.10 answers (Q8.17). **Split:** Factorio's: day 50%, dusk 20%, night 10%, dawn 20% of the 10-minute day. **Darkness:** near black (95%) outside the 30px light, with S-curve (smoothstep) dusk and dawn. **No mouse:** the light follows keyboard focus, or the last tap on touch. **Softer nights:** never more than 50% dark, a top-bar toggle remembered per browser. Numbers in `src/data/daylight.js` (D25 accepted). | User | Factorio's rhythm, readable nights for those who need them, and a light that is always where the player is acting. |
| D26 | 2026-12-15 | **Phase 8 restaged into 8.0–8.10** (see ROADMAP). (1) **Numbers:** Factorio's with the **pre-2.0.7 water ratio** (user's choice; current Factorio is 6 water → 60 steam): offshore pump 1200 water/s; boiler burns 1.8 MW, 60 water/s → 60 steam/s; steam engine 30 steam/s → up to 900 kW; **1 pump : 20 boilers : 40 engines**. Units: power kW, fuel MJ, fluids units/s; steam temperature dropped for now. (2) **Water tile:** live spare capacity /s (1200 × pumps − current draw), not clickable. (3) **Power section:** a top-bar ⚡ gauge (green/amber/red) next to Research; it or **P** opens a Power screen (generated, demand, satisfaction, boilers, engines, water); page stays 3 columns. (4) **Attachments:** belts, pipes and poles bolt onto patches and sites like inserters; the 8-lane bus is retired (with save migration); connections have required counts that grow with base expansion, which breaks connections until topped up. (5) **Night:** 24h = 10 min; at darkest only 30px around the mouse is visible, plus a "Softer nights" accessibility setting. (6) **Phases 9–11 unchanged**, they follow Phase 8. | User | One balance at the top of the tick makes "only burn what is needed" exact; one attachment model replaces three systems; the older water ratio keeps offshore pumps a real decision. |
| D32 | 2026-12-18 | Phase 9 gate answers. **Q9.1:** the pack is called **Red Science**. **Chain (user's `research.js`):** `redScience` (20 Copper Plate + 20 Brick) unlocks crafting Red Science; `labs` (was `redPack`; 1 Red Science, **visible from the start**) is paid **instantly** from the inventory (the one bootstrap exception) and unlocks crafting the **Lab and the Lab site purpose**. **Q9.2:** Factorio units: a pack research needs N units, each costing packs and T seconds; each lab on a site works its own unit; old resource-cost researches stay instant. **One active pack research at a time,** chosen with a Start button on the Research screen (switching keeps progress); labs idle with none active. **Tree:** pack researches list `requires: [ids]` and appear once all are researched; roots (Automation, Logistics, Military...) appear once `labs` is researched. The user writes the pack researches from a template Claude provides. **Q9.3:** labs draw **60 kW** and follow the existing low-power rule. **Q9.4:** Factorio's recipes: Red Science = 1 Copper Plate + 1 Gear, 5 s, hand-craftable even after assemblers; Lab = 10 Electronic Circuit + 10 Gear + 4 Transport Belt, 2 s. **Q9.5:** packs go in by **hand (+) and inserters** (20% inserter fill, D21); no fuel, no output bank, no belts. **Removing a lab mid-unit** loses that unit (as D18 Q6.3); loaded packs are refunded; the research keeps finished units. **Q9.6:** answered by the chain above. **Q9.7:** covered by D30 (Radar finds new rows). | User | Factorio's own science loop: one research target, labs as parallel workers, packs as the currency, so later tiers are just data. |
| D33 | 2026-12-18 | Stage 9.3 answers (amend D32). **Shared cycle:** a Lab site works one unit at a time; each Lab adds speed (`machines × researchSpeed × power satisfaction` work per tick), the furnace model. **Switching** the active research: a unit already started finishes for the research it started (nothing lost). **Roots appear once a Lab site is placed** (a site set to Lab), not when `labs` is researched; others follow `requires`. Automation added by D25 (10 units × 1 Red Science, 10 s, no effects until Phase 10); the user writes the other roots (Optics etc.) themselves. | User | One progress model for every site; switching is never punished; the tree opens when the player can actually use it. |
| D34 | 2026-12-19 | **No catch-up, no offline progress** (supersedes D3's "offline progress comes later" and D14's background-tab catch-up). The player must be present in the game, because enemies will attack. The game **pauses while its tab is hidden** and the clock restarts when it returns; only ordinary hiccups up to `MAX_FRAME_GAP_MS` (1 s) are made up. Offline progress is removed from the plan (Phase 11). | User | An absent player can't defend the base, so time away must not pass. One rule (present = running) is easy to understand and can't be exploited. |
| D35 | 2026-12-19 | **Phase 9 closed; research results next.** The user wrote the first lab researches (steel, military1, logistics1, optics, walls, greenScience, turrets; effects empty with Factorio comments until their items exist). Steel Processing unlocks Steel; Automation unlocks Long Inserter. **Steel Chests** (`storage3`): once an ore is at its cap (Steel Processing requirement removed in the follow-up); 128 Steel; Ores 5,000, Ingredients 10,000. **Next: assemblers (Phase 10)**, then light, defences and military (order to be set). | User | Build what research unlocks, starting with the machine everything else is automated by. |
| D36 | 2026-12-19 | **Phase 10 gate answers.** **Q10.1:** Assembler sites work like Furnace sites: an "Assembler" purpose in the site menu once Assembling Machine 1 is unlocked; up to 10 machines; one recipe per site, changed only when its buffers are empty; electric (Pole Lanes and power, like Labs); fed by inserters. **Q10.2:** Automation (`automation1`, 10 × 1 Red Science) unlocks Assembling Machine 1 (Factorio; values confirmed in D33). **Q10.3:** an assembler can make every **hand-craftable** (`isCraftable`) unlocked item, **except recipes with a fluid ingredient**: Assembling Machine 1 takes no fluids, Assembling Machine 2 will (Factorio). **Q10.4:** output goes to the **site's bank** (hand Bank and Belt Lanes, D28). **Q10.5:** inputs load **like a Lab's packs**: one slot per ingredient, "Add" buttons, inserters fill the slots one after another from the inventory. **Q10.6 (replaces the 10-per-machine answer to Q10.5):** each ingredient slot holds **machines on the site × that ingredient's amount in one craft**, so every recipe can run (e.g. 100 Pipes for a Pipe Lane on one machine). | User | One site model for every machine; Factorio's rules for what an assembler can make; slots sized by the recipe, never too small to craft. |
| D37 | 2026-12-19 | **Q10.7, inserter fill on assembler slots.** D21 has inserters top up to 20% of a limit, but an assembler slot is one craft per machine (Q10.6), so 20% would be less than one craft and small sites would stall (1 machine on Gear: 20% of 2 = 0.4). **Answer:** each slot fills to **20% of its limit, but never less than one craft** (e.g. Gear, Iron Plate slot: 2 for 1-5 machines, 4 for 10). Hand-loading still fills to the limit. | User | Keeps D21's "leave most of the stock to the player" on big sites without ever stalling a small one. |
| D38 | 2026-12-19 | **Pausing the game** (user's request). A **Pause / Resume** button in the top bar, and **Space** toggles it from anywhere (it is no longer a "press the focused button" key; Enter still presses buttons). **Plan while paused:** only the simulation stops (no ticks: mining, smelting, crafting, research, inserters, belts, power, day/night); instant actions still work. An amber "Paused" banner shows while paused. **Not saved:** a reload always starts running (like D34). It shares the unsaved `debug.paused` flag with the debug panel. | User | A frozen world you can still plan in; the pause can never be forgotten in a save. |
| D39 | 2026-12-20 | **Beginner's guide** (user's request; early game overwhelming). **Shape:** a "Next step" card under the top bar, with one instruction and, when the step leads to a research, that research's real card (buyable there). **Highlight:** a new game darkens everything except Site 1's Clear trees button, once, with a dismissable message ("Got it" or Esc); after that, the thing to click has an amber outline. **Hiding:** a "Hide guide" link hides it until a new game. It ends when Gears (`craft1`) is researched. | User | The early chain was spread over three panels and a closed screen. One visible goal at a time gives direction without taking control away. |
| D40 | 2026-12-22 | **Phase 11 restaged** (11.0–11.9, see ROADMAP): pollution, evolution, attacks, repairs, military, nests. **Nests guard site 7 onward** (rows 3+), not sites 4–6 (amends D30). **Absorption:** a half-point forest curve: `absorbed/s = CAP × H ÷ (H + Wood harvested)`, `CAP = ROW_ABSORB × rows`, `H = ROW_HALF × rows`; it never reaches 0, and each new row adds forest; the trees absorb from the pool. **Attacks spend the pool:** at a threshold (set at 11.4) the pool buys small biters at 4 each; not before the tutorial (`craft1`); at least 60 s apart. **Evolution:** squashed like Factorio (each increase × (1 − evolution)); time 0.000004/s, pollution 0.0000009 per unit, nest 0.002. **Hardcore Metal Work:** pre-lab, 20 Iron Plate, appears when **site 3 is cleared**; unlocks Firearm Magazine, Iron Stick, Light Armour, Pistol, Repair Pack. Attacks may come before it (accepted). **Debug:** all pollution stats and evolution at the click of a button. Small biter stats recorded for 11.4. | User | Pollution becomes the link between building and danger; a forest that never dies keeps wood harvesting possible forever; the pool and evolution are visible from the first stage so they can be tuned. |
| D41 | 2026-12-22 | **Stage 11.1 answers.** A **Pollution** button in the top bar, always shown, with the rate; it or **O** opens a Pollution screen (made, absorbed, pool, total, each polluter). **Like Factorio:** only working machines pollute; electric machines × power speed; boilers × load. **Unit:** per minute. **Data (D25, all accepted):** `pollution` per minute on Stone Furnace 2, Steel Furnace 4, Electric Furnace 1, Burner Drill 12, Electric Drill 10, Boiler 30, Assembling Machine 1 4 (Steam Engine, Lab, Offshore Pump: none). | User | Factorio's numbers and rules, so the wiki's ratios hold; one always-visible number links building to danger. |
| D42 | 2026-12-22 | **Stage 11.2 answers.** `ROW_ABSORB` = **15 /min** per row (Factorio-like: 246 row-1 trees × 0.06/min); `ROW_HALF` = **500 Wood** per row. In the new data file `src/data/pollution.js` (D25 accepted). Per minute, to match D41 (the plan said per second). | User | A Factorio-sized forest: an early base of a drill and a few furnaces is soaked up, more fills the pool; Wood use matters, but slowly. |
| D43 | 2026-12-22 | **Stage 11.3: evolution** (no gate questions; Factorio's rules, D40). New data file `src/data/enemies.js` (D25, three proposals accepted): `EVOLUTION_PER_SECOND` 0.000004, `EVOLUTION_PER_POLLUTION` 0.0000009 (per unit **made**, absorbed or not, as in Factorio), `EVOLUTION_PER_NEST` 0.002 (used from 11.9). Each increase × (1 − evolution). Shown with 4 decimals and each source's share of the unsquashed total. | User | Factorio's numbers keep the wiki's expectations true (an idle hour ≈ 0.014); the shares show the player why the enemy is evolving. |
| D44 | 2026-12-22 | **Stage 11.4 answers** (amends D40's "the attack spends the pool"). **Wave size:** at most (sites **cleared**)² small biters, capped at **50** (1 → 1, 3 → 9, 8+ → 50). **Trigger:** only when the pool can buy a **full** wave (4 pollution per biter), so the threshold grows with the base (3 cleared → 36). **Pool:** the wave takes 4 per biter; the rest stays. Still never before Gears and at least 60 s apart. **Target:** a polluting site or patch, random, weighted by its pollution per minute. **No warning.** Data (D25, three proposals accepted, `src/data/enemies.js`): `ENEMY_DEFS['Small Biter']` (Factorio stats), `ATTACK_COOLDOWN_SECONDS` 60, `MAX_WAVE_BITERS` 50 with `maxWaveSize`. | User | Waves grow with the base rather than with neglect: a new player meets 1-biter waves, a big base 50. |
| D45 | 2026-12-23 | **Forest 4× stronger** (amends D42): after playtesting 11.4, the user found attacks far too frequent. `ROW_ABSORB` **15 → 60 /min** per row (D25 accepted); `ROW_HALF` stays 500 Wood. An early row now absorbs up to 5 Burner Drills or 30 Stone Furnaces before the pool fills. | User | Attacks should be an occasional pressure, not a constant one; the forest is the dial the user chose. |
| D46 | 2026-12-23 | **Stage 11.5: Hardcore Metal Work.** Factorio's recipes confirmed: Firearm Magazine (4 Iron Plate, 1 s), Iron Stick (1 Iron Plate → 2, 0.5 s), Light Armour (40 Iron Plate, 3 s), Pistol (5 Copper + 5 Iron Plate, 5 s), Repair Pack (2 Electronic Circuit + 2 Gear, 0.5 s; craftable only once Green Chips is done too). **Groups (user's):** Pistol `m1` (with Radar), Firearm Magazine `m2`, Light Armour `m4`, Repair Pack `p1` (alone, first row of Production), Iron Stick `i5` (with Gear). Research `metalwork1`: 20 Iron Plate, visible at `siteCleared: 3` (a new condition type). D25: seven proposals accepted (Pistol changed to m1, Light Armour to m4, Repair Pack to p1). | User | Factorio's recipes, laid out in Factorio-style craft rows; arms come as the first row is finished. |
| D47 | 2026-12-27 | **Stage 11.5+: Settings, bulk add, player kit, Shoot Trees** (user's proposals before 11.6; pop-up answers). **Settings** top-bar button, dark at night; Softer nights moves into it; after `bulkManualAdd1` it adds a bulk-amount dropdown (5 only for now; later 10, 100, MAX) and a show/hide bulk buttons switch; remembered per browser. **Bulk buttons** sit outside the existing ones (`[−5] [−] n [+] [+5]`, slot rows `[+] [+5]`) on every site/patch stepper, every slot +, and the ammo slot; a bulk press does what it can (1..N), and if it can do none it behaves exactly like the single button. **`bulkManualAdd1`:** pre-lab, 20 Inserter, visible at 1 Firearm Magazine, after `metalwork1`. **Pistol and Light Armour:** at most 1 each in total (idle or equipped). **Weapons, Tools & Repairs** is the player's box: armour, weapon and ammo slots (one type each; ammo 50 magazines); post-lab **Bandolier** later gives 3 weapon and 6 ammo slots. **Player health** 250, saved, shown only below full. Firearm Magazine `magazineSize` 10; Pistol `fireRate` 4/s. **Shoot Trees** (row 2 onward, above Clear trees): needs a pistol and ammo; 2 trees and 2 Wood per shot (1 if one tree is left), Wood over the cap is lost, counts as harvested, no Axe wear, cooldown 1 ÷ fireRate; an orange bar shows the rounds left. Claude's default: the site being chopped can't be shot. | User | The player gets a body (kit and health) before damage arrives; bulk buttons cut clicking without hidden modes. |
| D48 | 2026-12-28 | **Stage 11.6: swarms, health and destruction** (user's design + pop-ups). **A wave is a swarm** that stays until killed: it attacks one targetable entity at a time (random pick) at 7 × 1.71/s per biter (Factorio), until it reaches 0 HP. **Targetable:** furnaces, drills, inserters, assemblers, labs, boilers, steam engines, offshore pumps; never Pole, Pipe or Belt Lanes. **Above 0 HP** an entity works at full speed and loses nothing; its health is tracked; a Repair Pack fixes it (11.7). Removing by hand takes **healthy ones first**. **At 0 HP it is destroyed:** like a hand removal (D18) but the fuel/input over the new limit is **lost**, as is its work in progress; an inserter loses its held item (and its fuel if it was the last of its type there). Output banks are never touched. **Ghost badge:** a blue/purple badge on the site lists what was destroyed for **10 real-world minutes** (forever once bots exist); placing those items back counts it down; it vanishes when all are back; hover lists them. **When a site is wiped:** the swarm stays 60 s, then moves on: polluters first (weighted), else any site/patch with something targetable; if the whole base is empty, it leaves. **Each wave is its own swarm** (separate targets and icons). The targeted site flashes red; a swarm icon sits on it. **Swarm panel** under the top bar (does not block play), with a red **Attack** top-bar button, lit at night, to show/hide it while any swarm lives: each swarm's enemies (number, type) and total health (sum of its biters). **Fight Back:** shoot a swarm like Shoot Trees (same weapon, ammo and cooldown); one biter at a time; biters regenerate (Factorio 0.6/s). **The player is never hurt** by base attacks (only raids, 11.9). **Waves still start at Gears** (re-checked; the user keeps it). | User | Attacks become a standing nuisance that pushes the player to defend and automate, without ever taking banked output. |
| D49 | 2026-12-28 | **Stage 11.7: repairs** (user's answers in pop-ups). **Repair Packs never heal the player.** Fish will (farmed by hand on water patches), shown once the player first loses health (later). **Manual for now:** a Repair button on each damage note; bots will automate repairs after their research and a logistic network (later, comments only). **50 health per click** to the **most damaged** unit of that type there, from a **600-health pack** (Factorio 300 durability × 2). A part-used pack is kept, like the ammo's rounds, and whatever the unit didn't need stays on it. D25: `repairHealth: 600`, `repairPerClick: 50` on the Repair Pack. | User | Repairs undo swarm damage at a material cost (circuits and gears), and stay a hands-on job until bots take it over. |
| D50 | 2026-12-28 | **Stage 11.8 folded into 11.9** (user's answers in pop-ups). The player's gun against attack waves needs nothing more: **Fight Back** (11.6d) covers base defence, and the watched autobattle becomes the **raid fight in 11.9**. **Light Armour's effect is deferred to 11.9** (it does nothing until raids can hurt the player, D48). Factorio's stats for the 11.9 proposal: physical 3 flat / 20 %, acid 0/20 %, explosion 2/20 %, fire 0/10 % (a small biter's 7 → 3.2). No code. | User | No feature is built before it has something to act on; each mechanic arrives with the stage that uses it. |
| D51 | 2026-12-28 | **Stage 11.9: nests and raids** (user's answers in three rounds of pop-ups; closes Q11.1–Q11.5). **Map (Q11.4):** no map yet; nests sit **on the new sites** of rows 3+ (the tile shows the nests and a Raid button); winning makes it a normal tree-blocked site. **Items (Q11.2):** the equipped Pistol, Firearm Magazines and Light Armour only; more weapons later by proposal. **Drops (Q11.5):** none; nests never return. **Strength (Q11.3):** **one more nest per site each row** (row 3: 1, row 4: 2...), Factorio nest stats, evolution speeding spawning. **The fight:** a **watched autobattle** in a **panel** (the base keeps running and can still be attacked). The gun fires on its own at its fire rate: **biters first, weakest to strongest, then nests**. Each nest starts with **7 biters** and spawns more on **Factorio's timer** (6 s at evolution 0 to 2.5 s at 1), up to 7 alive: a race the player wins by out-shooting it with enough ammo. Biters bite the player (7 × 1.71/s each, less Light Armour). **No retreat.** **At 0 health the player dies:** loses the **kit slots** (equipped weapon, armour and all loaded magazines; the main inventory is safe), returns home to **quarter speed for 30 s** (D30), and **respawns at full health**. **Health regenerates** as in Factorio (9/s a short time after the last hit). Destroying a nest adds 0.002 evolution (D40). Wiki-checked: nest 350 health, 1.2/s regeneration, physical 2/15 %; player 250 health, 9/s. **Not confirmed on the wiki:** the 7-biter cap (the user's number) and the regeneration delay (to be proposed). | User | The far rows become a real fight that the factory's output (ammo) and pollution level (evolution) decide, with a cost for losing that hurts but never wipes the base. |
| D52 | 2026-12-30 | **Attack overhaul, combat lesson, ghost badges per type** (user's request and answers in pop-ups). **Why 9 biters came early:** absorption worked as coded, but wave size was sites cleared squared (site 3 is needed for Hardcore Metal Work, so 9 every game), and clearing sites thins the forest to about 30/min while a few burner drills make 45-50/min. **Trigger:** pollution must reach the nests. The pool has to pass `ATTACK_REACH_POLLUTION` (300, D25 proposal 1 accepted), and only the pollution above it buys biters; a wave spends only its 4 per biter. **Wave size:** from evolution only: `waveSize(evolution)` = min(50, 1 + floor(evolution × `WAVE_BITERS_PER_EVOLUTION` (100))), replacing `maxWaveSize` (D25 proposal 2 accepted). **Start:** attacks begin once the player owns a weapon (the first Pistol), not after Gears. A saved flag `pollution.armed` means losing the Pistol on death doesn't stop them. **Combat lesson:** the Beginner's Guide comes back for the first attack (card heading "Under attack"), showing even if the guide was hidden: equip the Pistol, craft and load magazines, open the swarm panel, Fight back. It ends for good when that swarm is gone (`guide.combatDone`, also set by its own Hide). **Ghost badges:** one badge per type lost, each with its own count and hover box. The forest's thinning by harvested Wood was not changed (not chosen). |
| D53 | 2026-12-31 | **Bulk +10, Gun Turrets, Stone Walls, swarm approach, Small Spitters** (user's request and answers in two rounds of pop-ups; plan approved). **Bulk +10:** pre-lab research `bulkManualAdd2` (20 Long Inserters), visible once Automation is researched, listed after Red Science; Settings offers 5 or 10. **Defences:** a section on every active site and patch once Turrets or Stone Walls is researched. Gun Turrets (capped like machines) and Stone Walls (capped like intermediates) come from idle pools, and destroyed ones leave ghosts. **Walls:** one count per place, with layers worked out from it, filled from the inside out (100, 110, 120…). A partial outer layer delays by remainder ÷ size × 0.5 s. A complete layer needs enemy range over 12 (+1 per further layer). The outermost complete layer is attacked; one wall lost there is a gap, and the swarm remembers the layers it has broken. **Turret ammo:** one magazine slot per place, shared; inserters load it first among their targets, to 20%. **Attacks in four phases:** approaching (a fixed time, about 10 s, with a "Swarm approaching" badge and no alert) → closing (turrets fire at the weakest first; partial-wall delay) → walls → inside (the alert fires; turrets are attacked first, then the rest). Waves still pick polluting places. **Spitters:** Factorio's evolution mix (none below about 0.25). |
| D54 | 2027-01-02 | **UK spelling everywhere** (user's rule). Documentation, UI text, comments, variable and constant names, item and research names use UK spelling ("Light Armour", `player.armour`, `heavyArmour`). **All future input is converted** before it goes in, including Factorio names copied from the wiki (armour, colour, defence, behaviour, centre, metre, grey). Names fixed by the language or a library (CSS `color`, `text-align: center`) stay. Sprite file names are the user's (D10) and are not renamed by Claude. Renaming an existing item is still a D25 proposal, with a save migration (v6: Light Armor → Light Armour). | User | One spelling keeps the game consistent for players and keeps search working for developers. |
| D55 | 2027-01-02 | **Inserter bands** (user's design; replaces D19's "no cap per location"). Band 1: Burner Inserter, Inserter, Fast Inserter, Stack Inserter (Factorio 1.1's name, kept). Band 2: Long Inserter. Band 3: Filter Inserter, Stack Filter Inserter. Each place's cap per band starts at 0 and rises by **2 for every unit inserters feed** (furnaces, assemblers, labs, boilers, burner drills, Gun Turrets; not electric drills, steam engines or pumps). Saves over the cap keep their inserters; they only block adding more. | User | Caps insertion per machine, so unlocking a new band (long-handed, then filter) is how a player raises the rate. It also gives the Filter Inserter a purpose. |
| D56 | 2027-01-02 | **Shoot Trees revamp** (user's design, pop-ups). The gun comes from the kit; a cycle button equips the next owned gun and auto-swaps the ammo slot: whole magazines go back, the new gun's ammo is loaded up to the same number, and a part-fired magazine is kept aside per ammo type. Trees a shot: Pistol 2, Submachine Gun 2, Shotgun 12, each at its own cooldown (shooting speed research applies). Better ammo clears more trees in proportion to its base damage against the gun's standard ammo, rounded down; research damage bonuses don't count. Wood as before. Later (roadmap): the flamethrower (one shot, the forest burns slowly, no Wood). | User | The Shotgun becomes the tree-clearing tool (6× less ammo a tree, best per click) without making the other guns useless. |
| D57 | 2027-01-02 | **Raid rework and worms** (user's answers to the raid review, OQ6, and OQ5). Nests spawn from Factorio's spawn table by evolution. Each guarded site is rolled once when its row is revealed (rows in older saves on load): each nest Biter or Spitter 50/50, one worm per nest, the biggest size its row and the evolution at reveal allow (small from row 3; medium row 5 and 0.3; big row 8 and 0.5; behemoth row 11 and 0.9); worms never upgrade. Three target groups (biters, worms, nests), priority set by the player, default biters → worms → nests, weakest first within a group. Worms attack from the first tick and must die to win; they add no evolution. Retreat: kit and health kept, rounds spent, the raid's progress lost, the 30 s recovery slowdown. OQ5: no puddles or slow yet (they may suit player vehicles later); area of effect not in raids, later for base attacks. | User | Raids keep up with evolution and become a planned fight with an escape, instead of a foregone result that can cost the whole kit. |
| D58 | 2027-01-02 | **Guard roll details (amends D57, step 3 pop-ups).** Worms attack at **0.65/s** (the wiki; Factorio's 4-tick stream cooldown doesn't translate) and use **1.1 health** (200 / 400 / 750 / 750, not the wiki's 2.x). **Nests:** all Biter Nests until spitters appear in `SPAWN_WEIGHTS` (past evolution 0.25, read from the table), then 50/50. **Worms:** none on sites 7 and 8 (the first two infested sites); from site 9 each nest has a worm **0.25 + evolution** of the time (at most one; the 0.25 is Factorio 1.1's small-worm placement cap), sized by row and evolution as in D57. The Biter Nest's explosion resistance corrected to 5/15% (1.1). | User | The first raids stay learnable (plain Biter Nests, no worms), and the guard grows with evolution as Factorio's bases do. |
| D13 | 2026-12-13 | Q2.1 answered: definitions move to `src/data/`, values unchanged. Autosave every 30 s and on tab close, with a "Wipe save" debug button. | User | Data-driven design; protects progress. |

---

## 6. Open questions *(not tied to a phase)*

**Data review, 2026-12-15 (D26).** ✅ **All resolved in stage 8.2** (F21 in 8.1). These were the user's uncommitted `items.js` and `research.js` edits. They are fixed only through D25 proposals in stage 8.2:
- ✅ **F15 (crash).** The `boiler` research unlocks Pipe, Boiler, Steam Engine and Offshore Pump, but `ingredientsSlice` has no entries for them. `unlock` runs `state[itemName].unlocked = true`, which throws. **Don't research Boilers until stage 8.2 adds them.**
- ✅ **F16.** `takesFluid` is ambiguous (the pump *produces* fluid). Replace it with `fluidIn` / `fluidOut` maps.
- ✅ **F17.** The input shapes differ: Boiler `input: "Water"` versus Steam Engine `input: {…}`. Use one schema.
- ✅ **F18.** Boiler `consumption: 200` doesn't match D26 (1.8 MW of fuel, 60 water/s).
- ✅ **F19.** Steam Engine `output.power: 0.9` is in MW, while every other `energy` value is in kW. Use 900.
- ✅ **F20.** Steam has no definition.
- ✅ **F21.** The new groups `l4` (Pipe) and `p2` (Boiler, Steam Engine) aren't in the Inventory tabs (code, stage 8.1).
- ✅ **F22.** Offshore Pump has no `isMachine`, which it needs so it can be placed from the idle pool onto the Water patch.

- **OQ1** Should `main` be tagged `v1-live-baseline` before any merges? (Waiting for the user's approval.)
- **OQ2** Data errors found (reported per D9, not fixed by Claude):
  - ~~In `ingredientsSlice.js`, "Express Transport Belt" costs `"Advanced Transport Belt"`~~. **Fixed by the user on 2026-12-13** (it now costs Fast Transport Belt; not yet committed).
  - In `ingredientsSlice.js`, "Plastic" costs `"Petroleum"`. Factorio calls it Petroleum Gas, and there is no Petroleum item in the data yet. **Still open.**
- ~~**OQ4** Belt bus lanes 3–8: what unlocks them?~~ **Closed 2026-12-16 (D28):** the bus and lane clearing are retired in 8.8.
- ~~**OQ3** Should the docs be committed?~~ **Resolved:** the user committed them to `power` (`c98028b`).
- **OQ5: closed 2027-01-02 (D57):** no puddles or slow yet (they may suit player vehicles later; comments in `enemies.js` and `raid.js`); area of effect not in raids, later for base attacks. Original note: **(ask when we look at raids again; the user's request, 2027-01-01)** Spitter acid puddles and area of effect. The user is happy to leave them out of attack waves, but wants them in raids. The stats are in comments on each spitter in `enemies.js` (area of effect; puddle lifetime and damage a second; Medium, Big and Behemoth also note the on-contact slow). Questions to ask then:
  - does the puddle hurt the player in a raid, and how long does the player stand in it?
  - does the slow matter with no movement in the game?
  - does the area of effect hit several targets?
  - Also: the wiki lists the Small Spitter's on-contact slow (speed ×60% for 2 s), which the user's Small Spitter comment doesn't have yet.
- **OQ6: closed 2027-01-02 (D57, D58; built in ROADMAP 11.11 steps 3–4).** From the raid review:
  - raid nests spawn from the **same spawn table** as attacks (Spitter Nests on some sites);
  - plan a **retreat button** (at a cost still to set) and a **targeting choice** before raiding (biters first, or nests first). Not chosen: a forecast, bringing turrets;
  - **worms** appear **by row and evolution**: the row sets the sizes, as in Factorio's map generation, and each size also needs its evolution (0.3 / 0.5 / 0.9), as in Factorio's expansion;
  - **worms must die to win**. They fire from the first tick; killing one adds no evolution.
  - Still to ask: how many worms per site; where worms come in the target order; the retreat cost; which sites get Spitter Nests. Verify the medium, big and behemoth worm 1.1 stats (only a summary so far) and the worm damage per hit before the D25 proposals.

---

## 7. Session log *(newest first)*

### 2027-01-02: D57 step 4, the raid engine, priority and retreat
**Intent.** The user committed step 3. Step 4 rebuilds the raid from the site's guard:
- typed units, nests and worms, each regenerating at its own rate;
- each nest spawns from its own table (starting full, up to 7 per living nest);
- the gun fires at the first living group in the player's priority (default biters → worms → nests), weakest first, with shells spreading within that group;
- every unit and worm hurts the player from the first tick, through armour; all three groups must die to win;
- a Retreat button (kit, health and spent rounds kept; the nests and worms recover; the 30 s slowdown);
- save version 8 converts a raid under way to the new shape.

Files: `raid/raid.js`, `raid/raidSlice.js`, `Components/RaidPanel.jsx`, `Components/Site.jsx` (nest tile priority), `persistence.js`, tests, docs.

> **Why this is good practice:** the raid reads everything from data (each nest's spawn table, each unit's and worm's stats), so a new enemy is a data entry, not new raid code. The priority is a list the gun walks in order, which makes "what does it shoot next?" one small, testable function instead of nested ifs.

**D25 proposals (both accepted):** `RAID_PRIORITY = ['units', 'worms', 'nests']` (`data/enemies.js`); `raidSlice` initialState `priority: [...RAID_PRIORITY]` (kept between raids).

**Outcome.**
- `raid.js` rebuilt: `startRaid` builds the fight from the guard (typed nests, 7 units per nest from its own table, the worms); `advanceRaid` heals each by its own rate, spawns with `rollNestUnit`, fires at `targetGroup(raid, priority)` weakest first (shells spread only within that group), and every unit and worm hurts the player; victory needs all three groups dead ("the nests and worms" in the alert when there were worms); worms add no evolution. New `retreatRaid`; exports `GROUP_DEFS`, `maxHealthIn`, `raidPriority`, `targetGroup`. `RAID_UNIT` removed.
- `waveMix.js`: `nestSpawnOdds`, `rollNestUnit` (one table's odds; `spawnOdds` now built from the same helper).
- `raidSlice`: `priority`, `raisePriority(group)`.
- Save version **8**: a raid under way converts (biters → Small Biter units; nests typed and worms added from the guard).
- UI: new `RaidPriority.jsx` ("Shoot first: 1. Biters 2. Worms [Up] 3. Nests [Up]") on the nest tile and in the raid panel; the panel lists the groups in the gun's order, with the unit mix ("2 small biters and 1 small spitter"), each worm's and nest's health, and a **Retreat** button. The recovering badge now mentions retreating.
- Tests: `raid.test.js` rewritten (18: the guard start, the order and its control, shell spread within a group, worms hurting through armour, spawning by nest type, worm victory, retreat, migration 8, the panel). `recovery.test.js` and `shootGuns.test.js` use the new raid shape; `guard.test.js` no longer checks the save version. Full suite **574/574**; lint clean. Static screenshot of the raid panel and a nest tile: fine after one fix (the order numbers didn't show and the Up buttons were large).
- Docs: ROADMAP 11.11 step 4 ✅ (the stale OQ5 Later line removed); ARCHITECTURE tick step 5d and the raid state; OQ5 and OQ6 closed.
- Sprites: 'Small Worm', 'Medium Worm', 'Big Worm', 'Behemoth Worm' now show in the raid panel (placeholders until mapped).

### 2027-01-02: D57 step 3, raid data and the row roll
**Intent.** The user committed step 2. Step 3: the Spitter Nest and the four worms as data; each guarded site rolled once when its row is found (nests Biter or Spitter 50/50, one worm per nest, the biggest size its row and the evolution allow); save version 7 rolls older saves' rows and converts an active raid to typed units. Files: `data/enemies.js` (by proposal), new `nests/guard.js`, `nests/nests.js`, `expansionThunks.findRow`, `persistence.js`, `waveMix.js`, the nest tile, tests.

Sources: Factorio 1.1.110 `enemies.lua`, `turrets.lua`, `spitter-projectiles.lua`; the wiki's Worms page (2.x).
- **Worms (1.1):** health 200 / 400 / 750 / 750; regeneration 0.6 / 0.9 / 1.2 / 1.2; damage 36 / 48 / 72 / 96 acid; range 25 / 30 / 38 / 48. Resistances: small none; medium physical 5/0, explosion 5/15, fire 2/50; big and behemoth physical 10/0, explosion 10/30, fire 3/70.
- **Pop-up answers:** attack speed **0.65/s** from the wiki (the user's data; the file's 4-tick stream cooldown doesn't translate). The wiki's 2.x health (500 / 1,500 / 3,000) and laser resistances differ; the user chose the **1.1 values**.
- **Spitter spawner (1.1):** the same as the biter spawner: 350 health, 1.2/s, 7 units, spawns every 360 → 150 ticks, physical 2/15, explosion 5/15, fire 3/60.
- **Data error found:** the Biter Nest has explosion 5/**0**; 1.1 has 5/**15**. Reported, offered as a proposal.

> **Why this is good practice:** rolling a site's guard once and saving it makes each row a fixed encounter the player can scout and plan for, like a rogue-like room. Rolling it again every time it is looked at would let a reload change the fight, and the tile and the raid could disagree.

**Pop-up rule changes (D58):** sites 7 and 8 have no worms; from site 9 each nest has a worm 0.25 + evolution of the time; nests are all Biter Nests until spitters appear in the spawn table (past 0.25, read from `SPAWN_WEIGHTS`), then 50/50.

**D25 proposals (all accepted, applied one at a time):**
1. Biter Nest explosion resistance 5/0 → 5/15 (the data error, 1.1).
2. Biter Nest `unit: 'Small Biter'` → `spawns: 'biterNest'`.
3. Spitter Nest (350 → 3,500 with evolution, 1.2/s, `spawns: 'spitterNest'`, 7 units, 6 → 2.5 s, physical 2/15, explosion 5/15, fire 3/60).
4–7. `WORM_DEFS`: Small, Medium, Big, Behemoth Worm (1.1 health, the wiki's 0.65/s, damage, range, resistances, `firstRow`, `evolution`; puddles and area as comments).
8. `WORMS_PER_NEST = 1` (at most). 9. `SPITTER_NEST_CHANCE = 0.5`. 10. `WORM_FIRST_SITE = 9`. 11. `WORM_CHANCE_BASE = 0.25`, `wormChance(evolution)`.

**Outcome.**
- New `nests/guard.js` (pure): `spittersAppear`, `wormSize`, `rollGuard`, `needsGuard`, `withGuards`, `defaultGuard`, `describeNests`, `describeWorms`.
- `nests/nests.js`: `nestAt` reads `site.guard` (adds `types`, `worms`); `rollGuards()` thunk; `nestHealth`/`spawnSeconds` take a nest type. `sitesSlice.setGuard`. `expansionThunks.findRow` rolls the new row.
- **Plan change:** the raid engine is untouched until step 4 (it still fights Small Biters: `RAID_UNIT`), so converting an active raid to typed units moves to step 4 as **save version 8**. Save version **7** only rolls older saves' guarded sites (`withGuards`, with the saved evolution).
- Nest tile: "2 Biter Nests and 1 Spitter Nest", "Guarded by 2 medium worms" (or "No worms").
- Tests: new `guard.test.js` (11). `nests.test.js`: two expectations updated (`nestAt`'s new fields; `.map(nestHealth)` now passes the index as a type, so it calls it directly). Full suite **568/568** (55 suites), lint clean. Static screenshot of sites 7 and 13: fine (the "no worms" wording changed afterwards; those suites re-run, 45/45).
- Sprites: 'Spitter Nest' is already mapped; the four worms have none (D29 report in the reply).

### 2027-01-02: Filter and Stack Filter Inserter icons (one-off D10 exception)
**Intent.** The user asked for icons matching the other inserters and, for this one request only, allowed Claude to find and add them. **D10 still stands** for everything else.

**Outcome.**
- Source: the Factorio wiki's `Filter_inserter.png` and `Stack_filter_inserter.png` (64×64, Wube's 1.1 artwork: purple and grey, the same style as the existing yellow, blue and green inserter icons).
- Resized to 32×32 (the existing inserter icons' size) with System.Drawing, high-quality bicubic, and saved as `src/Components/Images/filter_inserter.png` and `stack_filter_inserter.png`.
- `images.js`: imports `filterInserter`, `stackFilterInserter`; `images` entries "Filter Inserter" and "Stack Filter Inserter". Lint clean.
- Third-party art, like the other inserter icons: on the Phase 12 list of sprites the user replaces (D10).

> **Why this is good practice:** logging a one-off exception, and where the files came from, means nobody later mistakes it for a change to the rule, and the list of third-party art to replace stays complete.

### 2027-01-02: D55 step 2, inserter bands
**Intent.** The user committed step 1. Step 2: each place's inserter cap per band (D55), the band field on each inserter, and the two band-3 items. Sources: Factorio 1.1.110 `entities.lua`, `recipe.lua` and `technology.lua`. The Filter Inserter has the Fast Inserter's speed, 150 health, 8 kJ a move against 7, and is unlocked by Fast Inserter. The Stack Filter Inserter matches the Stack Inserter (160 health, 20 kJ, 1 kW drain). Both stack types come from the Stack Inserter research (150 × red + green, 30 s; prerequisites Fast Inserter, Logistics 2, Advanced Electronics).

> **Why this is good practice:** the cap is worked out from what is placed (2 × fed units per band), never stored. Adding or removing a furnace changes it at once, with nothing to keep in step and no save migration.

**D25 proposals (all accepted, applied one at a time):**
1. `INSERTERS_PER_UNIT_PER_BAND = 2` (`data/sites.js`).
2–6. `inserterBand`: 1 on the Burner Inserter, Inserter, Fast Inserter and Stack Inserter; 2 on the Long Inserter.
7. Filter Inserter (`items.js`): Electronic Circuit 4 + Fast Inserter 1, 0.5 s, maxCarry 1, machineSpeed 2.31, energy idle 0.5 / active **52** (the user's correction from the wiki; my estimate was 53), health 150, band 3.
8. Stack Filter Inserter: Electronic Circuit 5 + Stack Inserter 1, 0.5 s, maxCarry 2, machineSpeed 2.31, energy idle 1 / active 132, health 160, band 3.
9–10. Their `ingredientsSlice` entries (`count 0, unlocked: testMode, idleCount 0`).
11. `fasterInserter` also unlocks the Filter Inserter (the "later" comment removed).
- **Asked:** nothing unlocks the Stack or Stack Filter Inserter (Factorio's research needs green science). The user chose to **leave them locked**; noted on the ROADMAP (Later).

**Outcome.**
- `inserters/locations.js`: `fedUnits` (an active site's machines, a Power site's Boilers, a patch's Burner Drills, plus Gun Turrets) and `inserterCap`. `whereOf` moved here from `swarms.js` (swarms re-exports it), so inserters can name the place without an import loop.
- `insertersThunks.js`: `bandOf`, `INSERTER_BANDS`, `bandCount`. `addInserter` refuses at the cap: "Site #1 has room for 2 band-1 inserters (2 per fed unit)." Over-cap places keep theirs. A bulk add stops at the cap; `repeatAction` shows only the first click's alerts, as before.
- `Inserters.jsx`: rows grouped by band, each headed "Band 1 inserters: 6 / 6" (the bank-full colour once full; the tooltip says what counts). `Site.css`: `.inserter-band`.
- Tests: new `inserterBands.test.js` (10: bands, the cap per place kind, refusal, shared and independent bands, over-cap, bulk). `health.test.js` lists the two new inserters' health. `consumers.test.js` gave its furnace site a furnace: inserters on an empty site are now refused, which is D55 working as meant.
- Full suite **557/557** (54 suites); lint clean. Static screenshot of a 3-furnace site (band 1 at 6 / 6, band 2 at 2 / 6, band 3 at 0 / 6): fine; scratch profile deleted. No dev server started.
- Docs: ROADMAP 11.11 step 2 ✅ and the Stack Inserter research under Later; ARCHITECTURE inserters section (bands and the cap).

### 2027-01-02: D56 step 1, the Shoot Trees revamp
**Intent.** Plan approved (steps: 1 Shoot Trees, 2 inserter bands, 3 raid data and the row roll, 4 the raid engine). Step 1: trees a shot per gun, the ammo rule, and the kit's gun cycle with the ammo auto-swap (D56).

> **Why this is good practice:** the number of trees a shot clears moves from a constant in the code to a field on each gun. A new gun (the flamethrower later) then needs a data entry, not a new branch in `shootTrees`. The cycle is one kit action, so Shoot Trees, Fight Back and raids always agree on which gun is in hand.

**D25 proposals (accepted):** `treesPerShot` on Pistol 2, Submachine Gun 2, Shotgun 12; `STANDARD_AMMO` in `data/player.js` (bullet: Firearm Magazine, shotgunShell: Shotgun Shells).

**Outcome.**
- `sitesThunks`: `treesPerShot(weapon, ammo)` replaces `TREES_PER_SHOT` (floor(treesPerShot × ammo damage ÷ standard damage)).
- `playerThunks`: `ownedGuns`, `cycleWeapon(step)` with the ammo auto-swap. `playerSlice.spareRounds` (saved; default `{}`), `setSpareRounds`, `clearSpareRounds`; a raid death clears the spares with the kit.
- UI: the Shoot row has "< gun >" buttons once another gun is owned, and the title "Shoot trees with the Shotgun: 12 trees and 12 Wood a shot". The kit's Ammo section shows "Kept aside: Firearm Magazine: 9 rounds".
- Tests: new `shootGuns.test.js` (7); the player save test gains `spareRounds`. Full suite **547/547**; lint clean. Static preview screenshot of the Shoot row before and after cycling: fine.

### 2027-01-02: Mixed swarm test; UK spelling (D54); research bonuses; Fast Inserter; missing military items; raid review
**Intent.** The user committed the docs and asked for six things:
1. the mixed swarm test (ROADMAP 11.10's gap);
2. UK spelling everywhere ("armour" → "armour" in docs, names and constants), and all future input converted to UK spelling (D54);
3. wire in their Physical Projectile Damage 1 and Weapon Shooting Speed 1 research, with the improved stats shown in Weapons, Tools & Repairs below the tool condition row, only for improved things, hidden when none;
4. their commented Fast Inserter research (the Filter Inserter mechanic is still undecided);
5. the items their research names that don't exist yet;
6. a review of raids and whether the autobattle is fun, with worms guarding nests (Factorio's rules).

Pop-up answers:
- the box shows each improved item, base → now;
- shooting speed speeds every Pistol shot, Shoot Trees included;
- wire the Fast Inserter now;
- propose all four missing items (Heavy Armour, Submachine Gun, Shotgun, Shotgun Shells); ask how shotgun spread works first.

Found at the start:
- the user's 120 s cooldown commit broke one test, which still assumed 60 s (now reads `ATTACK_COOLDOWN_SECONDS`);
- the user's uncommitted `research.js` unlocks four items that don't exist, which would crash on research (like F15). Reported, not fixed (D9).

> **Why this is good practice:** a naming rule only holds if it is written down where every future change will see it (memory, CLAUDE.md, the decision log). One spelling everywhere also keeps search working: a grep for "armour" should find every line that deals with armour.

**D25 proposals (all accepted, one per pop-up):**
- armour: the `items.js` key "Light Armour", its `slot: 'armour'`, the `ingredientsSlice` key, the `metalwork1` unlock, `SLOTS.armour`;
- bonuses: `ammoCategory: 'bullet'` on the Firearm Magazine, Pistol and Gun Turret. `physicalProjectileDamage1` effects `ammoDamage { bullet, shotgunShell: 0.1 }` + `turretDamage { 'Gun Turret': 0.1 }`. `weaponShootingSpeed1` effects `shootingSpeed { bullet, shotgunShell: 0.1 }`. Their `researchSlice` entries;
- `fasterInserter` uncommented (unlocks the Fast Inserter only) and its entry;
- items: Heavy Armour, Submachine Gun, Shotgun (fire rate 1, the 1.1-era value), Shotgun Shells (12 pellets × 5, the 1.1-era damage), each with its slice entry; the `heavyArmour` research entry.

Pop-up rules: a shell's pellets spread over the enemies, weakest first, wrapping round; a gun fires only its own ammo category; at most 1 of each new gun and armour.

**Outcome.**
- Mixed swarm test (`approach.test.js`): 10 Small Biters and 2 Small Spitters against one complete layer. The spitters close in by tick 9 and hit the furnace over the wall; the biters reach the wall at tick 30, are held there, and the spitters keep firing. ROADMAP 11.10's gap is closed.
- UK spelling (D54): all code, tests and docs. Save version **6**: migration 6 renames "Light Armor" throughout a save and moves `player.armor` to `player.armour`. The sprite files `light_armor.png` and `armor-making.png` keep their names (D10); the import is now `lightArmour`. The rule is in CLAUDE.md, the decision log and memory.
- `combat/bonuses.js` (new): the bonuses are worked out from finished research (nothing saved). `shotDamage`, `turretShotDamage` (ammo × turret, Factorio's squared rule), `fireRate`, `shotCooldownTicks(state)`, `improvedStats`. Used by Fight Back, raids, Shoot Trees and turrets.
- The shot cooldown can now be a fraction and carries its leftover (`startShotCooldown`), so 4.4 shots a second is exact. With no bonus the Pistol is still 5 ticks.
- `ResearchBonuses` box in Weapons, Tools & Repairs, below the tool cards: one line per improved stat of an unlocked item, e.g. "Gun Turret damage (Firearm Magazine) 5 → 6.05 (+21%)". Hidden until something is improved.
- Guns: `firesAmmo`, `ammoFor`, `ammoNames` (`playerThunks`). Loading the wrong ammo is refused; equipping a gun that can't fire the loaded ammo is allowed with a warning, so a part-fired magazine never traps the player; `weaponBlocker` says why the gun won't fire. Gun Turrets and their inserters take bullets only. `pelletTargets` (`combat/damage.js`) spreads shells in Fight Back and raids.
- Military research now unlocks real items (the data test passes). The attack-cooldown test reads `ATTACK_COOLDOWN_SECONDS` (the user made it 120 s).
- Tests: new `bonuses.test.js` (6), `guns.test.js` (7), the migration-6 test and the mixed swarm test. Full suite **540/540**; lint clean.
- Raid review and worm research: reported to the user with questions (OQ6). Worm stats from Factorio 1.1's `turrets.lua`: small worm 200 health, 0.6/s, range 25. The medium, big and behemoth values are unverified, so they are not proposed yet.

### 2027-01-02: D53 in ARCHITECTURE and ROADMAP
**Intent.** The user committed D53 step 5 and asked for the two docs to catch up. Docs only; no code or data.

> **Why this is good practice:** ARCHITECTURE says how the code works *now*, and it is what a newcomer (or Claude after a context reset) reads first. A doc that still describes one-type swarms would send them the wrong way. Updating it straight after a feature lands, while the details are fresh, is cheaper than reconstructing them later from the code.

**Outcome.**
- ARCHITECTURE:
  - tick step 4 (inserters check turret ammo first);
  - step 5c rewritten (turrets fire first, then each swarm's approach, closing, walls and inside);
  - the pollution model (`armed`, `nextWave`, the wave mix and costs);
  - new sections for Enemies, Defences and Swarms;
  - save versions 3 to 5, and when a migration is needed.
- ROADMAP:
  - Phase 11 gains stage **11.10** (D53's five steps, ✅);
  - Later drops what D53 built and adds acid puddles in raids (OQ5), stronger turret ammo, and bots repairing defences.
- Checked against the code: the save version, migration keys, slice fields and exported functions.
- Found while checking: the tests don't yet put biters and spitters together in one swarm at the walls. This is noted in ROADMAP 11.10 as untested.

### 2027-01-01: Water patch power; D53 step 5, the wave mix and every enemy size
**Intent.**
- The user's follow-up: a water (or oil) patch with turrets shows inserters, and so also the power-pole row. Step 4 was committed.
- Step 5, with the user's steer: later there will be biters and spitters of every size, and a swarm is a "rainbow" of all types, depending on pollution and evolution. So a swarm now holds a mix, and each enemy moves and attacks by its own stats.
- Pop-up answers:
  - the mix is **random, rolled ahead** (so the Pollution screen can say what's coming);
  - each enemy costs its **own pollution to join** (Factorio);
  - **add all six bigger units now**.

> **Why this is good practice:** the user named a future need (many enemy types) before the code was written, so the swarm's shape was changed now, while only one place builds swarms. Changing a saved data shape later costs a save migration and a test rewrite every time. Doing it once, early, with a migration (save version 5), is the cheap moment.

**Sources.**
- Factorio 1.1.110 `enemies.lua` (raw data file): spawn tables, health, speed, pollution, regeneration (`healing_per_tick` × 60), resistances.
- The wiki's Enemies page: spitter range, on-contact acid damage, area of effect, acid puddle and slow.

**D25 proposals (one per pop-up).**
- Accepted: Medium Biter, Big Biter, Behemoth Biter.
- **Medium Spitter: changed by the user.** My proposal left out its area of effect, acid puddle and slow. The user gave the full wiki data, added as comments like their Small Spitter, and asked for the raid question (OQ5). This is the second time a spitter proposal was incomplete. **Lesson:** for spitters, propose the wiki's full infobox, including the puddle and the effect.
- Accepted: Big Spitter and Behemoth Spitter (full infobox, the puddle as comments), and `SPAWN_WEIGHTS`.
- Corrections I owe the user:
  - the spawn-table pop-up's example for evolution 0.3 left out medium biters (right: about 54% small biters, 17% medium biters, 29% small spitters);
  - the Behemoth Biter pop-up said a Gun Turret with Firearm Magazines "only just out-damages" it. Wrong: 5 damage against 12 flat resistance leaves about 0.1 per round, far below its 6/s regeneration, so those turrets can't kill one at all.

**Outcome.**
- Water and oil patches: `PowerConnection` also shows when `patchNeedsInserters` is true (turrets there). As before, it only appears once something electric is placed.
- `combat/damage.js`: `afterResistance` moved here and is re-exported from `raid.js`.
- `pollution/waveMix.js`: `weightAt`, `spawnOdds` (half from each nest table), `rollWave`, `waveCost`, `describeEnemies`.
- `pollutionSlice`: `nextWave { size, enemies }` and `setNextWave`. `checkAttack` rolls the next wave after the weapon check, re-rolls it when the size changes, spends its cost, records `lastAttack.enemies` and clears it.
- `swarmsSlice`:
  - `enemies: [{ type, hp, closeTicks }]`;
  - phases `approaching` / `engaged`;
  - `wallTarget` alongside `target`;
  - `addSwarm` takes `{ enemies: counts }`, or `{ enemy, biters }` for tests;
  - `hitBiter` removed.
- `swarms.js`:
  - on arrival, each enemy gets its own closing time, and `wallsAhead` is set from the layers standing;
  - each tick, enemies in range that the walls hold back hit a wall, and the rest hit the unit target;
  - turrets, Fight Back and regeneration work per enemy, with resistances;
  - `swarmStatus` gives the panel its status text.
- Persistence: save version 5; migration 5 converts older swarms.
- UI:
  - the badge shows each type's icon and count;
  - the panel row names each type;
  - the Pollution screen says e.g. "A wave of 24 small biters and 7 small spitters comes when the pool reaches 424", and "Last attack" names the mix.
- Tests: new `waveMix.test.js` (7); the swarm, fight-back, approach and attacks tests moved to the new shape. Full suite **525/525**; lint clean.
- Sprites (D29): `small_spitter.png` is in the Images folder but not mapped. The six bigger units use the placeholder.

### 2027-01-01: Patch inserters only when needed; D53 step 4, the approach and turret combat
**Intent.**
- The user's rule for patches: show the Inserters rows only when the patch has something to feed (burner drills, or Gun Turrets), so a water or oil patch shows them once turrets go on, and an electric-drill patch hides them. Step 3 was committed.
- Step 4 (plan): the four phases, turrets firing, walls breached, turrets attacked first, the "Swarm approaching" badge, and the alert when damage starts.

> **Why this is good practice:** the approach is a small *state machine*: each swarm is in exactly one phase, and each tick only that phase's rule runs. A bug then belongs to one phase and can be tested on its own, by starting a swarm in that phase. The alternative, a pile of if-statements about where a swarm might be, is where games grow unreachable or stuck states.

**D25 proposal (accepted):** `enemies.js` `APPROACH_SECONDS = 10`.

**Outcome.**
- Patches: `patchNeedsInserters(state, ore)` (`locations.js`) is true with burner drills, turrets, or inserters already placed (so they can always be taken off). `PatchInserters` (`Inserters.jsx`) has left the Drills section; it sits on the patch card before Defences.
- Swarms (`swarmsSlice`):
  - new fields `phase`, `approachTicks`, `closeTicks`, `wallsAhead`, `started`, and the reducer `startAttack`;
  - `addSwarm` with `approachTicks` starts approaching; without it the swarm is inside and started, as before (tests, old saves);
  - the panel opens on the first damage, not when a wave forms.
- `swarms.js`:
  - approaching counts down, then closing in takes (turret range 18 − enemy range) ÷ speed + the partial-layer delay. A Small Biter takes 30 ticks.
  - At the walls, `layersAhead` = min(layers not yet broken, complete layers standing). With range over `rangeNeeded` it goes inside; otherwise it hits a wall (a damaged one first, wall resistances apply). One wall lost breaks the layer: it leaves a ghost and sends the alert "The biters broke through a wall layer at X".
  - Inside, `pickUnit` picks turrets first.
  - `beginAttack` sends "Attack! N small biters attacked X" on the first damage (a wall or a unit).
  - Turrets fire first each tick (`fireTurrets`): turrets × 10 rounds a second, spread over ticks from the tick count, at the weakest enemy past the approach, spending the slot (`spendTurretRounds`). A swarm they wipe out sends "Your turrets killed the swarm at X".
  - Fight Back is refused while approaching.
  - A swarm that moves on closes in at the next place (no second approach).
- `attacks.js`: no alert when the wave forms. The guide's combat lesson, the Attack button, the panel and the red flash count only started swarms. The badge shows "Swarm approaching" (amber, `.swarm-badge.approaching`) until then. The panel rows say "Closing in", "At the walls" or "Inside".
- Design choice: a swarm stays one enemy type. Step 5's mixed waves will be a biter swarm plus a spitter swarm at the same place, which gives each its own speed and range with no change to the swarm shape.
- Tests: new `approach.test.js` (11), two patch-inserter tests in `turretAmmo.test.js`, three older tests updated to the new alert rule. Full suite **518/518**; lint clean. A static preview of the two badges was checked.

### 2027-01-01: Turrets above walls; D53 step 3, turret ammo and inserters
**Intent.**
- The user moved the Gun Turret row above the Stone Wall row in the Defences section (step 2 was committed).
- Step 3: each place gets one magazine slot shared by its turrets. It is loaded by hand, or by inserters, which check it first and fill it to 20%.
- Files: `Defences.jsx`, `RoundsBar.jsx`, `defencesSlice.js`, `defencesThunks.js`, `inserters/locations.js`, `insertersThunks.js`, `enemies.js` (D25), a new `turretAmmo.test.js`.

> **Why this is good practice:** inserters only ever talk to the location adapter (`feedTarget` / `deliver`). Turret ammo is one more field there, so the inserter logic gained a single extra branch and didn't need rewriting. Keeping the slot's rules beside the player's (same whole-magazine rules, same one-type rule) also means both behave the same way.

**D25 proposal (accepted):** `enemies.js` `TURRET_AMMO_PER_TURRET = 10` (Factorio's inserter limit for gun turrets). The slot holds turrets × 10.

**Outcome.**
- `defencesSlice`: `addTurretMagazines`, `removeTurretMagazines`. `defencesThunks`:
  - `loadTurretAmmo` / `unloadTurretAmmo`, with the same alerts as the player's slot, so bulk works;
  - `turretAmmoLimit`;
  - taking off the last turret refunds the whole magazines, the way the last inserter refunds its fuel (Q7.2); a destroyed last turret loses them.
- Inserters:
  - `feedTarget` gains `ammo: { item, have, limit }` wherever turrets are placed, and `deliver` handles `'ammo'`.
  - `chooseLoad` checks ammo first: the type already in the slot, or else the first magazine in items.js the inventory has. It fills to 20%, and only then looks at the machines. A patch with turrets but no burner drills still gets ammo.
  - A swing whose ammo no longer fits (the turrets were removed, or the slot now holds another type) goes back to the inventory.
- UI: under the turret row, once a turret is placed, there is one row per unlocked magazine: a RoundsBar for that place's slot, − / + with bulk, and "count / limit". `RoundsBar` takes an optional `slot`.
- Tests: `turretAmmo.test.js` (7). Targeted suites 56/56; lint clean; full suite **505/505**.
- Known limit: fluid patches have no drill section, so no inserters there; their turrets are loaded by hand.

### 2026-12-31: D53 step 2, turrets and walls you can place
**Intent.** Step 2 of D53: Gun Turrets and Stone Walls exist, are unlocked by their researches, and can be placed in a Defences section. No combat effect yet.

**Outcome.** Seven D25 proposals were applied, one at a time:
1. Gun Turret in `items.js`. **Changed by the user:** group `m9`, placed after Light Armour. Factorio recipe, 400 health, range 18, fireRate 10, `isDefence`.
2. Stone Wall. **Changed by the user:** group `m8`, with the user's resistances (acid 0/80, explosion 10/30, fire 0/100, impact 45/60, laser 0/70, physical 3/20). 5 Brick, 350 health.
3–4. `turrets` and `walls` research effects unlock them (accepted).
5–6. `ingredientsSlice` entries with idle pools (accepted).
7. `enemies.js` wall rules `WALL_LAYER_FIRST 100`, `WALL_LAYER_STEP 10`, `WALL_RANGE_FIRST 12`, `PARTIAL_WALL_DELAY_SECONDS 0.5` (accepted).

Code:
- New `features/defences/` (saved slice `defences.byLoc`; pure `walls.js` with `wallLayers`, `partialDelaySeconds`, `rangeNeeded`, `wallSummary`; thunks `addDefence`/`removeDefence`, bulk-ready, with ghosts and destroy mode).
- `Components/Defences.jsx` on the four active site tiles and every patch card, shown once either research is done.
- Turrets are capped by `storage.Machines` (`getStorageLimit`); walls by `Ingredients`.
- `hasIdlePool` includes defences. The Military tab gains `m8`/`m9`. `placedUnits` includes defences.
- Swarms inside never pick walls (`WALL` excluded in `unitsAt` and `nextLocation`). `destroyUnit` handles defences.
- `repurposeSite` refuses while defences are placed.

Tests: `defences.test.js` (new, 16); the `health.test.js` golden table gains the two. Full suite 498/498 (one golden-table failure, then fixed); lint clean. Screenshot: site 1 with 140 walls ("1 complete layer · 40 / 110 towards layer 2 (+0.18 s delay) · enemies need range over 12") and 2 turrets.

**Sprites (D29):** "Gun Turret" and "Stone Wall" show the placeholder. The `stone-walls.png` and `turrets.png` already there are the research icons.

### 2026-12-31: D53 step 1, Bulk +10
**Intent and outcome.** The first of five steps (see D53). Two D25 proposals were **accepted** and applied:
- `research.js`: `bulkManualAdd2` after `redScience` (cost 20 Long Inserters, `effects [{ bulkAdd: 10 }]`, `visibleWhen [{ researched: 'automation1' }]`, title "Bulk Handling 2");
- `researchSlice.js`: its starting entry.

No code was needed: `selectBulkAmounts` and the Settings dropdown already list every researched amount. Tests: the golden tables in `research.test.js`; `bulk.test.js` adds two tests (visibility, cost and [5, 10]; the dropdown offers 5 and 10, and +10 places 10). Bulk and research tests 51/51; lint clean. Long Inserter: already fully coded (Automation unlocks it).

### 2026-12-30: Repair Pack in use shown as a whole number
**Intent and outcome.** The user asked for 0 decimal places on a partly used Repair Pack. `RepairTools.jsx` now shows `Math.ceil(repairHealth)`, rounding up like player health, so a pack with a sliver left never reads "0 / 600". Display only; the stored value is unchanged. Lint clean.

### 2026-12-30: Research hints for an empty screen; the Expansion screen introduced
**Intent.** The user found that after Advanced Research the Research screen can be empty: lab research appears only once a site is set to Lab (`labSitePlaced`). They asked for a prompt, and asked how Expansion is unlocked: the Radar research, which appears when every site is in use (`allSitesActive`), opens it with no explanation. The user's choices from pop-ups: a hint for the next research; an alert plus an outline.

**Outcome.**
- **Hint:** new `research/researchHints.js`. `researchHint` describes the first unmet condition of the hidden research with the fewest unmet conditions, using the same conditions that reveal research (`visibilityOf` is now exported). It skips any it can't describe yet (an ore not found, Labs not unlocked, a hidden prerequisite). `Research.jsx` shows "Next: ..." under "Nothing to research right now." After Advanced Research: "Labs do research now. Set a site to Lab, place a Lab and load Red Science into it." (or the "every site is in use" variant).
- **Expansion:** `applyResearch` alerts `EXPANSION_UNLOCKED_ALERT` when Radar is researched. The Expansion button has the guide's amber outline until it is first opened (`guide.expansionSeen`, saved; old saves with Radar see the outline once).
- Tests: `researchHints.test.js` (new, 5 tests). Research and expansion tests 47/47; lint clean. No data changes.

### 2026-12-30: Attack overhaul, combat lesson, ghost badges per type (D52)
**Intent.** The user asked for three things: one ghost badge per destroyed type; a combat tutorial for the first attack; and a new attack trigger, since 9 biters came with copper barely researched, with swarm size tied to evolution.

**Outcome.** Built in three steps:
- **1. Ghost badges** (`GhostBadge.jsx`, `App.css` `.ghost-badges`): one badge per type, each with its own count and hover box (aria-label "2 Burner Inserter destroyed, not yet replaced"). A static render showed 2 / 2 / 1 side by side.
- **2. Trigger and size:** two D25 proposals were accepted and applied in `enemies.js` (`ATTACK_REACH_POLLUTION = 300`; `WAVE_BITERS_PER_EVOLUTION = 100` and `waveSize`, replacing `maxWaveSize`). In `attacks.js`, `poolForWave(n)` = 300 + 4n; `sitesCleared` was removed. The Pollution screen says "A wave of n small biters comes when the pool reaches X: the pollution has to reach the nests first."
- **3. The Pistol gate and the combat lesson:** `pollution.armed` (saved; `markArmed`), set by `checkAttack` once any weapon is owned. `guideSlice.combatDone` (+ `finishCombatGuide`, and set on `removeSwarm`). `combatStep` in `guideSteps.js`; the guide outlines `kit:equip:<item>`, `kit:load:<item>`, `swarm:open` and `swarm:fight:<id>` (RepairTools, SwarmPanel).
- Tests: `combatGuide.test.js` (new, 4 tests); `attacks.test.js`, `pollution.test.js`, `swarms.test.js` and `ghosts.test.js` updated.

**Old saves.** They get `armed: false` and `combatDone: false`. A save that owns a Pistol arms on the next tick, and its next attack gets the lesson. A save with no Pistol gets no attacks until one is crafted. A swarm already attacking in an old save shows the lesson at once.

### 2026-12-30: Steel Chests waits for Iron Chests (D25 proposal)
**Intent and outcome.** The user asked for the Steel Chests research to stay hidden until Iron Chests is researched. One D25 proposal, **accepted**: in `src/data/research.js`, `storage3.visibleWhen` changed from `[{ oreAtStorageCap: true }]` to `[{ researched: 'storage2' }, { oreAtStorageCap: true }]`, using the existing `researched` condition. `research.test.js`: the golden visibility table is updated, and a new test checks that Steel Chests stays hidden at the ore cap without Iron Chests. The research tests pass (33/33); lint clean. Reveals are one-way, so a save where Steel Chests is already showing keeps it.

**Follow-up.** The user's pre-existing save still showed Steel Chests. `checkResearchVisibility` (`researchThunks.js`) now hides a visible, not-yet-researched entry again when one of its `{ researched }` conditions isn't met (`missingPrerequisite`). Other conditions, such as the ore cap, stay one-way, because they are moments rather than prerequisites. New test: an old save with Steel Chests showing and no Iron Chests hides it. Research tests 34/34; lint clean.

The full suite run found one failure that this change didn't cause: `App.test.js` clicked `getByText('Power')`, which since the top-bar number slot (committed in `52c9bdb`) also matches the Power button's text. It is now scoped with `{ selector: 'li' }`. Full suite: 470 passed and that 1 failed; after the fix, `App.test.js` passes (22/22), so 471/471.

### 2026-12-30: Top-bar Power and Pollution numbers no longer shift the bar
**Intent and outcome.** The user reported that the Power and Pollution buttons' changing numbers made them, and the buttons beside them, shift wildly. The cause: the top bar is centred, so any change in width moved everything. Each number now sits in a `.top-bar-number` span (`PowerScreen.jsx`, `PollutionScreen.jsx`) with `tabular-nums`. **Follow-ups:**
- A two-column layout (name left, number right, "/min" dimmed) was tried. The user rewound it, asked for it back, and then found it looked awful.
- **The user's choice from a pop-up: short numbers.** New `shortNumber` in `src/app/format.js` (tests in `format.test.js`) gives at most 4 characters: 6, 12.5, 125, 1.2k, 12k, 1.2M. The Pollution button shows "Pollution 12.5/min", and its screen still shows exact figures. Each number sits in a centred slot with `tabular-nums` (Power 4.8ch, Pollution 8.8ch) that fits its widest form. A static headless render of 7% / 87% / 100% / — and 6 / 12.5 / 125 / 1.2k / 12k showed every row the same width.
- `pollution.test.js` now looks for the button name "Pollution 6/min". Lint clean; the format, pollution and power tests pass (62/62). No data or game changes.

### 2026-12-28: Pollution screen pinned to the top
**Intent and outcome.** The user asked for the Pollution screen to stop jumping up and down when machines start or stop polluting for a tick or two. The cause: `.screen-backdrop` centres the box vertically, so each row added to or removed from "Polluting now" moved the top edge (and the close button) by half a row. A new modifier class `.screen-backdrop.screen-top` (`App.css`) anchors the box at 7.5vh from the top, so only the bottom edge moves. Only the Pollution screen uses it; the other screens are unchanged. No data or game changes.

### 2026-12-28: Ghost badge hover box (11.6c follow-up)
**Intent and outcome.** The user asked for the ghost badge's hover to be a special box instead of the browser's default tooltip. The box shows each lost machine as its icon with the number in the corner (like the craft and research tiles) and its name beside it, then "This memory will disappear in about x minutes." The user's words; the minutes are game time.
- `GhostBadge.jsx`: the `title` is gone. A `role="tooltip"` box opens on hover **and on keyboard focus** (the badge is focusable; `aria-describedby` links them).
- CSS: `.ghost-tip*`, dark purple with the badge's border colour. The list icons are untinted, so the machines are easy to recognise.
- `ghosts.test.js` updated for the box.
- **Checks:** 453/453 tests pass (run before the lint fix in the test), lint is clean afterwards, and the ghost tests were re-run after the fix. Screenshot checked with the box forced open: 2 Stone Furnaces and 1 Burner Inserter, "about 8 minutes".

> **Why this is good practice:** a custom hover box can show pictures and layout, which the browser's tooltip can't. It also opens on keyboard focus, so players who don't use a mouse get the same information.

### 2026-12-28: Stage 11.9c: dying and healing (D51)
**Intent.** The user committed 11.9b (`06bf7ea`) and asked for 11.9c, the last step of Phase 11:
- **dying** loses the kit slots: the equipped weapon and armour (owned count −1 each) and every loaded magazine;
- then home at **quarter speed for 30 s** (D30);
- then respawn at full health (already built in 11.9b);
- **health regenerates** at Factorio's 9/s, a short time after the last hit.

Open: what "quarter speed" slows, and whether those 30 s are real or game time (pop-up); D25 for the regeneration rate and delay (the wiki only says "a few seconds"). Expected files: `data/player.js` (by proposal), `raid.js` (death), `playerSlice.js` (the last-hit time), a regeneration tick step, the speed penalty (where the answer puts it), the kit tile and top bar, tests.

> **Why this is good practice:** a penalty is easier to understand and tune when it lives in one place with its numbers in data. The player sees exactly what dying cost (the kit, 30 s of slowness), and the base itself is never at risk (D30).

**Answers** (pop-ups, part of D51):
- quarter speed slows **only the player's hands** (hand mining, Find Wood, tree clearing, hand crafting), never the factory;
- **game time**;
- **no raid while recovering**;
- a **red top-bar badge** ("Recovering n s", lit at night).

D25 accepted, one pop-up each, in `data/player.js`:
- `PLAYER_REGEN_PER_SECOND = 9` (wiki);
- `PLAYER_REGEN_DELAY_SECONDS = 10` (the user's number; the wiki only says "a few seconds");
- `DEATH_SLOWDOWN = 4` and `DEATH_SLOWDOWN_SECONDS = 30` (D30).

**Outcome.** Built; **453/453** tests pass, lint is clean, and a seeded screenshot was checked (after dying on Site #7: "Recovering 26 s" in the top bar, the Pistol and Light Armour at 0 / 1).
- **`player`** gains `lastHitTick` and `recoveringTicks` (old saves get the defaults), plus `markHit` and `setRecovering`.
- **New `player/recovery.js`:** `advancePlayer` (tick step 1: the recovery countdown, and regeneration after the delay), `handSpeed`, `isRecovering` and `recoverySecondsLeft`.
- `advanceMining`, `advanceClearing` and `tickCraft` take a step (default 1); the tick, `advanceTreeClearing` and `advanceCrafting` pass `handSpeed`.
- **`raid.js`:**
  - on death, `loseKit` (the weapon and armour slots emptied with owned count −1, and the loaded magazines gone; the main inventory untouched);
  - respawn at full health and 600 ticks of recovery;
  - an alert listing the losses;
  - `raidBlocker` refuses while recovering;
  - a hit marks `lastHitTick`.
- `RecoveringBadge` in the top bar.
- **Older tests updated for the new behaviour:** the death alert in `raid.test.js`, and the old-save defaults in `player.test.js`.
- Tests: `recovery.test.js` (5).
- **Phase 11 is complete** (11.0–11.9).


### 2026-12-28: Stage 11.9b: the raid (D51)
**Intent.** The user committed 11.9a and the rename, and asked for 11.9b: a **Raid** button on a nest site starts a watched autobattle in a panel under the top bar, with the base still running.
- The equipped gun fires on its own at its fire rate (shared cooldown and ammo), hitting the weakest biter, then the nests. Firearm Magazine 5 physical; nests resist 2 flat / 15 %.
- Biters bite the player (7 × 1.71/s each, less Light Armour by Factorio's formula). Nests regenerate 1.2/s and biters 0.6/s.
- Each nest starts with 7 biters and spawns more on its own timer (6 s → 2.5 s with evolution) while fewer than 7 per living nest are alive.
- Winning clears the nest (`site.nestCleared`, +0.002 evolution per nest).

D25: Light Armour's resistances. The rest of dying (kit lost, quarter speed, regeneration) is 11.9c. First, pop-ups for the details D51 leaves open. Expected files: `items.js` (by proposal), a new saved `raid` slice and `raid.js` (tick step 5d), the `NestSite` tile, a new `RaidPanel.jsx`, `App.js`, CSS, tests.

> **Why this is good practice:** the raid is its own simulation, run each tick like the swarms, and the panel only displays it. The fight can then be tested tick by tick (who shoots whom, when a nest spawns) without a screen, and a reload mid-raid simply carries on.

**Answers** (pop-ups, part of D51):
- a raid needs a **Pistol and ammo** to start;
- victory = **all nests and biters dead**;
- with no biters alive the gun shoots **the weakest nest**;
- **one raid at a time**, and the **gun is busy** meanwhile (Shoot Trees and Fight Back say "Your gun is busy with the raid.").

D25 accepted: Light Armour `resistances` (physical 3/20 %, acid 0/20 %, explosion 2/20 %, fire 0/10 %) in `items.js`.

**Outcome.** Built; **448/448** tests pass, lint is clean, and a seeded screenshot was checked (the raid panel on Site #7: your health, the user's Biter Nest sprite, biters).
- **New saved `raid` slice** `{ active }`. **`raid.js`:** `startRaid` (`raidBlocker`), tick step **5d** `advanceRaid` (heal, spawn, shoot, bite, outcome), and `afterResistance` (Factorio's formula, a small remainder once flat ≥ hit).
- **Winning:** `sitesSlice.clearNest`, +0.002 evolution per nest as each dies, and an alert.
- **Losing (for now):** the raid ends, the player respawns at full health, and an alert. 11.9c adds the kit loss and the quarter-speed penalty.
- `playerSlice.setHealth`; `weaponBlocker` knows the raid.
- **UI:** a Raid button on `NestSite`; `RaidPanel.jsx` under the swarm panel (lit at night). A rounding fix after the screenshot: nest health showed 351 / 350 as evolution crept up.
- **Balance check** (a tick-by-tick simulation, not a test):
  - row 3 with Light Armour and 50 magazines: **won** in 56 s, lowest health 61, 22 magazines used;
  - with no armour: dead in 4 s;
  - row 4 (2 nests, 14 biters) with armour: dead in 4 s;
  - row 3 with 10 magazines: ran out and lost.

  Regeneration (11.9c) will help a little. Row 4+ needs stronger kit (SMG and more, later by proposal).
- Tests: `raid.test.js` (12).


### 2026-12-28: Stage 11.9: nests and raids (D51); 11.9a nest sites
**Intent.** The user committed the D50 docs and asked for 11.9, the last stage of Phase 11. Settled so far (D30, D40, D50):
- nests guard rows 3 and beyond (site 7 onward);
- the player raids them as a watched autobattle with the equipped weapon and ammo, spent win or lose;
- a lost raid sends the player home to quarter speed for 30 s;
- destroying a nest adds 0.002 evolution;
- Light Armour's resistances arrive here (D25).

Still open, as gate questions (pop-ups, two rounds), before any numbers are proposed or code is written:
- Q11.2 (which military items count);
- Q11.3 (nest strength per row);
- Q11.4 (the map, scaled down);
- Q11.5 (drops; can nests return?);
- how the raid fight runs, the player's health during and after it, and retreating.

The answers will probably split 11.9 into steps, like 11.6.

> **Why this is good practice:** raids join several systems already built (weapon, ammo, health, evolution, expansion, speed). Settling the rules first, in one place, means each step can be built and tested against a known design instead of being reshaped as questions come up mid-build.

**Answers** (logged as **D51**; Q11.1 to Q11.5 closed). Steps (the user commits each):
- **11.9a nest sites:** nest data (D25), nests on row-3+ sites, the tile showing them;
- **11.9b the raid:** the autobattle panel, the spawn timer, biters biting the player (Light Armour, D25), winning (the site opens, +0.002 evolution per nest);
- **11.9c dying and healing:** kit lost, quarter speed for 30 s, respawn at full health, Factorio regeneration (the delay by D25).

**11.9a Outcome (nest sites).** D25, one pop-up each:
- `NEST_DEFS['Biter Nest']`, **changed by the user**:
  - health `[350, 3500]` (evolution 0 to 1);
  - regeneration 1.2/s;
  - unit Small Biter;
  - `maxUnits: 7`;
  - `spawnSeconds: [6, 2.5]`;
  - resistances physical 2/15 %, explosion 5/0 %, fire 3/60 %.
- Pop-up: health and spawn time rise **in proportion** with evolution.
- `NEST_FIRST_ROW = 3` and `nestsForRow(row) = row − 2` (accepted).

Built; **436/436** tests pass, lint is clean, and a seeded screenshot was checked (rows 3 and 4 show "1 Biter Nest" and "2 Biter Nests", 350 health each).
- **New `nests/nests.js`:** `nestAt(state, siteId)` derives the guard (a blocked row-3+ site without `site.nestCleared`), so nothing is stored and old saves need no migration. Their row-3+ sites become guarded, with tree progress kept. Also `nestHealth` and `spawnSeconds`.
- `clearTrees` and `shootTrees` refuse a guarded site with "Biter Nests guard this site. Raid them before clearing the trees."
- `Site.jsx`: `BlockedSite` picks `NestSite` (nest sprite, count, health each, trees behind) or `TreeSite` (the old tile).
- Sprite: the user added it (now `biter_nest.png`, `biterNest`, key `'Biter Nest'`).
- Tests: `nests.test.js` (6).
- Next: **11.9b the raid** (D25: Light Armour's resistances).

**Rename: spawner to nest** (the user's request, with permission to edit every file for this task only). Everything called "spawner" is now "nest":
- the item `'Biter Spawner'` is now `'Biter Nest'`, and `SPAWNER_DEFS` is now `NEST_DEFS`;
- `spawnersForRow` is now `nestsForRow`, `spawnerHealth` is now `nestHealth`, `SPAWNER` is now `NEST`, and `nestAt` returns `{ nests, health }`;
- the UI text reads "2 Biter Nests" and "Biter Nests guard this site...";
- the tests, this journal and the ROADMAP;
- the user's sprite file was renamed from `biter_spawner.png` to `biter_nest.png`, with its import `biterNest` and its `images` key `'Biter Nest'` (D29: they change together).

Factorio's own field names (`spawning_cooldown`) are untouched.


### 2026-12-28: Stage 11.8: player equipment, folded into 11.9 (D50)
**Intent.** The user committed 11.7 (`bfb642d`) and asked for 11.8. The ROADMAP leaves two items:
- **Light Armour's effect.** Factorio: physical 3 flat / 20 %, acid 0/20 %, explosion 2/20 %, fire 0/10 %, so a small biter's 7 becomes (7 − 3) × 0.8 = 3.2.
- **The player's gun fighting off attack waves,** as "an autobattle the player watches".

Both overlap with earlier decisions, so they go to gate questions (pop-ups) before any code:
- Base attacks never hurt the player (D48), so armour has nothing to protect against until raids (11.9).
- Fight Back (11.6d) already lets the player's gun hit swarms by hand.

> **Why this is good practice:** a ROADMAP line written before later decisions can go stale. Checking it against what has been decided since (D48, 11.6d) stops two features doing the same job, or a feature with no effect being built.

**Answers** (logged as **D50**): the autobattle moves to 11.9 (Fight Back covers base defence); Light Armour's effect is deferred to 11.9 as a whole.

**Outcome.** No code; docs only. 11.8 is marked folded into 11.9 in the ROADMAP, and its two items join 11.9's list, with Factorio's armour stats noted for the future D25 proposal. Tests and lint are unchanged (430/430 at `bfb642d`).


### 2026-12-28: Stage 11.7: repairs (D49)
**Intent.** The user committed 11.6d (`2c7a7c5`, 11.6 complete) and asked for 11.7: Repair Packs heal damaged machines (tracked since 11.6a). First the gate questions (pop-ups):
- do Repair Packs also heal the player (carried from 11.5+)?
- manual or automatic repairs;
- how fast, and how much each pack restores. Factorio: 600 HP per pack (durability 300 × 2); the wiki gives no HP/s figure to rely on.

Then D25 proposals for the numbers, and the build. Expected files: `items.js` (by proposal), the player or tools slice (a part-used pack), `health.js` (repair), the damage notes (a Repair button), tests.

> **Why this is good practice:** repairs only lower numbers that 11.6 already tracks. No new kind of state is needed for the machines, so the feature is small, and its effect shows up on the damage notes the player already knows.

**Answers** (logged as **D49**):
- Repair Packs **never** heal the player. Fish will (farmed by hand on water patches), shown once the player first loses health (later).
- **A Repair button now.** Bots will automate repairs after their research and a logistic network (later, comments only).
- **50 health per click** from a **600-health pack**. A part-used pack is kept, and whatever a unit didn't need stays on the pack.
- **Most damaged first.**

D25 accepted, one pop-up each: `repairHealth: 600` and `repairPerClick: 50` on the Repair Pack in `items.js`.

**Outcome.** Built; **430/430** tests pass, lint is clean, and a seeded screenshot was checked (two Repair clicks took a Stone Furnace from 30 to 130 health; the kit tile shows "Repair Pack in use: 500 / 600 health"; packs went from 3 to 2).
- **`player.repairHealth`:** the health left in the pack in use (saved; old saves get 0). The old-save defaults test in `player.test.js` was updated for the new field.
- **New `health/repair.js`:**
  - `repairUnit(loc, type)` heals the most damaged unit, opening the next pack mid-click when needed so a click still heals the full 50;
  - `repairBlocker` gives "No Repair Packs. Craft some to repair machines.";
  - `repairHealthLeft` is new.
- **UI:**
  - `DamageNote` gains a Repair button once Repair Packs are unlocked (disabled with the reason when there are none);
  - the kit tile shows the pack in use.
- **Note:** repairing the unit a swarm is attacking makes the swarm pick its next target again (its target's health no longer matches). This is harmless.
- **Tests:** `repair.test.js` (8).


### 2026-12-28: Stage 11.6d: swarm panel and Fight Back (D48)
**Intent.** The user committed 11.6c (`c7f9385`) and asked for 11.6d, the last part of 11.6:
- a **swarm panel** under the top bar (it doesn't block play), with a red **Attack** top-bar button, lit at night, that shows or hides it while any swarm lives;
- per swarm, the panel shows its enemies (number, type) and total health (the sum of its biters);
- **Fight Back:** shoot a swarm like Shoot Trees (same weapon, ammo and cooldown), hitting one biter at a time; biters regenerate (Factorio 0.6/s, already in `ENEMY_DEFS`).

First the open design questions (pop-ups) and a D25 proposal for the damage per round (Factorio's Firearm Magazine: 5 physical). Expected files: `items.js` (by proposal), `swarmsSlice.js`/`swarms.js` (hits, regeneration, kills), `sitesThunks.js` (a shared shot check), a new `SwarmPanel.jsx`, `App.js` (button and panel), CSS, tests.

> **Why this is good practice:** Fight Back reuses the same weapon, ammo and cooldown code as Shoot Trees, so there is one definition of "firing the pistol". A fix or upgrade to it (Bandolier, better ammo) reaches both uses at once.

**Answers** (pop-ups, part of D48):
- each shot hits the **weakest biter first**;
- the panel **opens by itself on each new wave**;
- killing the last biter removes the swarm with **one alert** ("You killed the swarm at Site #1."), and single biter kills are silent;
- **fewer biters hit less** (already how 11.6b counts damage).

D25 accepted: the Firearm Magazine gets `damage: 5, damageType: 'physical'` (Factorio) in `items.js`.

**Outcome.** Built; **422/422** tests pass, lint is clean, and a seeded screenshot was checked (the red Attack button; the panel with two swarms; Fight Back clicks killed a biter, 9 to 8).
- **Swarms slice:** `panelOpen` (set by `addSwarm`, cleared when the last swarm goes), `hitBiter` (the lowest-health biter; it dies at 0) and `setPanelOpen`.
- **`swarms.js`:**
  - `fightBack(id)` uses the same weapon, ammo and cooldown as Shoot Trees, through the new shared `weaponBlocker(state, doing)` in `sitesThunks.js` (`shotBlocker` now uses it);
  - each swarm step **regenerates** damaged biters by 0.6/s up to 15;
  - `maxSwarmHealth` is new.
- **UI:** `Components/SwarmPanel.jsx` (`AttackButton` in the top bar after Pollution, and `SwarmPanel` under the paused banner, both lit at night). Each row shows the sprite, "N Small Biters at X", a red health bar with "Health h / max", and a Fight back button with a cooldown fill and the rounds bar.
- **11.6 is complete.** Next on the ROADMAP: 11.7 repairs (gate question: do Repair Packs also heal the player?).


### 2026-12-28: Stage 11.6c: ghost badges (D48)
**Intent.** The user committed 11.6b (`2984b3f`) and asked for 11.6c. When a swarm destroys a machine, a blue/purple **ghost badge** on that site or patch counts the machines still missing. Placing the same type there again counts it down, and the badge goes when all are back or after **10 real-world minutes** (forever once bots exist, later). Hovering it lists what is missing. First: the design questions (pop-ups) and a D25 proposal for the 10 minutes. Expected files: `enemies.js` (by proposal), a new saved `ghosts` slice, `swarms.js` (records each loss), the add thunks or a tick reconcile (counting down), a `GhostBadge` component on site tiles and patch cards, CSS, tests.

> **Why this is good practice:** the ghost is a *record* of what was lost, kept apart from the machines themselves. The simulation never reads it, so it can't change how the factory runs, and it can later grow (bots rebuilding from it) without touching the swarm code.

**Answers** (pop-ups, part of D48):
- the badge time is **game time** (paused or hidden time doesn't count);
- **each new loss at a location restarts its badge**;
- only the **same type placed at the same location** counts it down;
- **sites and patches** both get badges.

D25 accepted: `GHOST_BADGE_SECONDS = 600` in `enemies.js`.

**Outcome.** Built; **416/416** tests pass, lint is clean, and a seeded screenshot was checked (a site badge "3" and a Stone patch badge "1").
- **New saved slice** `ghosts` (`ghostsSlice.js`): `byLoc[loc] = { lost: { type: n }, expiresAt }`, with `recordLoss`, `placeBack` and `expireGhosts`.
- **Recording:** `swarms.js` records a loss when it destroys a unit (expiresAt = now + 12,000 ticks, restarting the location's badge), and expires badges at the end of `advanceSwarms` (dispatching only when one has run out).
- **Counting down:** `addMachineToSite`, `addEngineToSite`, `addInserter`, `addDrill` and `addPump` dispatch `placeBack` after a placement.
- **Display:** `Components/GhostBadge.jsx` shows a dashed blue/purple badge (the first lost machine's sprite, tinted, and the number missing) on active site tiles and patch cards, under the swarm badge. Its title lists the missing machines and the minutes left.


### 2026-12-28: Stage 11.6b: swarms (D48)
**Intent.** The user committed 11.6a (`8eae467`) and asked for 11.6b. A wave becomes a saved **swarm**:
- each tick it damages one random targetable unit at its location (7 × 1.71/s per biter, Factorio);
- at 0 HP the unit is destroyed (owned count −1; its excess fuel/input lost; banks untouched);
- when nothing targetable is left there it lingers 60 s, then retargets (polluters first, else any; it leaves if the base is empty);
- the targeted site or patch flashes red and shows a swarm icon.

D25: `SWARM_LINGER_SECONDS` = 60. Files: `enemies.js` (by proposal), new `swarmsSlice.js`/`swarms.js`, `attacks.js`, the remove thunks (a destroy mode), `simulateTick.js`, `Site.jsx`, `Patches.jsx`, CSS, tests.

> **Why this is good practice:** destruction reuses the hand-removal code with one switch ("destroy": nothing refunded) instead of a second copy. The rules for what a site keeps when it loses a machine (D18) then stay in one place, so a fix to one is a fix to both.

**Outcome.** Built; **409/409** tests pass, lint is clean, and a seeded screenshot was checked (two swarms on a furnace site: badges, red flash, a steady outline under reduced motion, one furnace destroyed with its alert, the fuel limit dropped).
- **Pop-ups:** during the linger the swarm attacks anything newly placed **at once** (the countdown waits, then carries on); **one alert per destroyed machine**. D25 accepted: `SWARM_LINGER_SECONDS = 60` in `enemies.js`.
- **New saved slice** `swarms` (`swarmsSlice.js`): `{ list: [{ id, enemy, biters: [hp], loc, where, target, lingerTicks }], nextId }`. `checkAttack` now adds a swarm of full-health biters as well as the alert.
- **Tick step 5c** `advanceSwarms` (`swarms/swarms.js`):
  - it picks one random placed unit at its location (each unit equally likely); a damaged unit starts from its tracked health;
  - it deals biters × 7 × 1.71 / 20 per tick, written into `health.damaged`;
  - at 0 HP, `destroyUnit` calls the hand-removal thunk with `{ destroy: true }`, and the alert reads "A Stone Furnace at Site #1 was destroyed.";
  - a lost target (removed by hand) is dropped and a new one picked.
  - When nothing targetable is left it lingers 1,200 ticks, then moves on: `attackTargets` polluters weighted, else a random location with targetable units ("The biters moved on from X to Y."), else it leaves ("The biters left X: there is nothing left to attack.").
- **Destroy mode:** `removeMachineFromSite`, `removeEngineFromSite`, `removeInserter`, `removeDrill` and `removePump` take `{ destroy }`. The helpers `unplaceUnit` and `refunder` in `inventory.js` lower the owned count instead of the idle one, and refund nothing. Banks are untouched.
- **Display:** `Components/SwarmBadge.jsx` puts one badge per swarm (sprite + biter count; title shows the total health) on active site tiles and patch cards, and `useUnderAttack` adds a red flashing outline (steady under reduced motion).
- **Placeholder:** 'Small Biter' has no sprite (D29, reported to the user).
- **Balance note for the user:** at Factorio numbers, a 9-biter wave does about 108 HP/s, so a Stone Furnace (200) falls in under 2 s.


### 2026-12-28: Stage 11.6: health and damage (gate questions)
**Intent.** The user committed the layout and power-box tweaks (`c9756b0`) and asked for 11.6. First the gate questions (pop-ups):
- how long an attack lasts;
- what happens at 0 HP;
- whether damage slows a site;
- whether base attacks can hurt the player;
- the early-attack risk (attacks start at Gears, HMW at site 3);
- how damage spreads inside a site;
- what a wave does once its polluters are down.

Then D25 proposals for Factorio's max health per entity, then code, in small steps.

**Answers** (logged as **D48**): the user described the whole design (a wave is a swarm that never stops; one entity at a time; destroyed at 0 HP; ghost badges for 10 real minutes; 60 s linger then move on; a swarm panel with Fight Back; the player is never hurt; banks never lost). Follow-ups: each wave its own swarm; next target polluters first, then any, and leave if the base is empty; targetable = furnaces, drills, inserters, assemblers, labs, boilers, steam engines, offshore pumps; waves still start at Gears; Fight Back hits one biter at a time; the panel sits under the top bar with a red Attack button; healthy machines come off first; a destroyed machine's losses are as a hand removal (D18) but the excess is destroyed.

**Steps** (the user commits each):
- **11.6a Health:** D25: Factorio's max health per targetable entity. Damaged-health tracking per location and type; health bars on damaged stacks; healthy-first removal.
- **11.6b Swarms:** a wave becomes a saved swarm; damage per tick; destruction with losses; 60 s linger and retarget; the targeted site flashes red with a swarm icon. D25: the 60 s linger.
- **11.6c Ghost badges:** what was destroyed, 10 real-world minutes, counted down as items are placed back. D25: the 10 minutes.
- **11.6d Swarm panel and Fight Back:** the panel, the Attack button, shooting one biter at a time with regeneration. D25: pistol round damage (Factorio 5).

**11.6a D25 proposals.** Placement asked first (pop-up): `maxHealth` **on each item** in `items.js`, like pollution. Then one pop-up per machine, **all 15 accepted** at Factorio's values: Burner Inserter 100, Inserter 150, Long Inserter 160, Fast Inserter 150, Stack Inserter 160, Boiler 200, Steam Engine 400, Burner Drill 150, Electric Drill 300, Offshore Pump 150, Stone Furnace 200, Steel Furnace 300, Electric Furnace 350, Assembling Machine 1 300, Lab 150.

**11.6a Outcome.**
- New saved slice `app/features/health/healthSlice.js`: `damaged[unitKey]` lists only *damaged* units' health, lowest first (`unitKey` = `'site:1|Stone Furnace'`, `'patch:Stone|Electric Drill'`, `'patch:Water|Offshore Pump'`). Healthy units are implied, so a healthy base saves nothing. Added to `store.js` and `SAVED_SLICES` (no version bump).
- New `health.js`:
  - `maxHealthOf`, `isTargetable` (has `maxHealth`: every machine; lanes never);
  - `placedUnits` (site machines and steam engines, drills, inserters, pumps);
  - `damagedAt` (never more than are placed);
  - `reconcileHealth`, new tick step **7b**.
- **Healthy first with no special code:** removing a unit leaves the damaged list alone while enough units remain; only when fewer remain than are damaged does step 7b drop the least-damaged entry, and that unit went back to the inventory whole.
- New `Components/DamageNote.jsx`: "n damaged" and a thin bar for the worst unit (green/amber/red like tool condition), with each unit's health in its title. Nothing at full health. Under the furnace, assembler, lab, boiler and steam engine steppers, inserter rows, drills and pumps (`App.css` `.damage-note`).
- **Tests:** new `app/features/health/health.test.js` (5):
  - the 15 values, lanes untargetable, every machine targetable;
  - `placedUnits`;
  - healthy-first removal and the least-damaged entry dropped;
  - saved, old saves clean;
  - the note on screen (none at full; "2 damaged", title lists 30/200, 150/200).

  **400/400 pass**; lint clean.
- **Screenshot checked:** furnaces "2 damaged" (red bar), a Burner Inserter "1 damaged", a Burner Drill on Iron Ore "1 damaged"; undamaged stacks show nothing.
- Nothing can damage anything yet: swarms come in 11.6b.

> **Why this is good practice:** damage is the first rule in the game that takes things away from the player, so its edges (when it stops, what is lost, what can be undone) decide whether attacks feel fair or punishing. Settling them before any code means the health data is shaped for the answers, not retro-fitted.

### 2026-12-28: Power connection only where power is wanted
**Intent.** User's design: hide a site's or patch's Power connection box unless something there uses power. It appears once an electric inserter (or an Electric Drill on a patch) is added; Assembler sites always show it. **Asked** (pop-up):
- Lab and Electric Furnace sites always show it too: **yes**;
- after the last electric thing is removed, the box stays while any Pole Lane is attached, so the lanes can be taken back: **yes**.

Files: `power/consumers.js`, `PowerConnection.jsx`, tests.

> **Why this is good practice:** showing a control only when it can matter is *progressive disclosure*. A stone furnace never needs power, so a Pole Lane box there is noise the player must read past. The rule lives in one function (`needsPowerConnection`), so the patch card and every site type agree, and the "stay while lanes attached" case means hiding the box can never strand items.

**Outcome.**
- `consumers.js`: `needsPowerConnection(state, loc)` is true on a site whose machine type is electric (has `energy` in `items.js`: Assembling Machines, Lab, Electric Furnace), even with none placed; true where `hasElectricMachines` (electric inserters, Electric Drills, placed lab/assembler machines); and true while a Pole Lane is attached.
- `PowerConnection.jsx`: returns nothing when it is false. The existing "No power" note before Pole Lanes are unlocked is unchanged.
- **Tests** (`consumers.test.js`): the old "row once Pole Lanes are unlocked" patch test was rewritten for the new rule (hidden → Electric Drill → shown → drill removed, lane still attached → shown → lane removed → hidden). New: a stone furnace site needs it only for an electric inserter (not a Burner Inserter); Assembler, Lab and Electric Furnace sites always, Steel Furnace never. **395/395 pass**; lint clean.
- **Screenshot checked:** stone furnace site and the Stone patch without the box; the empty Assembler site and the Iron Ore patch with an Electric Drill with it.

### 2026-12-28: Site buttons under the picture, not at the tile's bottom
**Intent.** The user committed step D (`684f8d1`). Beside an active site, a blocked site's Shoot trees and Clear trees sat at the bottom of a tall tile, far from the tree count. Move them up under the tree count. Asked (pop-up): should an empty site's Select function move up too? **Yes.** This replaces the 2026-12-14 bottom alignment (buttons lined up across a row). Files: `Sites.css`.

> **Why this is good practice:** a control belongs next to what it changes. Gestalt "proximity": the eye groups things that are close. Lining buttons up across a row looked tidy while every tile was short, but once one tile grew tall it pulled the buttons away from their tree count. Small layout rules like this are worth revisiting when the content around them changes.

**Outcome.**
- `Sites.css`: removed `.site-tile > .mine-button, .site-tile > .site-actions { margin-top: auto }`, with a comment saying why. Blocked and empty tiles now put their buttons right under the picture (empty) or the tree count (blocked).
- **Checks:** 393/393 pass; lint clean. Screenshot: beside an active furnace site (site 1), site 3's Shoot trees and Clear trees sit under "Trees left: 108", and site 2's Select function sits under its picture; row 2 tiles likewise.
- **Follow-up (user):** the picture and the button were too close, and the Select Function menu still opened at the bottom of the tile (it was placed `top: 100%` of the whole tile).
  - `Site.jsx`: the button and its menu share a new `.select-function` wrapper (`position: relative`), so the menu opens right under the button, centred on it (`Site.css`).
  - `Sites.css`: an 8px gap above `.select-function` and `.site-actions`.
  - 393/393 pass; lint clean. Screenshot: the menu (Furnace, Power) opens under site 2's button beside the tall furnace tile.
### 2026-12-27: Stage 11.5+ step D: Shoot Trees (D47)
**Intent.** The user committed step C (`d7d4a21`) and asked for step D. Add a **Shoot trees** button above Clear trees on every blocked site once row 2 exists. It needs a weapon equipped and ammo; each shot clears 2 trees (1 if only 1 is left), gives that much Wood (any over the cap is lost), counts as harvested, causes no Axe wear and spends 1 round (rolling to the next magazine). The cooldown is 1 ÷ fireRate (5 ticks), counted down in tick step 1 so pause stops it. You can't shoot the site the Axe is chopping. The rounds bar also shows beside the button. No data changes.
Files: `sitesSlice.js`, `sitesThunks.js`, `playerSlice.js`, `simulateTick.js`, `Site.jsx`, `Sites.css`/`App.css`, a small shared `RoundsBar.jsx`, `RepairTools.jsx`, tests.

**Outcome.** No data changes (it uses step C's `fireRate` and `magazineSize`).
- `sitesThunks.js`:
  - `shootingOffered` (more than `SITES_PER_ROW` sites);
  - `shotBlocker`: "Equip a Pistol to shoot trees." / "No ammo. Load Firearm Magazines to shoot trees." / "Your Axe is already chopping this site.";
  - `shotCooldownTicks` (`secondsToTicks(1 ÷ fireRate)` = 5);
  - `shootTrees`: `min(2, trees left)` trees; Wood kept up to the room left, the rest lost; harvested += trees; `countShotTrees`; `spendRound`; cooldown;
  - `advanceShotCooldown`, called in tick step 1 after `advanceTreeClearing`.
- `sitesSlice.js`: `countShotTrees` (adds trees, opens the site at the total). `playerSlice.js`: `spendRound` (the 10th round uses up the magazine; the next starts full; the last empties the slot), `startShotCooldown`, `tickShotCooldown`.
- `Site.jsx`: `ShootButton` above Clear trees in a new `.site-actions` column (`Sites.css`; it takes over `margin-top: auto`, so the buttons still line up at the bottom of the row). It is greyed with the reason as its title when it can't fire, and fills like the chop button during the cooldown. New shared `RoundsBar.jsx` sits beside it; the kit tile's ammo row now uses the same component.
- ARCHITECTURE tick step 1 notes the cooldown.
- **Tests:** new `app/features/sites/shoot.test.js` (9):
  - offered only from row 2;
  - a shot = 2 trees, 2 Wood, +2 harvested, 1 round, no Axe wear;
  - 5-tick cooldown;
  - the last tree gives 1 and opens the site;
  - Wood over the cap is lost but the shot still happens;
  - the magazine roll-over and the empty slot;
  - no weapon / no ammo / the Axe at work on this site → alert, no shot (another site is fine);
  - the button: hidden before row 2, on all 6 blocked sites, greyed with the reason, fires, then cools down.

  **393/393 pass**; lint clean.
- **Screenshot checked:** sites 4–6 show Shoot trees above Clear trees with the orange rounds bar (6/10); cleared sites 1–3 have none.
- **11.5+ is complete** (A–D). Next: 11.6 with its gate questions.

> **Why this is good practice:** a cooldown that lives in the game state and counts down in the tick is part of the simulation, so pausing freezes it and a save keeps it. A timer in the browser (setTimeout) would run on while paused and drift from the game. It's the same rule as the chop's progress: the tick owns time.

### 2026-12-27: Stage 11.5+ step C: player kit, Weapons, Tools & Repairs (D47)
**Intent.** The user committed step B and asked for step C. Six D25 proposals (one per pop-up): Pistol, Light Armour and Firearm Magazine fields in `items.js`; `idleCount` for Pistol and Light Armour in `ingredientsSlice`; a new `src/data/player.js`. Then code:
- equipment is capped at its `max` (1) and has an idle pool, like a machine;
- a new saved `player` slice holds health, the armour and weapon slots and the ammo slot;
- `equip`/`unequip` and `loadAmmo`/`unloadAmmo` thunks;
- **Weapons, Tools & Repairs** gets a kit tile: armour and weapon steppers, the ammo row with bulk buttons and the orange rounds bar, and health only when below full.

Files: `items.js`, `ingredientsSlice.js`, `data/player.js` (by proposal), `selectors.js`, `inventory.js`, new `app/features/player/`, `store.js`, `persistence.js`, `RepairTools.jsx`, `App.css`, tests.

**D25 proposals** (one pop-up each), **all accepted**:
1. Pistol: `isEquipment: true, slot: 'weapon', max: 1, fireRate: 4`
2. Light Armour: `isEquipment: true, slot: 'armour', max: 1`
3. Firearm Magazine: `slot: 'ammo', magazineSize: 10`
4. `ingredientsSlice`: Pistol `idleCount: 0`
5. `ingredientsSlice`: Light Armour `idleCount: 0`
6. new `src/data/player.js`: `PLAYER_MAX_HEALTH` 250, `AMMO_SLOT_SIZE` 50, `SLOTS` (armour, weapon, ammo: 1 each; Bandolier note)

**Outcome.**
- `selectors.js`: `getStorageLimit` returns `max` for equipment, so the planner's existing check (`count + queued >= cap`) refuses a second Pistol or Light Armour ("Storage is full"), counting the craft queue and the equipped one. `inventory.js`: `hasIdlePool` includes equipment, so crafting and refunds move the idle count; the stock tile shows "1 idle" / "all in use" with no change.
- New saved slice `app/features/player/playerSlice.js`: `{ health: 250, armour, weapon, ammo: { item, count, rounds }, shotCooldown }`. `count` includes the magazine being fired; `rounds` is what is left in it (a magazine loaded into an empty slot starts at 10). An emptied slot forgets its type. Added to `store.js` and `SAVED_SLICES`; old saves get the defaults through `mergeSaved` (no version bump).
- New `playerThunks.js`: `equip`/`unequip` (idle pool ↔ slot; one item per slot, "Take off your X first."), `loadAmmo` (one type, ≤ 50, "Not enough …" / "… limit reached." like a fuel slot), `unloadAmmo` (whole magazines only: a part-fired one stays; refunds uncapped, D15). Refused = alert only, so the ammo row's ±5 works through `repeatAction`.
- `RepairTools.jsx`: titled **Weapons, Tools & Repairs**; a kit tile (shown once Hardcore Metal Work is researched) above the tool cards: Armour and Weapon rows (`0/1 (n idle)`, no bulk buttons), the Ammo row (`[−5] [−] n / 50 [+] [+5]`) with a slim vertical orange bar (`role="meter"`) for the rounds left, and Health only below full.
- **Tests:** new `app/features/player/player.test.js` (11): the data; craft cap counting the queue; an equipped one still counts; equip/unequip move the idle pool; no idle = alert only; loading (first magazine full); +5 to the 50 cap with the single alert after; unloading keeps a part-fired magazine; save/load and old-save defaults; the kit on screen (equip, load, meter at 10, no health at full, no bulk on equipment); health shows at 200. `App.test` title updated. **384/384 pass**; lint clean.
- **Screenshot checked:** Armour `0 / 1 (1 idle)`, Weapon `1 / 1 (0 idle)`, Ammo `7 / 50` with ±5 and the orange bar at 6/10; stock tiles Pistol "all in use", Light Armour "1 idle", magazines 5.

> **Why this is good practice:** the kit reuses two patterns the game already trusts. Equipment has an idle pool like a machine (owned vs in use), and the ammo slot loads like a furnace's single fuel slot. Reusing a known shape means the rules (refunds, caps, one type per slot) are already proven, and the player already knows how the controls behave.

### 2026-12-27: Stage 11.5+ step B: bulk add (D47)
**Intent.** The user committed step A (`3f1ed2c`) and asked for step B. D25 proposals (one per pop-up): the `bulkManualAdd1` entry in `research.js`, its `researchSlice` line, and a header line for the new `bulkAdd` effect. Then code:
- every add/remove thunk returns whether it worked and takes `{ quiet }`;
- `repeatAction` does what it can (1..N), and if it can do none it acts exactly like the single button;
- `Stepper` and `SlotRow` grow `[−N]`/`[+N]` buttons, shown once researched and switched on in Settings.

Files: `research.js`, `researchSlice.js` (by proposal), `researchThunks.js`, the sites/inserters/attachments/drills/pumps thunks, `machines/common.js`, `MachineControls.jsx`, the panels that use it, `SettingsMenu.jsx`, `App.js`, tests.

**D25 proposals** (one pop-up each):
1. `bulkManualAdd1` in `research.js` after `metalwork1` (20 Inserter; title "Bulk Handling" and description are Claude's placeholders; `effects: [{ bulkAdd: 5 }]`; `visibleWhen: [{ countAtLeast: ['Firearm Magazine', 1] }]`): **accepted**
2. its `researchSlice` line: **accepted**
3. a `{ bulkAdd: 5 }` line in the `research.js` header: **accepted**

**Outcome.**
- **Change from the plan (simpler):** no thunk was edited. New `app/repeatAction.js`: `repeatAction(makeAction, n)` runs the action with a watching `dispatch`. Any action other than `addAlert` means the try worked; the first try passes its alert through (so "can't do even one" is exactly the single button), later tries drop theirs. This holds because every add/remove thunk checks first and dispatches only its alert when refused (checked: sites, labs, assemblers, inserters, Belt/Pipe/Pole Lanes, drills, pumps). Nested thunks (`loadSite` → `loadLab`) run through the same watcher.
- `selectBulkAmounts` (same file): the `bulkAdd` amounts of researched entries, smallest first. `applyEffect` accepts `bulkAdd` as a no-op (nothing to store).
- `BulkContext.js`: `useBulkAmount()` returns the amount, or null before the research or when switched off. `App.js` provides the setters too.
- `MachineControls.jsx`: `Stepper` takes `minusAction`/`plusAction`, `SlotRow` takes `addAction` (functions returning the thunk); they dispatch once for `[−]`/`[+]` and through `repeatAction` for `[−5]`/`[+5]` (aria-label "… (5 at once)"). The old `onMinus`/`onPlus`/`onAdd` props still work for controls with no bulk (the Power screen's test load).
- Callers switched: `Site.jsx` (machines, engines, Pipe Lanes, input/fuel/pack/ingredient slots), `Inserters.jsx`, `BeltConnection.jsx`, `PowerConnection.jsx`, `PatchDrills.jsx` (drills and fuel), `PatchPumps.jsx`.
- `SettingsMenu.jsx`: a "Bulk change" section once researched: an Amount dropdown (only 5) and a "Bulk buttons: shown/hidden" switch.
- `App.css`: bulk buttons are the same 24px square as the singles (11px text, orange outline), and a stepper with them uses a 3px gap. The first try (wider buttons) squeezed the blocked site tiles so "Clear trees" wrapped; fixed.
- **Tests:** new `app/bulk.test.js` (10): +5 with 3 idle places 3 quietly; can't do one = the same single alert and state as +; stops at the site cap; −5 removes what is there; slot +5 limited by stock and by the slot; the research appears at 1 magazine and gives [5]; buttons hidden before the research, then work; Settings lists 5 and hides them (the single + stays); no Settings section before. Research golden tables updated. **373/373 pass**; lint clean.
- **Screenshots checked:** a furnace site shows `[−5] [−] 1 / 10 (6 idle) [+] [+5]`, slot rows `[+] [+5]`, the Burner Inserter row with ±5; the Settings panel shows Bulk change → Amount 5, Bulk buttons: shown.

> **Why this is good practice:** the bulk button reuses the single button's own action, so it can never do something the single button would refuse; the rules live in one place. Returning success from each action is what lets the loop stop the moment one try fails, instead of guessing in advance how many will fit.

### 2026-12-27: Stage 11.5+ step A: Settings button (D47)
**Intent.** The user committed 11.5 (`a20c19e`), reordered research cards (`c12e02d`) and mapped the five sprites (`3cb1de3`). They proposed Settings, bulk add, a player kit and Shoot Trees before 11.6. Pop-up answers are logged as D47; the plan has four steps (A Settings, B bulk add, C player kit, D Shoot Trees), and the user commits each.
Step A adds a **Settings** top-bar button with a dropdown, dark at night, and moves the Softer nights switch into it. App also holds the per-browser `bulkAmount` and `showBulk` prefs in a `BulkContext` for step B. No data changes.
Files: new `Components/SettingsMenu.jsx`, `App.js`, `App.css`, the daylight test.

**Outcome.**
- New `Components/SettingsMenu.jsx`: a "Settings" top-bar button (not lit at night) with a dropdown (`role="dialog"`), closed by Esc, the button, or a click outside. It holds `SofterNightsToggle` under a "Night" label; the top bar no longer has the switch.
- New `Components/BulkContext.js`: the `bulkAmount` (5) and `showBulk` (on) per-browser prefs. `App.js` holds them with `useUiPref` and provides them; nothing reads them until step B.
- `App.css`: `.settings-menu`, `.settings-button.open` (orange underline, like Softer nights on), `.settings-panel` (z-index 900, the screens layer).
- **Tests:** new `SettingsMenu.test.js` (4: the switch moved; it still softens the night and is remembered; Esc / button / outside click close it; not lit at night). The daylight test still drives the switch directly. **363/363 pass**; lint clean.
- **Screenshot checked:** the panel opens under Settings with "Softer nights: off".
- **D29 check:** the user's five sprite mappings (`3cb1de3`) compile and resolve: Pistol, Repair Pack, Iron Stick, Firearm Magazine, Light Armour; files present.
- Note for screenshots: the test page lives at `/factory_clicker/zz_*.html` (the dev server's base path); at `/zz_*.html` it falls back to the game.
- ROADMAP: 11.5+ (A–D) inserted; 11.6–11.9 and Later updated (new gate questions, 11.8 shrinks, Bandolier and bulk upgrades listed).

> **Why this is good practice:** a settings menu gathers the choices about *how you play* (not *what you play*) in one place, so the top bar stays for game state. Starting with a step that moves an existing switch, and changes no rules, means the new menu is tested on its own before anything depends on it.

### 2026-12-23: Stage 11.5: Hardcore Metal Work (D46)
**Intent.** User committed D45 (`e210374`) and asked for 11.5.
**Asked** (pop-up):
- Factorio's recipes: **confirmed**.
- The Repair Pack needs circuits: **keep Factorio's** (it is craftable once Green Chips is done too).
- Craft tabs: Military tab plus Intermediates.

**D25 proposals** (one pop-up each; each item paired with its `ingredientsSlice` line):
1. Iron Stick `i5`: **accepted**
2. Firearm Magazine `m2`: **accepted**
3. Pistol: **changed to `m1`** ("pistol is m1 group")
4. Light Armour: **changed to `m4`**
5. Repair Pack: **changed to `p1`**, "the only item to go in this group"
6. `metalwork1` research (20 Iron Plate; Claude's placeholder description) and its `researchSlice` line: **accepted**
7. A `siteCleared` line in the `research.js` header: **accepted**

**Outcome.**
- `researchThunks.js`: the `siteCleared` condition.
- `Inventory.jsx`: Production tab gains `p1`; Military tab gains `m2` and `m4`. `m1` now also shows with HMW (not only Radar), so the Pistol isn't hidden. `m2`, `m4` and `p1` show with HMW.
- **Tests:** new `metalwork.test.js` (5: the data, appears at site 3, 20 Iron Plate unlocks the five, craft tabs, 1 Iron Stick craft → 2); research golden table updated. **359/359 pass**; lint clean.
- **Screenshot checked:** the Military tab shows Pistol, Firearm Magazine and Light Armour with costs. All five use the placeholder icon (D29 report given to the user; the user has matching files in `unsorted-images/`).

> **Why this is good practice:** the user's corrections (m1, m4, p1) came through the proposal pop-ups, not after the fact. That is the D25 protocol working as meant: the data stays the user's, and Claude only wires it up.

### 2026-12-23: Forest absorption ×4 (D45)
**Intent.** User committed 11.4 (`9178a56`): "attacks are way too frequent... make forest absorption rate quadruply stronger."
**D25 proposal:** `ROW_ABSORB` 15 → 60 in `src/data/pollution.js`, with a comment naming D45. **Accepted.**
**Outcome.**
- The forest-curve, emptying and screen tests now use the new number (60, 30 at 500 Wood, 15 at 1500, 120 for two rows). **354/354 pass**; lint clean.
- Note for the user: the other dials are the wave cost (4 per biter, Factorio's) and the 60 s cooldown, both in `src/data/enemies.js`. With 1 site cleared a wave costs only 4, so any pool left over still sets off small waves once a minute until it drains.

> **Why this is good practice:** a playtest that feels wrong is the best balance data there is. Because the number lives in one data file, the fix is one line, with the logic and its tests unchanged apart from the expected values.

### 2026-12-22: Stage 11.4: attack waves, harmless (D44)
**Intent.** User committed 11.3 and asked for 11.4. Waves are only an alert until 11.6.
**Asked** (two pop-ups):
- **Wave size:** the user's own rule, (sites)² capped at 50, fewer if the pool is lower. Claude clarified: count sites *cleared*; a wave sets off only when a full wave is affordable; it spends 4 per biter only.
- **Target:** weighted by pollution.
- **Warning:** none.

All in **D44**. This also settles the 11.3 follow-up about the user's 235 pool: with 1 site cleared a wave is 1 biter, so a big pool means more small waves (one per minute at most), not one huge one.

**D25 proposals** (one pop-up each, all **accepted**) to `src/data/enemies.js`:
1. `ENEMY_DEFS` with the Small Biter
2. `ATTACK_COOLDOWN_SECONDS` 60
3. `MAX_WAVE_BITERS` 50 and `maxWaveSize`

**Outcome.**
- New `features/pollution/attacks.js`: `checkAttack` (tick step 5b, after pollution), `sitesCleared`, `nextWaveSize`, `waveCost`, `cooldownTicksLeft`, `attackTargets` (polluters merged per location) and `pickTarget` (weighted; pure, takes the roll).
- `pollutionSources` entries now carry `loc`.
- `pollutionSlice.js`: `spendPollution`, `recordAttack`, `lastAttack` and `attacks` (saved).
- Pollution screen: an Attacks section ("A wave of 9 small biters comes when the pool reaches 36." / cooldown / before Gears) and the last attack.
- Alert: "Attack! 9 small biters attacked Site #1." It uses the default alert sound; no new sound files (a dedicated attack sound is left for the user to supply, like sprites).
- **Tests:** new `attacks.test.js` (8), plus a real-tick acceptance test in `pollution.test.js`. **354/354 pass**; lint clean.
- **Screenshot checked:** a pool of 40 paid 36 for 9 biters at Site #1, then the cooldown counted down from 60 s.
- **Known:** a wave needs a polluter to target, so a full pool with every machine idle waits.

> **Why this is good practice:** each rule (affordable, cooldown, tutorial, target) is a small pure function with its own test, and `checkAttack` only strings them together. The random pick takes its roll as an argument, so tests can choose the outcome instead of hoping for it. That is how games keep randomness testable.

### 2026-12-22: Stage 11.3: evolution (D43)
**Intent.** User committed 11.2 and asked for 11.3. No gate questions (Factorio's rules, D40).
**D25 proposals** (one pop-up each, all **accepted**, applied one at a time): new `src/data/enemies.js` with
1. `EVOLUTION_PER_SECOND` 0.000004
2. `EVOLUTION_PER_POLLUTION` 0.0000009
3. `EVOLUTION_PER_NEST` 0.002

**Outcome.**
- `pollutionSlice.js`: `evolution`, `evolutionFrom` (each source's unsquashed total) and `raiseEvolution` (× (1 − evolution)). Older saves get 0 through `mergeSaved`.
- `pollutionThunks.js`: `advancePollution` raises evolution every tick by time and by the pollution made. `evolutionShares` gives each source's percentage.
- Pollution screen: an Evolution line ("The enemy has evolved to 0.0040 (0.40%). From time 75%, pollution 25%, nests destroyed 0%.").
- **Tests:** 4 new (an idle game hour ≈ 0.0143; pollution counts even when absorbed; squashing never reaches 1; the screen). The real-furnace setup is now a shared helper. **345/345 pass**; lint clean.
- Not screenshotted: the line uses the same layout as the Forest line checked in 11.2.

**Follow-up (same session).**
- **Night:** the user asked for the Pollution button to darken at night, like Research and Softer nights. It is no longer `.lit-at-night`.
- **Pool pace:** after a short test playthrough, the user had **235 in the pool** and asked whether `ROW_HALF` should be 1000. Claude's numbers:
  - the halving point changes early absorption very little (after about 250 Wood: 10 /min at 500, 12 /min at 1000);
  - Burner Drills are the main source (12 /min each, nearly the whole forest's 15);
  - a save started during 11.1 had no absorption at all.
- **Decision (pop-up):** keep 15 /min and 500 Wood. The pace is settled at **11.4**, where the attack threshold and wave size decide what a pool like that means. Added to the 11.4 gate questions.

> **Why this is good practice:** storing each source's *unsquashed* total next to the squashed value costs three numbers, but keeps the "why" that Factorio shows (percent per source). Without it, the history couldn't be rebuilt from the final value.

### 2026-12-22: Stage 11.2: forest absorption (D42)
**Intent.** User committed 11.1 (`c9fd28e`) and asked for 11.2.
**Asked** (pop-up, with scale: row 1 has 246 trees, a Factorio tree absorbs about 0.06/min, a Burner Drill makes 12/min): `ROW_ABSORB` 15 /min, `ROW_HALF` 500 Wood (**D42**).
**D25 proposal:** new `src/data/pollution.js` with the two numbers. **Accepted.**
**Outcome.**
- `pollutionThunks.js`:
  - `forestRows` (rows of sites found);
  - `forestHealth` (H ÷ (H + Wood harvested));
  - `absorptionPerMinute` (capacity);
  - `absorbingPerMinute` (what is actually absorbed: capacity while there is a pool, else only what is made).
  - `advancePollution` now absorbs after adding.
- `pollutionSlice.js`: `absorbPollution` (never takes the pool below 0) and the `absorbed` total. 11.1 saves get `absorbed: 0` through `mergeSaved`.
- Pollution screen: the real Absorbed rate, and a Forest line ("1 row of forest can absorb up to 10.1 /min: 67% of full strength after 241 Wood harvested.").
- **Tests:** 4 new (the curve, rows, emptying the pool, the screen); the 11.1 furnace test now checks that the forest absorbs its 2/min; saving covers 11.1 saves. **341/341 pass**; lint clean.
- **Screenshot checked:** 3 Burner Drills (36/min) against 10.1/min absorbed after 241 Wood.

> **Why this is good practice:** the curve's two numbers live in a data file, so balancing is a one-line change that can't break the logic. Showing "what is absorbed" separately from "what could be absorbed" makes the screen honest when the pool is empty: the trees can't take pollution that isn't there.

### 2026-12-22: Stage 11.1: pollution made (D41)
**Intent.** User committed the Phase 11 plan (`9a7d2c5`) and asked for 11.1.
**Asked before building** (pop-up): where the button goes, when machines pollute, and the unit. Answers in **D41**.
**D25 proposals** (one pop-up each, all **accepted**, applied one at a time) added `pollution` (per minute) to `items.js`:
1. Stone Furnace 2
2. Steel Furnace 4
3. Electric Furnace 1
4. Burner Drill 12
5. Electric Drill 10
6. Boiler 30
7. Assembling Machine 1 4

**Outcome.**
- New `features/pollution/pollutionSlice.js` (saved: `pool`, `made`) and `pollutionThunks.js`:
  - `pollutionSources(state)` lists every polluter working now (pure; the tick and the screen share it);
  - `advancePollution` is the new **tick step 5b**, after machines.
- New `Components/PollutionScreen.jsx`: a top-bar button ("Pollution 24 /min"), and O opens the screen. It reuses the Power screen's grid and table styles.
- Absorbed shows 0 /min until 11.2.
- `store.js`, `persistence.js` (`pollution` saved; older saves start at 0, no migration), `simulateTick.js`, `App.js`.
- **Tests:** new `pollution.test.js` (8): data, working only, power speed, boiler load, drills, a real Stone Furnace adds 2/min in the tick, saving, the screen. **337/337 pass**; lint clean.
- **Screenshot checked:** two Burner Drills show 24 /min, and the pool rises while the game runs.
- **Known:** a furnace site's fuel use doesn't scale with machine count (existing model), but pollution per item made is still Factorio's.

> **Why this is good practice:** one pure function (`pollutionSources`) answers "who is polluting and how much". The tick adds it to the pool, and the screen shows it, so the display can never disagree with the simulation. Storing only the pool, and working the rate out fresh, also means a save can't hold a stale rate.

### 2026-12-22: Phase 11 restaged: pollution, enemies, attacks, repairs, military (D40)
**Intent.** User: the next phase brings pollution, enemies and evolution, attacks, captures and repairs, and military. They asked for it in parts, with anything that affects other work raised now and the rest left to its stage. Docs only.
**Asked** (two pop-ups):
- **Absorption:** the user's "generated − trees harvested" mixes units. The forest must also grow with rows and never reach 0, so Claude advised a half-point curve. Chosen.
- **Attacks spend the pool.** Chosen.
- **HMW timing:** at site 4 it would come long after attacks could start; moved to **site 3 cleared**.
- **Squashed evolution.** Chosen.

**Raised now:**
- D30 changes: nests from site 7.
- New tick step 5b.
- A new saved `pollution` slice, with no migration.
- Units are per minute in data.
- Attacks can come before HMW; harmless until 11.6, re-checked there.

**Outcome.**
- D40.
- ROADMAP Phase 11 rewritten as 11.0–11.9; the expansion map, mobile and art moved to Phase 12.
- ARCHITECTURE: step 5b and the pollution, evolution and attack model.
- Phase 11 gate questions per stage; Q11.1 updated.
- No code or data changed.

> **Why this is good practice:** questions that change the shape of the save, the tick order or the order of the stages are cheap now and expensive later, so they were asked first. Balance numbers can wait until the stage that uses them, when they can be tried in the running game.

### 2026-12-20: Smooth clock wipe for stacked crafts
**Intent.** User: the craft queue's clock wipe stutters when one tile holds several crafts of the same item. Display only; no mechanic or number changes.
**Found.** Two causes, both between crafts:
- In a x5 batch, the same element went from full back to empty, and its 50 ms transition played that as a fast backwards sweep.
- In stacked single clicks, the tile's React key was the first job's id, so the whole tile was rebuilt when that job finished, and the new sweep jumped straight to its first tick.
**Outcome.**
- `CraftQueue.jsx`: the sweep is now its own element (`.craft-wipe`) behind the picture, keyed by the single craft, so each craft starts a fresh one. The tile's key is now "nth tile of this item", so the tile survives from job to job (this also stops a click being lost if the tile was rebuilt half way through it).
- `App.css`: `.craft-wipe`, and a `craft-start` animation that glides from empty to the first tick.
- **Tests:** 2 new in `CraftQueue.test.js` (batch, stacked clicks); the App sweep test reads the new element. **329/329 pass**; lint clean.
- **Measured in a browser**, frame by frame, over 4 stacked Gears: the sweep goes full to empty in one frame each time, and the tile is never rebuilt.

> **Why this is good practice:** a React key says "this is the same thing as before". Each craft is a new thing, so it gets a new key; the tile is the same thing, so it keeps its key. Getting that right fixes animation glitches at the source, with no timers.

### 2026-12-20: Beginner's guide (D39)
**Intent.** User: getting a furnace onto a site is overwhelming for beginners, because the early research is hidden behind the Research screen, and nothing tells the player to craft the Stone Furnace.
**Asked before building** (pop-up): the shape, position, highlighting and hiding. Answers in **D39**.
**Found (traps in the early game):**
- After the Hammer, the Research screen says "Nothing to research right now" until a furnace is crafted.
- The furnace recipe is under the Production tab, but the Craft panel opens on Intermediate Products ("Nothing to craft here yet.").
- Mined ore must be moved from the patch's box to the inventory by clicking it.
- Site 1 gives exactly 5 Wood and the first research costs all 5, so fuel needs Site 2's trees.
- A leftover odd Stone in a furnace locks the recipe.
**Outcome.**
- New `features/guide/guideSteps.js`: `guideStep(state)` works out the step from the game state. No step counter is stored, so it can't get stuck or out of order. Amounts come from the data files.
- New `features/guide/guideSlice.js`: saves only `hidden` and `spotlightSeen`. Older saves get the defaults; save version stays **4**.
- New `Components/Guide.jsx`: the card, `useGuideMark()` for the outline, and the spotlight. `InstantResearch` is now exported from `Research.jsx`, so the card and the screen share one component.
- Outline hooks in the ore buttons, patches, machine controls, inventory and sites. `src/data` untouched.
- **Tests:** new `Guide.test.js` (10), including a "player" who only clicks what is outlined and gets from a new game to Gears. **327/327 pass**; lint clean.
- **Screenshots checked:** spotlight (1400 and 700 px wide), craft step, load step. Fixed: "Reset game" stayed lit above the spotlight, and the lit hole overlapped "Trees left".
- **Known:** outlines darken with the factory at night; the card stays lit. The guide's wording is Claude's, for the user to review.

> **Why this is good practice:** a tutorial that reads the game state, instead of counting steps, copes with players who do things in their own order, reload, or already know part of it. Testing it with a player who only follows the outlines proves there are no dead ends.

### 2026-12-20: Deployment walkthrough (no code changed)
**Intent.** User asked to be talked through deploying the current game by cPanel File Manager. Claude does not deploy (D1).
**Found.**
- `npm run build` only writes the local `build/` folder. Nothing goes live until its contents are uploaded to `factory_clicker/` on the server.
- A trial build of `e431d15` into a temporary folder compiled, and loaded in a browser at `/factory_clicker/`. 317/317 tests pass. `testMode` and `speedMode` are off.
- The live page is the 2025-06-21 build. The legacy game never used localStorage, so there are no old saves to migrate.
- The server caches files for up to an hour (`max-age=3600`), so a hard refresh may be needed after uploading.
- T1 (Reset button) is still in the build; reported to the user.
- Jest 27 here ignores `--shard` (both halves ran the whole suite).

> **Why this is good practice:** keeping the old folder under another name makes a release reversible in seconds, and a trial build finds build-only problems before players do.

### 2026-12-19: Pause (D38)
**Intent.** User: "please add the ability to pause the game."
**Asked before building** (pop-up): the control (button + Space), what works while paused (plan while paused), and whether the pause is saved (no). Answers in **D38**.
**Found:** the loop already had `isPaused` (the hidden-tab pause of D34 and the debug panel's `debug.paused`). The only timers outside the loop are alerts and autosave (UI and saving), so pausing freezes the whole simulation.
**Outcome.**
- New `Components/PauseControl.jsx`: `PauseButton` (amber while paused, `aria-pressed`, `.lit-at-night`), the Space handler, `PausedBanner` (`role="status"`, lit at night) and `selectPaused`.
  - Space calls `preventDefault` on keydown and keyup, so it never presses the focused button or scrolls. It ignores key repeat, typing in fields, and Ctrl/Alt/Cmd.
- `App.js`: the button goes in the top bar after Softer nights; the banner goes under the top bar.
- `App.css`: `.pause-button`, `.pause-button.paused` and `.paused-banner`.
- `debugSlice`: comment notes the shared flag.
- **Tests:** new `PauseControl.test.js` (5 tests: button and banner, Space from a focused button, Space repeat, ignored while typing or with Ctrl, not saved, no ticks while paused and no catch-up after). **317/317 pass**; lint clean.
- **Screenshot checked:** Space in the running game shows "Resume" in amber and the banner.

> **Why this is good practice:** pausing is just "the loop runs no ticks", and that only works because every game timer goes through one loop (Phase 3). There's no list of separate timers to stop. Keeping the pause out of the save is the same reasoning as D34: the world state is saved, but how the player was looking at it isn't.


### 2026-12-19: Stage 10.4: inserters and belts for assemblers (Phase 10 done)
**Intent.** User committed 10.3 (`20bba6c`) and asked for 10.4.
**Asked before building:** the 20% inserter fill (D21) is less than one craft for an assembler slot, so small sites would stall. Claude worked out the numbers and asked in a pop-up; the user chose **20%, but at least one craft** (D37).
**Outcome.**
- **`locations.js`:** `feedTarget` gives assembler sites `slots: { item: { have, limit, perCraft } }` in recipe order; `deliver` has a `'slots'` target (`changeInputs`).
- **`insertersThunks.js`:** `chooseLoad` fills each slot in turn to `max(limit × 0.2, perCraft)`. The delivery check uses the slot's own limit, so a removed machine returns what no longer fits.
- **`beltsThunks.js`:** `BELT_PURPOSES = ['furnace', 'assembler']`.
- **`Site.jsx`:** the assembler panel shows **Inserters** and **Belt connection**; Repurpose also waits for inserters to be removed.
- **Tests:** 3 new: the fill rule (1 machine on Electronic Circuit: 1 Iron Plate + 3 Wire; 10 machines on Gear: 4), the **Phase 10 acceptance** (a powered site plus a Burner Inserter turns 10 Iron Plate into 5 Gears), and a Belt Lane carrying the bank. **312/312 pass**; lint clean.
- **Screenshot checked:** inserter-fed, belt-connected, powered assembler; Gears arrive in the inventory, and the single Burner Inserter is the bottleneck (the note says so).

> **Why this is good practice:** the inserter code didn't need a new mode, just a third kind of slot next to "input" and "packs" in the location adapter. That adapter was built in Phase 7 so inserters would "work unchanged for sites, patches, and later assemblers", and here that paid off. The fill-rule question shows the value of running a rule's numbers in the new setting before reusing it.


### 2026-12-19: Stage 10.3: assembling
**Intent.** User committed 10.2 (`2e1b365`) and asked for 10.3.
**Outcome.**
- **`sitesThunks`:** new `assemblerStep`, called from `machineStep`. It is the furnace model with electric speed:
  - one craft at a time per site; each tick adds machines × `electricSpeed` work;
  - a craft needs `cycleWork` = craftTime ÷ machineSpeed seconds (Gear: 0.5 ÷ 0.5 = 1 s with one machine);
  - one craft's ingredients are taken at the start (lost if a machine is removed mid-craft, D18);
  - it pays `multiplier` (default 1) into the bank and starts the next craft straight away.
- **Glow and note:** new `assemblerStatus` and `assemblerSiteNote`, in the order power → working → bank full → ingredients. Same glow classes as furnaces and labs: `fuelReq` = no power (as on Lab sites), `active`, `outputFull`, `inputReq`.
- **`sitesSlice`:** `advanceLabCycle` renamed **`advanceCycleBy`**, now shared by labs and assemblers.
- **`consumers.js`:** a `SITE_CONSUMERS = ['lab', 'assembler']` list. Assembling Machine 1 draws 75 kW while crafting and 2.5 kW idle, and counts for "No power" notes.
- **`Site.jsx`:** the assembler panel has a progress bar, a note and a glow tooltip.
- **Tests:** 7 new assembler tests: 1 s Gear, 2 machines twice as fast, Wire ×2, no power, glow and notes, demand 5 → 150 kW, mid-craft loss. **309/309 pass**; lint clean.
- **Screenshot checked:** 2 powered machines turned 4 Iron Plate into 2 Gears in the bank; the note reads "Each craft needs 2 Iron Plate."; the power site produces 5 kW (idle drain).

> **Why this is good practice:** the assembler step is the furnace's loop with the lab's power rule. Nothing new had to be invented, which shows the machine model is genuinely shared. Renaming `advanceLabCycle` the moment a second kind of site used it keeps names honest: a name that says "lab" on assembler code would mislead the next reader.


### 2026-12-19: Stage 10.2: assembler sites
**Intent.** User committed 10.1 (`832e355`) and asked for 10.2.
**Outcome.**
- **`sitesSlice`:** a new saved site field **`inputs`** `{ item: amount }`, one slot per ingredient, with the reducer `changeInputs` (the shape of a lab's `packs`). Old saves read it as `inputs || {}`.
- **`sitesThunks`:**
  - `isAssemblerSite`, `siteInputs`, `recipeCost`, `isFluidItem` (from `isFluid` in ORE/FLUID/INGREDIENT defs) and `slotLimit` = machines × per-craft amount (Q10.6).
  - `availableRecipes` for assemblers: unlocked items with `isCraftable: true`, in items.js order. A recipe with a fluid ingredient is excluded unless the machine has **`takesFluids`**. That is a new data flag for Assembling Machine 2 later, needing a D25 proposal.
  - `chooseMachineType` accepts `isAssembler` types (purpose `'assembler'`). `chooseRecipe` is blocked while any slot holds something.
  - `loadSite` → `loadAssembler` adds 1, up to the slot limit. `removeMachineFromSite` refunds each slot down to (machines − 1) × per-craft.
  - `siteStatus` gives `''` and `machineStep` returns early for assembler sites until 10.3.
- **`locations.js`:** an assembler site gives inserters no `inputName` (its slots come in 10.4), so it can't fall into the furnace's single-input path.
- **`Site.jsx`:**
  - The menu gains "Assembler" (revealed by `automation1`), with a machine-type sub-menu like Furnace's (now `MACHINE_TYPES` per purpose).
  - A new `AssemblerSite` panel: the glow tile, the stepper, the recipe `IconPicker`, the Ingredients `SlotRow`s, `PowerConnection`, the bank and Repurpose. Inserters and Belt Lanes are not shown until 10.4.
  - The output bank became a shared **`BankRow`**, used by furnace and assembler sites.
- **Tests:** new file `assemblers.test.js` (9 tests: unlock, recipes, slot limits, loading, refunds, recipe lock, no running yet, repurpose, menu and panel). **303/303 pass**; lint clean.
- **Screenshot checked** (every item unlocked, 2 machines, Electronic Circuit): Wire 4 / 6, Iron Plate 2 / 2. With everything unlocked the recipe picker is 30 icons in 10 rows: tall, but the existing pattern. Offered to the user rather than changed.
- **Data note (reported, not fixed, D9):** `"Lubricant"` (an ingredient of Express Transport Belt) has no definition in `items.js`, so it can't be recognised as a fluid. It doesn't matter yet, because Express Transport Belt is `isCraftable: false`.

> **Why this is good practice:** the assembler reuses three proven pieces: the furnace's site flow, the lab's multi-slot input, and the shared controls. So the new code is mostly rules, not plumbing. Turning the bank row into one component is the "rule of three" moment: a second copy is the signal to share it before a third appears.


### 2026-12-19: Stage 10.1: Assembling Machine 1 data (D25)
**Intent and outcome.** Three D25 proposals, one per pop-up:
1. **`items.js`:** `"Assembling Machine 1"`: 3 Electronic Circuit + 5 Gear + 9 Iron Plate, 0.5 s, `isMachine`, `isAssembler` (new flag), `machineSpeed: 0.5`, `energy { idle 2.5, active 75 }`. **Accepted with a change:** group **`p5`, before the Lab** (I had proposed a new `p6`).
2. **`ingredientsSlice`:** `{ count: 0, unlocked: testMode, idleCount: 0 }`, before Lab. Accepted.
3. **`research.js`:** `automation1` effects are now `[{ unlock: 'Assembling Machine 1' }, { unlock: 'Long Inserter' }]`; the Phase 10 comment is gone. Accepted.
- Tests: `research.test.js` follows the new Automation effects. `researchData.test.js` now also checks that every `unlock` target has a **slice line** (ingredients or ores). That catches the F15 crash: the old check only looked at `items.js`. **294/294 pass**; lint (`--ext .js,.jsx`) clean.
- **Sprite (D29):** no image for `Assembling Machine 1`, so it shows the placeholder (craft menu, inventory, Automation's Unlocks tile).

> **Why this is good practice:** the new flag `isAssembler` follows `isLab` and `isFurnace`, so the code can ask "what kind of machine is this?" the same way for every machine. The extra slice check turns a crash the player would hit at research time into a test failure the developer sees straight away.

### 2026-12-19: Phase 10 started: gate questions and stage plan
**Intent.** User committed the research-screen work (`3621338`) and asked to start Phase 10 (assemblers).
**Outcome.**
- Gate questions asked by pop-up, with answers in **D36**.
- Claude found two things in the code. First, `isCraftable` already marks the hand-craftable recipes, and fluids carry `isFluid`. Second, a furnace site has one `input`, while Lab sites hold a map of packs that inserters fill in turn: that is the model for assembler ingredients.
- **Mistake and lesson.** Claude asked Q10.5 (10 per machine), and only afterwards checked the recipes. Seven hand-craftable recipes need more than 10 of one ingredient per craft (the Stack Inserter at 15/15, Belt Lanes 50, Pipe Lane 100, Pole Lane 50), so a small site could never craft them. The user rightly said this was not thinking ahead, scrapped the answer, and set the slot size to **machines × per-craft amount** (Q10.6). **Lesson:** before offering a number or limit as an option, check it against all the data it will apply to, and put any edge cases in the question itself.
- ROADMAP: Phase 10 split into stages 10.1–10.4.

> **Why this is good practice:** gate questions settle the design before any code exists, when changing your mind costs nothing. Checking a proposed limit against every recipe first is a quick search, and it spares the player an "it never runs" bug that would be hard to spot.


### 2026-12-19: Science-pack tiles count down the packs still needed
**Intent.** User: the pack tiles on a lab research card should show how many science packs remain to complete it, not the total.
**Outcome.**
- `Research.jsx`: a new `PackTiles` component shows packs per unit × `unitsLeftToStart` (units not done and not running in a lab). A lab uses a unit's packs when it starts that unit, so packs already in a running unit no longer count. If a unit is lost when a lab is removed, it goes back into the count. The label reads "Red Science: 9 still needed". The tooltip gives the sum and the units done.
- `PackTiles` is its own component so it can read one number from the store with `useSelector`, because a hook can't be called inside the cards' `map`.
- Test: Automation's tile goes from 10 to 9 once a lab starts a unit, and no other research's tile changes. **294/294 pass.**
- **Lint finding.** The lint command used in this journal, `npx eslint src --max-warnings=0`, only checks **`.js`** files under ESLint 8.57, so it never checked the `.jsx` components. A JSX syntax error got past it during this change; the tests caught it. Use **`npx eslint src --ext .js,.jsx --max-warnings=0`** from now on. It is clean today.

> **Why this is good practice:** a countdown shows what the player still has to do, which is the decision they're making ("do I have enough packs coming?"). Counting from the same `unitsLeftToStart` the labs use means the card can't disagree with what the labs actually do. The lint finding is a reminder that a check you rely on should be shown to fail on a known error at least once.

### 2026-12-19: Research tile numbers use the hand-craft queue style
**Intent.** User: the number on each research tile is hard to read over its icon. They had asked for the hand-crafting number style. My mistake: I had copied the craft **menu** tile's corner number (11px, grey, top-right). That sits clear of the icon in an 80px menu tile, but lands on the icon in a 46px research tile. Pop-up: the user chose the **craft queue** style.
**Outcome.** Research tiles (science packs, Requires, Unlocks) now use the queue's own `.item-count` class (bold 14px, white, black outline, bottom-right), not a copy. `.pack-tile-count` is removed. Screenshot checked: 5, 100, 1, 128 and 10 are all readable. **294/294 pass, lint clean.** Temporary seed page deleted; the dev server Claude started has been stopped.
**Lesson.** When the user names an existing style to copy, reuse its class and check it in the new setting (here, a smaller tile). If two styles could match the name, ask which one.

> **Why this is good practice:** reusing the queue's class instead of a look-alike copy means the two can't drift apart. A number drawn over a picture needs an outline or shadow to stay readable whatever colours are underneath; that is why game UIs outline their stack counts.

### 2026-12-19: Pre-lab research cards restyled to match the lab cards
**Intent.** User: make the pre-lab research cards match the lab cards: the same width, and "Requires X" shown as item images like the lab cards' Red Science tile.
**Outcome.**
- `Research.jsx`: the pre-lab card is still one big button (click to research; green = affordable, red edge = not yet). It drops its extra wrapper div and shows left-aligned title and text, then a **Requires** row of item tiles (sprite, amount in the top-right corner; `aria-label` "5 Wood"). The row reuses `.research-unlocks`, `.pack-tiles` and `.pack-tile`. The "Use …" / "(Requires …)" text line is gone; the colour still shows affordability. The lab card's inline 10px margin moved into CSS.
- `App.css`: `.screen .research-card` is now `width: calc(100% - 20px)`, `margin: 10px`, `box-sizing: border-box`. Before this, the lab cards stuck out past the column, because their padding was added to `width: 100%`. `.instant-research` gives the lab card's 15px normal-weight left-aligned text. The panel label is dark on the green card. `.pack-tile-count` has `z-index: 1` and a dark text shadow, so 3-digit amounts sit above the sprite.
- Test: Stone Furnace's "5 Wood" tile; the card is disabled until there are 5 Wood. **294/294 pass, lint clean.** Before/after screenshots checked (a temporary seed page, since deleted; the dev server Claude started has been stopped).

> **Why this is good practice:** the two card types now share the same CSS classes rather than look-alike copies, so a future tweak to the tile style changes both at once. `box-sizing: border-box` is the usual fix for "width 100% plus padding overflows": the padding is counted inside the width.

### 2026-12-19: Mapping code for more research images (D29)
**Intent and outcome.** The user mapped the first six images themselves and added eight more. Gave them the import and `researchImages` lines for the four that match research in `research.js`: `electronics`, `greenScience`, `turrets`, and `steelTools` (from `steel-axe.png`). The other four (`armor-making`, `fast-inserter`, `physical-projectile-damage-1`, `weapon-shooting-speed-1`) have no research yet, so their keys are suggestions only. No code changed by Claude.

### 2026-12-19: Research icons and unlock tiles on lab research cards
**Intent and outcome.** User: an image inside each lab (post-labs, Factorio) research card, and icons of what it unlocks beneath the text, styled like the science-pack tiles. They added `src/Components/Images/steel-processing.png` (not mapped; D10: the user maps it).
- `images.js`: a separate `researchImages` map keyed by **research id** (not title, not item name), empty, plus `getResearchImage(key)` falling back to the placeholder.
- `Research.jsx` lab cards: a head with the 64px research icon beside the title, description and units line; an **Unlocks** row of tiles built from the effects (`unlock` and `unlockTool`: the item's sprite; `toolWear`: the tool with "5×"; nothing shown for researches with no effects yet); then the pack tiles and button; the progress bar beneath. Instant researches are unchanged.
- Test: icons and unlock tiles (Long Inserter, Steel, Hammer 5×). **293/293 pass, lint clean.** Screenshot of the open Research screen (opened by sending T to the game in a frame from the temporary seed page): Automation, Steel Processing and Military cards as described.
- **Sprites (D29):** six user images are unmapped and need entries in `researchImages` (key = research id): `automation1` → `automation-1.png`, `steel` → `steel-processing.png`, `military1` → `military-1.png`, `logistics1` → `logistics-1.png`, `optics` → `optics.png`, `walls` → `stone-walls.png`. Still with no image: `greenScience`, `turrets`, `electronics`, `steelTools`; `'Hammer'` (shown in Steel Tools' unlock tile) has no image in `images`. The file names are kebab-case, while the convention is snake_case: it works, but `steel_processing.png` would match.

> **Why this is good practice:** research icons get their own map keyed by research id, because "Steel" the item and "Steel Processing" the research are different things that would otherwise fight over one key. Building the unlock tiles from the `effects` data, not a hand-written list, means a research shows its unlocks the moment its effects are filled in, with no UI change.


### 2026-12-19: 9.4 follow-up: Steel Chests trigger, automation1, Steel Tools, pack tiles, amber flash
**User feedback (fair, logged):** the user had asked to be told if their Steel Chests design broke the pattern. I flagged the new trigger in the proposal and the reply, but built it anyway. **Lesson:** when the user says "tell me if this breaks the pattern", stop and ask *before* building, not after. They then chose to keep the inventory-cap trigger, without the Steel Processing requirement ("so the player sees a reason to aim for steel").

**Explained to the user:** research effects *add* to storage caps (`addStorage`), they don't *set* them. Crates take Ores 30 → 50, Iron Chests 50 → 500; Steel Chests adds 4,500 (→ 5,000) and 9,000 to Ingredients (1,000 → 10,000).

**User edits found:** `automation` renamed `automation1`; new `electronics` (requires automation1) and `steelTools` (requires steel). **Their `requires: [automation1]` / `[steel]` were unquoted, which would have stopped `research.js` loading (the game would not start).**

**D25 log:**
1. Quote the two `requires` ids (crash fix). **Accepted.**
2. `steelTools` effects `[{ toolWear: { Hammer: 0.2 } }]` (the Hammer lasts 5×). **Accepted.**
3. `researchSlice`: `automation` → `automation1`; add `electronics`, `steelTools`. **Accepted.**
4. `storage3` `visibleWhen: [{ oreAtStorageCap: true }]` (Steel Processing requirement removed). **Accepted.**

**Outcome.**
- `toolWear` modifier (`modifiersSlice.multiplyToolWear`, `selectToolWear`, `selectCorrodeRate`), used for every tool's wear: the craft planner (Hammer) and `decrementDurability` callers (Axe, Pickaxe), so later tool upgrades need only data.
- Save **v4**: migration renames `automation` → `automation1` in `unlockables`, `labResearch` (active, unitsDone) and any Lab cycle in progress. Tested.
- Research cards: one **pack tile** per pack type (craft-tile look: slot, 30px sprite, total needed in the top-right corner, 11px), the Start button beside it, the progress bar beneath (user's choice: total packs needed, bar kept).
- **Amber flash, v2 (user's request):** the button itself now turns amber and back. An amber copy of the button's face (`.attention-flash`, `aria-hidden`, clicks pass through) is laid exactly over it on a layer above the night (850 > 800) and fades in and out once a second. At night the grey button beneath darkens, the amber copy doesn't. Reduced motion: steady amber. The ring is gone.
- Tests: Steel Chests (cap alone), Steel Tools (Gear wears 0.3 not 1.5), the rename, migration v4, pack tiles. **292/292 pass, lint clean.** Screenshots: day (amber ↔ grey), night (amber over a dark button, steady amber under reduced motion).

> **Why this is good practice:** renaming an id that is stored in saves is a *data migration*, not just a find-and-replace. Without one, anyone who had started Automation would silently lose their progress. Small, tested migrations are how long-lived games change their data without punishing existing players.


### 2026-12-19: Stage 9.4 the first lab researches; Phase 9 closes
**Intent.** The user committed D34 (`040bd83`) and added 7 root pack researches to `research.js` (`steel`, `military1`, `logistics1`, `optics`, `walls`, `greenScience`, `turrets`) and a new Automation description. They chose **empty effects with a comment** naming Factorio's unlocks (the items don't exist yet; unlocking a missing item crashes, F15/F23). They now want to flesh out the *results* of research: the new mechanics (assemblers, military/combat, light, defences) rather than more research entries.
- **Review of the user's entries:** fields match the template; all `requires: []`; pack names correct. **Missing:** their `researchSlice` lines (no crash, but they could never appear).
- Plan: D25 proposals (slice lines; unlock comments), then a data-integrity test (every unlock names a real item, every `requires` id exists, every research has a slice entry, pack researches have their fields), then close Phase 9 and ask how to order the new mechanics.

> **Why this is good practice:** data typos have bitten this project three times (F15, F23, F24), always found by reading. A test that walks every research entry and checks its names against the real item list turns "remember to check" into "the build tells you", which matters more as the user writes more of the tree themselves.

**D25 log (each its own pop-up):**
1. `researchSlice`: lines for `steel`, `military1`, `logistics1`, `optics`, `walls`, `greenScience`, `turrets`. **Accepted.**
2. `research.js`: a `// Factorio: …` unlock comment on each lab research. **Accepted.**
3. `steel` effects `[{ unlock: 'Steel' }]` (Steel already existed, with its furnace recipe). **Accepted.**
4. `research.js` `storage3` "Steel Chests" (**user's design**: after Steel Processing, once inventory hits max (500), costs 128 Steel, caps to 5,000 / 10,000; placed after `labs`, above the Factorio tree): `cost: { Steel: 128 }`, `addStorage: { Ores: 4500, Ingredients: 9000 }`, `visibleWhen: [{ researched: 'steel' }, { oreAtStorageCap: true }]`. **Accepted.**
5. `researchSlice` `storage3: { isVisible: false, unlocked: false }`. **Accepted.**
6. `automation` effects `[{ unlock: 'Long Inserter' }]`. **Accepted.**

**Pattern notes told to the user (they asked to be told what breaks the pattern):** (a) the chest researches never had a "storage full" trigger, so a new condition `oreAtStorageCap` was added (code, like `laneCapReached`); "max (500)" read as an *ore* at its cap (ingredients cap at 1,000 then); (b) research adds to caps, so 5,000 / 10,000 are written as +4,500 / +9,000 (always correct, because 500 is only reachable after both earlier chests); (c) no chest research raises the Machines cap (20), and Steel Chests doesn't either.

**Outcome.**
- New `researchData.test.js` (6 tests): slice lines, effect names, cost names, condition names, the lab-research template, `requires` names and loops. Each lists every problem found at once.
- `research.test.js`: the golden table now skips lab researches (the user's new tree, checked by the data test) and includes `storage3`; new tests for Steel Chests (5,000 / 10,000) and the two real effects. `labResearch.test.js`: completing Automation unlocks Long Inserter.
- Research screen: each lab card's button is named for its research ("Start Automation"), needed once there were 8 cards, and clearer for screen readers.
- Sprites (D29): `'Steel'` and `'Long Inserter'` are already mapped. A Steel Chest sprite sits in `unsorted-images/32px-Steel_chest.png`, but Steel Chests is a research, not an item, so nothing needs mapping.
- **289/289 pass, lint clean.**
- **Next (user's choice, 2026-12-19):** build the *results* of research. **Assemblers first** (Phase 10); light, defences and military follow (order not yet set).


### 2026-12-19: Catch-up and offline progress removed (D34)
**Intent and outcome.** User: "remove the idle tab catchup / offline catchup from the game and the plan. The user needs to be present in the game, as enemies will attack."
- `constants.js`: `MAX_CATCH_UP_MS` (10 min) → `MAX_FRAME_GAP_MS` (1 s, ordinary hiccups only).
- `gameLoop.js`: elapsed time per frame capped at 1 s, backlog capped at one gap × the debug speed (so speeds 10 and 100 still work); new `reset()`.
- `useGameLoop.js`: paused while `document.hidden`; on return, `reset()` instead of catching up. Without the pause, a background tab would keep running at the browser's throttled rate and lose time unevenly, so "not present = stopped" is the consistent rule.
- Comments: `simulateTick.js`, `daylight.js`, `persistence.js` (`savedAt` kept, not used for time away).
- Plan: ROADMAP Phase 11 (offline progress struck out), the phase table, 8.10 and the tick-loop note; ARCHITECTURE tick contract and saving; F8 marked moot. D3 and D14 superseded in part by D34.
- Tests: the 10-minute catch-up test replaced by "no catch-up", plus `reset()` and debug-speed tests. **281/281 pass, lint clean.**

> **Why this is good practice:** the fixed-timestep loop makes this a policy change, not a rewrite: the loop already decides how much real time becomes game time, so "time away doesn't count" is one cap and one pause rule. Writing the reason (enemies) into the decision log matters, because "why doesn't my factory run in the background?" is the first question a future contributor, or player, will ask.


### 2026-12-18: Research button flashes amber when it needs the player
**Intent and outcome.** User request: flash the Research button amber when research is affordable (pre-lab) or no lab research is selected (post-lab), visible at night while the button itself still darkens.
- `ResearchScreen.jsx`: `selectReadyCount` (exported) and a new `selectNoResearchChosen` (a Lab site exists, a pack research is visible and not done, none active). Either one shows an `.attention-ring`. Read as "either, at any time": an affordable instant research still flashes after labs exist. The button's accessible name says why ("Research (1 ready)", "Research (no research selected)").
- `App.css`: `.attention-ring` is an absolutely placed amber border and glow on its own layer (z-index 850, above the night's 800, clicks pass through), pulsing once a second; steady (no animation) under `prefers-reduced-motion`. The button stays below the night, so it darkens.
- Tests: 2 new (pre-lab affordable; post-lab unselected, cleared by Start). **279/279 pass, lint clean.** Night screenshot (tick 8900): dark button, amber ring visible.

> **Why this is good practice:** the ring is a separate layer, so "is it lit at night?" is decided for the signal, not the whole button. That is exactly what the user asked for. Respecting `prefers-reduced-motion` matters for anything that flashes: some players get headaches or worse from blinking UI, and the steady ring still carries the message.


### 2026-12-18: Research complete plays unlock.wav
**Intent and outcome.** The user asked for `unlock.wav`, not `cannot.wav`, when research completes.
- `addAlert(text, sound = 'cannot')`: `notifications.playAudio` now holds the sound's name (or false) instead of `true`. The sound is not stored on the message.
- `AudioPlayer.jsx`: one `<audio>` per sound (`SOUNDS = { cannot, unlock }`), rewound before each play.
- `labsThunks` `completeResearch` alerts with `'unlock'`. Instant researches still make no sound (they never alerted); every other alert keeps `cannot.wav`.
- New test in `labResearch.test.js`. **277/277 pass, lint clean.**

> **Why this is good practice:** the sound is chosen where the event happens (the thunk knows that this is good news) and played in one place (the player). Adding a third sound later is a new file plus one entry in `SOUNDS`, with no new flags or components.


### 2026-12-18: Stage 9.3 the lab research engine
**Intent.** The user committed 9.2. Build the lab research engine (D32, D33):
- a saved `labResearch` slice (`active`, `unitsDone`); a `startResearch` action; the Research screen shows pack researches with a Start button and progress;
- `labStep` for Lab sites (tick step 5): advance the shared cycle at the power satisfaction, count units, complete the research and apply its effects; start a unit when there is an active research, power, enough packs and units left (counting units in progress at other sites);
- visibility: pack researches appear once a Lab site exists and all `requires` are done (moved here from 9.4, since nothing can start without it). 9.4 becomes the user's tree entries;
- **D25 log:** (1) `research.js` `automation` (10 × 1 Red Science, 10 s, `requires: []`, `effects: []`). **Accepted.** (2) `researchSlice` `automation: { isVisible: false, unlocked: false }`. **Accepted.**

> **Why this is good practice:** a research that takes time stores its progress in game state, not in a component, so it saves, survives a reload and runs during offline catch-up like everything else in the tick. Keeping the *choice* (which research is active) apart from the *work* (labs adding units) means a queue could be added later without touching the labs.

**Outcome.**
- New `features/labs/`: `labResearchSlice.js` (saved: `active`, `unitsDone`), `labsThunks.js` (`startResearch`, `labStep`, `unitWork`, `unitsLeftToStart`, `hasPacksFor`), `labResearch.test.js` (12 tests).
- `sitesSlice`: `startLabCycle` (the unit remembers its research) and `advanceLabCycle` (work scaled by power). `machineStep` runs `labStep` for Lab sites. Glow: red = no power / no packs / not enough for the next unit; green = researching; amber = no active research or nothing left to start. The note shows "Researching Automation: n / 10 units".
- `researchThunks`: pack researches appear with `labSitePlaced` + `requires` (`visibilityOf`); `applyResearch` refuses them; `applyEffect` exported for the engine; `canAfford` tolerates no cost.
- Research screen: pack cards (cost per unit, progress bar, Start / Resume / Researching; orange edge on the active one). The "ready" badge counts instant researches only. Lab site: a unit progress bar.
- Save: `labResearch` added to the saved slices (old saves get the empty default; no migration).
- **Caught by the tests:** my first glow order made an empty Lab site amber when no research was active, breaking the 9.2 rule (red with no packs). Restored.
- **276/276 pass, lint clean.** Screenshot: 2 labs on Automation, green glow, unit bar, 4 / 10 units, the power site producing 120 kW. Dev server (PID 10548) stopped; temp files deleted.


### 2026-12-18: Stage 9.2 Lab sites
**Intent.** The user committed 9.1 (`3dbd070`) and mapped the sprites themselves (`'Lab'` → `lab.png`, `'Red Science'` → `red_science_pack.png`). Build Lab sites (ROADMAP 9.2):
- "Lab" in the site menu once `labs` is researched; Labs from the idle pool, the shared machine cap, repurposing (D8).
- A science-pack store per site (`site.packs`, every `isSciencePack` item): hand + and inserters (20% fill, D21). **Limit: 10 per lab, per pack type** (user's choice, 2026-12-18: the furnace input rule, `BUFFER_PER_MACHINE`). Removing a lab refunds packs above the new limit.
- Power: Labs are electric consumers (60 kW working, 0 idle, from the data); a Pole Lane connects the site.
- Layout accepted as previewed: Lab tile + stepper, pack slots, inserters, power connection, a note; no recipe, fuel, bank or Belt Lanes (D28). Glow: red = no power / no packs, amber = ready (nothing to research until 9.3).
- Files: `sitesSlice.js`, `sitesThunks.js`, `inserters/locations.js`, `insertersThunks.js`, `power/consumers.js`, `Site.jsx`, a new `labs.test.js`.

> **Why this is good practice:** the inserter code never asks "is this a furnace or a lab?". It asks the location adapter what it can take. Adding a new kind of target therefore means one new branch in the adapter, not edits scattered through the inserter logic. That is the payoff of the adapter written in Phase 7b.

**Outcome.**
- `sitesSlice`: `packs` on every site, plus a `changePacks` reducer (old saves read `packs || {}`; no migration).
- `sitesThunks`: `chooseLab`, `LAB`, `isLabSite`, `SCIENCE_PACKS` (every `isSciencePack` item), `sitePacks`, hand-loading via `loadSite` (packs only, 10 per lab per pack), refunds on removal, `labStatus` and `labSiteNote`. `machineStep` skips lab sites until 9.3.
- Inserters: `feedTarget` gives a lab site's `packs`; `chooseLoad` feeds each pack type to 20%; `deliver` has a `packs` target.
- Power: lab sites count in `consumerDemand` (60 kW per Lab while the site's cycle runs, idle 0, from the data) and in `hasElectricMachines`.
- `Site.jsx`: "Lab" in the menu after `labs`; the `LabSite` panel as previewed. The menu now takes its one-step choices (Power, Lab) from the `PURPOSES` list.
- Tests: new `labs.test.js` (8 tests). **264/264 pass, lint clean.** Screenshot: a 2-lab site with 4 Red Science, a Burner Inserter and a Pole Lane shows the amber glow and "Ready: nothing to research yet". The user's `lab.png` and `red_science_pack.png` mappings render (D29 check passed).
- Dev server (PID 19780) stopped; temp seed files deleted.


### 2026-12-18: Phase 9 start: labs and first science
**Intent.** The user committed 8.10 (`2276959`) and asked to start Phase 9, building on their own uncommitted `research.js` edits: a `redScience` research and a `labs` research (each 20 Copper Plate + 20 Brick, titled "Labs"), and a comment on `redPack` ("unlocks labs as a site option").
1. Ask the Phase 9 gate questions (Q9.1–Q9.7), with the user's edits folded in so nothing they already decided is asked again.
2. Then make D25 proposals, one per pop-up: the science pack and Lab items, their slice entries, and the research fixes below.
3. Then build in small steps: the Lab site purpose, labs consuming packs, inserters feeding labs, `redPack`.

**Data review of the user's edit (reported, not fixed, D9):**
- **F23.** `redScience` has the effect `{ unlock: 'redScience' }`, which is not an item name. Researching it would crash (the unlock sets `.unlocked` on an item that doesn't exist). The same crash as F15.
- **F24.** Both new researches use `patchSizeAtMost: ['Copper', 339965]`, but the ore is `'Copper Ore'`, so the condition is never true and neither research appears. (`chip1` already uses `['Copper Ore', 339965]`.)
- **F25.** No Lab and no science pack item exists in `items.js` or `ingredientsSlice`.
- `redScience` and `labs` share the title "Labs" (probably a copy). `researchSlice` has no entries for them yet. The research golden test fails (254/255) until the table learns the two new entries.

> **Why this is good practice:** starting a phase by reading the designer's latest data and listing what doesn't line up yet is cheap. A wrong name in a data file fails silently (a research that never appears) or loudly (a crash on unlock). Catching both before building on top means the new code isn't written around a typo.

**Gate answers:** D32 (three pop-up rounds). The user edited `research.js` twice during the questions: `redPack` became `labs` (cost 1 Red Science, unlocks Lab and the Lab site, visible from the start), and `redScience` got the title "Red Science" and a new description (this settled proposal 3 their way).

**D25 log (each its own pop-up):**
1. `redScience` effect `'redScience'` → `'Red Science'` (F23). **Accepted.**
2. `patchSizeAtMost: ['Copper', …]` → `['Copper Ore', …]` (F24). **Accepted.**
3. Retitle `redScience` from "Labs". **Done by the user** in `research.js` ("Red Science").
4. `items.js`: `"Red Science"` (group `i6`, 1 Copper Plate + 1 Gear, 5 s, `isSciencePack`). **Accepted.**
5. `items.js`: `"Lab"` (group `p5`, 10 Electronic Circuit + 10 Gear + 4 Transport Belt, 2 s, `isMachine`, `isLab`, `researchSpeed: 1`, `energy` idle 0 / active 60). **Accepted.**
6. `ingredientsSlice`: `Lab` (with `idleCount`) and `Red Science`. **Accepted.**
7. `researchSlice`: `redPack` removed; `redScience` (hidden) and `labs` (visible) added. **Accepted.**
8. `research.js` header: the pack-research template (`units`, `unitCost`, `unitTime`, `requires`). **Accepted.**

**Outcome: stage 9.1 (data and unlocks).**
- Inventory: groups `i6` (Intermediate Products, after `redScience`) and `p5` (Production, after `labs`).
- Tests: the research golden table knows `redScience` and `labs`; the old `redPack` gap test now checks `labs`; a new test walks the chain (copper condition → Red Science → 1 pack → Lab). **256/256 pass, lint clean.**
- No save migration: every research list is built from `RESEARCH_DEFS`, so an old save's leftover `redPack` key is ignored.
- ROADMAP: Phase 9 staged 9.1–9.4. ARCHITECTURE: "Lab research".
- **Sprites (D29):** `'Lab'` and `'Red Science'` have no mapping (placeholder). The user has `32px-Lab.png` and `32px-Automation_science_pack.png` in `src/Components/Images/unsorted-images/`.
- **Implementation note for 9.3 (to confirm then):** the furnace model runs one shared cycle per site (work += machines per tick). For labs this gives the same pack use and the same units per second as one unit per lab; it differs only in that units finish one at a time.


### 2026-12-16: Day/night follow-up: 100px torch, what stays lit, the HUD
**Intent.** User requests: a 100px torch; keep the section headers (Resource Patches, Sectors, Inventory, Tools & Repairs) and the Power button fully visible at night while every other menu button darkens; and a top-bar HUD showing where we are in the day.

**Questions (one pop-up).** D25: `LIGHT_RADIUS_PX` 30 → 100: **Accepted**, applied. Softer nights switch: I flagged that darkening it hides an accessibility setting; the user chose **darken it too** (the torch still reveals it). HUD: **a sine wave with a marker**; it **stays lit** at night.

**Outcome.**
- The top bar no longer sits above the night. A `.lit-at-night` class (z-index 850) now marks what stays visible: the four section `h2`s, the Power button and the HUD. Research, Expansion and Softer nights darken.
- New `DayNightHud.jsx`: an SVG wave (crest = midday t 0.25, trough = midnight t 0.75), a dot for now (yellow day, orange dusk/dawn, blue night), and the phase word. Its tooltip and screen-reader label give the time to the next phase in game time (e.g. "Night. Dawn in 1:00"). It redraws once a game second. The wave is a guide to where you are in the day; the actual darkening follows the D31 curve (flat by day, smooth dusk and dawn).
- Tests: a HUD test added to `daylight.test.js`; 255/255 pass; lint clean. Screenshot at night: headers, Power and the HUD bright; the rest dark; 100px torch.

> **Why this is good practice:** one small class, `.lit-at-night`, now says what stays visible, instead of each component carrying its own z-index rules. Changing your mind later is a one-word edit on the element. The HUD also redraws only once a game second, though the clock moves 20 times a second, so a decoration never costs the game frame rate.

### 2026-12-16: Stage 8.10 day/night
**Intent.** Add the time of day as saved game state (24h = 10 min = 12,000 ticks, advanced by the tick so it follows debug speed and offline catch-up), a darkness overlay whose light follows the mouse (30px at darkest, D26), and a "Softer nights" setting (`useUiPref`). Gate question Q8.17 first: the dawn/dusk lengths and curve, how dark "darkest" is, where the light sits for keyboard and touch players, and the Softer-nights cap. Files: `gameSlice`, a new `features/daylight` helper, a `Night` overlay component, `App.js`/`App.css`, tests, and docs.

> **Why this is good practice:** time of day is *simulation* state (it lives in the store and advances with the tick), but darkness is *presentation* (a CSS layer that only reads it). Keeping the two apart means solar power can later read the same clock, and the darkness can be softened or switched off without changing the game at all.

**Answers (D31).** Factorio's split; 95% dark with smooth fades; light follows focus or last tap; Softer nights caps at 50% with a top-bar toggle.

**D25 log.**
1. New `src/data/daylight.js` (DAY_LENGTH_SECONDS 600, DUSK_START 0.5, NIGHT_START 0.7, DAWN_START 0.8, DARKEST 0.95, LIGHT_RADIUS_PX 30, SOFT_NIGHT_MAX 0.5): **Accepted**, applied.

**Outcome.**
- The clock is the **saved tick count** (`timeOfDay = tickCount mod 12,000 ÷ 12,000`): no new state, no migration. It follows debug speed and will follow offline catch-up. A new game starts at the start of the day.
- `features/daylight/daylight.js`: `timeOfDay`, `selectTimeOfDay`, `darknessAt` (smoothstep), `shownDarkness` (Softer cap), `phaseOf`.
- `Night.jsx`: a fixed overlay (z-index 800: over the factory, under the screens at 900 and alerts/craft queue/debug at 1000), `pointer-events: none`, a radial-gradient hole: clear for half the 30px radius, fading to the darkness at 30px. Its position is set straight into CSS variables from `pointermove`/`pointerdown`/`focusin`, so moving the mouse never re-renders React; darkness is rounded to 1% so it redraws about 100 times a dusk.
- `SofterNightsToggle` in the top bar (`aria-pressed`); App holds the `useUiPref` value so the toggle and overlay share it.
- **My call, to review:** the top bar sits above the night (z-index 850), so Research, Power, Expansion and the Softer nights switch can always be found. Without it, the accessibility switch was itself hidden in the dark.
- Tests: `daylight.test.js` (7, including the acceptance: Softer nights never passes 50%); 254/254 pass; lint clean. Screenshot at tick 9000: near black with the light in the centre, the top bar readable.

Noticed, for later:
- The temporary Reset button (T1) also stays lit, because it sits in the debug layer (1000).
- Earmarked (unchanged): lights for sites/patches/Hub, solar power reading `timeOfDay`, the "Hub" rename, steam/water buffers, nuclear temperatures.

> **Why this is good practice:** the clock is derived from state the game already saves, not stored twice, so it can never disagree with the tick count. The darkness is a pure function of time, `darknessAt(t)`, which is easy to test at any moment of the day without waiting ten minutes. And the overlay avoids React for the parts that change many times a second (mouse moves go straight into CSS variables). Keeping the hot path out of React is a standard trick for smooth visual effects.

### 2026-12-16: Water tile shows whole numbers
**Intent / Outcome.** User request: the Water tile showed spare water to 3 decimal places while power was drawn. `Patches.jsx` now rounds the shown number (and its tooltip) to 0 decimals; the blue fill and the simulation keep the exact value. Lint clean, 247/247 tests.

> **Why this is good practice:** the simulation stays precise and only the display rounds. Rounding the stored value instead would make small errors pile up tick after tick. Rounding inside the selector also means the tile only redraws when the whole number changes.

### 2026-12-16: Stage 8.9 expansion
**Intent.** Build base expansion: connection requirements (Pipe and Pole Lanes) grow with the base's size, and an expansion breaks existing connections until they are topped up. Finding: the base is a fixed row of 3 sites (`STARTING_SITES`), and nothing adds more, so Q8.16 must first define what an expansion *is*, what triggers it and what it costs, how requirements grow, whether belts are affected (they stack, D28), and what happens to the max-4 lane caps. Data changes by D25 proposals only. Legacy reference: `expandables.beltLanes1` ("Larger Bus", 30 Splitters) and `Expansion.jsx`.

> **Why this is good practice:** an expansion system is the game's long-term pacing curve. It decides how fast the player's base grows and what each step costs. That is a designer's decision, so the questions come before any code, and the numbers will live in `data/sites.js` behind selectors that already exist for exactly this (`selectPipeLanesNeeded`, `selectPoleLanesNeeded`).

**Answers (D30).** See the decision log. In short: Radar → Expansion screen → spend 5 × 2ⁿ Radars for a row of 3 tree-covered sites; row r needs r Pipe/Pole/Belt Lanes; `lanes1`/`lanes2` double every lane cap; biters, equipment, the map and the quarter-speed penalty move to Phase 11 (Q11.1–Q11.5).

**D25 log** (one pop-up each):
1. `items.js` Radar (`m1`, 5 Electronic Circuit + 5 Gear + 10 Iron Plate, 0.5 s) + `ingredientsSlice` entry: **Accepted**, placed where the user wrote "place radar here", under a `// Military` comment.
2. `research.js` `radar` (50 Electronic Circuit; unlock Radar; visibleWhen allSitesActive) + slice entry: **Accepted**.
3. `research.js` `lanes1` (100 Brick; laneCap ×2; visibleWhen laneCapReached) + slice entry: **Accepted**.
4. `research.js` `lanes2` (500 Brick; laneCap ×2; visibleWhen researched lanes1 + laneCapReached; lanes3 comment) + slice entry: **Accepted**.
5. `sites.js` `SITES_PER_ROW = 3`, `radarsToFindRow(n) = 5 × 2ⁿ`: **Accepted**.
6. `sites.js` `BASE_BELT_LANES_PER_CONNECTION = 1` and the per-row comments on the Pipe/Pole constants: **Accepted**.

**Outcome.**
- `selectors.js`: `siteRow`, `rowOf`, `selectRowsFound`; `selectPipeLanesNeeded(state, siteId)`, `selectPoleLanesNeeded(state, loc)`, `selectBeltLanesNeeded(state, loc)` = base × row. `getStorageLimit` multiplies lane caps by `storage.Lanes`.
- `storageSlice`: `Lanes: 1` and `multiplyStorage`. Research effect `laneCap`; conditions `allSitesActive`, `laneCapReached`, `researched`.
- `sitesSlice.addSiteRow`; new `features/expansion/expansionThunks.js` (`findRow`, `nextRowCost`).
- Belts: a location carries only once it has its row's Belt Lanes (`beltConnected`); `BeltConnection` shows "Needs N more" past row 1.
- New `ExpansionScreen.jsx` (top bar, key E; rows list, "Find row N: spend X Radars", a "ready" badge when affordable). Reuses the existing ✕ close button (the user kept ✕, D27).
- Sectors grid now wraps at `SITES_PER_ROW` columns (before: one column per site). Inventory: a **Military** craft tab (`m1`, after the Radar research), and m1 in the stock order.
- Tests: `expansion.test.js` (8, including the acceptance: a row-2 site needs 2 Belt Lanes before carrying), research golden table updated. 247/247 pass; lint clean. Screenshot: sites 4–6 appear with 145/164/185 trees; the Expansion button shows "ready".
- No save migration needed: found sites live in the saved `sites` list, and `storage.Lanes` defaults to 1 on old saves (merge).

**Sprite report (D29):**
1. **What:** `'Radar'` (the item) and `'Military'` (the craft-tab icon). Both show the placeholder now.
2. **Where:** `src/Components/Images/images.js`: an `import` (Radar under ingredients, Military with the group icons `group1`–`group3`) and an `images` entry (`"Radar": radar` near the other items; `"Military": group4` under `// Menu Items`).
3. **Convention:** snake_case PNG after Factorio's sprite (`radar.png`; the tab icons are `item_group_*`-style images imported as `group1`…); camelCase import; key = the exact name (`Radar` in `items.js`; `Military` is the tab name in `Inventory.jsx` TABS).
4. **Renaming:** the Radar key must match `items.js` (a D25 proposal to rename); the Military key must match the tab `name` in `Inventory.jsx`. File and import names are free, but change them together.

Noticed, for later:
- D7: while any site is blocked by trees, the Wood patch is hidden (wood comes from tree-clearing). Finding a row brings back blocked sites, so Find Wood disappears until they are cleared. That's the existing rule; say if expansion should change it.
- The roadmap's old 8.9 acceptance ("an expansion breaks every connection") is replaced by per-site distance (D30): nothing breaks; new rows simply need more.

> **Why this is good practice:** every number here sits in `data/sites.js` or `research.js` and is read through one selector or condition. Balancing the expansion curve later is then a one-line change. The expansion also adds *data* (more sites in a saved list) rather than new kinds of state, so old saves need no migration. And the combat design was moved out of this stage on purpose: shipping the simple loop first (spend Radars, get land) lets you play it before the harder systems are built on top.

### 2026-12-16: Power site layout: Steam Engine at the bottom, steam gauge
**Intent.** User request: move the Steam Engine to the bottom of the Power site tile (the fuel, water and inserters all serve the boiler), and add a steam window beneath it showing the steam "sitting" in the engine.

**Question (pop-up).** Steam isn't stored (no buffers, D26), so "steam in the engine" would be a new mechanic. The user chose a **steam flow gauge**: no new mechanic.

**Outcome.**
- `powerThunks.computeBalance`: each `sites[id]` now also has `steam` (steam/s the boilers can make, after the water limit) and `steamUsed` (steam/s the engines use for that site's output). Display only: nothing else reads them.
- `Site.jsx` PowerSite order: Boiler, Boiler fuel, Water connection, Inserters, **Steam Engine**, **Steam** gauge, note, Repurpose.
- The Steam gauge is the Water tile's style (`rate-tile` plus a new `steam-tile`, grey `--steam` fill): the fill is used ÷ made, the number is steam used per second, and the tooltip gives both.
- Test added in `power.test.js`: 1 boiler at 180 kW shows steam 60, used 6. 239/239 pass; lint clean. Screenshot: 2 powered Electric Drills showed "6/s" with a 10% fill.
- Sprite report (D29): the gauge uses the existing `'Steam'` key (`steam.png`). Nothing new to map.
- Follow-up (user: "clunky"): the tile sat in a dark `panel-section` with the same dark background, so it looked like an empty box. It now sits in a `site-row bank-row` on the site tile, exactly like a furnace's output bank (no "Steam" label; the tooltip says what it is). Screenshot checked side by side with a furnace site.

> **Why this is good practice:** the layout now follows the flow of the machine, top to bottom: what feeds the boiler, then the engine, then what it produces. Players read a panel like a diagram. The steam number also comes straight from the tick's power balance, not a second calculation in the UI, so the display can never disagree with the simulation.

### 2026-12-16: Power site machines sized like furnaces
**Intent.** User request: show the Boiler and Steam Engine on a Power site at the same size and in the same style as a furnace site's machine.

**Outcome.** `Site.jsx` PowerSite: each machine is now a full `machineOnSite` tile with a 48px image and its stepper beneath, as on furnace sites (before: the small row style with a row icon). The boiler keeps its glow and tooltip; the engine stays unlit. Lint clean, 238/238 tests; a screenshot showed both sites side by side matching.

> **Why this is good practice:** the same kind of thing should look the same everywhere. When every site draws its machines one way, a player learns the layout once ("big tile = the machine, glow = its state, stepper = how many"), and the code has one pattern to copy for assemblers and labs later.

### 2026-12-16: Rule D29, sprite mapping report; sprite check before the 8.8 commit
**Intent.** The user mapped `Small Electric Pole` and `Pole Lane` sprites and saw an error. Find it, and record the new rule D29.

**Outcome.**
- The mapping is correct: `small_electric_pole.png` and `power_switch.png` are real 32×32 PNGs in `src/Components/Images/`, imported and keyed by the exact item names. The dev server says "Compiled successfully", 238/238 tests pass, lint is clean, and VS Code shows no problems.
- Likely cause of the error: a stale webpack "Module not found" from while the files were still in `unsorted-images/` (the old copies there are deleted). It clears on the next save or a dev server restart.
- Checked every item in `items.js` (ores, fluids, ingredients) against `images.js`: **none falls back to the placeholder now.**
- D29 added to the decision log and protocol step 4; a matching line added to `CLAUDE.md`.

> **Why this is good practice:** an asset pipeline lives on conventions: name the file one way, register it in one place, key it by one ID. Writing the convention down where it's checked every time means a missing or misnamed asset gets a precise "put X here, named Y" instead of a vague "the image is broken", and that turns a bug hunt into a one-line fix.

### 2026-12-16: Stage 8.8 belts as attachments
**Intent.** Retire the 8-lane bus. Belt Lanes become attachments on patches and sites (the Pipe/Pole Lane pattern), each carrying its location's bank to the inventory. A save migration (SAVE_VERSION 3) returns lane belts to the idle pool and delivers any item mid-trip. Gate question Q8.15 and the design questions are asked first; any data change goes through D25 proposals.

> **Why this is good practice:** asking the gate questions before writing code means the mechanic is the designer's, not the programmer's guess. And writing the migration as part of the same stage, not later, keeps the promise that no player ever loses items to an update.

**Answers (D28).** Q8.15: lanes stack for speed; carry rate = the belt's beltSpeed. Lane clearing dropped, OQ4 closed. Where: "any site that has a bankable resource" (user): canBus patches and furnace sites, later assemblers; never Water, Power sites or Labs.

**D25 log.**
1. Delete `src/data/bus.js` (BUS_LANES clearing costs; reference kept in `pre-redux/OldApp.js` 74–81 and git history): **Accepted**, applied.

**Outcome.**
- New `features/belts/`: `beltsThunks.js` (BELT_TYPES, beltSpeed, beltTarget, beltRate, attachBeltLane, detachBeltLane, waitingAt, beltStep, advanceBelts as tick step 6) and `beltsSlice.js` (part-carried progress per location, **not saved**). Lane counts live in the saved `attachments` slice.
- Carrying: progress += rate ÷ 20 each tick; each whole item is taken from the bank and delivered at once, only if the inventory has room (counting the craft queue). With nothing waiting, progress resets, so an empty bank never builds up speed.
- New `BeltConnection.jsx`: a row per unlocked Belt Lane tier with a stepper and idle count, and the total rate. Shown on canBus patch cards and furnace sites.
- Repurposing a site now checks every attachment (Belt Lanes included).
- Retired: `busSlice`, `busThunks`, `Bus.jsx`, `bus.test.js`, `data/bus.js`, the bus CSS. `SAVE_VERSION` 3 with migration 3.
- Tests: `belts.test.js` (12), including both acceptance checks. 238/238 pass; lint clean.
- Screenshot check: 2 Belt Lanes + 1 Fast on Stone showed "7.5/s", filled the inventory to its 30 cap and stopped; the furnace site row showed 1.875/s; no bus section.

Noticed, for later:
- The max-4 ownership cap per Belt Lane tier (like Pipe/Pole Lanes) limits how many locations can be belted. Raise it in 8.9 with expansion (Q8.16).
- Wood has no `canBus`, so the Wood bank can't be belted (the old game's rule). Add `canBus` to Wood by D25 proposal if you want it.

> **Why this is good practice:** the belt count lives in the one saved `attachments` slice, and the part-carried fraction in a small unsaved slice. Keeping *what the player built* apart from *where the simulation is mid-step* keeps saves small and stable. And a numbered, pure migration (v2 → v3) is how real games change their save format without breaking old saves: each step is tested on its own, and they run in order on load.

### 2026-12-16: Stage 8.7 poles and the first consumers
**Intent.** Pole Lanes connect patches and sites to the power network, and electric machines (Inserter, Electric Drill) draw power and slow with satisfaction.
- Gate answers (pop-up):
  - **Q8.13** "successful setup" = the **first power capacity**;
  - **Q8.5:** `drill2` unlocks Electric Drill and `inserters2` unlocks Inserter. `inserters2` is revealed when a **Burner Inserter is placed on a site** or by the pole research, whichever comes first. `drill2` **keeps its Coal-patch trigger**, and the pole research can also reveal it;
  - **Q8.8:** no grace period;
  - pole cost: research **50 Wire**, and the pole uses Factorio's recipe (1 Wood + 2 Wire → 2).
- Files: data (by proposal); `consumers.js`; `attachmentsThunks`, `powerThunks`, `drillsThunks`/`drillsSlice`, `insertersThunks`/`insertersSlice`, `researchThunks`, `sitesThunks`, `selectors`, `inventory`; the UI (`PowerConnection.jsx`, `Patches.jsx`, `Site.jsx`); and tests.
- Why this is good practice: the three rules for electric machines (connected?, how fast?, how much demand?) live in one module that drills, inserters and the power balance all share. A fourth consumer (the Electric Furnace) then only needs those calls.

**Outcome.** D25 proposal log:

| # | Change | File | Answer |
|---|---|---|---|
| 1 | `Small Electric Pole`: group l4, 1 Wood + 2 Wire, ×2, 0.5 s | `items.js` | Changed: placed **straight after the inserters, first in l4** |
| 2 | `Pole Lane`: 50 Small Electric Poles, 10 s, `isPoleLane`, max 4 | `items.js` | Accept |
| 3 | Slice entries: Small Electric Pole (after Stack Inserter); Pole Lane (after Pipe Lane, idle pool) | `ingredientsSlice.js` | Accept |
| 4 | New research `pole1` (50 Wire): unlocks pole + Pole Lane, reveals `drill2` and `inserters2`; visible on `powerCapacityAtLeast: 1`; plus a researchSlice entry | `research.js`, `researchSlice.js` | Changed: description **"You need poles to carry the power to other sites, silly."** |
| 5 | `drill2` unlocks Electric Drill | `research.js` | Changed: **keep the Coal-patch trigger** (no new condition) |
| 6 | `inserters2` unlocks Inserter; visible on `placedAtLeast: ['Burner Inserter', 1, 'site']` | `research.js` | Accept (site only) |
| 7 | `BASE_POLE_LANES_PER_CONNECTION = 1` (read through `selectPoleLanesNeeded`) | `sites.js` | Accept |

- **New `features/power/consumers.js`:**
  - `isElectric` (the item has `energy`), `isPowered` (Pole Lanes ≥ needed) and `electricSpeed` (satisfaction, or 0 when unconnected);
  - `consumerDemand`: each connected machine draws `energy.active` while working, `energy.idle` otherwise;
  - `hasElectricMachines`.
- **The power balance** demand = consumers + test load.
- **Drills and inserters:**
  - electric ones do nothing off the network;
  - their work per tick is × satisfaction (`speed` added to the `advanceDrillCycle` / `advanceSwing` payloads);
  - unconnected, they glow flashing red.
- **Attachments:** `attachPoleLane` / `detachPoleLane` work on any unlocked patch or active non-Power site, from the idle pool, only as many as needed. Repurposing a site requires every lane removed (new alert: "…inserter and lane…").
- **Research conditions** `powerCapacityAtLeast` and `placedAtLeast` were added. **F10 is resolved:** `inserters2` can now appear.
- **UI:** a "Power connection" row (`PowerConnection.jsx`) on drillable patch cards and furnace sites, with a "No power" note when electric machines are waiting. Repurpose is hidden while a Pole Lane is attached.
- **Tests:**
  - `testUtils.electrify(store, loc)` builds a real small Power site on site 2 and attaches a Pole Lane;
  - the inserter tests that relied on "free" electric Inserters now use it;
  - the golden research table lists the 8.7 departures;
  - new `consumers.test.js` (9 tests, including the acceptance: an Electric Drill runs at speed × satisfaction).
- **Not yet:** the Electric Furnace on sites is not wired as a consumer (it needs Advanced Circuits, which are far off). The Pole Lane and Small Electric Pole use the placeholder sprite (D10).
- Verified: **238/238**, ESLint clean, and a headless screenshot (2 powered Electric Drills mining; gauge "Power 20%"; site "Producing 180 kW."; server stopped by PID, temp files deleted).

### 2026-12-16: Rule D27, no emojis without review
**Intent.** The user replaced the ⚡ on the power gauge with the word "Power". They asked for a rule: Claude never adds emojis without first halting for the user to review, and Claude offers a written alternative.

**Outcome.**
- D27 is added to CLAUDE.md (hard rules), the decision log, and Claude's memory.
- `power.test.js` now expects the gauge text "Power —", matching the user's edit.
- An emoji sweep of `src/` found two more in the UI, both reported to the user with written alternatives (D27):
  - 🔒 on the Stock minimum button (`Inventory.jsx`), which Claude added;
  - ✕ on the Research and Power screens' close buttons (from restyle 3b).
- Code comments, test names and the docs still say "⚡ gauge" as prose; they are not UI.
- **User's review:** keep the 🔒 (Stock minimum) and keep the ✕ (close buttons). Both are now approved (D27).

### 2026-12-16: Stage 8.6 power network, the ⚡ gauge and the Power screen
**Intent.** The power balance in tick step 3, a top-bar ⚡ gauge, and a Power screen (button or P key).
- Answers (pop-up):
  - **Q8.2 = slow in proportion** (consumers run at satisfaction %; it applies when consumers arrive in 8.7);
  - **demand now:** 0 in normal play until 8.7, plus a **test load** stepper on the Power screen in test/speed mode;
  - **gauge:** headroom colours on **one scale, load = demand ÷ capacity**: green below 90%, amber from 90% to 100%, red over 100% (105% load = machines at 95%);
  - **"Stored" dropped** until accumulators exist.
- Balance:
  - each Power site's steam = fuelled, watered boilers × 60/s, scaled down together if the pumps can't supply that much water;
  - site capacity = min(engines × 900, steam × 30);
  - output is shared out by capacity and burns fuel at output ÷ 1000 MJ/s, drawing water 1:1 with steam.
  - The balance is not saved: it is recomputed every tick.
- Files:
  - new `features/power/` (slice and thunks);
  - `simulateTick.js`; `pumpsThunks.js` (`fluidDraw` reads the balance);
  - `sitesThunks.js` (a green boiler glow while producing);
  - new `PowerScreen.jsx`; `App.js`; `App.css`;
  - tests.
- Why this is good practice: one place totals every producer and consumer each tick. That is exactly what the legacy code couldn't do (LEGACY_CODE: "no component could see the whole factory"). Recomputing the balance each tick instead of saving it means a save can never hold a stale power state.

**Outcome.**
- `features/power/powerSlice` (not saved; `testLoad` resets on reload) and `powerThunks`:
  - `computeBalance` (pure) and `advancePower` (tick step 3: burns each site's fuel for its share of the output);
  - `selectDemand` = `testLoad` until 8.7 adds consumers;
  - `loadFraction` and `gaugeLevel` (`AMBER_LOAD = 0.9`).
- Every number is read from the data: Boiler fluidIn/fluidOut, Steam Engine powerOut, Steam energyPerUnit, fuelValue.
- `fluidDraw('Water')` now reads the balance, so the Water tile drains while boilers produce.
- Boiler glow: green "Producing N kW." while generating. The note also says "No Steam Engines" when a site has none.
- `PowerScreen.jsx`:
  - the ⚡ gauge sits next to Research, shown once `boiler` is researched. It reads "—" with no demand; otherwise the load %, with a coloured underline;
  - the P key or a click opens a dialog with the legacy grid (Demand / Generated / Capacity / Satisfaction), a Power sites table (boilers, engines, generating, can make) and water use;
  - in test/speed mode only, a test-load stepper in 450 kW steps.
- New `hooks/useScreenToggle.js` (hotkey, Esc, focus) is now shared by the Research and Power screens.
- Note: capacity shows what the sites *could* make even with no demand (e.g. 1,800 kW). Output and burning stay at 0.
- Verified:
  - new `power.test.js` (9 tests: the three 8.6 acceptance points, the engine limit, no fuel/water/pump, the shared water scale, overload satisfaction, gauge thresholds, not saved, the gauge/P/screen UI);
  - **229/229**, ESLint clean;
  - headless screenshot of the gauge (server stopped by PID, temp files deleted).

### 2026-12-16: Craft tab order restored; stage 8.5 design questions
**Intent.** The user reported that restyle 3c had changed the Craft tab order. Restore the original order. Then start 8.5.

**Outcome (tabs).**
- `Inventory.jsx` `TABS` is now **Logistics, Production, Intermediate Products**: the pre-3c order (`git show 827e571^`) and Factorio's.
- Intermediate Products is still the tab open at the start, as it was before.
- The Stock order is unchanged (`ALL_GROUPS` is now its own list).
- An App test checks the order. 203/203, ESLint clean.

**Stage 8.5 answers so far (pop-up, 2026-12-16):**
- **Q8.12:** a connection takes **50 pipes**, like a Belt Lane's 50 belts. **Poles are also 50** (this corrects the earlier "~20").
- Base size will raise these costs (8.9). Upgraded poles will lower the pole requirement.
- The user proposes a **"pipe bus"**: a crafted lane item akin to the Belt Lane, using the underground-pipe sprite.
- Attached items use the **idle pool**. The Boiler glow while ready with no demand is **amber**, with the tooltip "Ready: no power demand yet".
- Open design questions (item name, how the requirement grows, per-site versus shared bus, throughput) were put to the user before any 8.5 code.

### 2026-12-16: Stock minimums (keep Wood for repairs)
**Intent.** The user found that inserters take Wood faster than they can keep enough to repair the Hammer. They asked for a way to protect stock. This is a deviation from the stage plan, made at the user's request and included in the 8.5 commit.
- Answers (pop-up): a **minimum** per item, not an all-or-nothing lock.
- It is respected by **inserters feeding machines** and **Burner Inserters refuelling themselves**. Hand crafting, hand-loading and repairs ignore it.
- Set with a **stepper in steps of 5**, **saved** with the game.

**Outcome.**
- New saved `reserves` slice (`{ Wood: 10 }`; 0 removes the entry; `RESERVE_STEP = 5`).
- `insertersThunks`: `spareForAutomation(state, item)` = count − minimum. It is used by `chooseLoad`'s carry and by the self-refuel choice.
- `Inventory.jsx` Stock tile: a 🔒 in the corner (faint, brightening on hover; orange with the amount once set). It opens a "Keep − n +" stepper. `App.css` styles.
- `reserves.test.js`: 7 tests covering feeding, self-refuel, no minimum, hand-loading and a Hammer repair still using protected Wood, saves, and the UI. **220/220**, ESLint clean. Headless screenshot taken (server stopped by PID, temp files deleted).
- Why this is good practice: automation games separate *the player's stock* from *what machines may draw on*. Factorio does this with requests and limits. Putting the rule in the one place inserters ask "how much can I take?" means every inserter obeys it, with no special cases.

### 2026-12-16: Pipe Lane sprite key
- The user mapped `pipe_to_ground.png` as `pipeLane` under the key "Underground Pipe Line". `getImage` looks sprites up by item name, so the placeholder showed instead.
- Claude challenged renaming the item. The user chose to **fix the key**: `"Pipe Lane": pipeLane` in `images.js`. The variable name was already fine.
- A test checks that every lane item has a real sprite. All tests pass, ESLint clean.

### 2026-12-16: Fix: new research unlocks reach old saves
**Intent.** The user couldn't see the Pipe Lane in Stock or Craft. Cause: their save had already researched "Pump water". Effects only run when research completes, so proposal 3's new `unlock: 'Pipe Lane'` never ran in that save.

**Outcome.**
- New pure function `features/research/syncUnlocks.js` `syncResearchUnlocks(state)`. `loadSave` runs it after `mergeSaved`.
- For every finished research it re-applies the **idempotent** effects (`unlock`, `unlockTool`, `reveal` plus its `onReveal`). Stacking effects (`addStorage`, `mineTime`) are never repeated.
- This covers any future data change that adds an unlock to existing research.
- 1 persistence test (an old save gains Pipe Lane; storage is not added twice). 212/212, ESLint clean.
- Why this is good practice: definitions belong to the game, not the save (ARCHITECTURE §5). Re-deriving them on load is what makes data updates reach players who are already past that point. Re-running only effects that can't stack keeps it safe.

### 2026-12-16: Stage 8.5 Pipe Lanes (the first attachment)
**Intent.** Pipe Lanes connect a Power site to the Water patch. Design answers (pop-up):
- the item is named **Pipe Lane** (Factorio's "Pipe to Ground" stays free);
- base growth means **more lanes**;
- **per site**;
- **no throughput cap**.

Files: data (by proposal), a new `features/attachments/`, `sitesThunks.js`, `Site.jsx`, `inventory.js`, `planner.js`, `selectors.js`, `store.js`, `persistence.js`, and tests.

**Outcome.** D25 proposal log:

| # | Change | File | Answer |
|---|---|---|---|
| 1 | The user added `Pipe Lane` themselves (cost **100 Pipe**, craft 10 s, **max 4**, `isBelt`, `beltOf: "Pipe"`). Review: `isBelt` would have put it on the belt bus with an undefined speed. Revised to `isPipeLane: true, max: 4` (no `beltOf`) | `items.js` | Accept |
| 2 | Slice entry `Pipe Lane: { count: 0, unlocked: testMode, idleCount: 0 }` after Pipe (prevents an F15-style crash) | `ingredientsSlice.js` | Accept |
| 3 | `water` ("Pump water") also unlocks Pipe Lane | `research.js` | Accept ("Pump water") |
| 4 | `BASE_PIPE_LANES_PER_POWER_SITE = 1`, read through `selectPipeLanesNeeded` | `sites.js` | Accept |

- **Q8.12 answered:** a connection is 1 Pipe Lane = 100 Pipes (this replaces the earlier "50 pipes").
- **Poles:** 50 per connection, later as a pole lane (Q8.14); upgraded poles lower the requirement, like the lane tiers. The user corrected the earlier "~20".
- **Code:**
  - `inventory.js` `hasIdlePool(name)` (machines, Belt Lanes, Pipe Lanes) is used by `changeInventory` and `planner.usableCount`;
  - `getStorageLimit` applies `max` to `isPipeLane`;
  - `BELT_TYPES` is still `isBelt` only.
- **New `attachments` slice** (`state['site:1'] = { 'Pipe Lane': 1 }`, saved, an old save loads `{}`) and `attachmentsThunks`:
  - `attachPipeLane` / `detachPipeLane` (idle pool; Power sites only; no more than needed: "This site already has the 1 Pipe Lane it needs.");
  - `isPiped` and `hasWater` (piped **and** at least one pump).
- **Boiler glow:** `fuelReq` → `inputReq` (no water) → **`outputFull` amber, "Ready: no power demand yet."** (`powerSiteNote` explains which part is missing).
- Repurpose now also requires the Pipe Lanes removed. `Site.jsx` gets a "Water connection" stepper (x / 1, idle).
- Sprite: Pipe Lane uses the placeholder until the user maps the underground-pipe image in `images.js` (D10).
- **Watch for 8.9:** `max: 4` caps Pipe Lanes owned in total, so with 1 lane per site that's 4 Power sites, and 2 once expansion needs 2 lanes per site.
- Verified:
  - new `pipeLanes.test.js` (8 tests, including the 8.5 acceptance and that the item is not a belt), plus the golden research table and alert texts updated;
  - **211/211**, ESLint clean;
  - headless screenshot of a piped, pumped, fuelled site (amber; server stopped by PID, temp files deleted).

### 2026-12-15: Stage 8.4 power site
**Intent.** Make the "Power" purpose real: a site holding Boilers (`machines`, `machineType: 'Boiler'`) **and** Steam Engines (a new `engines` count).
- Answers (pop-up): **Q8.11 = 10 of each type** (cap read through `selectSiteMachineCap`); **boiler fuel = 10 per boiler**, like furnaces (inserters fill to 20%, D21). No data change.
- Boilers take fuel by hand or inserter through the existing fuel paths (single slot, D21). Nothing burns yet: there is no water until pipes (8.5) and no demand until the power balance (8.6). So the boiler glow is "fuel needed" until fuelled, then "no water".
- Files:
  - `sitesSlice.js` (an `engines` field, place/take engine);
  - `sitesThunks.js` (`choosePower`, `addEngineToSite` / `removeEngineFromSite`, power status, repurpose check, `machineStep` skips power sites);
  - `Site.jsx` (the Power choice and a `PowerSite` panel);
  - tests.
- Why this is good practice: the power site reuses the fuel slot, inserters and refund rules that furnaces already use. That leaves one way fuel works everywhere, and the new code is only what's new (a second machine count). Burning waits for 8.6, so this stage can't burn fuel by mistake.

**Outcome.**
- `sitesSlice`: `engines: 0` on new sites; `placeEngine` / `takeEngine` (`engines || 0` for older saves, never below 0).
- `sitesThunks`:
  - `choosePower` (needs the `boiler` research and an empty site);
  - `addEngineToSite` / `removeEngineFromSite` (idle pool; cap via `selectSiteMachineCap`; alerts "No idle Steam Engines" and "This site is full (10 Steam Engines).");
  - `boilerStatus` ('' / `fuelReq` / `inputReq` = no water), used by `siteStatus`;
  - `repurposeSite` also requires engines removed; `machineStep` skips power sites; the input refund is guarded for recipe-less sites.
- `Site.jsx`: "Power" in the menu picks the power layout straight away (the placeholder text is gone). The `PowerSite` panel has Boiler and Steam Engine steppers (x / 10, idle), a Boiler fuel slot (single slot), inserters, a "No water yet" note and Repurpose.
- Inserters needed no change: a power site is a fuel-only feed target, like a burner drill.
- Verified:
  - new `powerSite.test.js` (9 tests: acceptance, Q8.11 caps, hand and inserter fuelling, no burning, glow, refunds and repurpose, old saves), and the App menu test updated;
  - **203/203**, ESLint clean;
  - headless screenshot of a seeded power site (server stopped by PID, temp files deleted).

### 2026-12-15: Water gauge fills blue (8.3 follow-up)
**Intent.** The user asked for the Water tile to fill with blue in proportion to the water situation. They chose (pop-up) **fill = spare ÷ pump capacity**: full = all capacity spare, half = half spare, empty = no pumps, or every litre in use.

**Outcome.**
- Code:
  - `pumpsThunks.js`: `gaugeFraction(spare, supply)`, a pure function clamped to 0–1, and `spareFraction(state, fluid)`;
  - `Patches.jsx` sets `--fill` (and `data-fill` for tests) on the tile;
  - `App.css`: `.rate-tile` gets a bottom-up `linear-gradient` in `--ore-water`, with a 0.3 s transition.
- Until boilers draw water (8.5/8.6), the tile is either empty (no pumps) or full.
- The user has added the Water and Offshore Pump sprites (D10).
- Verified: 194/194 tests (a new gauge test covers 0 / 1 / ½ / ¼ / over-drawn), ESLint clean, and a headless screenshot (server stopped by PID, temp files deleted).

### 2026-12-15: Stage 8.3 water patch and offshore pumps
**Intent.** Make the Water patch card work: an Offshore Pump stepper (placed from the idle pool, like drills) and a **non-clickable** tile showing spare water per second (1200 × pumps − draw). The draw stays 0 until boilers are connected in 8.5/8.6.
- Answers: **Q8.10 = neither** (pumps need no power or fuel, as in Factorio); **no pump cap**.
- No data change. Which fluid a pump makes comes from its `fluidOut` key (`Water`).
- Files:
  - new `features/pumps/` (slice and thunks; saved);
  - `store.js`, `persistence.js` (SAVED_SLICES);
  - `Patches.jsx` and a new `PatchPumps.jsx`;
  - `Inventory.jsx` (fluids are never in Stock, D26);
  - `App.css`;
  - tests.
- Why this is good practice: a pump is a *rate* (units per second), not a stock, so it's shown as a gauge, not a bank you click. Keeping supply (the pumps) apart from draw (a placeholder until boilers exist) means stage 8.6 only has to fill in the draw.

**Outcome.**
- New `features/pumps/`:
  - `pumpsSlice` (`state[fluid][type] = count`; saved). An old save without it loads with `{}`, so no migration is needed;
  - `pumpsThunks`: `PUMP_TYPES` (machines with `fluidOut` and no `fluidIn`, i.e. just the Offshore Pump), `addPump` / `removePump` (idle pool; alert "No idle Offshore Pumps"), `fluidSupply`, `spareFluid`, and `fluidDraw` (returns 0 until 8.5/8.6).
- `Patches.jsx`: a fluid card says "infinite". Its slot is a `role="status"` gauge, "1,200/s", that can't be clicked, styled `.rate-tile` in `App.css`. The card glows while it pumps. New `PatchPumps.jsx`: an Offshore Pump stepper, shown once the pump is unlocked.
- `Inventory.jsx`: fluids are left out of Stock.
- Sprites: Water and Offshore Pump use the placeholder icon (D10). The user wires them in.
- Verified:
  - 7 new tests, including the 8.3 acceptance (1 pump = 1200, 0 after removal), no cap, saves, and the UI;
  - **193/193**, ESLint clean;
  - the dev server compiles. Headless screenshot of a seeded save, after which the temp files were deleted and the server stopped by PID.

### 2026-12-15: Stage 8.2 data review (D25 proposals)
**Intent.** Fix F15–F22 and Q8.9 through D25 proposals: one pop-up each, with a before/after preview, applied only on Accept.

**Outcome.** D25 proposal log:

| # | Change | File | Answer |
|---|---|---|---|
| 1 | Slice entries: Pipe, Boiler, Steam Engine (after Stack Inserter), Offshore Pump (after Electric Drill); machines get `idleCount: 0` (fixes F15) | `ingredientsSlice.js` | Accept |
| 2 | `FLUID_DEFS` with `Steam: { isFluid, energyPerUnit: 30 }` (kJ) (F20) | `items.js` | Accept |
| 3 | Boiler: `isMachine, isBurner, energyUse: 1800, fluidIn {Water:60}, fluidOut {Steam:60}`; replaces `takesFluid` / `input` / `consumption` (F16–F18) | `items.js` | Accept |
| 4 | Steam Engine: `isMachine, fluidIn {Steam:30}, powerOut: 900` (F17, F19) | `items.js` | Accept |
| 5 | Offshore Pump: `isMachine, fluidOut {Water:1200}` (F22) | `items.js` | Accept |
| 6 | Units comment above `INGREDIENT_DEFS` (kW / MJ / units per second, ports) | `items.js` | Accept |
| 7 | Q8.9 "two steps": `boiler` unlocks Pipe, Boiler, Steam Engine and reveals `water`; `water` unlocks Water + Offshore Pump | `research.js` | Accept ("Two steps") |
| 8 | Stale comments: Electric Drill → stage 8.7; Red Science → Phase 9 | `research.js` | Accept |

- Before the edits, checked that no code reads the removed fields (`takesFluid`, `consumption`, `steamTemp`, `output.power`), and that `water` exists in `researchSlice`, so the `reveal` works.
- Test (code, following proposal 7): the golden table in `research.test.js` now lists `boiler` / `water` as deliberate departures from the old game. Added 2 tests: Boilers research doesn't crash and unlocks its three items and reveals Pump water; Pump water unlocks Water and the Offshore Pump.
- Verified: **186/186 tests**, ESLint clean, and the dev server compiles (started on 3917, stopped by PID).

### 2026-12-15: Stage 8.1 housekeeping
**Intent.** Fix the F13 stale phase comments; the site menu shows only revealed purposes; add the `l4` / `p2` Inventory groups (F21).

**Outcome.**
- **Comments (F13):** fixed in `simulateTick.js` (step 3 → stage 8.6), `insertersThunks.js`, `inserters.test.js`, `locations.js` (assemblers → Phase 10) and `sitesThunks.js`. The two in `research.js` are a data file, so they become an 8.2 proposal (D25). The Phase 11 offline-progress references were already correct.
- **`Site.jsx`:** a `PURPOSES` list with `revealedBy` research. A new game lists Furnace only; Power appears after `boiler`, and its sub-menu says "Power sites arrive in a coming update." until stage 8.4. The disabled "(later)" entries are gone.
- **`Inventory.jsx`:** Production tab = `p2`, `p3`, `p4`; Logistics = `l2`, `l3`, `l4`. `p2` and `l4` are shown once `boiler` is researched. They can't show anything until 8.2 adds the slice entries.
- Verified:
  - 1 new App test (menu: Furnace only; Power after `boiler`; no Assembler);
  - 183/184 passing (the known research.js failure, from the user's committed data edit, which 8.2 handles);
  - ESLint clean, and the dev server compiles.

### 2026-12-15: Phase 8 restaged (8.0): docs and the data-proposal protocol (D25, D26)
**Intent.** The user described the full power expansion: Water patch and offshore pumps, pipes, a power site with boilers and steam engines, a power network, poles, belts as attachments, base expansion and day/night. They asked for:
- Phase 8 split into stages, with Phase 9 kept safe;
- a review of their new data;
- advice: is a boiler a machine, should energy be balanced at the top level, a bus overhaul;
- a protocol letting Claude change data only by accepted proposals.

Questions were asked in pop-ups. The ratio was double-checked against the Factorio wiki: since 2.0.7 boilers turn 6 water into 60 steam (1:200:400). The user chose the older 1:1 ratio (1:20:40), so that pumps stay a real decision.

**Outcome (docs only).**
- `CLAUDE.md`: new D25 hard rule.
- Journal:
  - a protocol step for data files;
  - Phase 8 gate questions restructured per stage (Q8.9–Q8.17 added, the answered ones noted);
  - D25 and D26;
  - data findings F15–F22.
- ROADMAP: Phase 8 rewritten as stages 8.0–8.10, with a note that Phases 9–11 are unchanged.
- ARCHITECTURE: the ports schema, fluids, power balance maths, the attachments model and time of day.
- LEGACY_CODE: references for stages 8.6 and 8.9.
- Advice given:
  - a boiler is a machine with data ports (`fluidIn` / `fluidOut` / `powerOut`, plus the burner fuel slot);
  - energy is balanced once per tick at the top level, so nothing burns without demand;
  - attachments unify inserters, belts, pipes and poles.
- No code touched; tests unchanged (183).

### 2026-12-14: Restyle 3d: tab icons, type scale, buttons, tools, bus (D24)
**Intent.**
- The user asked for the inventory tab icons to be much larger, as before 3c, when they showed at their natural 64px.
- Then 3d: remaining type sizes, buttons, the bus.

**Outcome.**
- **Tab icons:** up to 64px. The tabs share the Craft panel's width (`flex: 1`, `max-width: 64px`), so they shrink rather than overflow a narrow panel.
- **Type scale:** `.App` is a fixed 15px (it was `calc(2px + 2vmin)`), `.App h2` is 22px, and the page is top-aligned.
- **Buttons:**
  - 14px semibold, with a raised bevel (light top inset, dark bottom edge) and a 1px press;
  - text and icon buttons opt out of the bevel;
  - new `.small-button`;
  - `select` is styled dark.
- **`RepairTools.jsx`:** one `.tool-card` per tool, keeping the exact "X Condition: N%" text and the button names. The condition bar is green above 50, amber above 20, otherwise red (display only).
- **`Bus.jsx`:** the inline `lightgreen` / `lightcoral` on "Clear lane" became the `.research-card` classes. Also:
  - locked lanes are dimmed;
  - Remove is a link-button and Place is a small-button;
  - the trip uses `.machine-progress` and the belt icon `.row-icon`.
- Verified: 183/183 passing, ESLint clean, headless Edge screenshot with the bus and worn tools (seed files deleted).

### 2026-12-14: Restyle 3c: inventory split into Stock and Craft, with have/need costs (D24)
**Intent.** Answer "can I craft this?" without clicking around: Stock (what you have) beside a collapsible Craft panel, each recipe showing its cost as have/need.

**Outcome.**
- `Inventory.jsx` rewritten. All components are at module level, as D21 requires.
  - **Stock:** unlocked ores, then the visible groups in tab order. Count / limit, the idle line for machines, debug incoming. Nothing to click.
  - **Craft:** tabs (Intermediate, Production, Logistics, with the same research gates as before). Shows craftable recipes only. Empty states: "Research the Hammer to craft by hand." and "Nothing to craft here yet."
  - **Collapsible:** ▸ hides the Craft panel and the "◂ Craft" strip brings it back (`useUiPref('craft-collapsed')`).
- `CraftTile` is a button (`aria-label` "Craft X"; left click crafts 1, right click 5):
  - the owned count sits in the corner;
  - each cost line shows icon + have/need, using `usableCount` (idle machines only, like the planner);
  - lines are normal when enough, amber (`will-craft`) when short but the tile can still be crafted (the planner hand-crafts intermediates), and red (`short`) when short and stuck;
  - the tile is dimmed (`blocked`) when `planCraft(state, item, 1, incoming)` fails, with the queueCraft failure message as its tooltip.
- `craftingThunks.js`: `FAIL_MESSAGES` is now exported, so the tooltips and alerts use one source.
- CSS for `.inventory-split`, the stock and craft grids and items, `.cost-line` states, `.craft-expand`, and tab icon sizing (`.menu-image` was never sized). The open tab gets an orange underline.
- Tests:
  - crafting tests click "Craft Gear" instead of the image;
  - the queue-tile regex was narrowed;
  - 2 new tests: have/need red, amber and blocked states; the Craft panel hides and shows;
  - 183/183 passing, ESLint clean, headless Edge screenshot checked (seed files deleted).

### 2026-12-14: Restyle 3b: Research screen, 3-column layout (D24)
**Intent.** Move Research to its own screen, move Tools & Repairs under the Inventory, and make the page three columns.

**Outcome.**
- New `Components/ResearchScreen.jsx`:
  - a top-bar "Research" button with a green "N ready" badge (`aria-label` "Research (N ready)") opens a modal dialog;
  - inside are Available (`Research`) and Completed (`CompletedResearch`) columns;
  - T toggles it, and Esc, ✕ or a backdrop click closes it;
  - focus moves to ✕ on open and back to the button on close;
  - testMode / speedMode cheats now live inside the screen (the old column behaviour);
  - the game keeps running underneath, and the backdrop (z 900) sits below alerts and the craft queue (z 1000).
- `Research.jsx` and `CompletedResearch.jsx` drop their own headings. An empty Available list says "Nothing to research right now."
- `App.js`: a top bar, then `.columns` with `.section-patches` (flex 1), `.section-sectors` (1.6) and `.section-inventory` (1.4, Inventory plus RepairTools).
- Verified:
  - the research test now opens the screen and closes it with ✕;
  - a new test covers the ready badge, T and Esc;
  - 181/181 passing, ESLint clean;
  - headless Edge screenshots of the page and of the open screen (the temporary `useState(true)` edit was reverted, and the seed files deleted).

### 2026-12-14: Restyle 3a: bank slots, patch cards, collapsible patches (D24)
**Intent.** The user asked for:
- bank tiles that stand out from the site;
- research behind its own screen;
- clearly separated, collapsible patches;
- a split inventory, which came up during the questions.

Answers were logged as D24 (steps 3a–3d). This session does 3a.

**Outcome.**
- `App.css`: `.imgdiv.bank-tile` is a sunken slot: inset background, `--bank-border` beige edge, an orange edge on hover, amber when full. It applies to patch and site banks.
- New tokens: `--bank-border` and `--ore-*` (Factorio-like map colours, UI only).
- `Patches.jsx` rewritten as `PatchCard`s with a header (icon, name, "N left" or "N harvested", ▾), the mine button and bank, and drills.
  - ▾ collapses a card to a thumbnail: the bank slot, which still banks, plus ▸ to expand.
  - The card glows green while any drill on the patch is `active`.
  - The coloured left edge comes from an `ore-<name>` class.
- New `hooks/useUiPref.js`: a useState that is remembered in localStorage under `factory-clicker-ui`, separate from the save, so it survives Reset game.
- Verified:
  - 1 new App test (collapse, the thumbnail banks, the choice survives a remount);
  - 180/180 passing;
  - ESLint clean;
  - headless Edge screenshots from a seeded save (temporary files deleted).
- Note: the Patches column is narrow until 3b's 3-column layout.

### 2026-12-14: Restyle step 2: machine panels as icon rows (D23)
**Intent.** Clean up the furnace site panel: replace the big < > buttons, the text recipe buttons and the "Add X" rows. Patch drills and inserters share the same pattern, so they change too. Style only.

**Outcome.**
- New `Components/MachineControls.jsx`, with three controls:
  - `Stepper`: − value +;
  - `SlotRow`: icon, amount / limit, +;
  - `IconPicker`: recipe icons, the chosen one outlined in orange, with `aria-pressed`.
  Each keeps the old accessible names ("Add Stone Furnace", "Add Iron Ore", "Remove … from …"), so screen readers and tests are unchanged.
- `Site.jsx` furnace panel:
  - a stepper;
  - a "Recipe" icon picker;
  - an input and fuel box (a disabled fuel's tooltip gives the D21 reason);
  - an orange progress bar;
  - "Repurpose site" as a quiet text link.
- `Inserters.jsx` and `PatchDrills.jsx` use the stepper and slot rows. The drill count heading is a small panel label.
- `Site.css`:
  - `.panel-section` (sunken group, fixed 14px text);
  - `.icon-button`, `.stepper`, `.slot-row` and `.control-row` (wraps in narrow tiles);
  - `.icon-picker` / `.icon-choice`, `.machine-progress` and `.link-button`;
  - the site tiles' text is fixed at 14px, so "Trees left" is no longer oversized;
  - the unused `.recipe-chosen` was removed.
- Verified:
  - 1 new App test (stepper, recipe icon `aria-pressed`, input +, remove);
  - 179/179 passing;
  - ESLint clean;
  - headless Edge screenshots of a seeded save. The seed came from a throwaway test plus `public/zz_seed.html`, both deleted afterwards. Tip: the dev server serves under `/factory_clicker/`.

### 2026-12-14: Restyle step 1: colour tokens, palette, font (D23)
**Intent.** Move every colour into named CSS variables and switch to the Factorio-inspired palette and font. No layout or behaviour changes.

**Outcome.**
- `App.css` `:root` now holds the design tokens:
  - surfaces: `--bg`, `--inset`, `--slot`, `--slot-hover`, `--border`;
  - text: `--text`, `--text-muted`, `--text-on-light`;
  - actions: `--button`, `--accent`, `--accent-hover`;
  - status: `--working`, `--full`, `--full-hover`, `--problem`, `--info`;
  - overlays: `--overlay`, `--shadow`, `--shadow-strong`;
  - font: `--font`.
- Every literal colour in `App.css`, `Site.css`, `Sites.css` and `index.css` now uses a token. The old variables (`--main-button`, `--button-grey` and the rest) are gone. The only literal left is the black outline on queue counts.
- Buttons: light grey with dark text, orange on hover. Mine-button progress fills orange.
- Research cards had colours set inline (`lightgreen` / `lightcoral`); they now use the `.research-card` classes: green when affordable, a greyed slot with a red edge when not.
- Font: `@fontsource/titillium-web` (OFL-1.1, npm) is imported in `index.js` at weights 400, 600 and 700, so it ships with the game with no external request.
- Verified: 178/178 passing, ESLint clean, a clean dev compile, and a headless Edge screenshot of the start screen checked by eye.
- Known for later steps: heading and "Trees left" font sizes, plus spacing.

### 2026-12-14: Button alignment, 5 trees on site 1 (D22), restyle questions (D23)
**Intent.**
- Line up "Select function" with "Clear trees".
- Site 1 starts with 5 trees.
- Ask the restyle questions.

**Outcome.**
- `Sites.css`: `.site-tile > .mine-button { margin-top: auto }`. The grid makes tiles in a row equal height, so the action buttons sit at the bottom together.
- `data/sites.js`: all `STARTING_SITES` are blocked. `FIRST_SITE_TREES = 5`, and `treesForSite(1)` returns it.
- New `src/testUtils.js` (`site1ClearedState`, `makeSite1Store`) for tests that need a furnace site. The sites, inserters, bus and App tests now use it, and the App tests were updated for 3 trees at the start.
- 1 new sites test (clearing the 5 trees opens site 1).
- Restyle answers logged as D23.
- Verified: 178/178 passing, ESLint clean, a clean dev compile.

### 2026-12-14: "Select function" button on empty sites
**Intent.** The user asked for a button on empty sites, in the same style as "Clear trees", that opens the existing function menu. UI only.

**Outcome.**
- `Site.jsx` `EmptySite`: the whole tile no longer opens the menu. A `mine-button` labelled "Select function" (with `aria-expanded`) toggles the same popup.
- The title now uses `site-tile-title`, like the blocked tile.
- The App test was updated: clicking the tile does nothing, the button opens the menu, and the button is gone once a furnace is chosen.
- Verified: 177/177 passing, ESLint clean, a clean dev compile.

### 2026-12-14: Landfill picture on unassigned sites
**Intent.** The user added `landfill.png` (32×32, user-supplied, D10). Show it on cleared sites with no function chosen, styled like the tree. Display only.

**Outcome.**
- `images.js`: added a `'Landfill'` scenery key.
- `Site.jsx` `EmptySite` shows it under the title. It disappears once a furnace is chosen, and comes back after repurposing, because it depends only on `status === 'empty'`.
- The CSS class `.site-tree` was renamed to the shared `.site-scenery`, which the tree and landfill both use.
- Verified: 1 App test (landfill on site 1 at the start, gone after choosing a Stone Furnace), 177/177 passing, ESLint clean, a clean dev compile.

### 2026-12-14: Tree picture on blocked sites
**Intent.** The user added `src/Components/Images/tree.png` (32×32, user-supplied, D10) and asked for it to be shown on sites with trees remaining. Display only.

**Outcome.**
- `images.js`: the sprite is imported under a new "Scenery" key, `'Tree'`.
- `Site.jsx` `BlockedSite` shows it above "Trees left". Cleared sites never render `BlockedSite`, so the tree disappears once a site is cleared.
- `App.css` `.site-tree`: 64×64 (2×).
- Verified: 1 App test (2 trees at the start), 176/176 passing, ESLint clean, a clean dev compile.

### 2026-12-13: Craft queue clock wipe
**Intent.** The user asked for the crafting tile to use a clockwise sweep, like Factorio, instead of a top-down wipe. This is display only: no mechanic or number changes.

**Outcome.**
- `CraftQueue.jsx` sets the CSS variable `--craft-progress` from state, replacing `backgroundPosition`.
- `App.css` `.craftItem` draws a `conic-gradient`: grey, the finished part, sweeps clockwise from 12 o'clock over orangered (or `--full` for child steps). `@property` registers the variable so the 50 ms transition between ticks still animates.
- Removed the unused `dropBackground`, `.animating` and `.resetAnimation` craft-tile rules.
- Ore buttons and site bars are unchanged.
- Verified: 1 new App test (the progress variable rises as the craft runs), 175/175 passing, ESLint clean, a clean dev compile.

### 2026-12-13: Craft clicks, greedy inserters, fuel slot, bank tiles (D21)
**Intent.** User report:
- a second quick craft click is often ignored;
- inserters hoard Wood, so the Axe can't be repaired (an old bug reintroduced);
- fuel rules;
- the bank ceiling.

Findings:
- **Clicks (bug).** `IngredientList` and `OreList` were defined *inside* `Inventory`. Every render made them new component types, so React rebuilt the grid's DOM, and Inventory re-rendered every tick while crafting (it subscribed to `craftQueue.jobs`). A click whose press and release straddle a rebuild is dropped by the browser.
- **Inserters (bug).** `chooseLoad` preferred the most-loaded fuel, then fell back to *any* fuel with room. The old fix in `da60d5d` had removed exactly that fall-back.
- **Bank cap.** Working as the old game: Iron Plate uses the Ingredients cap, 100 after Wooden Crates. Verified with a throwaway test. Not changed, per the user. The tiles were small because `.imgdiv` padding is `4%` of its container.

Plan:
- Inventory grids move to module level, and Inventory stops subscribing to the jobs array.
- D21: single fuel slot; inserter priority (self-fuel, then machine fuel with the best fuel and fall-back, then input); the 20% fill target as `INSERTER_FILL_FRACTION`.
- Fixed-size bank tiles.

**Outcome.**
- `Inventory.jsx`: `ItemTile`, `IngredientList` and `OreList` are now module-level. Inventory reads only `hasJobs` (a boolean), so ticks no longer rebuild the grid.
- `machines/common.js`: `FUELS_BEST_FIRST`, `loadedFuel` and `slotTakenAlert`. `loadSite` and `loadDrill` refuse a second fuel type with an alert. In the UI, the other fuel's Add button is disabled while a slot is in use.
- `insertersThunks.js` `chooseLoad`, in this order:
  1. the machine's fuel: the loaded fuel only, or with an empty slot the best fuel in stock (Coal, then a fall-back to Wood);
  2. then input.
  Both fill only to `limit × INSERTER_FILL_FRACTION` (0.2, in `data/sites.js`). Burner self-refuel picks the best fuel first.
- Bank tiles on sites and patches have a fixed size (`.bank-tile`).
- Verified:
  - 9 new tests (fuel before input, Coal over Wood, the Wood fall-back, no second fuel, the 20% fill leaving Wood free, best-fuel self-refuel, hand-load refusal, a full hand-load to 100%, the double-click regression);
  - 174/174 passing;
  - ESLint clean;
  - the dev server compiles cleanly.
- Left: the user play-tests and commits (D12).

### 2026-12-13: Alerts: max 5, 4 seconds each
**Intent and outcome.** The user asked for at most 5 alerts on screen, each shown for 4 s at most, with a 6th replacing the oldest at once.
- `notificationsSlice`: new `MAX_ALERTS` (5) and `ALERT_MS` (4000). `addAlert` stamps `createdAt` in a `prepare` callback, so the reducer stays pure, and uses a counter id instead of `Date.now()`. Over 5, the oldest is dropped at once. It is still called as `addAlert('text')`.
- **Bug fixed** in `useAlerts`: only the newest alert had a timer, so every new alert restarted the countdown and older ones stayed on screen for longer than intended. Now every alert gets its own 4 s, counted from when it appeared.
- Tests: the expiry test is rewritten (it checks that a new alert doesn't extend an older one), plus a new cap test. 165 of 165 pass; ESLint clean.

> **Why this is good practice:** a message feed needs a cap and a fixed lifetime, or it turns into noise the player stops reading. The bug is a classic *shared timer* mistake: one timer for many items means each new item resets the clock for all of them.

### 2026-12-13: Tools & Repairs panel (tool condition restored)
**Intent and outcome.** The user couldn't see tool health on `power`.
- **Cause.** The live game showed "Axe Condition: N%" through `FactorySection` → `Tools.jsx`. LEGACY_CODE wrongly said `Tools.jsx` was never rendered, so Phase 5 didn't port it. The doc is now corrected.
- **Change.** `RepairTools.jsx` is now the **Tools & Repairs** panel. It always lists each unlocked tool's condition: whole percent rounded down, as the old readout, plus "(broken)" at 0. A Repair button appears once a tool is below 100. It is not inconsistent with any planned phase.
- **Verified:** a new App test; 164 of 164 tests pass; ESLint clean.

> **Why this is good practice:** a resource the player spends (tool durability) must be visible, or failures feel random. The broken-tool tooltip from the Phase 6 follow-up and this readout now tell the same story.

### 2026-12-13: Phase reorder (D20), documentation only
**Intent and outcome.** The user asked for the docs only to change:
- **Power before assemblers.** Assemblers are unlocked by red science and need power.
- **Labs** become a fourth site purpose, built after power and before assemblers.

Changes:
- **ROADMAP:** the overview table now runs 8 power → 9 labs and first science → 10 assemblers. Each phase has its tasks, acceptance and a note of its old number.
- **Journal:** D20; D4 notes the new Lab purpose; the gate questions are renumbered (Q9.1/Q9.2 → Q8.1/Q8.2, Q8.1 → Q10.1); new questions Q8.3–Q8.8, Q9.1–Q9.7 and Q10.2–Q10.4; snapshot updated.
- **ARCHITECTURE, LEGACY_CODE, CLAUDE.md:** phase references updated.

**Noticed, for later:**
- **F13** Seven **code comments** still use the old numbers. They say "Phase 9" for power in `simulateTick.js`, `insertersThunks.js`, `inserters.test.js`, `sitesThunks.js` and `research.js`, "Phase 8" for assemblers in `locations.js`, and "Phase 10" for Red Science in `research.js`. They were left alone because this change was documentation only. Fix them at the start of Phase 8 (comments only, no behaviour change).
- **F14** The site menu (`Site.jsx`) has greyed-out "Assembler (later)" and "Power (later)" entries but no "Lab" entry yet. Add it in Phase 9.

> **Why this is good practice:** reordering a roadmap to follow the game's real dependencies (power → science → automation) is the same rule as Phase 1: never build on a foundation that doesn't exist yet. Writing the questions down now, before the phases start, means each phase begins with the design decisions already visible.

### 2026-12-13: Phase 7c, the belt bus
**Intent.** The user added the Belt Lane items (`8a15712` committed 7a and 7b). Build the bus from D19:
- a section beneath Sectors with 8 lanes. Lanes 1–2 are clearable; 3–8 are locked (OQ4).
- clearing a lane costs exactly what the old `lanes` did (Stone 20/25/30/35, Brick 20/25/30/35) and gives +30 Wood, counted as harvested, as in the old `handleBeltUnlock`.
- a Belt Lane item from the idle pool goes on a cleared lane.
- each lane picks an origin (a patch bank or a site output bank) and moves 1 item at a time to the inventory at `beltSpeed` items per second.
- re-routing keeps the item already on the belt.
- at most 4 owned per tier (`max`).
- `belts1` also unlocks Belt Lane (D17 exception, copied from `onUnlock`).

> **Why this is good practice:** belts are simulated as a rate (items per second accumulated each tick), not as moving sprites. A lane costs the same to simulate whatever its speed, and offline catch-up stays exact.

**Outcome.** 7c is built.
- **Data:**
  - new `src/data/bus.js`: the 8 lanes' cost and gain, copied from OldApp lines 74–81, with lanes 1–2 unlocked at the start;
  - `research.js` `belts1` also unlocks Belt Lane (D17 exception, golden test updated).
- **State:** new saved `features/bus/busSlice.js`. Each lane holds `{ no, unlocked, clear, belt, origin, trip, carry }`.
- **Thunks** (`features/bus/busThunks.js`):
  - `clearLane` (in lane order; pays the cost, +30 Wood counted as harvested);
  - `placeBelt`, `removeBelt`, `setOrigin`;
  - `laneStep` and `advanceBus` (tick step 6);
  - `originList` and `waitingAt`.
- **How a lane runs:** one item at a time. It is picked up only if the inventory will have room (counting the craft queue and other belts), then travels at `beltSpeed` per second. Leftover progress carries over, so a yellow lane averages exactly 1.875 per second.
- **Shared code:**
  - `getStorageLimit` returns `max` (4) for Belt Lanes;
  - Belt Lanes now have an idle pool, in `changeInventory` and the planner.
- **UI:** new `Components/Bus.jsx` beneath Sectors. It appears once a Belt Lane type is unlocked (the `belts1` research).
- **Verified:**
  - new `bus.test.js` (12 tests);
  - 163 of 163 pass (14 files);
  - ESLint clean;
  - "Compiled successfully!".

**Choices made while building (please review):**
- Lanes are cleared in order, as the old Expansion offered only the first uncleared lane.
- Removing a belt delivers the item on it straight away. That can go 1 over the storage cap, as refunds may (D15).
- Changing tier means taking the belt off and putting another one on. The old "upgrade" button isn't ported.
- The origin list offers every unlocked ore patch, including Wood, and every active site.

**Phase 7 parity check.** Every system the live game has is now on `power`: mining, drills, furnaces, belts, inserters, crafting, research and tools. **The user should play-test it against the live site.** The merge `power` → `main` and the deploy happen **only with the user's approval (D1)**. Claude does not do them.

### 2026-12-13: Phase 7, drills, inserters and belts
**Intent.** Carry out ROADMAP Phase 7 using D19:
- branch: `power`;
- no item data edited (D9);
- Claude does not commit (D12).

It is split into three steps:
- **7a. Drills** on patches (old MachineOnSite drill rules):
  - time = Ore mine time (pick2 applies, as in the old game) ÷ machineSpeed, shared across the drills placed;
  - 1 ÷ fuelValue fuel per cycle;
  - output to the patch bank;
  - a Burner Drill on Coal with no fuel feeds itself from the patch;
  - cap floor(remaining ÷ 1000);
  - D18 removal rules.
- **7b. Inserters** attached to sites and patches (one `insertersSlice` keyed by location), with the old rates and fuel.
- **7c. Belt bus.** Blocked until the user adds the 'Belt Lane' items (D9 prompt given).

> **Why this is good practice:** inserters are written once against a small "location" adapter (a site or a patch). One implementation then feeds furnaces and drills alike, and Phase 8 assemblers get it for free.

**Outcome (7a + 7b built; 7c waiting for data).**

**Shared.** New `features/machines/common.js` holds `FUELS`, `fuelToBurn`, `tidy` and `showAmount`. Sites now use it too.

**7a. Drills** (new saved `features/drills/drillsSlice.js` and `drillsThunks.js`):
- `state.drills[ore][type] = { machines, fuel, cycle }`;
- `addDrill`, `removeDrill`, `loadDrill`, `drillStep` and `advanceDrills` (tick step 5), plus `drillStatus` for the glow;
- the cap is floor(remaining ÷ 1000);
- the Coal self-feed is copied;
- the old `pendingMachineOutput` is replaced by the derived `selectPatchReserved`, which counts running drill cycles plus any hand-mine. `startMining` uses it, so hand-mining and drills can't overfill a bank.
- UI: new `PatchDrills.jsx` under each drillable patch, replacing the "Remove when Machines is up" placeholder.

**7b. Inserters** (new saved `features/inserters/`):
- `insertersSlice` stores `state.inserters['site:1' | 'patch:Stone'][type] = { count, fuel, swing }`;
- `locations.js` is the adapter: `feedTarget` and `deliver` for sites and patches;
- `insertersThunks` provides `inserterStep` and `advanceInserters` (tick step 4, before machines), `addInserter`, `removeInserter` and `inserterStatus`;
- `site.inserters` is removed from the site shape, and repurposing now checks `insertersSlice`;
- UI: new `Inserters.jsx`, on every site and patch.

**Tests:**
- new `drills.test.js` (11) and `inserters.test.js` (9);
- 151 of 151 pass (13 files), ESLint is clean, and the game compiles.
- Also fixed wrong comments in the sites tests: storage starts at Ores 30 and Ingredients 50, not 50 and 100. The tests passed anyway, because their amounts were above the real caps.

**Choices made while building (please review):**
- An empty patch stops its drills. The old code let patch sizes go negative.
- The old fuel-room check `current + 0.95 < limit` became "room for the whole carry". Nothing is clipped or lost on delivery.
- If a delivery no longer fits (a machine was removed mid-swing), the extra goes back to the inventory.
- Removing an inserter returns the item in its hand. Its fuel pool stays with the others of that type, and is refunded (whole items) only when the last one is removed.
- Inserters on a patch feed Burner Drills only. Electric Drills need no fuel.

**7c, belt bus: BLOCKED, waiting for the D9 data.** The user needs to add the Belt Lane items (prompt given in the reply). Then Claude builds the bus section with lanes, clearing costs and origins (D19).

### 2026-12-13: Phase 6 follow-up, style fixes and a reset button
**Intent.** User feedback:
1. button wipes stop short of full;
2. a broken Pickaxe or Axe should leave its button inert;
3. a temporary Reset game button, always visible;
4. the old furnace glow was missing.

**Outcome.**
1. **Wipe stops short (bug).** A job finishes on the tick its progress reaches 100%, so that frame was never drawn. The fill stopped at (n−1)/n: 95% for Stone, 90% for clearing, 80% after axe2. New `Components/progress.js` `fillFraction` aims one tick ahead, and the 50 ms transition glides there, so the fill reaches 100% as the job completes. It is used by OreButton, Clear trees, and the craft queue, which had the same flaw.
2. **Inert buttons.**
   - A broken Pickaxe or Axe disables its Get / Find Wood / Clear trees buttons with an `inert` style: no press, no colour change, no wipe. A tooltip says why. `startMining` refuses to start with a broken tool.
   - *Note for the user:* the live `main` code also animated and then warned at the end, so this is a UX change rather than a restoration. Clear trees on other sites is also inert while one site is being cleared.
3. **T1, temporary:** `Components/ResetGameButton.jsx` is rendered in every mode. It confirms in the browser, then calls the same `wipeSave` as the Debug "Wipe save". **Remove before release.**
4. **Furnace glow restored.** It was dropped in Phase 6 by mistake, not planned for later. New `siteStatus` copies the old `checkProduction` order: amber `outputFull` → red flashing `inputReq` → red flashing `fuelReq` → green `active`, and no glow with 0 machines. It reuses the old `.machineOnSite` CSS. **Drills must get the same in Phase 7.**

Verified:
- 131 of 131 tests pass, including new tests for the fill, inert buttons, a broken-tool start, the glow states and the Reset confirm;
- ESLint clean;
- "Compiled successfully!".

> **Why this is good practice:** UI that responds to a click it can't honour teaches players the wrong thing. Disabling the control and saying why (the tooltip) is the standard "affordance" rule. The fill fix is a classic simulation-versus-render timing bug: the render must show where the simulation is *going*, not only where it was.

### 2026-12-13: Phase 6, Sites, the machine model, tree-clearing
**Intent.** Carry out ROADMAP Phase 6 using D18:
- branch: `power`;
- no item or recipe data edited (D9);
- Claude does not commit (D12).

Plan, in small steps:
1. **`src/data/sites.js`** (new, balance data the user gave): the starting layout (3 sites), the tree formula, the 10-machine cap, and the "Find Wood" ×2.
2. **New `sitesSlice`** (saved): `status`, `clearProgress`, `purpose`, `machineType`, `machines`, `recipeId`, `inserters`, `input`, `fuel`, `output` and `cycle`.
3. **Tree-clearing (D6):**
   - one click at a time, like the single old "Get Wood" button;
   - Wood's mining time (axe2 applies);
   - Axe wear;
   - +1 Wood straight into the inventory and `harvested` +1 (D17);
   - blocked while Wood storage is full.
4. **Wood patch (D7):** hidden while any site is blocked, then "Find Wood" at twice the time.
5. **Furnace sites:**
   - purpose and type menu in Redux; recipe picker built from the old `getOutput` mapping (Brick, Iron Plate, Copper Plate, Steel);
   - +/- machines from the idle pool;
   - "Add" input and fuel (old `addItem`, limit 10 × machines);
   - `machineStep` (simulateTick step 5);
   - an output bank you click to bank;
   - repurpose (D8).

> **Why this is good practice:** balance numbers (tree counts, the machine cap) go in one data file, so tuning them never touches logic. One `machineStep` for every machine type means Phase 8 assemblers are mostly data.

**Outcome.** Phase 6 is built and its acceptance is met: sites can be cleared, assigned, given a recipe, filled, and produce plates; repurposing works; saves keep every site.

1. **Data** (new `src/data/sites.js`, the user's numbers only): `STARTING_SITES`, `treesForSite`, `BASE_MACHINES_PER_SITE` (10), `BUFFER_PER_MACHINE` (10, from the old code), `FIND_WOOD_TIME_MULTIPLIER` (2) and `FURNACE_RECIPES` (the old `getOutput` list). `items.js` is unchanged (D9).
2. **State** (new saved `features/sites/sitesSlice.js`): the site list plus the clearing click in progress. No save-version bump is needed: old saves get the fresh starting layout from `mergeSaved`.
3. **Thunks** (new `features/sites/sitesThunks.js`):
   - clearing: `clearTrees`, `advanceTreeClearing` (tick step 1);
   - set-up: `chooseMachineType`, `chooseRecipe`, `repurposeSite`;
   - machines: `addMachineToSite`, `removeMachineFromSite`;
   - buffers: `loadSite`, `bankSiteOutput`;
   - smelting: `machineStep`, `advanceSites` (tick step 5).
4. **Selectors:**
   - `selectAnySiteBlocked`;
   - `selectSiteMachineCap`, **the one place to apply the future cap upgrade** (N6.1);
   - `selectPatchMineTime`, which gives Find Wood its ×2.

   `startMining('Wood')` is refused while any site is blocked.
5. **UI:**
   - `Sites.jsx` and `Site.jsx` are rewritten with three views: blocked ("Clear trees", trees left), empty (purpose → unlocked furnace types), and active (machines +/-, recipe buttons, Add input and fuel, a progress bar, the output bank, Repurpose);
   - `Patches.jsx` hides the Wood patch while trees remain;
   - `OreButton` says "Find Wood".
6. **Tests:**
   - new `sites.test.js` (30 tests);
   - five older tests updated because the Wood patch is now hidden at the start: two in `simulateTick.test` (they use Stone and Iron Ore now), one in research (axe2 is checked through tree-clearing), and two in `App.test` (tree-clearing replaces "mine wood"; the menu shows only unlocked furnaces);
   - one App test added (mine and bank Stone).

Verified:
- 126 of 126 tests pass (11 files);
- ESLint clean;
- "Compiled successfully!" (the dev server Claude started was stopped).

**Choices made while building (not new mechanics, but worth reviewing):**
- One tree-clearing click at a time across all sites, like the single "Get Wood" button.
- A cycle takes its input and fuel when it **starts** (the old code took them at payout). This is what makes D18's "lose the smelt" possible.
- Adding a machine mid-cycle speeds up the current cycle. The old code restarted its timer from zero, which wasted the time already spent.
- Fuel is burnt from the first loaded fuel in data order (Wood before Coal), as the old code did.
- If the cap trim leaves a part-burnt fraction over the limit, the buffer is set to the limit and only whole items are refunded (D18 whole-items rule).
- Electric Furnace would run without power until Phase 9, as in the old code. It can't be unlocked yet outside testMode.

**Noticed, for later:**
- **N6.1** The machine cap is upgradeable later (user). Add the research effect and apply it in `selectSiteMachineCap`.
- **F11** There is no recipe `category` in `items.js`. Furnace recipes use the old hard-coded list. Phase 10 assemblers (renumbered by D20) will need a category (or a list), via the D9 prompt.
- **F12** In an old save, Wood waiting in the Wood patch bank stays hidden until every site is cleared (the patch is hidden, D7). Nothing is lost.

### 2026-12-13: Phase 5, research, unlocks and tools
**Intent.** Carry out ROADMAP Phase 5 using D17:
- branch: `power`;
- data: only the D17 exception (an exact transcription into `research.js`);
- Claude does not commit (D12).

Plan:
- **`src/data/research.js`**: add `effects` (from `OldApp.onUnlock`) and `visibleWhen` (from `pre-redux/snippets.js` and the first-furnace trigger in `craftPayout`), with values unchanged.
- **New `features/research/researchThunks.js`**:
  - `applyResearch` (cost check and deduction, then effects; replaces the `onUnlock` switch);
  - `checkResearchVisibility` (simulateTick step 7);
  - `repairTool` (old `onRepair`);
  - `cheatAdd` (old `onCheat`).
- **New `modifiersSlice`** (saved) for N5.1 mining-time modifiers. Mining reads its effective time from a selector.
- `storageSlice` gets an `addStorage` reducer.
- **UI:** port Research, CompletedResearch, RepairTools and the TestMode cheat grid to Redux, in a fourth section as in the old App.
- Tests: a golden table of the old thresholds and effects, plus the engine and UI.

**Outcome.** Phase 5 is built. Acceptance is **partly met** (see below).

1. **Data** (`src/data/research.js`, D17 exception): every entry has `effects`. 14 entries have `visibleWhen`, and `smelt1` also has `onReveal` (Brick). All were copied from the old code, values unchanged, with the format documented at the top of the file. Gap entries have empty `effects` and comments.
2. **Engine** (new `features/research/researchThunks.js`):
   - `applyResearch` checks the cost, takes it, marks the research done and applies its effects;
   - `checkResearchVisibility` now runs as simulateTick step 7;
   - also `repairTool`, `cheatAdd`, `canAfford` and `conditionMet`.
3. **Modifiers (N5.1).** New saved `modifiersSlice` (`mineTime` multipliers). `selectMineTime` gives the base × modifier, and `startMining` uses it. `axe2` gives Wood 0.25 s (5 ticks); `pick2` gives the four ores 0.5 s.
4. **Storage:** new `addStorage` reducer.
5. **Shared helper:** new `src/app/inventory.js` (`itemCount`, `changeInventory`, `changeAll`). It was moved out of `craftingThunks` so that crafting, research, repairs and cheats share one implementation.
6. **UI:** new `Research.jsx`, `CompletedResearch.jsx` and `Cheats.jsx`; `RepairTools.jsx` rewritten. `App.js` gains the fourth section, laid out as in the old game: testMode shows Cheats *instead of* Research, and speedMode adds Cheats below.
7. **Tests:** new `research.test.js` (15 tests, including the golden table typed from `snippets.js` and the `onUnlock` switch). `App.test.js` gains a research-panel test, and its Sites test is scoped to the menu.

Verified (lint *after* tests):
- ESLint clean;
- 95 of 95 tests pass;
- "Compiled successfully!".

**Acceptance, partly met.** Every unlock that doesn't need smelting works:
- Stone Furnace → Hammer → craft a Stone Furnace → Furnace Stack appears and Brick unlocks;
- the Wood-harvested and patch-mined reveals.

Furnace Stack itself costs 3 Brick, and Iron Plates are needed after that. Both need working furnaces, which arrive in **Phase 6**. Until then the later path can only be reached with the cheats.

**Small differences from the old code (deliberate):**
- **First-furnace trigger.** It is now "you own at least 1 Stone Furnace", checked each tick, rather than "a craft finished while you had 0 furnaces". It's the same in normal play: before Furnace Stack, the Stone Furnace is the only thing you can craft.
- **Research button colour.** The old panel added ore and ingredient counts together; the new one uses the item's own count. No item is both, so the result is the same.
- **Pre-existing behaviour kept:** in testMode the Research panel is hidden (the old layout). Since crafting needs `hammer1`, a testMode player researches nothing; use speedMode for cheats *with* research.

**Noticed, for later:**
- ~~**F10**~~ *(resolved: `water` by Q8.9, `inserters2` by Q8.5 in stage 8.7)* `water` and `inserters2` can never become visible (as in the live game). Their reveal rules need you when Phases 9/7 add their items.
- The `beltLanes1` expandable and the `Belt Lane` network effect of `belts1` wait for Phase 7 (belt lanes, Q7.3).

> **Why this is good practice:**
> - The old 220-line `switch` is now about 40 lines of engine plus a data table. Adding a research is now a data entry, and the engine is tested once for every research.
> - The golden-table test is a *characterisation test*: it pins the new system to the old game's real numbers, so any drift is caught at once.
> - Upgrades are stored as modifiers, so a save holds "Wood ×0.5" rather than a hard-coded 0.25. If you later change Wood's base time, the upgrade still applies on top.

### 2026-12-13: Phase 4 follow-up, choices confirmed (D16)
**Intent and outcome.**
- The choices were re-asked as a pop-up (the user missed them in chat; see their preference in Claude's memory).
- Answers: part-cancel refunds and the per-unit storage cap are kept as built. The hammer rule changes.
- Changed `planner.js`: a craft is refused only if the hammer would go *below* 0 (`durability − cost < 0`), for singles and batches alike. At exactly 0, the next craft gets "Your Hammer is broken."
- 2 new tests (reach exactly 0, then broken; a batch stops where the hammer would go below 0). 79 of 79 pass. ESLint clean.

> **Why this is good practice:** one rule for singles and batches means the player only has to learn it once, and the code has one place to get it right. Recording the answer as a decision (D16) means nobody "fixes" it back to the old rule later.

### 2026-12-13: Phase 4 follow-up, Factorio-style queue stacking
**Intent.** The user confirmed choice 4 of the Phase 4 "choices inside D15", with a refinement: the queue must stack like Factorio. Two single clicks needing intermediates show `a, 2b, c, a, 2b, c`; ×5 shows `5a, 10b, 5c`.
- Checked with a throwaway render: both patterns were already right.
- One gap: a single click needing *no* intermediates, queued after a single that did, showed `a, 2b, c, c` instead of `a, 2b, 2c`.
- Fix: `Components/CraftQueue.jsx` only. Choices 1–3 have not been confirmed yet.

**Outcome.**
- A single job's final tile can now take later singles of the same item, even when it isn't the job's first remaining tile. A single joins the previous tile only when it has nothing left but its final craft. Batches never stack.
- Clicking a stack cancels the newest job, so the craft in progress keeps its place.
- New `Components/CraftQueue.test.js` (4 tests) covers the patterns.
- The first lint run flagged the new test for reaching into the DOM (`testing-library/no-node-access`). Fixed by giving each tile `role="button"` and an `aria-label` such as "2 Burner Drill". The test now reads the queue the way assistive tech does, and the clickable tiles are now announced as buttons.
- Verified: ESLint clean; 77 of 77 tests pass.

> **Why this is good practice:** the stacking rule is now written down as tests, using your own examples. If a later change breaks it, a test fails at once instead of a player noticing weeks later. The lint rule pushes tests to find things the way a user does (by role and name), so the tests check what the player experiences rather than how the HTML happens to be built.

### 2026-12-13: Phase 4, hand crafting rebuilt
**Intent.** Carry out ROADMAP Phase 4 using D15:
- branch: `power`;
- no data values change (D9);
- Claude does not commit (D12).

Plan:
- **New `src/app/features/crafting/planner.js`**: a pure function that expands a craft into grouped steps. It uses inventory (idle machines for machines) first, then crafts missing intermediates, with recipe multipliers and surplus pooled across a ×5 batch. It never mutates `INGREDIENT_DEFS`.
- **Rewritten `craftQueueSlice`**: a list of *jobs*. Each job holds its steps, progress in ticks, what it took from the inventory, its surplus and its hammer cost.
- **New `crafting/craftingThunks.js`**: `queueCraft` (the old checks and alert texts, in the old order), `cancelCraft` (D15 refund) and `advanceCrafting` (simulateTick step 2).
- **`tempCount` is replaced** by `selectIncoming`, worked out from the queue. `SAVE_VERSION` 2 removes `tempCount` from old saves; the queue is now saved.
- UI: Inventory clicks craft; CraftQueue draws from state, with click/right-click to cancel.
- `useCraftingQueue.js` is deleted, and `src/utils/` (the old crafting files) moves to `pre-redux/utils/` for reference.
- Tests from the bug history.

**Outcome.** Phase 4 acceptance met: crafting, cancelling and ×5 batches work, all on the tick.

1. **Planner** (`src/app/features/crafting/planner.js`, new). `planCraft(state, product, maxUnits, alreadyIncoming)` is pure.
   - It uses this batch's surplus first, then the inventory (idle machines only), then crafts what's missing, recursively, with multipliers.
   - A batch is planned unit by unit, so surplus is pooled (5 Electronic Circuits take 8 Copper Plate, not 10). It stops at the first unit it can't make.
   - Checks and alert texts match the old game, in the old order: storage full → hammer broken → not enough resources → hammer would break (`durability − cost > 0`).
2. **Queue** (`features/queue/craftQueueSlice.js`, rewritten): `{ jobs, nextId }`; see ARCHITECTURE for the job shape.
3. **Thunks** (`features/crafting/craftingThunks.js`, new): `queueCraft`, `cancelCraft`, `advanceCrafting` (simulateTick step 2) and `craftTicks`.
4. **`tempCount` removed** from the ores and ingredients slices. The new `selectIncoming` selector takes its place in `bankItem` and the Inventory debug view. The Patches "temp" number is gone (it was always 0).
5. **Tools:** new `adjustDurability` reducer (a raw change, for paying and refunding hammer wear).
6. **Saves:** `SAVE_VERSION` 2. The queue is saved, and the migration strips `tempCount` from version 1 saves.
7. **UI:** Inventory left-click crafts 1, right-click crafts a batch of 5. CraftQueue draws tiles from the jobs, with the fill drawn from state.
8. **Retired:** `hooks/useCraftingQueue.js` deleted. `src/utils/` moved to `pre-redux/utils/` for reference. Both were done with `git mv`/`git rm`, so **they are already staged**; nothing is committed.
9. **Tests:** new `app/features/crafting/crafting.test.js` (21 tests); `App.test.js` crafting test rewritten; `persistence.test.js` gains a v1-save migration test.

Verified (lint run *after* the tests, per the Phase 3 lesson):
- ESLint clean;
- 73 of 73 tests pass;
- "Compiled successfully!".

**Choices Claude made inside D15.** The user answered all four (→ **D16**): 1, 2 and 4 confirmed (4 refined); 3 changed, so a craft may now take the hammer to exactly 0:
- **Cancelling a part-delivered batch.** Units already handed over are kept. The refund is the batch's total minus exactly what those units cost, and their share of surplus is handed over. It's as if only those units had been queued, so nothing is created or destroyed.
- **Batch storage check per unit.** The old bulk craft checked storage once, so ×5 could overfill a store by up to 4 units. Now each unit counts the units before it.
- **Batch hammer rule.** The old bulk craft let the hammer reach exactly 0; a single craft didn't. Both now use the single-craft rule (must stay above 0).
- **Stacked singles.** Back-to-back single crafts of the same item show as one tile. Left-click cancels the newest; right-click cancels up to 5. Batch tiles cancel the whole batch.

**Noticed, for later:**
- **F9** Jest prints "A worker process has failed to exit gracefully" at the end of the run. All tests pass. It's probably a timer left running by a test (the game loop's interval or autosave). Not yet checked whether it predates Phase 4.
- The first-furnace unlock (old `craftPayout`, Stone Furnace → `smelt1` visible, Brick unlocked) is **not** ported. It belongs to Phase 5's unlock checks (tick step 7).
- F4 is closed: the old `utils/` no longer sit in `src/`.

> **Why this is good practice:**
> - The planner is a **pure function**: inventory in, plan out, nothing changed. That's why 21 tricky cases can be tested without a browser.
> - Taking resources **at queue time** means a job *owns* what it took. A cancel returns exactly that, so there is no separate "borrowed" counter to drift out of step. That drift is what caused most of the old refund bugs.
> - Factorio does the same: the moment you queue a craft, the ingredients leave your inventory.

### 2026-12-13: Phase 3, tick engine
**Intent.** Carry out ROADMAP Phase 3 using D14:
- branch: `power`;
- no data values change;
- Claude does not commit (D12).

Files:
- **New:** `src/app/engine/` (`constants.js`, `gameLoop.js` with the clock and accumulator independent of React, `useGameLoop.js` as the React wrapper, and `simulateTick.js`, the one per-tick thunk).
- **Changed:**
  - `debugSlice`: `paused` and `speed`, which are not saved;
  - `patchesSlice`: a `mining` map, in-progress mining held in state, which *is* saved;
  - `patchesThunks`: `startMining`;
  - `OreButton`: no `setTimeout`, and the progress bar is drawn from state;
  - `App.js`: uses `useGameLoop`, and the tick text is removed;
  - `Debug.jsx`: tick count, pause, step, and 1×/10×/100× speed;
  - tests.

Manual mining stops using `pendingMachineOutput`: an active entry in `mining` is now the reservation. `pendingMachineOutput` stays for future machines.

**Outcome.** Phase 3 acceptance met:
- the only *game* timer is the loop (`useGameLoop`);
- mining feels the same;
- 10× and 100× speed work.

1. **Engine** (`src/app/engine/`):
   - `constants.js`: `TICKS_PER_SECOND = 20`, `MAX_CATCH_UP_MS` = 10 min, `MAX_TICKS_PER_FRAME = 1000`, `DEBUG_SPEEDS` and `secondsToTicks`;
   - `gameLoop.js`: a pure accumulator, tested with a fake clock;
   - `useGameLoop.js`: calls `frame()` every 50 ms, and immediately when the tab becomes visible again;
   - `simulateTick.js`: `simulateTick` (steps in contract order, with numbered placeholders for later phases) and `simulateTicks(n)`.
2. **Mining.**
   - `patchesSlice` has a new `mining` map plus `startMiningAction`, `advanceMining` and `finishMiningAction`.
   - `patchesThunks` has a new `startMining`, which runs the same "bank has room" check the button used to.
   - On completion, `simulateTick` calls the existing `addToBank(…, 'manual')`, so the tool, patch and harvest rules are unchanged.
   - `OreButton` has no timer, and its fill is drawn from `ticksDone / ticksNeeded`, with a 50 ms CSS transition for smoothness.
   - Manual mining no longer uses `pendingMachineOutput`; an active `mining` entry is the reservation.
3. **Debug.**
   - `debugSlice` gains `paused` and `speed`. The slice is not saved.
   - `Debug.jsx` shows the tick count, Pause/Resume, Step, and 1×/10×/100× speed buttons.
   - `App.js` no longer shows or reads the tick count (D14).
4. **Saves.** Mining in progress is now saved and resumes after a reload. `pendingMachineOutput` is still cleared. `SAVE_VERSION` stays at 1: the change only adds a field, and `mergeSaved` fills it in for old saves.
5. **Tests:** `engine/gameLoop.test.js`, `engine/simulateTick.test.js` and `Components/Debug.test.js` are new, and `App.test.js` is updated.

Verified:
- ESLint is clean;
- "Compiled successfully!";
- 50 of 50 tests pass;
- a one-off timing (since deleted) of a full 10-minute catch-up, 12,000 ticks, took about 1.2 s in the test environment.

**Deviation (logged).** That timing showed a full catch-up would freeze the page for about a second, and the freeze would grow as systems are added. So catch-up is now spread over frames (`MAX_TICKS_PER_FRAME = 1000`): the game visibly fast-forwards for about half a second instead. This is within D14's intent (catch up, capped). It was not in the roadmap text.

**Benefits as a side effect:** `App` no longer re-renders every tick, so only components whose data changes now update.

**Fixed slip from Phase 2:** I had linted *before* writing the Phase 2 tests, so a lint rule failure in `App.test.js` (the helper was named `renderGame`) went unnoticed. Renamed to `startGame`. **Lesson:** lint again after writing tests.

**Noticed, for later:**
- **F7** The CSS rule `.mine-button.animating` in `App.css` is now unused (the fill is driven by inline style). It's harmless; remove it during a CSS tidy.
- ~~**F8** The cost of a tick will grow with each phase. Re-run a catch-up timing at the end of Phases 6, 7 and 9.~~ Mostly moot after D34 (no big catch-ups); debug speed 100 still runs 100 ticks a frame.
- `hooks/useCraftingQueue.js` still has a `setTimeout`. It is unused, and is retired in Phase 4.

> **Why this is good practice:** this is the **fixed-timestep game loop**, the backbone of nearly every simulation game.
> - A real clock measures how much time passed, and an *accumulator* turns that into a whole number of fixed 50 ms steps. Each step advances the whole world by exactly one tick.
> - Because a step is always 50 ms, the results don't depend on how fast the computer or browser is.
> - Pausing, stepping, speeding up and catching up are just "run 0, 1 or N steps".
> - Mining progress now lives in state rather than in a hidden timer, so the game can save it, show it and test it. A reload mid-mine resumes the mine instead of losing it.

### 2026-12-13: Phase 5 modifiers note (docs only)
**Intent and outcome.** At the user's request, recorded note **N5.1** under the Phase 5 gate questions (section 4): research effects must be stored as modifiers in state, never as edits to `src/data/`. This came out of the user's question about tool durability. No code changed.

### 2026-12-13: Phase 2, foundations
**Intent.** Carry out ROADMAP Phase 2. Answers to the gate and always-ask questions:
- Q2.1: yes (D13);
- autosave every 30 s and on tab close (D13);
- branch: `power`;
- no data values change;
- Claude does not commit (D12).

Planned steps:
1. **Split definitions from state.** Create `src/data/items.js` (ore and ingredient definitions), `src/data/research.js` and `src/data/tools.js`. The slices keep only changing fields (count, tempCount, unlocked, idleCount, clicked, harvested, patch, durability, isVisible).
2. **Selectors that merge the two halves** back into the shape components already use, so the components barely change.
3. **Rename** `sites` (bank counts) → `patches`, with `siteCounts` → `banks`.
4. **Turn the hooks into selectors and thunks.** `useStorageHelpers` → `getStorageLimit` and selectors. `useSiteHelpers` → `bankItem` and `addToBank` thunks.
5. **Placeholder sprite** fallback (D10), which fixes F2.
6. **Versioned localStorage save/load,** autosave and a debug "Wipe save" button.
7. **Jest tests,** replacing the starter `App.test.js` (fixes F3).

A one-off script checks that the split lost no data.

**Outcome.** Phase 2 acceptance met: the game plays as before, a refresh keeps progress, and `npm test` passes.

1. **Data split (Q2.1 / D13).**
   - New files: `src/data/items.js` (`ORE_DEFS`, `INGREDIENT_DEFS`), `src/data/research.js` (`RESEARCH_DEFS`) and `src/data/tools.js` (`TOOL_DEFS`).
   - The ores, ingredients, research and tools slices now hold only changing fields.
   - `toolsSlice` now reads `corrodeRate` from `TOOL_DEFS`.
   - **Proof:** a one-off test (since deleted) compared the merged definitions + state against the four original slices taken straight from git `HEAD`. They are exactly equal, in the same order.
2. **Selectors.** New `src/app/selectors.js`:
   - `selectOres`, `selectIngredients`, `selectResearch` and `selectTools` are memoised merges;
   - `getStorageLimit`, `selectStorageLimit`, `selectIsBankFull`, `selectStorage` and `selectBanks` handle storage.
   - Components use these instead of the raw state.
3. **Rename.** `features/sites/sitesSlice.js` → `features/patches/patchesSlice.js`, with store key `patches`. `siteCounts` → `banks`, and the actions became `setBankCount`, `incrementBankCount` and `clearPatchData`.
4. **Thunks.** New `features/patches/patchesThunks.js`: `bankItem` (was `handleBank`) and `addToBank` (was `updateSiteCounts` + `onIncrement`). **Deleted** `hooks/useSiteHelpers.js` and `hooks/useStorageHelpers.js`.
5. **Placeholder sprite (D10).**
   - New `Components/Images/placeholder.svg`, an original grey "?" tile.
   - New `getImage(name)` in `images.js`, used by Patches, Inventory, CraftQueue and Site. **Fixes F2.**
6. **Saving.**
   - New `src/app/persistence.js`: a versioned save (`SAVE_VERSION = 1`) under the localStorage key `factory-clicker-save`, a migrations table, and `mergeSaved`.
   - `store.js` now exports `rootReducer` and `makeStore()`, and starts from the save if there is one.
   - `index.js` calls `startAutosave` (every 30 s, plus on `pagehide`/`beforeunload`).
   - `Debug.jsx` has a **Wipe save** button, with a confirm step.
7. **Tests** (4 files, 29 tests).
   - `App.test.js` is now a real smoke test (**fixes F3**).
   - `app/selectors.test.js`, `app/features/patches/patchesThunks.test.js` and `app/persistence.test.js` are new.

Verified: ESLint is clean, `react-scripts start` reports "Compiled successfully!", and all 29 tests pass.

**Behaviour differences, all deliberate:**
- **Stale-closure fix.** When a "Get X" timer finished, the old hook checked tool durability and bank space using values captured at *click* time. The thunk reads the *current* state. In normal play this changes nothing; it only matters in edge cases (for example, the tool breaking while a mine is in progress).
- **Patch tiles for items without sprites.** Water, Crude Oil and Uranium Ore (visible only in testMode) now show the placeholder tile. Before, they showed no tile at all.
- **Saves.** `craftQueue`, notifications, debug state and the in-progress mining reservations (`pendingMachineOutput`) are deliberately **not** saved.

**Noticed, for later:**
- **F5** React Testing Library 13 logs an "`act` is deprecated" warning under React 18.3. It's harmless and filtered in tests. Fixing it means upgrading the dev dependency `@testing-library/react` to v14+, which is a dependency change the user would need to approve.
- **F6** Saves keep `unlocked` flags. If a developer plays with `testMode = true` (everything unlocked) and then switches it off, the save still has everything unlocked. Use **Wipe save** *before* turning testMode off, because the Debug panel (and its button) only shows while testMode is on. Otherwise, clear the `factory-clicker-save` entry in the browser's DevTools → Application → Local Storage.
- F1 (alert timing) is still open.
- OQ2 (Plastic "Petroleum") is still open, and is flagged with a comment in `data/items.js`.

> **Why this is good practice:** this phase changes *structure* but not *behaviour*. Engineers call that a **refactor**.
> - The golden rule of refactoring is to keep behaviour identical and prove it with tests. Then, if something breaks later, you know it was the new feature and not the restructure.
> - The merge selectors are a deliberate trick. Components keep receiving data in the shape they already understand, so the data can move without touching every component at once. That keeps each change small and reviewable.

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
