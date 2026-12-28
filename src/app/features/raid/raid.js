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
// Dying (11.9c will add the kit loss and the quarter-speed penalty): for now the player
// respawns at full health (D51).
// =====================================================================

import { setRaid } from './raidSlice';
import { clearNest } from '../sites/sitesSlice';
import { setHealth, spendRound, startShotCooldown } from '../player/playerSlice';
import { raiseEvolution } from '../pollution/pollutionSlice';
import { addAlert } from '../notifications/notificationsSlice';
import { weaponBlocker, shotCooldownTicks } from '../sites/sitesThunks';
import { nestAt, nestHealth, spawnSeconds, NEST } from '../nests/nests';
import { secondsToTicks, TICKS_PER_SECOND } from '../../engine/constants';
import { NEST_DEFS, ENEMY_DEFS, EVOLUTION_PER_NEST } from '../../../data/enemies';
import { INGREDIENT_DEFS } from '../../../data/items';
import { PLAYER_MAX_HEALTH } from '../../../data/player';

const NEST_DEF = NEST_DEFS[NEST];
const BITER = ENEMY_DEFS[NEST_DEF.unit];

// Factorio's resistance formula: the flat part first (a hit never drops below a small
// remainder: 1 / (2 + flat - damage) once flat reaches it), then the percentage.
export const afterResistance = (damage, resistance) => {
    if (!resistance) return damage;
    const left = damage - resistance.flat;
    const afterFlat = left >= 1 ? left : 1 / (2 - left);
    return afterFlat * (1 - resistance.percent / 100);
};

export const raidBlocker = (state) =>
    (state.raid.active ? 'A raid is already under way.' : weaponBlocker(state, 'raid'));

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

const weakest = (list, hpOf) => list.reduce((best, x, i) => (hpOf(x) < hpOf(list[best]) ? i : best), 0);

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
    if (player.weapon && player.ammo.count > 0 && player.shotCooldown <= 0) {
        const ammo = INGREDIENT_DEFS[player.ammo.item] || {};
        const damage = ammo.damage || 0;
        if (biters.length > 0) {
            const i = weakest(biters, hp => hp);
            biters[i] -= afterResistance(damage, BITER.resistances?.[ammo.damageType]);
            if (biters[i] <= 0) biters.splice(i, 1);
        } else if (nests.length > 0) {
            const i = weakest(nests, n => n.hp);
            nests[i].hp -= afterResistance(damage, NEST_DEF.resistances[ammo.damageType]);
            if (nests[i].hp <= 0) {
                nests.splice(i, 1);
                dispatch(raiseEvolution({ source: 'nests', amount: EVOLUTION_PER_NEST }));
            }
        }
        dispatch(spendRound({ magazineSize: ammo.magazineSize || 1 }));
        dispatch(startShotCooldown(shotCooldownTicks(player.weapon)));
    }

    // 4. The biters bite
    const armour = INGREDIENT_DEFS[player.armor]?.resistances?.[BITER.damageType];
    const bite = afterResistance(BITER.damage, armour) * BITER.attacksPerSecond / TICKS_PER_SECOND;
    const health = player.health - biters.length * bite;
    dispatch(setHealth(health));

    // 5. The outcome
    if (nests.length === 0 && biters.length === 0) {
        dispatch(setRaid(null));
        dispatch(clearNest(raid.siteId));
        dispatch(addAlert(`You destroyed the nests at ${raid.where}. Its trees can be cleared now.`));
        return;
    }
    if (health <= 0) {
        dispatch(setRaid(null));
        dispatch(setHealth(PLAYER_MAX_HEALTH));   // respawn at full health (D51)
        dispatch(addAlert(`You died raiding ${raid.where}. The nests are still there.`));
        return;
    }
    dispatch(setRaid({ ...raid, nests, biters }));
};
