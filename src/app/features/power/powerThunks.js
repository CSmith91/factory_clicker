// =====================================================================
// THE POWER BALANCE: tick step 3 (Phase 8 stage 8.6; ARCHITECTURE "Power")
//
// Per Power site:
//   steam     = boilers × 60/s, if the site has fuel and water (Pipe Lane + a pump)
//   (all sites' steam is scaled down together if the pumps can't supply the water: 1 water → 1 steam)
//   capacity  = min(engines × 900 kW, steam × 30 kJ)
// Network:
//   demand    = pole-connected electric machines (consumers.js) + the test load
//   output    = min(demand, capacity), shared out between sites by their capacity
//   satisfaction = demand 0 ? 1 : min(1, capacity ÷ demand)   (Q8.2: consumers slow in proportion)
// Only output burns fuel (output ÷ 1000 MJ per second; boilers are 100% efficient)
// and draws water (steam used = output ÷ 30). No demand means nothing burns.
// All numbers come from the data (D26): Boiler fluidIn/fluidOut, Steam Engine powerOut,
// Steam energyPerUnit, fuel fuelValue.
// =====================================================================

import { setBalance, emptyBalance } from './powerSlice';
import { changeFuel } from '../sites/sitesSlice';
import { hasWater } from '../attachments/attachmentsThunks';
import { fluidSupply } from '../pumps/pumpsThunks';
import { defOf, fuelToBurn } from '../machines/common';
import { TICKS_PER_SECOND } from '../../engine/constants';
import { INGREDIENT_DEFS, FLUID_DEFS } from '../../../data/items';
import { consumerDemand } from './consumers';

const BOILER = INGREDIENT_DEFS['Boiler'];
const ENGINE = INGREDIENT_DEFS['Steam Engine'];
const STEAM_KJ = FLUID_DEFS['Steam'].energyPerUnit;           // 30 kJ per unit
const STEAM_PER_BOILER = BOILER.fluidOut.Steam;               // 60 /s
const WATER_PER_STEAM = BOILER.fluidIn.Water / BOILER.fluidOut.Steam;   // 1

const isPowerSite = (site) => site.status === 'active' && site.purpose === 'power';

// Steam a site's boilers could make per second right now (before the shared water limit)
const siteSteam = (state, site) => {
    if (site.machines < 1 || !fuelToBurn(site.fuel) || !hasWater(state, site.id)) return 0;
    return site.machines * STEAM_PER_BOILER;
};

// kW wanted by pole-connected electric machines (8.7), plus the test-mode test load.
export const selectDemand = (state) => consumerDemand(state) + state.power.testLoad;

// The whole balance for this state, without changing anything (pure; used by the tick and tests).
export const computeBalance = (state) => {
    const sites = state.sites.list.filter(isPowerSite);
    const steam = Object.fromEntries(sites.map(site => [site.id, siteSteam(state, site)]));
    const steamWanted = Object.values(steam).reduce((a, b) => a + b, 0);
    if (steamWanted === 0 && selectDemand(state) === 0) return { ...emptyBalance };

    const water = fluidSupply(state, 'Water');
    const waterScale = steamWanted > 0 ? Math.min(1, water / (steamWanted * WATER_PER_STEAM)) : 0;

    const siteCaps = {};
    for (const site of sites) {
        siteCaps[site.id] = Math.min((site.engines || 0) * ENGINE.powerOut, steam[site.id] * waterScale * STEAM_KJ);
    }
    const capacity = Object.values(siteCaps).reduce((a, b) => a + b, 0);
    const demand = selectDemand(state);
    const output = Math.min(demand, capacity);
    const satisfaction = demand === 0 ? 1 : Math.min(1, capacity / demand);

    const out = {};
    for (const site of sites) {
        const siteOutput = capacity > 0 ? output * siteCaps[site.id] / capacity : 0;
        out[site.id] = {
            capacity: siteCaps[site.id],
            output: siteOutput,
            steam: steam[site.id] * waterScale,     // steam/s the boilers can make (after the water limit)
            steamUsed: siteOutput / STEAM_KJ,       // steam/s the engines use for this site's output
        };
    }
    const steamUsed = output / STEAM_KJ;
    return { demand, capacity, output, satisfaction, steamUsed, waterDraw: steamUsed * WATER_PER_STEAM, sites: out };
};

// Tick step 3: work out the balance, then burn the fuel for what was produced.
export const advancePower = () => (dispatch, getState) => {
    const balance = computeBalance(getState());
    for (const [id, { output }] of Object.entries(balance.sites)) {
        if (output <= 0) continue;
        const siteId = Number(id);
        const site = getState().sites.list.find(s => s.id === siteId);
        const fuelName = fuelToBurn(site.fuel);
        const megajoules = output / 1000 / TICKS_PER_SECOND;   // kW × 1 tick → MJ
        dispatch(changeFuel({ siteId, fuelName, amount: -megajoules / defOf(fuelName).fuelValue }));
    }
    dispatch(setBalance(balance));
};

// The gauge's number: load = demand ÷ capacity (user's choice: one scale; over 100% is a shortage).
// null when there is nothing to show (no demand).
export const loadFraction = (balance) =>
    balance.demand === 0 ? null : (balance.capacity === 0 ? Infinity : balance.demand / balance.capacity);

// Gauge colour (user's choice, headroom-based): green < 90% load, amber 90-100%, red over 100%.
export const AMBER_LOAD = 0.9;
export const gaugeLevel = (load) =>
    load === null ? 'idle' : load > 1 ? 'short' : load >= AMBER_LOAD ? 'near' : 'ok';
