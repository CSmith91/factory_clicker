// =====================================================================
// DRILLS ON ORE PATCHES (Phase 7a)
// Rules copied from the old MachineOnSite (drill half) unless noted:
//   - a cycle takes the ore's mining time (pick2 applies, as it did in the old game)
//     ÷ machineSpeed, shared across the drills of that type: n drills, n× faster;
//   - burner drills burn 1 ÷ fuelValue per cycle (Wood 0.5, Coal 0.25), 10 fuel per drill;
//   - output goes to the patch bank, and the patch shrinks by 1;
//   - a Burner Drill on Coal with no fuel feeds itself from the patch (if more than 1 Coal is left);
//   - cap: at most floor(patch remaining ÷ 1000) drills in total (D19);
//   - removal: D18 (cycle lost, fuel over the new limit refunded, whole items only);
//   - electric drills (stage 8.7): only on a pole-connected patch, at the power satisfaction.
// =====================================================================

import { addAlert } from '../notifications/notificationsSlice';
import { placeBack } from '../ghosts/ghostsSlice';
import { decrementIngredientIdleCount } from '../ingredients/ingredientsSlice';
import { decrementPatchSize } from '../ores/oresSlice';
import { incrementBankCount } from '../patches/patchesSlice';
import {
    placeDrill, takeDrill, changeDrillFuel, startDrillCycle, advanceDrillCycle, endDrillCycle,
} from './drillsSlice';
import { itemCount, changeInventory, unplaceUnit, refunder } from '../../inventory';
import { secondsToTicks } from '../../engine/constants';
import { getStorageLimit, selectMineTime, selectPatchReserved } from '../../selectors';
import { ORE_DEFS, INGREDIENT_DEFS } from '../../../data/items';
import { BUFFER_PER_MACHINE } from '../../../data/sites';
import { defOf, FUELS, fuelToBurn, loadedFuel, slotTakenAlert } from '../machines/common';
import { isElectric, isPowered, electricSpeed } from '../power/consumers';

export const DRILL_TYPES = Object.keys(INGREDIENT_DEFS).filter(name => INGREDIENT_DEFS[name].isDrill);

const EMPTY = { machines: 0, fuel: {}, cycle: null };
export const drillGroup = (state, ore, type) => state.drills[ore]?.[type] || EMPTY;

export const totalDrills = (state, ore) =>
    Object.values(state.drills[ore] || {}).reduce((sum, g) => sum + g.machines, 0);

// D19: no fixed cap, but at most one drill per 1,000 ore left in the patch.
export const drillCap = (state, ore) => Math.floor((state.ores[ore]?.patch?.size || 0) / 1000);

export const isBurnerDrill = (type) => Boolean(INGREDIENT_DEFS[type]?.isBurner);

// Work for one cycle: one unit per drill per tick.
export const drillWork = (state, ore, type) =>
    secondsToTicks(selectMineTime(state, ore) / INGREDIENT_DEFS[type].machineSpeed);

// ---------------------------------------------------------------------
// Placing, removing and loading (the old handleMachineChange and addItem)
// ---------------------------------------------------------------------

export const addDrill = (ore, type) => (dispatch, getState) => {
    const state = getState();
    if (!ORE_DEFS[ore]?.canDrill || !INGREDIENT_DEFS[type]?.isDrill) return;
    if ((state.ingredients[type]?.idleCount || 0) < 1) {
        dispatch(addAlert(`No idle ${type}s`));   // old alert text
        return;
    }
    const cap = drillCap(state, ore);
    if (totalDrills(state, ore) >= cap) {
        dispatch(addAlert(`The ${ore} patch can only hold ${cap} drills (1 per 1,000 ore left).`));
        return;
    }
    dispatch(decrementIngredientIdleCount({ itemName: type, amount: 1 }));
    dispatch(placeDrill({ ore, type }));
    dispatch(placeBack({ loc: `patch:${ore}`, type }));   // counts down a ghost badge (11.6c)
};

// { destroy: true } (stage 11.6b, D48): a swarm destroyed it; the excess fuel is lost.
export const removeDrill = (ore, type, { destroy = false } = {}) => (dispatch, getState) => {
    const g = drillGroup(getState(), ore, type);
    if (g.machines < 1) return;
    const changeInventory = refunder(destroy);
    dispatch(takeDrill({ ore, type }));
    unplaceUnit(dispatch, type, destroy);

    const limit = (g.machines - 1) * BUFFER_PER_MACHINE;
    for (const [fuelName, amount] of Object.entries(g.fuel)) {
        if (amount > limit) {
            changeInventory(dispatch, fuelName, Math.floor(amount - limit));   // part-burnt fraction lost (D18)
            dispatch(changeDrillFuel({ ore, type, fuelName, amount: -(amount - limit) }));
        }
    }
};

export const loadDrill = (ore, type, fuelName) => (dispatch, getState) => {
    const state = getState();
    const g = drillGroup(state, ore, type);
    if (!isBurnerDrill(type) || !FUELS.includes(fuelName) || g.machines < 1) return;
    const occupant = loadedFuel(g.fuel);
    if (occupant && occupant !== fuelName) {   // single fuel slot (D21)
        dispatch(addAlert(slotTakenAlert(occupant)));
        return;
    }
    if (itemCount(state, fuelName) < 1) {
        dispatch(addAlert(`Not enough ${fuelName}`));
        return;
    }
    if ((g.fuel[fuelName] || 0) >= g.machines * BUFFER_PER_MACHINE) {
        dispatch(addAlert(`Cannot add more ${fuelName}, limit reached.`));
        return;
    }
    changeInventory(dispatch, fuelName, -1);
    dispatch(changeDrillFuel({ ore, type, fuelName, amount: 1 }));
};

// ---------------------------------------------------------------------
// The drill step: tick step 5
// ---------------------------------------------------------------------

const bankHasRoom = (state, ore) =>
    (state.patches.banks[ore] || 0) + selectPatchReserved(state, ore) + 1 <= getStorageLimit(state.storage, ore);

const canSelfFeed = (state, ore, type) =>
    ore === 'Coal' && isBurnerDrill(type) && (state.ores.Coal.patch?.size || 0) > 1;

// The drill's glow, as for furnace sites: '' (none placed), 'active', 'outputFull', 'inputReq' (patch empty),
// 'fuelReq' (no fuel, or for an electric drill no power: flashing red either way).
export const drillStatus = (state, ore, type) => {
    const g = drillGroup(state, ore, type);
    if (g.machines < 1) return '';
    if (isElectric(type) && !isPowered(state, `patch:${ore}`)) return 'fuelReq';
    if (g.cycle) return 'active';
    if ((state.ores[ore].patch?.size || 0) < 1) return 'inputReq';
    if (!bankHasRoom(state, ore)) return 'outputFull';
    if (isBurnerDrill(type) && !fuelToBurn(g.fuel) && !canSelfFeed(state, ore, type)) return 'fuelReq';
    return 'active';
};

export const drillStep = (ore, type) => (dispatch, getState) => {
    let g = drillGroup(getState(), ore, type);
    if (g.machines < 1) return;
    // Electric drills do nothing off the network (Q8.8: no grace period).
    if (isElectric(type) && !isPowered(getState(), `patch:${ore}`)) return;
    const speed = isElectric(type) ? electricSpeed(getState(), `patch:${ore}`) : 1;

    if (g.cycle) {
        dispatch(advanceDrillCycle({ ore, type, speed }));
        g = drillGroup(getState(), ore, type);
        if (g.cycle.work < drillWork(getState(), ore, type)) return;
        if (g.cycle.selfFeed) {
            dispatch(changeDrillFuel({ ore, type, fuelName: ore, amount: 1 }));   // the Coal goes into its own fuel
        } else {
            dispatch(incrementBankCount({ itemName: ore, amount: ORE_DEFS[ore].multiplier || 1 }));
        }
        dispatch(decrementPatchSize({ itemName: ore, amount: 1 }));
        dispatch(endDrillCycle({ ore, type }));
    }

    // Start the next cycle (as the old payout called checkProduction).
    const state = getState();
    g = drillGroup(state, ore, type);
    // Not in the old code, which let patches go negative: an empty patch stops its drills.
    if ((state.ores[ore].patch?.size || 0) < 1) return;
    if (!bankHasRoom(state, ore)) return;
    if (isBurnerDrill(type)) {
        const fuelName = fuelToBurn(g.fuel);
        if (fuelName) {
            dispatch(changeDrillFuel({ ore, type, fuelName, amount: -1 / defOf(fuelName).fuelValue }));
        } else if (canSelfFeed(state, ore, type)) {
            dispatch(startDrillCycle({ ore, type, selfFeed: true }));
            return;
        } else {
            return;
        }
    }
    dispatch(startDrillCycle({ ore, type }));
};

export const advanceDrills = () => (dispatch, getState) => {
    for (const [ore, groups] of Object.entries(getState().drills)) {
        for (const type of Object.keys(groups)) dispatch(drillStep(ore, type));
    }
};
