import { configureStore, combineReducers } from '@reduxjs/toolkit';
import gameReducer from './features/game/gameSlice';
import debugSlice from './features/debug/debugSlice'
import oresReducer from './features/ores/oresSlice';
import ingredientsReducer from './features/ingredients/ingredientsSlice'
import toolsReducer from './features/tools/toolsSlice';
import patchesReducer from './features/patches/patchesSlice'
import storageReducer from './features/storage/storageSlice';
import notificationsReducer from './features/notifications/notificationsSlice';
import unlockablesReducer from './features/research/researchSlice'
import craftQueueReducer from './features/queue/craftQueueSlice'
import modifiersReducer from './features/modifiers/modifiersSlice'
import sitesReducer from './features/sites/sitesSlice'
import drillsReducer from './features/drills/drillsSlice'
import insertersReducer from './features/inserters/insertersSlice'
import pumpsReducer from './features/pumps/pumpsSlice'
import attachmentsReducer from './features/attachments/attachmentsSlice'
import reservesReducer from './features/reserves/reservesSlice'
import powerReducer from './features/power/powerSlice'
import beltsReducer from './features/belts/beltsSlice'
import labResearchReducer from './features/labs/labResearchSlice'
import guideReducer from './features/guide/guideSlice'
import pollutionReducer from './features/pollution/pollutionSlice'
import playerReducer from './features/player/playerSlice'
import healthReducer from './features/health/healthSlice'
import swarmsReducer from './features/swarms/swarmsSlice'
import ghostsReducer from './features/ghosts/ghostsSlice'
import raidReducer from './features/raid/raidSlice'
import defencesReducer from './features/defences/defencesSlice'
import { loadSave } from './persistence';

export const rootReducer = combineReducers({
    game: gameReducer,
    debug: debugSlice,
    ores: oresReducer,
    ingredients: ingredientsReducer,
    tools: toolsReducer,
    patches: patchesReducer,
    storage: storageReducer,
    notifications: notificationsReducer,
    unlockables: unlockablesReducer,
    craftQueue: craftQueueReducer,
    modifiers: modifiersReducer,
    sites: sitesReducer,
    drills: drillsReducer,
    inserters: insertersReducer,
    pumps: pumpsReducer,
    attachments: attachmentsReducer,
    reserves: reservesReducer,
    power: powerReducer,  // not saved: recomputed every tick
    belts: beltsReducer,   // not saved: part-carried items (stage 8.8)
    labResearch: labResearchReducer,   // saved: the active pack research and units done (stage 9.3)
    guide: guideReducer,   // saved: whether the beginner's guide was hidden (D39)
    pollution: pollutionReducer,   // saved: the pollution pool and total made (stage 11.1)
    player: playerReducer,         // saved: health, armour, weapon and ammo slots (stage 11.5+, D47)
    health: healthReducer,         // saved: the health of damaged machines (stage 11.6a, D48)
    swarms: swarmsReducer,         // saved: the biter swarms attacking the base (stage 11.6b, D48)
    ghosts: ghostsReducer,         // saved: what swarms destroyed, not yet placed back (stage 11.6c, D48)
    raid: raidReducer,             // saved: the raid under way, if any (stage 11.9b, D51)
    defences: defencesReducer,     // saved: Stone Walls, Gun Turrets and turret ammo per site/patch (D53)
});

// Factory so tests can create a fresh, isolated store (optionally from a given state)
export const makeStore = (preloadedState) => configureStore({ reducer: rootReducer, preloadedState });

// The game's store: starts from the browser save if there is one, otherwise a new game
const initialState = rootReducer(undefined, { type: '@@factory-clicker/init' });
export const store = makeStore(loadSave(initialState));
