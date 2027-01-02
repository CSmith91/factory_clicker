// =====================================================================
// DAMAGE (shared by raids, swarms and turrets). Pure.
// =====================================================================

// Factorio's resistance formula: the flat part first (a hit never drops below a small
// remainder: 1 / (2 + flat - damage) once flat reaches it), then the percentage.
export const afterResistance = (damage, resistance) => {
    if (!resistance) return damage;
    const left = damage - resistance.flat;
    const afterFlat = left >= 1 ? left : 1 / (2 - left);
    return afterFlat * (1 - resistance.percent / 100);
};

// Which enemy each pellet of one shot hits (user's rule for the Shotgun, 2027-01-02): one
// pellet per enemy, weakest first, wrapping round when there are fewer enemies than pellets.
// hps: the enemies' health now. Returns one index per pellet. A round of bullets is 1 pellet.
export const pelletTargets = (hps, pellets = 1) => {
    if (hps.length === 0) return [];
    const order = hps.map((hp, i) => [hp, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
    return Array.from({ length: pellets }, (_, p) => order[p % order.length]);
};
