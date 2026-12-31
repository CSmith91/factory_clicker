// =====================================================================
// SWARMS: tick step 5c, after the attack check (stage 11.6b, D48)
//
// Every tick each swarm:
//   1. attacks its target, one unit, at (biters × 7 damage × 1.71 hits/s) per second (Factorio);
//   2. picks a new target when it has none: a random placed unit at its location (each unit
//      equally likely, so a type with more units is hit more often);
//   3. at 0 HP destroys it through the hand-removal thunks in destroy mode (nothing refunded,
//      excess fuel/input lost, banks untouched), with one alert per destroyed machine;
//   4. once nothing targetable is left, lingers SWARM_LINGER_SECONDS (anything placed there
//      meanwhile is attacked at once), then moves on: polluters first (weighted by pollution),
//      else any site or patch with something targetable; with nothing left anywhere it leaves.
// =====================================================================

import { updateSwarm, removeSwarm, hitBiter } from './swarmsSlice';
import { spendRound, startShotCooldown } from '../player/playerSlice';
import { setDamaged } from '../health/healthSlice';
import { recordLoss, expireGhosts } from '../ghosts/ghostsSlice';
import { placedUnits, maxHealthOf, unitKey } from '../health/health';
import { attackTargets, pickTarget } from '../pollution/attacks';
import { removeMachineFromSite, removeEngineFromSite, weaponBlocker, shotCooldownTicks } from '../sites/sitesThunks';
import { removeInserter } from '../inserters/insertersThunks';
import { removeDrill } from '../drills/drillsThunks';
import { removePump } from '../pumps/pumpsThunks';
import { removeDefence } from '../defences/defencesThunks';
import { placedDefence } from '../defences/defencesSlice';
import { addAlert } from '../notifications/notificationsSlice';
import { secondsToTicks, TICKS_PER_SECOND } from '../../engine/constants';
import { ENEMY_DEFS, SWARM_LINGER_SECONDS, GHOST_BADGE_SECONDS } from '../../../data/enemies';
import { INGREDIENT_DEFS } from '../../../data/items';

// 'site:1' → 'Site #1', 'patch:Stone' → 'Stone patch' (the same names the attack alerts use)
export const whereOf = (loc) => {
    const [kind, name] = loc.split(':');
    return kind === 'site' ? `Site #${name}` : `${name} patch`;
};

export const swarmsAt = (state, loc) => (state.swarms?.list || []).filter(s => s.loc === loc);
export const swarmHealth = (swarm) => swarm.biters.reduce((sum, hp) => sum + hp, 0);
export const damagePerTick = (swarm) => {
    const def = ENEMY_DEFS[swarm.enemy];
    return swarm.biters.length * def.damage * def.attacksPerSecond / TICKS_PER_SECOND;
};

// Stone Walls stand outside a place: swarms inside never pick them (D53). Breaking through
// them comes with the approach phases (D53 step 4).
export const WALL = 'Stone Wall';

// The targetable units at one location: [{ type, count }]
const unitsAt = (placed, loc) => Object.entries(placed)
    .filter(([key]) => key.startsWith(`${loc}|`))
    .map(([key, count]) => ({ type: key.slice(loc.length + 1), count }))
    .filter(u => u.type !== WALL);

// Pick one unit at random. roll in [0, 1). A damaged unit starts from its tracked health.
export const pickUnit = (state, loc, placed, roll) => {
    const units = unitsAt(placed, loc);
    const total = units.reduce((sum, u) => sum + u.count, 0);
    if (total === 0) return null;
    let index = Math.floor(roll * total);
    for (const { type, count } of units) {
        if (index < count) {
            const damaged = state.health.damaged[unitKey(loc, type)] || [];
            return { type, hp: index < damaged.length ? damaged[index] : maxHealthOf(type) };
        }
        index -= count;
    }
    return null;
};

// Replace one unit's health in the damaged list (from → to; to ≤ 0 removes it)
const writeHealth = (dispatch, state, key, from, to, max) => {
    const list = [...(state.health.damaged[key] || [])];
    const at = from < max ? list.indexOf(from) : -1;
    if (at >= 0) list.splice(at, 1);
    if (to > 0) list.push(to);
    dispatch(setDamaged({ key, hps: list }));
};

// Is the target still there? Gone if none of its type are left, or (when it was damaged)
// its health is no longer listed, e.g. the player took it off by hand.
const targetStillThere = (state, loc, target, placed) => {
    if (!placed[unitKey(loc, target.type)]) return false;
    if (target.hp >= maxHealthOf(target.type)) return true;
    return (state.health.damaged[unitKey(loc, target.type)] || []).includes(target.hp);
};

// Biters heal ENEMY_DEFS regeneration per second (Factorio 0.6), up to their max health.
const regenerate = (dispatch, swarm) => {
    const { health, regeneration } = ENEMY_DEFS[swarm.enemy];
    if (swarm.biters.every(hp => hp >= health)) return;
    const biters = swarm.biters.map(hp => Math.min(health, hp + regeneration / TICKS_PER_SECOND));
    dispatch(updateSwarm({ id: swarm.id, changes: { biters } }));
};

export const maxSwarmHealth = (swarm) => swarm.biters.length * ENEMY_DEFS[swarm.enemy].health;

// Fight Back (stage 11.6d, D48): like Shoot Trees (same weapon, ammo and cooldown). One round
// hits the weakest biter for the magazine's damage; killing the last biter ends the swarm.
export const fightBack = (id) => (dispatch, getState) => {
    const state = getState();
    const swarm = state.swarms.list.find(s => s.id === id);
    if (!swarm) return;
    const blocker = weaponBlocker(state, 'fight back');
    if (blocker) {
        dispatch(addAlert(blocker));
        return;
    }
    if (state.player.shotCooldown > 0) return;
    const ammo = INGREDIENT_DEFS[state.player.ammo.item] || {};
    dispatch(hitBiter({ id, damage: ammo.damage || 0 }));
    dispatch(spendRound({ magazineSize: ammo.magazineSize || 1 }));
    dispatch(startShotCooldown(shotCooldownTicks(state.player.weapon)));
    if (getState().swarms.list.find(s => s.id === id)?.biters.length === 0) {
        dispatch(removeSwarm(id));
        dispatch(addAlert(`You killed the swarm at ${swarm.where}.`));
    }
};

// Destroy one unit through the hand-removal code with nothing refunded.
export const destroyUnit = (loc, type) => (dispatch, getState) => {
    const state = getState();
    const [kind, name] = loc.split(':');
    const opts = { destroy: true };
    if (placedDefence(state, loc, type) > 0) return dispatch(removeDefence(loc, type, opts));   // D53
    if (state.inserters[loc]?.[type]?.count > 0) return dispatch(removeInserter(loc, type, opts));
    if (kind === 'site') {
        const siteId = Number(name);
        return dispatch(type === 'Steam Engine' ? removeEngineFromSite(siteId, opts) : removeMachineFromSite(siteId, opts));
    }
    if (state.drills[name]?.[type]?.machines > 0) return dispatch(removeDrill(name, type, opts));
    if (state.pumps[name]?.[type] > 0) return dispatch(removePump(name, type, opts));
    return undefined;
};

// Where a swarm goes after lingering: { loc, where } or null (nothing left anywhere)
export const nextLocation = (state, rollTarget, rollAny) => {
    const polluters = attackTargets(state);
    if (polluters.length > 0) {
        const t = pickTarget(polluters, rollTarget);
        return { loc: t.loc, where: t.where };
    }
    const locs = [...new Set(Object.keys(placedUnits(state)).filter(key => !key.endsWith(`|${WALL}`)).map(key => key.split('|')[0]))];
    if (locs.length === 0) return null;
    const loc = locs[Math.min(locs.length - 1, Math.floor(rollAny * locs.length))];
    return { loc, where: whereOf(loc) };
};

const stepSwarm = (id) => (dispatch, getState) => {
    const state = getState();
    const swarm = state.swarms.list.find(s => s.id === id);
    if (!swarm || swarm.biters.length === 0) return;
    regenerate(dispatch, swarm);
    const placed = placedUnits(state);

    let target = swarm.target && targetStillThere(state, swarm.loc, swarm.target, placed) ? swarm.target : null;
    if (!target) target = pickUnit(state, swarm.loc, placed, Math.random());

    if (!target) {
        // Nothing to attack here: linger, then move on (or leave)
        const left = swarm.lingerTicks === null ? secondsToTicks(SWARM_LINGER_SECONDS) : swarm.lingerTicks - 1;
        if (left > 0) {
            dispatch(updateSwarm({ id, changes: { target: null, lingerTicks: left } }));
            return;
        }
        const next = nextLocation(state, Math.random(), Math.random());
        if (!next) {
            dispatch(removeSwarm(id));
            dispatch(addAlert(`The biters left ${swarm.where}: there is nothing left to attack.`));
            return;
        }
        dispatch(updateSwarm({ id, changes: { ...next, target: null, lingerTicks: null } }));
        dispatch(addAlert(`The biters moved on from ${swarm.where} to ${next.where}.`));
        return;
    }

    // Attack. The linger countdown keeps what is left while the swarm has something to hit.
    const key = unitKey(swarm.loc, target.type);
    const max = maxHealthOf(target.type);
    const hp = target.hp - damagePerTick(swarm);
    writeHealth(dispatch, state, key, target.hp, hp, max);
    if (hp > 0) {
        dispatch(updateSwarm({ id, changes: { target: { type: target.type, hp } } }));
        return;
    }
    dispatch(destroyUnit(swarm.loc, target.type));
    // The ghost badge (11.6c): one more lost here; restarts the location's badge time
    dispatch(recordLoss({ loc: swarm.loc, type: target.type, expiresAt: state.game.tickCount + secondsToTicks(GHOST_BADGE_SECONDS) }));
    dispatch(updateSwarm({ id, changes: { target: null } }));
    dispatch(addAlert(`${/^[AEIOU]/.test(target.type) ? 'An' : 'A'} ${target.type} at ${swarm.where} was destroyed.`));
};

export const advanceSwarms = () => (dispatch, getState) => {
    for (const { id } of getState().swarms.list) dispatch(stepSwarm(id));
    // Ghost badges whose time ran out (11.6c). Only dispatched when one has.
    const { tickCount } = getState().game;
    if (Object.values(getState().ghosts.byLoc).some(g => g.expiresAt <= tickCount)) dispatch(expireGhosts(tickCount));
};
