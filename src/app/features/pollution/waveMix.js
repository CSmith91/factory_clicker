// =====================================================================
// THE WAVE MIX (D53 step 5, user's choices). Pure.
//   - The odds of each enemy type come from Factorio's spawn weights by evolution
//     (SPAWN_WEIGHTS), half from each nest type.
//   - The next wave is rolled ahead, one roll per enemy, so the Pollution screen can say
//     what is coming (attacks.js keeps it in pollution.nextWave).
//   - Each enemy costs its own pollutionToJoin from the pool (Factorio).
// A wave is { 'Small Biter': 5, 'Small Spitter': 2 }: counts by type, in ENEMY_DEFS order.
// =====================================================================
import { ENEMY_DEFS, NEST_DEFS, SPAWN_WEIGHTS } from '../../../data/enemies';

export const ENEMY_ORDER = Object.keys(ENEMY_DEFS);

// A weight at this evolution: straight lines between points, flat before and after them
export const weightAt = (points, evolution) => {
    if (evolution <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
        const [x1, y1] = points[i];
        if (evolution <= x1) {
            const [x0, y0] = points[i - 1];
            return y0 + (y1 - y0) * (evolution - x0) / (x1 - x0);
        }
    }
    return points[points.length - 1][1];
};

// One spawn table's { type: chance }, adding up to 1 ({} if nothing spawns)
const tableOdds = (table, evolution) => {
    const weights = Object.entries(table).map(([type, points]) => [type, weightAt(points, evolution)]);
    const total = weights.reduce((sum, [, w]) => sum + w, 0);
    return total > 0 ? Object.fromEntries(weights.filter(([, w]) => w > 0).map(([type, w]) => [type, w / total])) : {};
};

// { type: chance } adding up to 1: half from each nest type's table (the wave mix)
export const spawnOdds = (evolution) => {
    const nests = Object.values(SPAWN_WEIGHTS);
    const odds = {};
    for (const table of nests) {
        for (const [type, chance] of Object.entries(tableOdds(table, evolution))) odds[type] = (odds[type] || 0) + chance / nests.length;
    }
    return odds;
};

// What one nest of this type spawns at this evolution (D57 step 4): { type: chance } from its own table
export const nestSpawnOdds = (nestType, evolution) => tableOdds(SPAWN_WEIGHTS[NEST_DEFS[nestType].spawns], evolution);

// One draw from { type: chance }. `random` returns [0, 1), so tests can choose the rolls.
const draw = (odds, random) => {
    let left = random();
    const found = odds.find(([, chance]) => (left -= chance) < 0) || odds[odds.length - 1];
    return found[0];
};

// The next unit a nest of this type spawns
export const rollNestUnit = (nestType, evolution, random = Math.random) =>
    draw(Object.entries(nestSpawnOdds(nestType, evolution)), random);

// Roll `size` enemies.
export const rollWave = (size, evolution, random = Math.random) => {
    const odds = Object.entries(spawnOdds(evolution));
    const counts = {};
    for (let i = 0; i < size; i++) {
        const type = draw(odds, random);
        counts[type] = (counts[type] || 0) + 1;
    }
    return Object.fromEntries(ENEMY_ORDER.filter(type => counts[type]).map(type => [type, counts[type]]));
};

export const waveTotal = (counts) => Object.values(counts).reduce((sum, n) => sum + n, 0);
export const waveCost = (counts) =>
    Object.entries(counts).reduce((sum, [type, n]) => sum + n * ENEMY_DEFS[type].pollutionToJoin, 0);

// "24 small biters and 7 small spitters"
export const enemyName = (type, n) => `${type.toLowerCase()}${n === 1 ? '' : 's'}`;
export const describeEnemies = (counts) => {
    const parts = ENEMY_ORDER.filter(type => counts[type] > 0).map(type => `${counts[type]} ${enemyName(type, counts[type])}`);
    return parts.length < 2 ? (parts[0] || 'no enemies') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
};
