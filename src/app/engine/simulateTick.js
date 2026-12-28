// =====================================================================
// simulateTick: advance the whole game by exactly ONE tick (50 ms)
//
// This is the only place where time moves forward in the game.
// Steps always run in the same order (the "tick contract" in
// docs/ARCHITECTURE.md), so the same state always produces the same result.
// =====================================================================

import { gameTick } from '../features/game/gameSlice';
import { advanceMining, finishMiningAction } from '../features/patches/patchesSlice';
import { addToBank } from '../features/patches/patchesThunks';
import { advanceCrafting } from '../features/crafting/craftingThunks';
import { checkResearchVisibility } from '../features/research/researchThunks';
import { advanceTreeClearing, advanceShotCooldown, advanceSites } from '../features/sites/sitesThunks';
import { advanceDrills } from '../features/drills/drillsThunks';
import { advanceInserters } from '../features/inserters/insertersThunks';
import { advanceBelts } from '../features/belts/beltsThunks';
import { advancePower } from '../features/power/powerThunks';
import { advancePollution } from '../features/pollution/pollutionThunks';
import { reconcileHealth } from '../features/health/health';
import { checkAttack } from '../features/pollution/attacks';
import { advanceSwarms } from '../features/swarms/swarms';
import { advanceRaid } from '../features/raid/raid';
import { advancePlayer, handSpeed } from '../features/player/recovery';

export const simulateTick = () => (dispatch, getState) => {
    // 1. Player actions in progress: manual mining (including "Find Wood") and tree-clearing
    dispatch(advanceMining(handSpeed(getState())));   // a quarter while recovering from a death (11.9c)
    const mining = getState().patches.mining;
    for (const [itemName, job] of Object.entries(mining)) {
        if (job.ticksDone >= job.ticksNeeded) {
            dispatch(finishMiningAction(itemName));
            dispatch(addToBank(itemName, 1, 'manual'));   // tool check, wear, patch and harvest rules live here
        }
    }

    dispatch(advanceTreeClearing());
    dispatch(advanceShotCooldown());   // Shoot Trees (stage 11.5+, D47)
    dispatch(advancePlayer());         // recovery countdown and health regeneration (stage 11.9c)

    // 2. Hand-craft queue: the first job moves on one tick
    dispatch(advanceCrafting());

    // 3. Power balance (stage 8.6, D26): capacity, demand, satisfaction; burns boiler fuel for the output
    dispatch(advancePower());
    // 4. Inserters: feed sites and patches from the inventory (before machines, so an item can be used the tick it arrives)
    dispatch(advanceInserters());
    // 5. Machines: every site runs machineStep (furnaces), and every patch its drills
    dispatch(advanceSites());
    dispatch(advanceDrills());
    // 5b. Pollution (stage 11.1, D40/D41): what the machines that worked this tick made goes into the pool
    dispatch(advancePollution());
    // ...and an attack wave sets off if the pool can buy a full one (stage 11.4, D44)
    dispatch(checkAttack());
    // 5c. Swarms (stage 11.6b, D48): each attacks one unit where it is; destroys it at 0 HP; lingers, moves on
    dispatch(advanceSwarms());
    // 5d. The raid (stage 11.9b, D51): the player's gun against a site's nests, and their biters against the player
    dispatch(advanceRaid());
    // 6. Belts: Belt Lanes attached to a patch or site carry its bank to the inventory (stage 8.8)
    dispatch(advanceBelts());
    // 7. Unlock checks: reveal research whose visibleWhen conditions now hold
    dispatch(checkResearchVisibility());
    // 7b. Health (stage 11.6a, D48): forget damage on units that were taken off
    dispatch(reconcileHealth());

    // 8. Count the tick
    dispatch(gameTick());
};

// Advance n ticks in one go (used by the game loop for late frames and the debug speed settings)
export const simulateTicks = (n) => (dispatch) => {
    for (let i = 0; i < n; i++) {
        dispatch(simulateTick());
    }
};
