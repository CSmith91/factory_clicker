// =====================================================================
// THE RAID: a watched autobattle (stage 11.9b, D51; rebuilt D57 step 4). Tick step 5d.
//
// The Raid button on a nest site needs a gun and ammo (not while another raid runs, nor while
// recovering). The fight is the site's guard (site.guard, rolled when its row was found):
// its nests (Biter or Spitter), their units, and its worms. Each tick:
//   1. everything heals at its own rate (Factorio's regeneration), up to full;
//   2. each living nest counts down to its next unit (6 s → 2.5 s with evolution) and spawns
//      one from its own spawn table (SPAWN_WEIGHTS) if fewer than 7 per living nest are alive;
//      the raid starts with them full;
//   3. the equipped gun fires when the shared cooldown allows, at the first group in the
//      player's priority (raid.priority: 'units', 'worms', 'nests' by default) with anything
//      alive, the weakest first; a shotgun shell's pellets spread within that group. Each
//      target's resistances apply; each round is spent;
//   4. every living unit and worm hurts the player (damage × attacks a second, less armour:
//      Factorio's formula). Worms fire from the first tick;
//   5. all three groups dead: victory (the site's trees can be cleared; +0.002 evolution per
//      nest as each dies; worms add none). The player at 0 health: the raid is lost.
// Retreat (D57): the raid ends, the kit, health and spent rounds stay as they are, the nests
// and worms recover in full, and the hands are slowed for 30 s as after dying (no kit lost).
// While a raid runs the gun is busy (no Shoot Trees, Fight Back or gun cycling).
// Dying (11.9c, D51): the kit slots are lost (the equipped weapon and armour, owned count −1
// each, and every loaded magazine; the main inventory is safe), the player respawns at full
// health, and their hands work at a quarter speed for 30 s (recovery.js). No raid meanwhile.
// Later (OQ5): acid puddles and the slow may come with player vehicles; area of effect is for
// base attacks, not raids.
// =====================================================================

import { setRaid } from './raidSlice';
import { clearNest } from '../sites/sitesSlice';
import { setHealth, spendRound, startShotCooldown, markHit, setRecovering, setSlot, clearSpareRounds, EMPTY_AMMO } from '../player/playerSlice';
import { decrementIngredientCount } from '../ingredients/ingredientsSlice';
import { isRecovering, recoverySecondsLeft } from '../player/recovery';
import { raiseEvolution } from '../pollution/pollutionSlice';
import { rollNestUnit } from '../pollution/waveMix';
import { addAlert } from '../notifications/notificationsSlice';
import { weaponBlocker, shotCooldownTicks } from '../sites/sitesThunks';
import { shotDamage } from '../combat/bonuses';
import { afterResistance, pelletTargets } from '../combat/damage';
import { firesAmmo } from '../player/playerThunks';
import { nestAt, nestHealth, spawnSeconds } from '../nests/nests';
import { secondsToTicks, TICKS_PER_SECOND } from '../../engine/constants';
import { NEST_DEFS, ENEMY_DEFS, WORM_DEFS, EVOLUTION_PER_NEST, RAID_PRIORITY } from '../../../data/enemies';
import { INGREDIENT_DEFS } from '../../../data/items';
import { PLAYER_MAX_HEALTH, DEATH_SLOWDOWN_SECONDS } from '../../../data/player';

// Factorio's resistance formula, shared with swarms and turrets (combat/damage.js)
export { afterResistance };

// Each group's definitions and full health
export const GROUP_DEFS = { units: ENEMY_DEFS, worms: WORM_DEFS, nests: NEST_DEFS };
export const maxHealthIn = (group, type, evolution) =>
    (group === 'nests' ? nestHealth(evolution, type) : GROUP_DEFS[group][type].health);

export const raidPriority = (state) => state.raid.priority || RAID_PRIORITY;

// The group the gun shoots: the first in the order with anything alive, or null
export const targetGroup = (raid, priority) => priority.find(group => (raid[group] || []).length > 0) || null;

export const raidBlocker = (state) => {
    if (state.raid.active) return 'A raid is already under way.';
    if (isRecovering(state)) return `You're still recovering (${recoverySecondsLeft(state)} s).`;
    return weaponBlocker(state, 'raid');
};

// What dying costs (D51): the kit slots. Returns the alert's list of what was lost.
const loseKit = (dispatch, player) => {
    const lost = [];
    for (const slot of ['weapon', 'armour']) {
        const item = player[slot];
        if (!item) continue;
        dispatch(setSlot({ slot, item: null }));
        dispatch(decrementIngredientCount({ itemName: item, amount: 1 }));   // it was owned but not idle
        lost.push(`your ${item}`);
    }
    dispatch(clearSpareRounds());   // part-fired magazines kept aside are kit too (D56)
    if (player.ammo.count > 0) {
        dispatch(setSlot({ slot: 'ammo', item: EMPTY_AMMO }));           // loaded magazines are already out of the inventory
        lost.push(`${player.ammo.count} ${player.ammo.item}${player.ammo.count === 1 ? '' : 's'}`);
    }
    return lost;
};

// A unit a nest spawns, at full health
const spawnUnit = (nestType, evolution) => {
    const type = rollNestUnit(nestType, evolution);
    return { type, hp: ENEMY_DEFS[type].health };
};

export const startRaid = (siteId) => (dispatch, getState) => {
    const state = getState();
    const guard = nestAt(state, siteId);
    if (!guard) return;
    const blocker = raidBlocker(state);
    if (blocker) {
        dispatch(addAlert(blocker));
        return;
    }
    const evolution = state.pollution.evolution;
    dispatch(setRaid({
        siteId,
        where: `Site #${siteId}`,
        nestCount: guard.types.length,
        wormCount: guard.worms.length,
        nests: guard.types.map(type => ({
            type, hp: nestHealth(evolution, type), cooldown: secondsToTicks(spawnSeconds(evolution, type)),
        })),
        // each nest starts full (user's number, D51), from its own table
        units: guard.types.flatMap(type => Array.from({ length: NEST_DEFS[type].maxUnits }, () => spawnUnit(type, evolution))),
        worms: guard.worms.map(type => ({ type, hp: WORM_DEFS[type].health })),
    }));
};

export const advanceRaid = () => (dispatch, getState) => {
    const state = getState();
    const raid = state.raid.active;
    if (!raid) return;
    const evolution = state.pollution.evolution;

    // 1. Healing
    const heal = (group) => (list) => list.map(x => ({
        ...x, hp: Math.min(maxHealthIn(group, x.type, evolution), x.hp + GROUP_DEFS[group][x.type].regeneration / TICKS_PER_SECOND),
    }));
    const next = { nests: heal('nests')(raid.nests), units: heal('units')(raid.units), worms: heal('worms')(raid.worms || []) };

    // 2. Spawning: up to maxUnits per living nest, all nests' units together
    const room = () => next.nests.reduce((sum, n) => sum + NEST_DEFS[n.type].maxUnits, 0);
    for (const nest of next.nests) {
        if (nest.cooldown > 0) nest.cooldown -= 1;
        if (nest.cooldown <= 0 && next.units.length < room()) {
            next.units.push(spawnUnit(nest.type, evolution));
            nest.cooldown = secondsToTicks(spawnSeconds(evolution, nest.type));
        }
    }

    // 3. The player's gun
    const { player } = state;
    if (player.weapon && player.ammo.count > 0 && player.shotCooldown <= 0 && firesAmmo(player.weapon, player.ammo.item)) {
        const ammo = INGREDIENT_DEFS[player.ammo.item] || {};
        const damage = shotDamage(state, player.ammo.item);
        const group = targetGroup(next, raidPriority(state));
        if (group) {
            // A round hits the weakest; a shotgun shell's pellets spread, weakest first (pelletTargets)
            const list = next[group];
            for (const i of pelletTargets(list.map(x => x.hp), ammo.pellets)) {
                list[i].hp -= afterResistance(damage, GROUP_DEFS[group][list[i].type].resistances?.[ammo.damageType]);
            }
            const alive = list.filter(x => x.hp > 0);
            if (group === 'nests') {
                for (let n = alive.length; n < list.length; n++) dispatch(raiseEvolution({ source: 'nests', amount: EVOLUTION_PER_NEST }));
            }
            next[group] = alive;
        }
        dispatch(spendRound({ magazineSize: ammo.magazineSize || 1 }));
        dispatch(startShotCooldown(shotCooldownTicks(state)));
    }

    // 4. Units and worms hurt the player, through armour
    const resistances = INGREDIENT_DEFS[player.armour]?.resistances || {};
    const hurtBy = (def) => afterResistance(def.damage, resistances[def.damageType]) * def.attacksPerSecond / TICKS_PER_SECOND;
    const attackers = [...next.units.map(u => ENEMY_DEFS[u.type]), ...next.worms.map(w => WORM_DEFS[w.type])];
    const health = player.health - attackers.reduce((sum, def) => sum + hurtBy(def), 0);
    if (attackers.length > 0) {
        dispatch(setHealth(health));
        dispatch(markHit(state.game.tickCount));   // regeneration waits after the last hit (11.9c)
    }

    // 5. The outcome
    if (next.nests.length === 0 && next.units.length === 0 && next.worms.length === 0) {
        dispatch(setRaid(null));
        dispatch(clearNest(raid.siteId));
        dispatch(addAlert(`You destroyed the nests${raid.wormCount ? ' and worms' : ''} at ${raid.where}. Its trees can be cleared now.`));
        return;
    }
    if (health <= 0) {
        dispatch(setRaid(null));
        const lost = loseKit(dispatch, player);
        dispatch(setHealth(PLAYER_MAX_HEALTH));   // respawn at full health (D51)
        dispatch(setRecovering(secondsToTicks(DEATH_SLOWDOWN_SECONDS)));
        const what = lost.length ? ` You lost ${lost.join(', ')}.` : '';
        dispatch(addAlert(`You died raiding ${raid.where}. The nests are still there.${what} Your hands are slowed for ${DEATH_SLOWDOWN_SECONDS} s.`));
        return;
    }
    dispatch(setRaid({ ...raid, ...next }));
};

// Retreat (D57): keep the kit and health; the raid's progress is lost; the 30 s slowdown.
export const retreatRaid = () => (dispatch, getState) => {
    const raid = getState().raid.active;
    if (!raid) return;
    dispatch(setRaid(null));
    dispatch(setRecovering(secondsToTicks(DEATH_SLOWDOWN_SECONDS)));
    dispatch(addAlert(`You pulled back from ${raid.where}. The nests and worms recover. Your hands are slowed for ${DEATH_SLOWDOWN_SECONDS} s.`));
};
