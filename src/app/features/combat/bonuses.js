// =====================================================================
// RESEARCH BONUSES FOR WEAPONS (2027-01-02, the user's Physical Projectile Damage and
// Weapon Shooting Speed research). Factorio's rules:
//
//   ammoDamage    { bullet: 0.1 }        +10% damage for ammo of that category (ammoCategory in items.js)
//   turretDamage  { 'Gun Turret': 0.1 }  +10% damage for shots from that turret
//   shootingSpeed { bullet: 0.1 }        +10% fire rate for guns and turrets firing that category
//
// Levels of one bonus ADD (+10% and +10% make +20%). The ammo and turret bonuses are separate
// MULTIPLIERS, so a Gun Turret firing bullets does 5 x 1.1 x 1.1 = 6.05 (the wiki: "squared
// rather than summed").
//
// Nothing is stored: the bonuses are worked out from the finished research, like the bulk
// amounts (selectBulkAmounts). So old saves need no migration, and a rebalanced bonus reaches
// them at once.
// =====================================================================
import { createSelector } from '@reduxjs/toolkit';
import { RESEARCH_DEFS } from '../../../data/research';
import { INGREDIENT_DEFS } from '../../../data/items';
import { TICKS_PER_SECOND } from '../../engine/constants';

export const BONUS_KINDS = ['ammoDamage', 'turretDamage', 'shootingSpeed'];

// { ammoDamage: { bullet: 0.1 }, turretDamage: {...}, shootingSpeed: {...} }
export const selectResearchBonuses = createSelector(
    [(state) => state.unlockables],
    (unlockables) => {
        const out = Object.fromEntries(BONUS_KINDS.map(kind => [kind, {}]));
        for (const [key, def] of Object.entries(RESEARCH_DEFS)) {
            if (!unlockables?.[key]?.unlocked) continue;
            for (const effect of def.effects || []) {
                for (const kind of BONUS_KINDS) {
                    for (const [name, amount] of Object.entries(effect[kind] || {})) {
                        out[kind][name] = (out[kind][name] || 0) + amount;
                    }
                }
            }
        }
        return out;
    },
);

const categoryOf = (item) => INGREDIENT_DEFS[item]?.ammoCategory;
const bonus = (state, kind, name) => (name ? selectResearchBonuses(state)[kind][name] || 0 : 0);

// One round of this ammo, fired by hand (Fight Back, raids): base damage x (1 + ammo bonus)
export const shotDamage = (state, ammo) =>
    (INGREDIENT_DEFS[ammo]?.damage || 0) * (1 + bonus(state, 'ammoDamage', categoryOf(ammo)));

// One round of this ammo, fired by a turret: the ammo bonus, then the turret's own
export const turretShotDamage = (state, ammo, turret) =>
    shotDamage(state, ammo) * (1 + bonus(state, 'turretDamage', turret));

// Shots a second from a gun or turret, with its category's shooting speed bonus
export const fireRate = (state, gun) =>
    (INGREDIENT_DEFS[gun]?.fireRate || 1) * (1 + bonus(state, 'shootingSpeed', categoryOf(gun)));

// The player's weapon cooldown in ticks. It can be a fraction (4.4 shots a second is 4.55
// ticks): the player slice carries what is left over into the next shot, so the average rate
// is exact. 5 ticks for a Pistol with no bonus, as before.
export const shotCooldownTicks = (state) => TICKS_PER_SECOND / fireRate(state, state.player.weapon);

// For the Weapons, Tools & Repairs box: every unlocked item research has improved,
// [{ item, stat: 'damage' | 'fire rate', base, now, unit }]. Empty when nothing is improved.
export const improvedStats = (state) => {
    const lines = [];
    for (const [item, def] of Object.entries(INGREDIENT_DEFS)) {
        if (!state.ingredients[item]?.unlocked || !def.ammoCategory) continue;
        if (def.damage !== undefined) {
            const now = shotDamage(state, item);
            if (now !== def.damage) lines.push({ item, stat: 'damage', base: def.damage, now, unit: '' });
        }
        if (def.fireRate !== undefined) {
            if (def.isDefence) {
                // A turret's damage depends on its ammo: shown for each unlocked magazine it fires
                for (const [ammo, a] of Object.entries(INGREDIENT_DEFS)) {
                    if (a.slot !== 'ammo' || a.ammoCategory !== def.ammoCategory || !state.ingredients[ammo]?.unlocked) continue;
                    const now = turretShotDamage(state, ammo, item);
                    if (now !== a.damage) lines.push({ item, stat: `damage (${ammo})`, base: a.damage, now, unit: '' });
                }
            }
            const now = fireRate(state, item);
            if (now !== def.fireRate) lines.push({ item, stat: 'fire rate', base: def.fireRate, now, unit: ' /s' });
        }
    }
    return lines;
};
