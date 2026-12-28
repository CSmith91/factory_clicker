// =====================================================================
// RECOVERY AND REGENERATION (stage 11.9c, D30, D51). Tick step 1.
//
// After dying in a raid the player's hands work at a quarter speed (DEATH_SLOWDOWN) for
// DEATH_SLOWDOWN_SECONDS of game time: hand mining, Find Wood, tree clearing and hand
// crafting. The factory runs normally. No new raid can start meanwhile.
// Health regenerates PLAYER_REGEN_PER_SECOND (Factorio 9) once PLAYER_REGEN_DELAY_SECONDS
// have passed since the last hit. Repair Packs never heal the player (D49); Fish later.
// =====================================================================

import { setHealth, setRecovering } from './playerSlice';
import { secondsToTicks, TICKS_PER_SECOND } from '../../engine/constants';
import { PLAYER_MAX_HEALTH, PLAYER_REGEN_PER_SECOND, PLAYER_REGEN_DELAY_SECONDS, DEATH_SLOWDOWN } from '../../../data/player';

export const isRecovering = (state) => (state.player.recoveringTicks || 0) > 0;
export const handSpeed = (state) => (isRecovering(state) ? 1 / DEATH_SLOWDOWN : 1);
export const recoverySecondsLeft = (state) => Math.ceil((state.player.recoveringTicks || 0) / TICKS_PER_SECOND);

export const advancePlayer = () => (dispatch, getState) => {
    const { player, game } = getState();
    if (player.recoveringTicks > 0) dispatch(setRecovering(player.recoveringTicks - 1));
    if (player.health >= PLAYER_MAX_HEALTH) return;
    const sinceHit = player.lastHitTick === null ? Infinity : game.tickCount - player.lastHitTick;
    if (sinceHit >= secondsToTicks(PLAYER_REGEN_DELAY_SECONDS)) {
        dispatch(setHealth(player.health + PLAYER_REGEN_PER_SECOND / TICKS_PER_SECOND));
    }
};
