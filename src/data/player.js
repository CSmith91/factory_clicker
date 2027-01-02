// The player (stage 11.5+, D47): numbers about you,
// not the base.

// Factorio's character health. Shown only below full.
export const PLAYER_MAX_HEALTH = 250;

// Health the player regenerates per
// second, once out of combat (Factorio).
export const PLAYER_REGEN_PER_SECOND = 9;

// Game seconds after the last hit before
// health regenerates (user's number; the
// wiki says only 'a few seconds').
export const PLAYER_REGEN_DELAY_SECONDS = 10;

// Magazines the ammo slot holds (user's choice).
export const AMMO_SLOT_SIZE = 50;

// Equipment slots, one item type each.
// Later: a post-lab Bandolier research gives
// 3 weapon slots and 6 ammo slots.
export const SLOTS = { armour: 1, weapon: 1, ammo: 1 };

// Shoot Trees (D56): trees a shot follow ammo
// damage against the category's standard ammo
// (e.g. Piercing Rounds 8 vs Firearm 5: x1.6).
export const STANDARD_AMMO = {
  bullet: 'Firearm Magazine',
  shotgunShell: 'Shotgun Shells',
};

// After dying in a raid (D30, D51): hand
// mining, Find Wood, tree clearing and
// hand crafting take this many times as
// long (quarter speed)...
export const DEATH_SLOWDOWN = 4;
// ...for this many game seconds.
export const DEATH_SLOWDOWN_SECONDS = 30;
