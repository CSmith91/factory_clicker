// =====================================================================
// THE RAID: a watched autobattle (stage 11.9b, D51). Tick step 5d.
//
// The Raid button on a nest site needs a Pistol and ammo (not while another raid runs).
// Each tick:
//   1. nests heal 1.2/s and biters 0.6/s (Factorio), up to full;
//   2. each living nest counts down to its next biter (6 s → 2.5 s with evolution) and
//      spawns one if fewer than 7 per living nest are alive (it waits at 0 when full);
//   3. the equipped gun fires on its own when the shared cooldown allows: the weakest biter,
//      or with none alive the weakest nest (nest resistances apply); each round is spent;
//   4. every living biter bites the player (7 × 1.71/s, less armour: Factorio's formula);
//   5. all nests and biters dead: victory (the site's trees can be cleared; +0.002 evolution
//      per nest, as each dies). The player at 0 health: the raid is lost.
// No retreat. While a raid runs the gun is busy (no Shoot Trees or Fight Back).
// Dying (11.9c, D51): the kit slots are lost (the equipped weapon and armour, owned count −1
// each, and every loaded magazine; the main inventory is safe), the player respawns at full
// health, and their hands work at a quarter speed for 30 s (recovery.js). No raid meanwhile.
// =====================================================================

import { setRaid } from './raidSlice';
import { clearNest } from '../sites/sitesSlice';
import { setHealth, spendRound, startShotCooldown, markHit, setRecovering, setSlot, clearSpareRounds, EMPTY_AMMO } from '../player/playerSlice';
import { decrementIngredientCount } from '../ingredients/ingredientsSlice';
import { isRecovering, recoverySecondsLeft } from '../player/recovery';
import { raiseEvolution } from '../pollution/pollutionSlice';
import { addAlert } from '../notifications/notificationsSlice';
import { weaponBlocker, shotCooldownTicks } from '../sites/sitesThunks';
import { shotDamage } from '../combat/bonuses';
import { afterResistance, pelletTargets } from '../combat/damage';
import { firesAmmo } from '../player/playerThunks';
import { nestAt, nestHealth, spawnSeconds, NEST, RAID_UNIT } from '../nests/nests';
import { secondsToTicks, TICKS_PER_SECOND } from '../../engine/constants';
import { NEST_DEFS, ENEMY_DEFS, EVOLUTION_PER_NEST } from '../../../data/enemies';
import { INGREDIENT_DEFS } from '../../../data/items';
import { PLAYER_MAX_HEALTH, DEATH_SLOWDOWN_SECONDS } from '../../../data/player';

const NEST_DEF = NEST_DEFS[NEST];
const BITER = ENEMY_DEFS[RAID_UNIT];   // step 4 (D57): units from each nest's spawn table

// Factorio's resistance formula, shared with swarms and turrets (combat/damage.js)
export { afterResistance };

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

export const startRaid = (siteId) => (dispatch, getState) => {
    const state = getState();
    const guard = nestAt(state, siteId);
    if (!guard) return;
    const blocker = raidBlocker(state);
    if (blocker) {
        dispatch(addAlert(blocker));
        return;
    }
    const cooldown = secondsToTicks(spawnSeconds(state.pollution.evolution));
    dispatch(setRaid({
        siteId,
        where: `Site #${siteId}`,
        nestCount: guard.nests,
        nests: Array.from({ length: guard.nests }, () => ({ hp: guard.health, cooldown })),
        biters: Array(guard.nests * NEST_DEF.maxUnits).fill(BITER.health),
    }));
};

export const advanceRaid = () => (dispatch, getState) => {
    const state = getState();
    const raid = state.raid.active;
    if (!raid) return;
    const evolution = state.pollution.evolution;
    const maxNest = nestHealth(evolution);

    // 1. Healing
    const nests = raid.nests.map(n => ({ ...n, hp: Math.min(maxNest, n.hp + NEST_DEF.regeneration / TICKS_PER_SECOND) }));
    const biters = raid.biters.map(hp => Math.min(BITER.health, hp + BITER.regeneration / TICKS_PER_SECOND));

    // 2. Spawning
    for (const nest of nests) {
        if (nest.cooldown > 0) nest.cooldown -= 1;
        if (nest.cooldown <= 0 && biters.length < NEST_DEF.maxUnits * nests.length) {
            biters.push(BITER.health);
            nest.cooldown = secondsToTicks(spawnSeconds(evolution));
        }
    }

    // 3. The player's gun
    const { player } = state;
    if (player.weapon && player.ammo.count > 0 && player.shotCooldown <= 0 && firesAmmo(player.weapon, player.ammo.item)) {
        const ammo = INGREDIENT_DEFS[player.ammo.item] || {};
        const damage = shotDamage(state, player.ammo.item);
        // A round hits the weakest; a shotgun shell's pellets spread, weakest first (pelletTargets)
        if (biters.length > 0) {
            const hit = afterResistance(damage, BITER.resistances?.[ammo.damageType]);
            for (const i of pelletTargets(biters, ammo.pellets)) biters[i] -= hit;
            for (let i = biters.length - 1; i >= 0; i--) if (biters[i] <= 0) biters.splice(i, 1);
        } else if (nests.length > 0) {
            const hit = afterResistance(damage, NEST_DEF.resistances[ammo.damageType]);
            for (const i of pelletTargets(nests.map(n => n.hp), ammo.pellets)) nests[i].hp -= hit;
            for (let i = nests.length - 1; i >= 0; i--) {
                if (nests[i].hp > 0) continue;
                nests.splice(i, 1);
                dispatch(raiseEvolution({ source: 'nests', amount: EVOLUTION_PER_NEST }));
            }
        }
        dispatch(spendRound({ magazineSize: ammo.magazineSize || 1 }));
        dispatch(startShotCooldown(shotCooldownTicks(state)));
    }

    // 4. The biters bite
    const armour = INGREDIENT_DEFS[player.armour]?.resistances?.[BITER.damageType];
    const bite = afterResistance(BITER.damage, armour) * BITER.attacksPerSecond / TICKS_PER_SECOND;
    const health = player.health - biters.length * bite;
    if (biters.length > 0) {
        dispatch(setHealth(health));
        dispatch(markHit(state.game.tickCount));   // regeneration waits after the last hit (11.9c)
    }

    // 5. The outcome
    if (nests.length === 0 && biters.length === 0) {
        dispatch(setRaid(null));
        dispatch(clearNest(raid.siteId));
        dispatch(addAlert(`You destroyed the nests at ${raid.where}. Its trees can be cleared now.`));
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
    dispatch(setRaid({ ...raid, nests, biters }));
};
