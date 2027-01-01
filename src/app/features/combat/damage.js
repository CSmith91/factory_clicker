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
