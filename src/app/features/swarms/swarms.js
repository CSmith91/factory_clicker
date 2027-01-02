// =====================================================================
// SWARMS: tick step 5c, after the attack check (stage 11.6b, D48)
//
// Every tick each swarm:
//   1. attacks one unit where it is, its enemies' damage together (Factorio's damage and
//      hits a second for each type, after the unit's resistances);
//   2. picks a new target when it has none: a random placed unit at its location (each unit
//      equally likely, so a type with more units is hit more often), Gun Turrets first (D53);
//   3. at 0 HP destroys it through the hand-removal thunks in destroy mode (nothing refunded,
//      excess fuel/input lost, banks untouched), with one alert per destroyed machine;
//   4. once nothing targetable is left, lingers SWARM_LINGER_SECONDS (anything placed there
//      meanwhile is attacked at once), then moves on: polluters first (weighted by pollution),
//      else any site or patch with something targetable; with nothing left anywhere it leaves.
//
// The approach (D53 steps 4 and 5, user's design). A swarm is a mix of enemy types, and each
// enemy moves at its own speed and attacks at its own range:
//   approaching  APPROACH_SECONDS for the whole swarm: "Swarm approaching" on the place.
//   closing in   each enemy: from turret range to its own attack range at its own speed, plus
//                the delay of a partial outer wall layer. Turrets fire from here on.
//   at the walls an enemy in range whose range is not over rangeNeeded(complete layers ahead)
//                attacks a wall; one wall lost breaks that layer.
//   inside       the others (past the walls, or firing over them) attack units, turrets first.
// Its first damage (a wall or a unit) sends the "Attack!" alert and opens the panel.
// Each tick, before the swarms move, every place's turrets fire: turrets x fireRate rounds a
// second from the place's ammo slot, each at the weakest enemy past the approach.
// =====================================================================

import {
    updateSwarm, removeSwarm, startAttack, phaseOf, hasStarted, APPROACHING, ENGAGED,
} from './swarmsSlice';
import { spendRound, startShotCooldown } from '../player/playerSlice';
import { setDamaged } from '../health/healthSlice';
import { recordLoss, expireGhosts } from '../ghosts/ghostsSlice';
import { placedUnits, maxHealthOf, unitKey } from '../health/health';
import { attackTargets, pickTarget } from '../pollution/attacks';
import { describeEnemies, ENEMY_ORDER } from '../pollution/waveMix';
import { removeMachineFromSite, removeEngineFromSite, weaponBlocker, shotCooldownTicks } from '../sites/sitesThunks';
import { shotDamage, turretShotDamage, fireRate } from '../combat/bonuses';
import { removeInserter } from '../inserters/insertersThunks';
import { removeDrill } from '../drills/drillsThunks';
import { removePump } from '../pumps/pumpsThunks';
import { removeDefence } from '../defences/defencesThunks';
import { placedDefence, defencesAt, spendTurretRounds } from '../defences/defencesSlice';
import { wallLayers, partialDelaySeconds, rangeNeeded } from '../defences/walls';
import { afterResistance, pelletTargets } from '../combat/damage';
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
export const swarmHealth = (swarm) => swarm.enemies.reduce((sum, e) => sum + e.hp, 0);
export const maxSwarmHealth = (swarm) => swarm.enemies.reduce((sum, e) => sum + ENEMY_DEFS[e.type].health, 0);
// { 'Small Biter': 5, 'Small Spitter': 2 }, in ENEMY_DEFS order
export const countsOf = (enemies) => {
    const counts = {};
    for (const e of enemies) counts[e.type] = (counts[e.type] || 0) + 1;
    return Object.fromEntries(ENEMY_ORDER.filter(type => counts[type]).map(type => [type, counts[type]]));
};

// What these enemies do to one unit type in a tick, after its resistances (walls have them)
const damageBy = (attackers, type) => attackers.reduce((sum, e) => {
    const def = ENEMY_DEFS[e.type];
    return sum + afterResistance(def.damage, INGREDIENT_DEFS[type]?.resistances?.[def.damageType]) * def.attacksPerSecond;
}, 0) / TICKS_PER_SECOND;
export const damagePerTick = (swarm, type) => damageBy(swarm.enemies, type);

// Stone Walls stand outside a place: enemies inside never pick them (D53); they are fought
// by the enemies at the walls instead.
export const WALL = 'Stone Wall';
const TURRET = 'Gun Turret';
const KMH_TO_TILES_PER_SECOND = 1 / 3.6;   // Factorio: 1 tile = 1 m

// Seconds from entering turret range to its own attack range, plus the partial-layer delay
export const closingSeconds = (state, loc, type) => {
    const { range, speed } = ENEMY_DEFS[type];
    const run = Math.max(0, INGREDIENT_DEFS[TURRET].range - range) / (speed * KMH_TO_TILES_PER_SECOND);
    return run + partialDelaySeconds(placedDefence(state, loc, WALL));
};

// Arriving at a place (after the approach, or moving on): each enemy starts closing in,
// and the complete wall layers standing now are the ones in its way.
const arriveAt = (state, loc, enemies) => ({
    enemies: enemies.map(e => ({ ...e, closeTicks: Math.max(1, secondsToTicks(closingSeconds(state, loc, e.type))) })),
    wallsAhead: wallLayers(placedDefence(state, loc, WALL)).complete,
    target: null,
    wallTarget: null,
});

// Complete layers still between the swarm and the place: what it has not broken, and no more
// than stand now (walls taken off by hand count too).
export const layersAhead = (state, swarm) =>
    Math.min(swarm.wallsAhead ?? 0, wallLayers(placedDefence(state, swarm.loc, WALL)).complete);
// An enemy in range that the walls still hold back
const heldByWalls = (type, ahead) => ahead >= 1 && ENEMY_DEFS[type].range <= rangeNeeded(ahead);

// For the panel: 'Approaching', 'Closing in', 'At the walls' or 'Inside'
export const swarmStatus = (state, swarm) => {
    if (phaseOf(swarm) === APPROACHING) return 'Approaching';
    const arrived = swarm.enemies.filter(e => e.closeTicks === 0);
    if (arrived.length === 0) return 'Closing in';
    const ahead = layersAhead(state, swarm);
    return arrived.some(e => heldByWalls(e.type, ahead)) ? 'At the walls' : 'Inside';
};

// Its first damage: the alert the wave used to send when it formed (user's rule, D53)
const beginAttack = (dispatch, swarm, enemies) => {
    if (hasStarted(swarm)) return;
    dispatch(startAttack(swarm.id));
    dispatch(addAlert(`Attack! ${describeEnemies(countsOf(enemies))} attacked ${swarm.where}.`));
};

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

// Enemies heal their ENEMY_DEFS regeneration per second (Factorio), up to their max health.
const regenerated = (enemies) => (enemies.every(e => e.hp >= ENEMY_DEFS[e.type].health) ? enemies
    : enemies.map(e => {
        const { health, regeneration } = ENEMY_DEFS[e.type];
        return e.hp >= health ? e : { ...e, hp: Math.min(health, e.hp + regeneration / TICKS_PER_SECOND) };
    }));

// The weakest enemy in a list: its index, or -1
const weakestIndex = (enemies) => enemies.reduce((best, e, i) => (best < 0 || e.hp < enemies[best].hp ? i : best), -1);
// One hit on an enemy, after its resistances. Returns the new list (the dead removed).
const hitEnemy = (enemies, i, damage, damageType) => {
    const e = enemies[i];
    const hp = e.hp - afterResistance(damage, ENEMY_DEFS[e.type].resistances?.[damageType]);
    return hp > 0 ? enemies.map((x, j) => (j === i ? { ...x, hp } : x)) : enemies.filter((_, j) => j !== i);
};

// One shot from the player's gun: a round hits the weakest enemy; a shotgun shell's pellets
// spread over the enemies, weakest first (pelletTargets). Returns the new list (the dead removed).
const shootEnemies = (enemies, damage, damageType, pellets) => {
    const hps = enemies.map(e => e.hp);
    for (const i of pelletTargets(hps, pellets)) {
        hps[i] -= afterResistance(damage, ENEMY_DEFS[enemies[i].type].resistances?.[damageType]);
    }
    return enemies.map((e, i) => (hps[i] === e.hp ? e : { ...e, hp: hps[i] })).filter(e => e.hp > 0);
};

// Fight Back (stage 11.6d, D48): like Shoot Trees (same weapon, ammo and cooldown). One round
// hits the weakest enemy for the magazine's damage; killing the last one ends the swarm.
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
    const enemies = shootEnemies(swarm.enemies, shotDamage(state, state.player.ammo.item), ammo.damageType, ammo.pellets);
    dispatch(spendRound({ magazineSize: ammo.magazineSize || 1 }));
    dispatch(startShotCooldown(shotCooldownTicks(state)));
    if (enemies.length > 0) {
        dispatch(updateSwarm({ id, changes: { enemies } }));
        return;
    }
    dispatch(removeSwarm(id));
    dispatch(addAlert(`You killed the swarm at ${swarm.where}.`));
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

// Rounds a place's turrets fire this tick: turrets x fireRate a second (with the shooting speed
// bonus), spread evenly over the ticks (worked out from the tick count, so nothing extra needs saving).
export const turretRoundsThisTick = (turrets, tick, rate = INGREDIENT_DEFS[TURRET].fireRate) => {
    const perTick = turrets * rate / TICKS_PER_SECOND;
    return Math.floor(tick * perTick + 1e-9) - Math.floor((tick - 1) * perTick + 1e-9);
};
const roundsInSlot = (ammo) => (ammo.count > 0 ? (ammo.count - 1) * (INGREDIENT_DEFS[ammo.item]?.magazineSize || 0) + ammo.rounds : 0);

// The weakest enemy across these swarms: { swarm, i } or null
const weakestEnemy = (targets, lists) => {
    let best = null;
    for (const swarm of targets) {
        const list = lists.get(swarm.id);
        const i = weakestIndex(list);
        if (i >= 0 && (!best || list[i].hp < best.hp)) best = { swarm, i, hp: list[i].hp };
    }
    return best;
};

// The turrets at one place fire at the weakest enemy past the approach, round by round.
const fireTurrets = (loc) => (dispatch, getState) => {
    const state = getState();
    const { turrets, ammo } = defencesAt(state, loc);
    if (turrets < 1 || ammo.count < 1) return;
    const targets = swarmsAt(state, loc).filter(s => phaseOf(s) === ENGAGED && s.enemies.length > 0);
    if (targets.length === 0) return;
    const rounds = Math.min(turretRoundsThisTick(turrets, state.game.tickCount, fireRate(state, TURRET)), roundsInSlot(ammo));
    if (rounds < 1) return;
    const magazine = INGREDIENT_DEFS[ammo.item];
    const damage = turretShotDamage(state, ammo.item, TURRET);
    const lists = new Map(targets.map(s => [s.id, s.enemies]));
    let fired = 0;
    for (; fired < rounds; fired++) {
        const best = weakestEnemy(targets, lists);
        if (!best) break;
        lists.set(best.swarm.id, hitEnemy(lists.get(best.swarm.id), best.i, damage, magazine.damageType));
    }
    dispatch(spendTurretRounds({ loc, rounds: fired, magazineSize: magazine.magazineSize }));
    for (const s of targets) {
        const list = lists.get(s.id);
        if (list.length > 0) {
            if (list !== s.enemies) dispatch(updateSwarm({ id: s.id, changes: { enemies: list } }));
        } else {
            dispatch(removeSwarm(s.id));
            dispatch(addAlert(`Your turrets killed the swarm at ${s.where}.`));
        }
    }
};

// Damage one unit (a wall or a machine) by `damage`: { target } while it stands, or null once
// it is destroyed (with its ghost badge).
const strike = (dispatch, state, swarm, target, damage) => {
    const key = unitKey(swarm.loc, target.type);
    const max = maxHealthOf(target.type);
    const hp = target.hp - damage;
    writeHealth(dispatch, state, key, target.hp, hp, max);
    if (hp > 0) return { type: target.type, hp };
    dispatch(destroyUnit(swarm.loc, target.type));
    // The ghost badge (11.6c): one more lost here; restarts the location's badge time
    dispatch(recordLoss({ loc: swarm.loc, type: target.type, expiresAt: state.game.tickCount + secondsToTicks(GHOST_BADGE_SECONDS) }));
    return null;
};

const stepSwarm = (id) => (dispatch, getState) => {
    const state = getState();
    const swarm = state.swarms.list.find(s => s.id === id);
    if (!swarm || swarm.enemies.length === 0) return;
    let enemies = regenerated(swarm.enemies);

    if (phaseOf(swarm) === APPROACHING) {
        const left = swarm.approachTicks - 1;
        dispatch(updateSwarm({ id, changes: left > 0
            ? { enemies, approachTicks: left }
            : { approachTicks: 0, phase: ENGAGED, ...arriveAt(state, swarm.loc, enemies) } }));
        return;
    }
    enemies = enemies.map(e => (e.closeTicks > 0 ? { ...e, closeTicks: e.closeTicks - 1 } : e));
    const placed = placedUnits(state);
    let target = swarm.target && targetStillThere(state, swarm.loc, swarm.target, placed) ? swarm.target : null;
    if (!target) target = pickUnit(state, swarm.loc, placed, Math.random());

    if (!target) {
        // Nothing to attack here (walls alone don't count): linger, then move on (or leave)
        const left = swarm.lingerTicks === null ? secondsToTicks(SWARM_LINGER_SECONDS) : swarm.lingerTicks - 1;
        if (left > 0) {
            dispatch(updateSwarm({ id, changes: { enemies, target: null, wallTarget: null, lingerTicks: left } }));
            return;
        }
        const next = nextLocation(state, Math.random(), Math.random());
        if (!next) {
            dispatch(removeSwarm(id));
            dispatch(addAlert(`The biters left ${swarm.where}: there is nothing left to attack.`));
            return;
        }
        // Already in the base: no second approach, but the next place's turrets and walls count
        dispatch(updateSwarm({ id, changes: { ...next, lingerTicks: null, ...arriveAt(state, next.loc, enemies) } }));
        dispatch(addAlert(`The biters moved on from ${swarm.where} to ${next.where}.`));
        return;
    }

    // The enemies in range: those the walls hold back hit a wall; the rest hit the target.
    // (The linger countdown keeps what is left while the swarm has something to hit.)
    const arrived = enemies.filter(e => e.closeTicks === 0);
    const ahead = layersAhead(state, swarm);
    const atWalls = arrived.filter(e => heldByWalls(e.type, ahead));
    const inside = arrived.filter(e => !heldByWalls(e.type, ahead));
    const changes = { enemies, target };
    if (arrived.length > 0) beginAttack(dispatch, swarm, enemies);

    if (atWalls.length > 0) {
        const damaged = state.health.damaged[unitKey(swarm.loc, WALL)] || [];
        const kept = swarm.wallTarget && targetStillThere(state, swarm.loc, swarm.wallTarget, placed);
        const wall = kept ? swarm.wallTarget : { type: WALL, hp: damaged[0] ?? maxHealthOf(WALL) };
        changes.wallTarget = strike(dispatch, state, swarm, wall, damageBy(atWalls, WALL));
        if (!changes.wallTarget) {
            changes.wallsAhead = swarm.wallsAhead - 1;
            dispatch(addAlert(`The biters broke through a wall layer at ${swarm.where}.`));
        }
    }
    if (inside.length > 0) {
        changes.target = strike(dispatch, state, swarm, target, damageBy(inside, target.type));
        if (!changes.target) {
            dispatch(addAlert(`${/^[AEIOU]/.test(target.type) ? 'An' : 'A'} ${target.type} at ${swarm.where} was destroyed.`));
        }
    }
    dispatch(updateSwarm({ id, changes }));
};

export const advanceSwarms = () => (dispatch, getState) => {
    // The turrets fire first (D53 step 4), once per place with a swarm past its approach
    for (const loc of new Set(getState().swarms.list.map(s => s.loc))) dispatch(fireTurrets(loc));
    for (const { id } of getState().swarms.list) dispatch(stepSwarm(id));
    // Ghost badges whose time ran out (11.6c). Only dispatched when one has.
    const { tickCount } = getState().game;
    if (Object.values(getState().ghosts.byLoc).some(g => g.expiresAt <= tickCount)) dispatch(expireGhosts(tickCount));
};
