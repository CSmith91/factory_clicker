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
//
// The approach (D53 step 4, user's design). A new wave goes through four phases:
//   approaching  APPROACH_SECONDS: the place shows "Swarm approaching"; nothing else happens.
//   closing      from turret range to its own attack range, at its speed, plus the delay of a
//                partial outer wall layer; the turrets fire from here on.
//   walls        while a complete layer stands between it and the place, and its range is not
//                over rangeNeeded(layers), it attacks a wall; one wall lost breaks that layer.
//   inside       (or firing over the walls, with the range) it attacks, turrets first.
// Its first damage (a wall or a unit) sends the "Attack!" alert and opens the panel.
// Each tick, before the swarms move, every place's turrets fire: turrets x fireRate rounds a
// second from the place's ammo slot, each at the weakest enemy past the approach.
// =====================================================================

import {
    updateSwarm, removeSwarm, hitBiter, startAttack, phaseOf, hasStarted, APPROACHING, CLOSING, AT_WALLS, INSIDE,
} from './swarmsSlice';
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
import { placedDefence, defencesAt, spendTurretRounds } from '../defences/defencesSlice';
import { wallLayers, partialDelaySeconds, rangeNeeded } from '../defences/walls';
import { afterResistance } from '../raid/raid';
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
// Against a unit type: its resistances apply (Stone Walls have them, D53)
export const damagePerTick = (swarm, type) => {
    const def = ENEMY_DEFS[swarm.enemy];
    const hit = afterResistance(def.damage, INGREDIENT_DEFS[type]?.resistances?.[def.damageType]);
    return swarm.biters.length * hit * def.attacksPerSecond / TICKS_PER_SECOND;
};

const TURRET = 'Gun Turret';
const KMH_TO_TILES_PER_SECOND = 1 / 3.6;   // Factorio: 1 tile = 1 m

// Seconds from entering turret range to its own attack range, plus the partial-layer delay
export const closingSeconds = (state, loc, enemy) => {
    const { range, speed } = ENEMY_DEFS[enemy];
    const run = Math.max(0, INGREDIENT_DEFS[TURRET].range - range) / (speed * KMH_TO_TILES_PER_SECOND);
    return run + partialDelaySeconds(placedDefence(state, loc, WALL));
};
const closeIn = (state, loc, enemy) =>
    ({ phase: CLOSING, closeTicks: Math.max(1, secondsToTicks(closingSeconds(state, loc, enemy))), target: null, wallsAhead: null });

const enemyName = (swarm, n = swarm.biters.length) => `${swarm.enemy.toLowerCase()}${n === 1 ? '' : 's'}`;

// Its first damage: the alert the wave used to send when it formed (user's rule, D53)
const beginAttack = (dispatch, swarm) => {
    if (hasStarted(swarm)) return;
    dispatch(startAttack(swarm.id));
    dispatch(addAlert(`Attack! ${swarm.biters.length} ${enemyName(swarm)} attacked ${swarm.where}.`));
};

// Stone Walls stand outside a place: swarms inside never pick them (D53); they are fought
// in the walls phase instead.
export const WALL = 'Stone Wall';

// The targetable units at one location: [{ type, count }]
const unitsAt = (placed, loc) => Object.entries(placed)
    .filter(([key]) => key.startsWith(`${loc}|`))
    .map(([key, count]) => ({ type: key.slice(loc.length + 1), count }))
    .filter(u => u.type !== WALL);

// Pick one unit at random. roll in [0, 1). A damaged unit starts from its tracked health.
// Gun Turrets are attacked first (user's design, D53): others only once none are left.
export const pickUnit = (state, loc, placed, roll) => {
    const all = unitsAt(placed, loc);
    const turrets = all.filter(u => u.type === TURRET);
    const units = turrets.length > 0 ? turrets : all;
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
    if (phaseOf(swarm) === APPROACHING) {   // D53: not in reach yet
        dispatch(addAlert(`The biters are still on their way to ${swarm.where}.`));
        return;
    }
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

// Rounds a place's turrets fire this tick: turrets x fireRate a second, spread evenly over
// the ticks (worked out from the tick count, so nothing extra needs saving).
export const turretRoundsThisTick = (turrets, tick) => {
    const perTick = turrets * INGREDIENT_DEFS[TURRET].fireRate / TICKS_PER_SECOND;
    return Math.floor(tick * perTick + 1e-9) - Math.floor((tick - 1) * perTick + 1e-9);
};
const roundsInSlot = (ammo) => (ammo.count > 0 ? (ammo.count - 1) * (INGREDIENT_DEFS[ammo.item]?.magazineSize || 0) + ammo.rounds : 0);

// The weakest enemy across these swarms: { swarm, i } or null
const weakestEnemy = (targets, lists) => {
    let best = null;
    for (const swarm of targets) {
        const list = lists.get(swarm.id);
        for (let i = 0; i < list.length; i++) {
            if (!best || list[i] < best.hp) best = { swarm, i, hp: list[i] };
        }
    }
    return best;
};

// The turrets at one place fire at the weakest enemy past the approach, round by round.
const fireTurrets = (loc) => (dispatch, getState) => {
    const state = getState();
    const { turrets, ammo } = defencesAt(state, loc);
    if (turrets < 1 || ammo.count < 1) return;
    const targets = swarmsAt(state, loc).filter(s => phaseOf(s) !== APPROACHING && s.biters.length > 0);
    if (targets.length === 0) return;
    const rounds = Math.min(turretRoundsThisTick(turrets, state.game.tickCount), roundsInSlot(ammo));
    if (rounds < 1) return;
    const magazine = INGREDIENT_DEFS[ammo.item];
    const lists = new Map(targets.map(s => [s.id, [...s.biters]]));
    let fired = 0;
    for (; fired < rounds; fired++) {
        const best = weakestEnemy(targets, lists);
        if (!best) break;
        const list = lists.get(best.swarm.id);
        list[best.i] -= afterResistance(magazine.damage, ENEMY_DEFS[best.swarm.enemy].resistances?.[magazine.damageType]);
        if (list[best.i] <= 0) list.splice(best.i, 1);
    }
    dispatch(spendTurretRounds({ loc, rounds: fired, magazineSize: magazine.magazineSize }));
    for (const s of targets) {
        const list = lists.get(s.id);
        if (list.length > 0) {
            dispatch(updateSwarm({ id: s.id, changes: { biters: list } }));
        } else {
            dispatch(removeSwarm(s.id));
            dispatch(addAlert(`Your turrets killed the swarm at ${s.where}.`));
        }
    }
};

// The walls phase: hit one wall of the outermost complete layer (a damaged one first).
// Losing it breaks the layer: one fewer stands between the swarm and the place.
const attackWall = (dispatch, state, swarm, placed) => {
    const key = unitKey(swarm.loc, WALL);
    const max = maxHealthOf(WALL);
    const kept = swarm.target?.type === WALL && targetStillThere(state, swarm.loc, swarm.target, placed);
    const target = kept ? swarm.target : { type: WALL, hp: (state.health.damaged[key] || [])[0] ?? max };
    beginAttack(dispatch, swarm);
    const hp = target.hp - damagePerTick(swarm, WALL);
    writeHealth(dispatch, state, key, target.hp, hp, max);
    if (hp > 0) {
        dispatch(updateSwarm({ id: swarm.id, changes: { target: { type: WALL, hp } } }));
        return;
    }
    dispatch(destroyUnit(swarm.loc, WALL));
    dispatch(recordLoss({ loc: swarm.loc, type: WALL, expiresAt: state.game.tickCount + secondsToTicks(GHOST_BADGE_SECONDS) }));
    dispatch(updateSwarm({ id: swarm.id, changes: { target: null, wallsAhead: swarm.wallsAhead - 1 } }));
    dispatch(addAlert(`The biters broke through a wall layer at ${swarm.where}.`));
};

// Complete layers still between the swarm and the place: what it has not broken, and no more
// than stand now (walls taken off by hand count too).
export const layersAhead = (state, swarm) =>
    Math.min(swarm.wallsAhead ?? 0, wallLayers(placedDefence(state, swarm.loc, WALL)).complete);

const stepSwarm = (id) => (dispatch, getState) => {
    const state = getState();
    const swarm = state.swarms.list.find(s => s.id === id);
    if (!swarm || swarm.biters.length === 0) return;
    regenerate(dispatch, swarm);
    const phase = phaseOf(swarm);

    if (phase === APPROACHING) {
        const left = swarm.approachTicks - 1;
        dispatch(updateSwarm({ id, changes: left > 0 ? { approachTicks: left } : { approachTicks: 0, ...closeIn(state, swarm.loc, swarm.enemy) } }));
        return;
    }
    if (phase === CLOSING) {
        const left = swarm.closeTicks - 1;
        const walls = wallLayers(placedDefence(state, swarm.loc, WALL)).complete;
        dispatch(updateSwarm({ id, changes: left > 0 ? { closeTicks: left } : { closeTicks: 0, phase: AT_WALLS, wallsAhead: walls } }));
        return;
    }
    const placed = placedUnits(state);
    if (phase === AT_WALLS) {
        const ahead = layersAhead(state, swarm);
        if (ahead < 1 || ENEMY_DEFS[swarm.enemy].range > rangeNeeded(ahead)) {
            dispatch(updateSwarm({ id, changes: { phase: INSIDE, wallsAhead: ahead, target: null } }));
            return;
        }
        attackWall(dispatch, state, swarm, placed);
        return;
    }

    let target = swarm.target && swarm.target.type !== WALL && targetStillThere(state, swarm.loc, swarm.target, placed) ? swarm.target : null;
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
        // Already in the base: no second approach, but the next place's turrets and walls count
        dispatch(updateSwarm({ id, changes: { ...next, lingerTicks: null, ...closeIn(state, next.loc, swarm.enemy) } }));
        dispatch(addAlert(`The biters moved on from ${swarm.where} to ${next.where}.`));
        return;
    }

    // Attack. The linger countdown keeps what is left while the swarm has something to hit.
    beginAttack(dispatch, swarm);
    const key = unitKey(swarm.loc, target.type);
    const max = maxHealthOf(target.type);
    const hp = target.hp - damagePerTick(swarm, target.type);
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
    // The turrets fire first (D53 step 4), once per place with a swarm past its approach
    for (const loc of new Set(getState().swarms.list.map(s => s.loc))) dispatch(fireTurrets(loc));
    for (const { id } of getState().swarms.list) dispatch(stepSwarm(id));
    // Ghost badges whose time ran out (11.6c). Only dispatched when one has.
    const { tickCount } = getState().game;
    if (Object.values(getState().ghosts.byLoc).some(g => g.expiresAt <= tickCount)) dispatch(expireGhosts(tickCount));
};
