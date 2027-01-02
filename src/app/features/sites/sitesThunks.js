// =====================================================================
// SITE ACTIONS AND THE MACHINE STEP (Phase 6)
//
// Thunks, because almost every site action touches several slices at once:
// placing a furnace moves it out of the inventory's idle pool, loading ore
// takes it out of the inventory, and so on.
// Rules and their sources:
//   - tree-clearing: D6 (works like the old "Get Wood"), D17 (counts as harvested), D18
//   - buffers, fuel use, timing: copied from pre-redux/Components/MachineOnSite.jsx
//   - removal and repurposing refunds: D8 and D18
// =====================================================================

import { handSpeed } from '../player/recovery';
import { addAlert } from '../notifications/notificationsSlice';
import { placeBack } from '../ghosts/ghostsSlice';
import { nestAt, NEST_BLOCKS } from '../nests/nests';
import { incrementHarvested } from '../ores/oresSlice';
import {
    decrementIngredientIdleCount,
} from '../ingredients/ingredientsSlice';
import { decrementDurability } from '../tools/toolsSlice';
import {
    startClearing, advanceClearing, countClearingClick, countShotTrees, stopClearing,
    setPurpose, setRecipe, clearPurpose,
    placeMachine, takeMachine, placeEngine, takeEngine,
    changeInput, changeInputs, changeFuel, changePacks, changeOutput,
    startCycle, advanceCycle, endCycle, advanceCycleBy,
} from './sitesSlice';
import { itemCount, changeInventory, unplaceUnit, refunder } from '../../inventory';
import { secondsToTicks } from '../../engine/constants';
import { getStorageLimit, selectIncoming, selectMineTime, selectSiteMachineCap, selectToolWear } from '../../selectors';
import { INGREDIENT_DEFS, ORE_DEFS, FLUID_DEFS } from '../../../data/items';
import { treesForSite, BUFFER_PER_MACHINE, FURNACE_RECIPES, SITES_PER_ROW } from '../../../data/sites';
import { spendRound, startShotCooldown, tickShotCooldown } from '../player/playerSlice';
import { shotCooldownTicks } from '../combat/bonuses';
import { firesAmmo, ammoNames } from '../player/playerThunks';
import { STANDARD_AMMO } from '../../../data/player';

import { hasWater, isPiped } from '../attachments/attachmentsThunks';
import { isPowered, electricSpeed } from '../power/consumers';
import { labStep, activeResearch, unitsDone, hasPacksFor, unitsLeftToStart } from '../labs/labsThunks';
import { RESEARCH_DEFS } from '../../../data/research';
import { defOf, FUELS, fuelToBurn as firstFuel, loadedFuel, slotTakenAlert } from '../machines/common';

export { FUELS };   // the Site UI imports it from here
const siteOf = (state, siteId) => state.sites.list.find(site => site.id === siteId);

// ---------------------------------------------------------------------
// Pure helpers (exported for the UI and tests)
// ---------------------------------------------------------------------


// A furnace recipe's input: the first entry of the output's cost (as the old payout did).
export const recipeInput = (recipeId) => {
    const [name, amount] = Object.entries(INGREDIENT_DEFS[recipeId].cost)[0];
    return { name, amount };
};

// Work needed for one cycle: one unit per machine per tick, so a single machine
// takes craftTime / machineSpeed seconds, and n machines take 1/n of that.
export const cycleWork = (machineType, recipeId) =>
    secondsToTicks(INGREDIENT_DEFS[recipeId].craftTime / INGREDIENT_DEFS[machineType].machineSpeed);

// How much of the input, and of each fuel, the site can hold.
export const bufferLimit = (site) => site.machines * BUFFER_PER_MACHINE;

export const isBurner = (machineType) => Boolean(INGREDIENT_DEFS[machineType]?.isBurner);

// ---------------------------------------------------------------------
// Assembler sites (stage 10.2, D36)
// ---------------------------------------------------------------------
export const isAssemblerSite = (site) => site?.purpose === 'assembler';
export const siteInputs = (site) => site.inputs || {};

// Fluids (Water, Crude Oil, Steam) are marked isFluid in the data.
export const isFluidItem = (name) =>
    Boolean(ORE_DEFS[name]?.isFluid || FLUID_DEFS[name]?.isFluid || INGREDIENT_DEFS[name]?.isFluid);

// A recipe's ingredients and how many of each one craft takes.
export const recipeCost = (recipeId) => INGREDIENT_DEFS[recipeId]?.cost || {};

// Q10.3: an assembler makes any hand-craftable item, but only a machine marked
// takesFluids (Assembling Machine 2, later) can make one with a fluid ingredient.
const assemblerCanMake = (machineType, recipeId) =>
    INGREDIENT_DEFS[recipeId]?.isCraftable === true &&
    (INGREDIENT_DEFS[machineType]?.takesFluids || !Object.keys(recipeCost(recipeId)).some(isFluidItem));

// Q10.6: each ingredient slot holds machines × that ingredient's amount in one craft,
// so any recipe can run (e.g. 100 Pipes for a Pipe Lane on one machine).
export const slotLimit = (site, itemName) => site.machines * (recipeCost(site.recipeId)[itemName] || 0);

// Recipes a site of this machine type can be given (only those whose output is unlocked).
// Furnaces: the fixed smelting list. Assemblers: every item they can make, in items.js order.
export const availableRecipes = (state, machineType) => {
    const def = INGREDIENT_DEFS[machineType];
    if (def?.isFurnace) return FURNACE_RECIPES.filter(name => state.ingredients[name]?.unlocked);
    if (def?.isAssembler) {
        return Object.keys(INGREDIENT_DEFS)
            .filter(name => state.ingredients[name]?.unlocked && assemblerCanMake(machineType, name));
    }
    return [];
};

const roomFor = (state, itemName) =>
    getStorageLimit(state.storage, itemName) - itemCount(state, itemName) - (selectIncoming(state)[itemName] || 0);

// ---------------------------------------------------------------------
// Tree-clearing (D6, D18)
// ---------------------------------------------------------------------

// Why the next clearing click can't happen, or null if it can.
const clearingBlocker = (state) => {
    if (state.tools.Axe.durability <= 0) return 'Your Axe is broken. You cannot clear trees.';
    if (roomFor(state, 'Wood') < 1) return 'Wood storage is full. Use or burn some Wood to keep clearing.';
    return null;
};

// The player clicks "Clear trees" on a blocked site. One click at a time, like the old single "Get Wood" button.
export const clearTrees = (siteId) => (dispatch, getState) => {
    const state = getState();
    const site = siteOf(state, siteId);
    if (!site || site.status !== 'blocked' || state.sites.clearing) return;
    if (nestAt(state, siteId)) {                     // stage 11.9a: raid the nest first
        dispatch(addAlert(NEST_BLOCKS));
        return;
    }

    const blocker = clearingBlocker(state);
    if (blocker) {
        dispatch(addAlert(blocker));
        return;
    }
    // Same delay as "Get Wood", so the axe2 research speeds it up too.
    dispatch(startClearing({ siteId, ticksNeeded: secondsToTicks(selectMineTime(state, 'Wood')) }));
};

// Tick step 1: advance the click in progress and, when it completes, pay it out.
export const advanceTreeClearing = () => (dispatch, getState) => {
    dispatch(advanceClearing(handSpeed(getState())));   // a quarter while recovering (11.9c)
    const { clearing } = getState().sites;
    if (!clearing || clearing.ticksDone < clearing.ticksNeeded) return;

    // Checked again on completion, as the old "Get Wood" did, in case things changed meanwhile.
    const blocker = clearingBlocker(getState());
    if (blocker) {
        dispatch(addAlert(blocker));
        dispatch(stopClearing());   // this click doesn't count; earlier clicks are kept (D18)
        return;
    }
    dispatch(decrementDurability({ toolName: 'Axe', amount: selectToolWear(getState(), 'Axe') }));
    changeInventory(dispatch, 'Wood', 1);                               // straight into the inventory (D6)
    dispatch(incrementHarvested({ itemName: 'Wood', amount: 1 }));      // counts for axe2, storage1, copper1 (D17)
    dispatch(countClearingClick({ treesNeeded: treesForSite(clearing.siteId) }));
};

// ---------------------------------------------------------------------
// Shoot Trees (stage 11.5+, D47; revamped D56): a gun clears trees faster than the Axe.
//   - offered on every blocked site once row 2 of the base exists;
//   - needs a weapon equipped and its ammo in the slot; each shot spends 1 round (or shell);
//   - clears the gun's treesPerShot (Pistol 2, SMG 2, Shotgun 12), scaled by the ammo's base
//     damage against its category's standard ammo, rounded down (D56; research bonuses don't
//     count), never more than are left. It gives that much Wood. Wood over the cap is
//     lost, not refused (unlike chopping). It counts as harvested; no Axe wear;
//   - then the weapon cools down for 1 ÷ fireRate seconds (tick step 1 counts it down);
//   - not on the site the Axe is chopping, so its pending click can't overshoot (Claude's default).
// ---------------------------------------------------------------------
// Trees one shot of this gun and ammo clears (D56)
export const treesPerShot = (weapon, ammo) => {
    const gun = INGREDIENT_DEFS[weapon];
    const standard = INGREDIENT_DEFS[STANDARD_AMMO[gun?.ammoCategory]];
    if (!gun?.treesPerShot || !standard?.damage) return gun?.treesPerShot || 0;
    return Math.floor(gun.treesPerShot * (INGREDIENT_DEFS[ammo]?.damage || standard.damage) / standard.damage + 1e-9);
};

export const shootingOffered = (state) => state.sites.list.length > SITES_PER_ROW;

// Why a shot can't be fired at this site right now (text for an alert and the button's title), or null.
// The cooldown is not a reason: the button simply waits it out.
// Why the pistol can't fire, or null. `doing` finishes the sentence ('shoot trees', 'fight back'):
// shared by Shoot Trees and Fight Back (11.6d), which use the same weapon, ammo and cooldown.
export const weaponBlocker = (state, doing) => {
    const { weapon, ammo } = state.player;
    if (state.raid?.active) return 'Your gun is busy with the raid.';   // one gun (stage 11.9b)
    if (!weapon) return `Equip a Pistol to ${doing}.`;
    if (ammo.count < 1) return `No ammo. Load ${ammoNames(weapon)} to ${doing}.`;
    if (!firesAmmo(weapon, ammo.item)) return `The ${weapon} fires ${ammoNames(weapon)}. Load them to ${doing}.`;
    return null;
};

export const shotBlocker = (state, siteId) => {
    const blocker = weaponBlocker(state, 'shoot trees');
    if (blocker) return blocker;
    if (state.sites.clearing?.siteId === siteId) return 'Your Axe is already chopping this site.';
    return null;
};

// The weapon's cooldown in ticks (5 for the Pistol), with research bonuses: see combat/bonuses.js
export { shotCooldownTicks };

export const shootTrees = (siteId) => (dispatch, getState) => {
    const state = getState();
    const site = siteOf(state, siteId);
    if (!site || site.status !== 'blocked' || !shootingOffered(state)) return;
    if (nestAt(state, siteId)) {                     // stage 11.9a: raid the nest first
        dispatch(addAlert(NEST_BLOCKS));
        return;
    }
    const blocker = shotBlocker(state, siteId);
    if (blocker) {
        dispatch(addAlert(blocker));
        return;
    }
    if (state.player.shotCooldown > 0) return;

    const treesNeeded = treesForSite(siteId);
    const trees = Math.min(treesPerShot(state.player.weapon, state.player.ammo.item), treesNeeded - site.clearProgress);
    const kept = Math.min(trees, Math.max(0, roomFor(state, 'Wood')));
    changeInventory(dispatch, 'Wood', kept);                                  // the rest is lost
    dispatch(incrementHarvested({ itemName: 'Wood', amount: trees }));        // the trees are gone either way
    dispatch(countShotTrees({ siteId, trees, treesNeeded }));
    dispatch(spendRound({ magazineSize: INGREDIENT_DEFS[state.player.ammo.item]?.magazineSize || 1 }));
    dispatch(startShotCooldown(shotCooldownTicks(state)));
};

// Tick step 1: the weapon cools down (paused with the rest of the game).
export const advanceShotCooldown = () => (dispatch, getState) => {
    if (getState().player.shotCooldown > 0) dispatch(tickShotCooldown());
};

// ---------------------------------------------------------------------
// Purpose, machine type and recipe
// ---------------------------------------------------------------------

export const chooseMachineType = (siteId, machineType) => (dispatch, getState) => {
    const state = getState();
    const site = siteOf(state, siteId);
    if (!site || site.status !== 'empty') return;
    const def = INGREDIENT_DEFS[machineType];
    if (!(def?.isFurnace || def?.isAssembler) || !state.ingredients[machineType]?.unlocked) return;
    // Assemblers are chosen the same way as furnaces (Q10.1): a purpose, then a machine type.
    dispatch(setPurpose({ siteId, purpose: def.isAssembler ? 'assembler' : 'furnace', machineType }));
};

// A Power site (stage 8.4): Boilers are its machineType, Steam Engines its second count.
// Offered once the "Boilers, Pipes and Steam Engines" research is done.
export const POWER_BOILER = 'Boiler';
export const POWER_ENGINE = 'Steam Engine';
export const isPowerSite = (site) => site?.purpose === 'power';

export const choosePower = (siteId) => (dispatch, getState) => {
    const state = getState();
    const site = siteOf(state, siteId);
    if (!site || site.status !== 'empty') return;
    if (!state.unlockables.boiler?.unlocked) return;
    dispatch(setPurpose({ siteId, purpose: 'power', machineType: POWER_BOILER }));
};

// A Lab site (stage 9.2, D32): Labs are its only machine type. Offered once
// "Advanced Research" (labs) is done. It holds science packs, no recipe, fuel or bank.
export const LAB = 'Lab';
export const isLabSite = (site) => site?.purpose === 'lab';
// Every science pack in the data; labs accept all of them (Factorio), each with its own limit.
export const SCIENCE_PACKS = Object.keys(INGREDIENT_DEFS).filter(name => INGREDIENT_DEFS[name].isSciencePack);
export const sitePacks = (site) => site.packs || {};

export const chooseLab = (siteId) => (dispatch, getState) => {
    const state = getState();
    const site = siteOf(state, siteId);
    if (!site || site.status !== 'empty') return;
    if (!state.unlockables.labs?.unlocked) return;
    dispatch(setPurpose({ siteId, purpose: 'lab', machineType: LAB }));
};

// The recipe can only change while nothing of the old recipe is loaded or being made.
export const chooseRecipe = (siteId, recipeId) => (dispatch, getState) => {
    const state = getState();
    const site = siteOf(state, siteId);
    if (!site || site.status !== 'active' || site.recipeId === recipeId) return;
    if (!availableRecipes(state, site.machineType).includes(recipeId)) return;
    if (site.input > 0 || Object.values(siteInputs(site)).some(n => n > 0) || site.cycle) {
        dispatch(addAlert('Empty this site\'s input before changing its recipe.'));
        return;
    }
    dispatch(setRecipe({ siteId, recipeId }));
};

// D8: only an emptied site can be given a new purpose. D18: its output bank must be banked first.
export const repurposeSite = (siteId) => (dispatch, getState) => {
    const site = siteOf(getState(), siteId);
    if (!site || site.status !== 'active') return;
    const inserters = getState().inserters[`site:${siteId}`] || {};
    if (site.machines > 0 || (site.engines || 0) > 0 || Object.values(inserters).some(group => group.count > 0)
        || Object.values(getState().attachments[`site:${siteId}`] || {}).some(n => n > 0)) {
        dispatch(addAlert('Remove every machine, inserter and lane from this site first.'));
        return;
    }
    if (getState().defences?.byLoc[`site:${siteId}`]) {   // D53: defences stay with an active site
        dispatch(addAlert('Take the walls and turrets off this site first.'));
        return;
    }
    if (Object.values(site.output).some(n => n > 0)) {
        dispatch(addAlert('Bank this site\'s output before repurposing it.'));
        return;
    }
    dispatch(clearPurpose(siteId));
};

// ---------------------------------------------------------------------
// Placing and removing machines (the old handleMachineChange pattern)
// ---------------------------------------------------------------------

export const addMachineToSite = (siteId) => (dispatch, getState) => {
    const state = getState();
    const site = siteOf(state, siteId);
    if (!site || site.status !== 'active') return;
    const type = site.machineType;
    if ((state.ingredients[type]?.idleCount || 0) < 1) {
        dispatch(addAlert(`No idle ${type}s`));   // old alert text
        return;
    }
    const cap = selectSiteMachineCap(state);
    if (site.machines >= cap) {
        dispatch(addAlert(`This site is full (${cap} machines).`));
        return;
    }
    dispatch(decrementIngredientIdleCount({ itemName: type, amount: 1 }));
    dispatch(placeMachine(siteId));
    dispatch(placeBack({ loc: `site:${siteId}`, type }));   // counts down a ghost badge (11.6c)
};

// Steam Engines (stage 8.4): from the idle pool, capped separately from Boilers (Q8.11).
export const addEngineToSite = (siteId) => (dispatch, getState) => {
    const state = getState();
    const site = siteOf(state, siteId);
    if (!isPowerSite(site) || site.status !== 'active') return;
    if ((state.ingredients[POWER_ENGINE]?.idleCount || 0) < 1) {
        dispatch(addAlert(`No idle ${POWER_ENGINE}s`));
        return;
    }
    const cap = selectSiteMachineCap(state);
    if ((site.engines || 0) >= cap) {
        dispatch(addAlert(`This site is full (${cap} ${POWER_ENGINE}s).`));
        return;
    }
    dispatch(decrementIngredientIdleCount({ itemName: POWER_ENGINE, amount: 1 }));
    dispatch(placeEngine(siteId));
    dispatch(placeBack({ loc: `site:${siteId}`, type: POWER_ENGINE }));
};

// Engines hold nothing, so removing one refunds nothing but the engine.
// { destroy: true } (stage 11.6b, D48): a swarm destroyed it, so it is gone rather than idle.
export const removeEngineFromSite = (siteId, { destroy = false } = {}) => (dispatch, getState) => {
    const site = siteOf(getState(), siteId);
    if (!isPowerSite(site) || (site.engines || 0) < 1) return;
    dispatch(takeEngine(siteId));
    unplaceUnit(dispatch, POWER_ENGINE, destroy);
};

// Removing a machine (D18): the cycle in progress is lost, and anything over the
// new limit (10 per machine) goes back to the inventory, whole items only.
// { destroy: true } (stage 11.6b, D48): a swarm destroyed it. The same rules, but nothing
// goes back: the machine is gone and the excess is lost. The output bank is never touched.
export const removeMachineFromSite = (siteId, { destroy = false } = {}) => (dispatch, getState) => {
    const site = siteOf(getState(), siteId);
    if (!site || site.machines < 1) return;
    const changeInventory = refunder(destroy);

    dispatch(takeMachine(siteId));
    unplaceUnit(dispatch, site.machineType, destroy);

    const limit = (site.machines - 1) * BUFFER_PER_MACHINE;
    if (site.input > limit && site.recipeId) {
        const excess = site.input - limit;
        changeInventory(dispatch, recipeInput(site.recipeId).name, Math.floor(excess));
        dispatch(changeInput({ siteId, amount: -excess }));
    }
    // Assembler slots (Q10.6): each keeps (machines left) × its per-craft amount.
    for (const [item, amount] of Object.entries(siteInputs(site))) {
        const keep = slotLimit({ ...site, machines: site.machines - 1 }, item);
        if (amount > keep) {
            changeInventory(dispatch, item, Math.floor(amount - keep));
            dispatch(changeInputs({ siteId, itemName: item, amount: -(amount - keep) }));
        }
    }
    for (const [pack, amount] of Object.entries(sitePacks(site))) {
        if (amount > limit) {
            changeInventory(dispatch, pack, Math.floor(amount - limit));
            dispatch(changePacks({ siteId, itemName: pack, amount: -(amount - limit) }));
        }
    }
    for (const [fuelName, amount] of Object.entries(site.fuel)) {
        if (amount > limit) {
            changeInventory(dispatch, fuelName, Math.floor(amount - limit));   // the part-burnt fraction is lost
            dispatch(changeFuel({ siteId, fuelName, amount: -(amount - limit) }));
        }
    }
};

// ---------------------------------------------------------------------
// Loading and banking (the old addItem and handleBank)
// ---------------------------------------------------------------------

// "Add X": move one item from the inventory into the site's input or fuel.
export const loadSite = (siteId, itemName) => (dispatch, getState) => {
    const state = getState();
    const site = siteOf(state, siteId);
    if (!site || site.status !== 'active') return;

    if (isLabSite(site)) {
        dispatch(loadLab(siteId, itemName));
        return;
    }
    if (isAssemblerSite(site)) {
        dispatch(loadAssembler(siteId, itemName));
        return;
    }
    const isInput = site.recipeId && recipeInput(site.recipeId).name === itemName;
    const isFuel = !isInput && isBurner(site.machineType) && FUELS.includes(itemName);
    if (!isInput && !isFuel) return;

    const occupant = loadedFuel(site.fuel);
    if (isFuel && occupant && occupant !== itemName) {   // single fuel slot (D21)
        dispatch(addAlert(slotTakenAlert(occupant)));
        return;
    }
    if (itemCount(state, itemName) < 1) {
        dispatch(addAlert(`Not enough ${itemName}`));
        return;
    }
    const loaded = isInput ? site.input : (site.fuel[itemName] || 0);
    if (loaded >= bufferLimit(site)) {
        dispatch(addAlert(`Cannot add more ${itemName}, limit reached.`));
        return;
    }
    changeInventory(dispatch, itemName, -1);
    dispatch(isInput
        ? changeInput({ siteId, amount: 1 })
        : changeFuel({ siteId, fuelName: itemName, amount: 1 }));
};

// "Add" on a lab site: one science pack from the inventory, up to 10 per lab per pack (user's choice).
const loadLab = (siteId, itemName) => (dispatch, getState) => {
    const state = getState();
    const site = siteOf(state, siteId);
    if (!SCIENCE_PACKS.includes(itemName)) return;
    if (itemCount(state, itemName) < 1) {
        dispatch(addAlert(`Not enough ${itemName}`));
        return;
    }
    if ((sitePacks(site)[itemName] || 0) >= bufferLimit(site)) {
        dispatch(addAlert(`Cannot add more ${itemName}, limit reached.`));
        return;
    }
    changeInventory(dispatch, itemName, -1);
    dispatch(changePacks({ siteId, itemName, amount: 1 }));
};

// "Add" on an assembler site: one of the recipe's ingredients, up to its slot limit (Q10.5, Q10.6).
const loadAssembler = (siteId, itemName) => (dispatch, getState) => {
    const state = getState();
    const site = siteOf(state, siteId);
    if (!site.recipeId || !recipeCost(site.recipeId)[itemName]) return;
    if (itemCount(state, itemName) < 1) {
        dispatch(addAlert(`Not enough ${itemName}`));
        return;
    }
    if ((siteInputs(site)[itemName] || 0) >= slotLimit(site, itemName)) {
        dispatch(addAlert(`Cannot add more ${itemName}, limit reached.`));
        return;
    }
    changeInventory(dispatch, itemName, -1);
    dispatch(changeInputs({ siteId, itemName, amount: 1 }));
};

// Click the site's output bank: move what fits into the inventory; the rest stays.
export const bankSiteOutput = (siteId, itemName) => (dispatch, getState) => {
    const state = getState();
    const site = siteOf(state, siteId);
    const waiting = site?.output[itemName] || 0;
    if (waiting < 1) return;

    const room = roomFor(state, itemName);
    if (room < 1) {
        dispatch(addAlert(`${itemName} is full.`));
        return;
    }
    const amount = Math.min(waiting, room);
    changeInventory(dispatch, itemName, amount);
    dispatch(changeOutput({ siteId, itemName, amount: -amount }));
};

// ---------------------------------------------------------------------
// machineStep: tick step 5, one function for every site machine
// ---------------------------------------------------------------------

// Can a new cycle start? Copied from the old checkProduction: machines placed, room in
// the output bank, enough input, and fuel (burner) or nothing (electric; power is Phase 8).
const fuelToBurn = (site) => firstFuel(site.fuel);

// Is there room in the site's bank for one more cycle's output?
const roomLeft = (state, site) => !site.recipeId ||
    (site.output[site.recipeId] || 0) + (INGREDIENT_DEFS[site.recipeId].multiplier || 1)
        <= getStorageLimit(state.storage, site.recipeId);

const canStart = (state, site) => {
    if (site.machines < 1 || !site.recipeId) return false;
    if (!roomLeft(state, site)) return false;
    if (site.input < recipeInput(site.recipeId).amount) return false;
    if (isBurner(site.machineType) && !fuelToBurn(site)) return false;
    return true;
};

// The machine's glow, as in the old game (MachineOnSite's `animation` state, styled in App.css):
//   'active'     green: smelting
//   'outputFull' amber: the site's bank has no room
//   'inputReq'   flashing red: not enough input (or no recipe chosen)
//   'fuelReq'    flashing red: no fuel
//   ''           no machines placed: no glow
export const siteStatus = (state, site) => {
    if (isPowerSite(site)) return boilerStatus(state, site);
    if (isLabSite(site)) return labStatus(state, site);
    if (isAssemblerSite(site)) return assemblerStatus(state, site);
    if (site.machines < 1) return '';
    if (site.cycle) return 'active';
    // Same order as the old checkProduction: output room, then input, then fuel.
    if (!roomLeft(state, site)) return 'outputFull';
    if (!site.recipeId || site.input < recipeInput(site.recipeId).amount) return 'inputReq';
    if (isBurner(site.machineType) && !fuelToBurn(site)) return 'fuelReq';
    return 'active';
};

// A power site's Boiler glow (stages 8.4-8.6).
//   'fuelReq'    flashing red: no fuel
//   'inputReq'   flashing red: fuelled, but no water (Pipe Lanes missing, or no pump)
//   'active'     green: producing power (last tick's balance)
//   'outputFull' amber: ready, but no power demand (user's choice, 2026-12-16)
export const boilerStatus = (state, site) => {
    if (site.machines < 1) return '';
    if (!fuelToBurn(site)) return 'fuelReq';
    if (!hasWater(state, site.id)) return 'inputReq';
    return (state.power?.sites[site.id]?.output || 0) > 0 ? 'active' : 'outputFull';
};

// A lab site's glow (stages 9.2-9.3).
//   'fuelReq'    flashing red: no power connection (no Pole Lane)
//   'active'     green: researching a unit
//   'inputReq'   flashing red: no packs at all, or not enough for the active research's next unit
//   'outputFull' amber: ready, but no active research (or none of its units left to start)
export const labStatus = (state, site) => {
    if (site.machines < 1) return '';
    if (!isPowered(state, `site:${site.id}`)) return 'fuelReq';
    if (site.cycle) return 'active';
    if (!Object.values(sitePacks(site)).some(n => n > 0)) return 'inputReq';   // 9.2 layout: red with no packs
    const key = activeResearch(state);
    if (!key || unitsLeftToStart(state, key) < 1) return 'outputFull';
    return hasPacksFor(site, key) ? 'active' : 'inputReq';
};

// ---------------------------------------------------------------------
// Assembling (stage 10.3, D36): the furnace model with electric speed. One craft at a
// time per site; each tick adds machines × power satisfaction work, and a craft takes
// craftTime ÷ machineSpeed seconds of one machine's work (Assembling Machine 1: 0.5,
// so a 0.5 s Gear takes 1 s). A craft's ingredients are taken when it starts, so they
// are lost if a machine is removed mid-craft (D18); its output goes to the bank (Q10.4).
// ---------------------------------------------------------------------
const hasIngredients = (site) =>
    Object.entries(recipeCost(site.recipeId)).every(([item, n]) => (siteInputs(site)[item] || 0) >= n);

const missingIngredients = (site) =>
    Object.entries(recipeCost(site.recipeId)).filter(([item, n]) => (siteInputs(site)[item] || 0) < n);

// An assembler site's glow, in the furnace's order (output room, then input), after power:
//   'fuelReq'    flashing red: no power connection (no Pole Lane), as on Lab sites
//   'active'     green: assembling
//   'outputFull' amber: the site's bank has no room
//   'inputReq'   flashing red: no recipe, or not enough of an ingredient for one craft
export const assemblerStatus = (state, site) => {
    if (site.machines < 1) return '';
    if (!isPowered(state, `site:${site.id}`)) return 'fuelReq';
    if (site.cycle) return 'active';
    if (!roomLeft(state, site)) return 'outputFull';
    if (!site.recipeId || !hasIngredients(site)) return 'inputReq';
    return 'active';
};

// Why an assembler site is waiting, for the panel and the glow's tooltip.
export const assemblerSiteNote = (state, site) => {
    if (!isPowered(state, `site:${site.id}`)) return 'No power: attach a Pole Lane to connect this site.';
    if (!site.recipeId) return 'Choose a recipe.';
    if (site.cycle) return `Making ${site.recipeId}.`;
    if (!roomLeft(state, site)) return `The ${site.recipeId} bank is full: bank it to keep going.`;
    const missing = missingIngredients(site);
    if (missing.length > 0) return `Each craft needs ${missing.map(([item, n]) => `${n} ${item}`).join(', ')}.`;
    return `Making ${site.recipeId}.`;
};

const assemblerStep = (siteId) => (dispatch, getState) => {
    let site = siteOf(getState(), siteId);
    const loc = `site:${siteId}`;

    if (site.cycle) {
        const speed = electricSpeed(getState(), loc);
        if (speed > 0) dispatch(advanceCycleBy({ siteId, amount: site.machines * speed }));
        site = siteOf(getState(), siteId);
        if (site.cycle.work < cycleWork(site.machineType, site.recipeId)) return;
        dispatch(changeOutput({ siteId, itemName: site.recipeId, amount: INGREDIENT_DEFS[site.recipeId].multiplier || 1 }));
        dispatch(endCycle(siteId));
        site = siteOf(getState(), siteId);
    }

    // Start the next craft straight away, as furnaces do.
    const state = getState();
    if (site.machines < 1 || !site.recipeId || electricSpeed(state, loc) <= 0) return;
    if (!roomLeft(state, site) || !hasIngredients(site)) return;
    for (const [item, n] of Object.entries(recipeCost(site.recipeId))) {
        dispatch(changeInputs({ siteId, itemName: item, amount: -n }));
    }
    dispatch(startCycle(siteId));
};

const packCostText = (key) => Object.entries(RESEARCH_DEFS[key].unitCost).map(([p, n]) => `${n} ${p}`).join(', ');

export const labSiteNote = (state, site) => {
    if (!isPowered(state, `site:${site.id}`)) return 'No power: attach a Pole Lane to connect this site.';
    if (!site.cycle && !Object.values(sitePacks(site)).some(n => n > 0)) return 'No science packs: add some by hand or with inserters.';
    const key = site.cycle?.research || activeResearch(state);
    if (!key) return 'Ready: choose a research on the Research screen.';
    const progress = `${RESEARCH_DEFS[key].title}: ${unitsDone(state, key)} / ${RESEARCH_DEFS[key].units} units`;
    if (!site.cycle && unitsLeftToStart(state, key) >= 1 && !hasPacksFor(site, key)) {
        return `${progress}. Each unit needs ${packCostText(key)}.`;
    }
    return `Researching ${progress}.`;
};

// Why a power site's boilers are waiting, for the panel and the glow's tooltip.
export const powerSiteNote = (state, site) => {
    if (!isPiped(state, site.id)) return 'No water: attach a Pipe Lane to connect the Water patch.';
    if (!hasWater(state, site.id)) return 'No water: place an Offshore Pump on the Water patch.';
    if ((state.power?.sites[site.id]?.output || 0) > 0) {
        return `Producing ${Math.round(state.power.sites[site.id].output).toLocaleString()} kW.`;
    }
    if ((site.engines || 0) < 1) return 'No Steam Engines: add one to turn steam into power.';
    return 'Ready: no power demand yet.';
};

export const machineStep = (siteId) => (dispatch, getState) => {
    let site = siteOf(getState(), siteId);
    if (site.status !== 'active') return;
    if (isPowerSite(site)) return;   // power sites run in the power balance (tick step 3, stage 8.6)
    if (isLabSite(site)) {           // labs research (stage 9.3)
        dispatch(labStep(siteId));
        return;
    }
    if (isAssemblerSite(site)) {      // assemblers craft (stage 10.3)
        dispatch(assemblerStep(siteId));
        return;
    }

    if (site.cycle) {
        dispatch(advanceCycle(siteId));
        site = siteOf(getState(), siteId);
        if (site.cycle.work < cycleWork(site.machineType, site.recipeId)) return;
        // Finished: pay out into the site's bank.
        dispatch(changeOutput({ siteId, itemName: site.recipeId, amount: INGREDIENT_DEFS[site.recipeId].multiplier || 1 }));
        dispatch(endCycle(siteId));
        site = siteOf(getState(), siteId);
    }

    // Start the next cycle straight away (as the old payout called checkProduction).
    // Its input and fuel are taken now, so they are lost if a machine is removed mid-cycle (D18).
    if (!canStart(getState(), site)) return;
    dispatch(changeInput({ siteId, amount: -recipeInput(site.recipeId).amount }));
    if (isBurner(site.machineType)) {
        const fuelName = fuelToBurn(site);
        dispatch(changeFuel({ siteId, fuelName, amount: -1 / defOf(fuelName).fuelValue }));   // Wood 0.5, Coal 0.25
    }
    dispatch(startCycle(siteId));
};

export const advanceSites = () => (dispatch, getState) => {
    for (const site of getState().sites.list) {
        dispatch(machineStep(site.id));
    }
};
