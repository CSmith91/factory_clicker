// =====================================================================
// SITE BALANCE DATA (Phase 6, decisions D6, D7 and D18)
//
// Every number the user chose for Sites lives here, in one place, so
// rebalancing is a one-line change that never touches game logic.
// What a site currently HOLDS (status, machines, buffers...) lives in
// src/app/features/sites/sitesSlice.js.
// =====================================================================

// The starting layout (D6): one row of three sites, all blocked by trees.
// Site 1 has only a few trees (FIRST_SITE_TREES), so the game opens with a quick clear.
export const STARTING_SITES = [
    { id: 1, blocked: true },
    { id: 2, blocked: true },
    { id: 3, blocked: true },
];

// Sites come in rows of this many (Q8.16a): the starting row is
// row 1, and each expansion finds one more row, blocked by trees.
export const SITES_PER_ROW = 3;

// Radars spent to find the next row (Q8.16b): 5, 10, 20, 40...
// n = rows already found (0 for the first expansion).
export const radarsToFindRow = (n) => 5 * 2 ** n;

// Trees on site 1 at the start (user's choice, 2026-12-14).
export const FIRST_SITE_TREES = 5;

// How many tree-clearing clicks site n needs (D18, Q6.1). n counts from 1:
// site 1 → FIRST_SITE_TREES (5), site 2 → 113, site 3 → 128.
export const treesForSite = (n) => (n === 1 ? FIRST_SITE_TREES : 100 + (n * n - 1) + 10 * n - 10);

// Most machines one site can hold (D18, Q6.4). This WILL be upgradeable later:
// always read it through selectSiteMachineCap (src/app/selectors.js), never directly.
export const BASE_MACHINES_PER_SITE = 10;

// A site holds this much of its recipe input, and of each fuel, per machine placed.
// Copied from the old game (MachineOnSite.jsx: inputMax = machines × 10).
export const BUFFER_PER_MACHINE = 10;

// Inserters top up a machine's input and fuel only to this fraction of its limit (D21):
// 0.2 × 10 per machine = 2 per machine. Hand-loading can still fill to 100%.
export const INSERTER_FILL_FRACTION = 0.2;

// Inserter bands (D55): each place may hold this
// many inserters of each band per unit they feed
// (furnace, assembler, lab, boiler, burner drill,
// Gun Turret). 3 furnaces: 6 in every band.
export const INSERTERS_PER_UNIT_PER_BAND = 2;

// Pipe Lanes a Power site needs attached to take water from the
// Water patch (Q8.12, 2026-12-16). One lane = 100 Pipes.
// A site in row r needs r × this (Q8.16c, per site distance);
// read it through selectPipeLanesNeeded, never directly.
export const BASE_PIPE_LANES_PER_POWER_SITE = 1;

// Pole Lanes a patch or site needs attached to take power from
// the network (Q8.14, 2026-12-16). One lane = 50 Small Electric
// Poles. Power sites need none.
// Row r needs r × this; patches count as row 1 (Q8.16c).
export const BASE_POLE_LANES_PER_CONNECTION = 1;

// Belt Lanes a patch or site in row r needs (r × this) before its
// belts carry anything; more than that adds speed (Q8.16c, D28).
// Patches count as row 1. Read it through selectBeltLanesNeeded.
export const BASE_BELT_LANES_PER_CONNECTION = 1;

// Once no site is blocked, the Wood patch returns as "Find Wood", taking this many
// times as long as the old "Get Wood" (D7).
export const FIND_WOOD_TIME_MULTIPLIER = 2;

// What a furnace can make. Copied exactly from the old game's getOutput mapping
// (pre-redux/Components/Furnaces.jsx). The input and its amount are the first entry
// of the output's `cost` in items.js, and the time is its `craftTime`.
export const FURNACE_RECIPES = ['Brick', 'Iron Plate', 'Copper Plate', 'Steel'];
