// Research, unlocks, repairs and cheats (Phase 5).
import { makeStore, rootReducer } from '../../store';
import { RESEARCH_DEFS } from '../../../data/research';
import { applyResearch, applyEffect, checkResearchVisibility, repairTool, cheatAdd } from './researchThunks';
import { simulateTick, simulateTicks } from '../../engine/simulateTick';
import { selectMineTime } from '../../selectors';
import { clearTrees } from '../sites/sitesThunks';
import { queueCraft } from '../crafting/craftingThunks';
import { setVisibility } from './researchSlice';
import { incrementOreCount, incrementHarvested, decrementPatchSize } from '../ores/oresSlice';
import { incrementIngredientCount } from '../ingredients/ingredientsSlice';
import { decrementDurability, unlockTool } from '../tools/toolsSlice';
import { serialize, mergeSaved } from '../../persistence';

// ---------------------------------------------------------------------
// Golden table: the old game's numbers, typed straight from the old code.
// If research.js ever drifts from the live game, this fails. (D17: exact transcription.)
// ---------------------------------------------------------------------
const OLD_VISIBILITY = {             // pre-redux/snippets.js
  axe2:       { harvestedAtLeast: ['Wood', 20] },
  storage1:   { harvestedAtLeast: ['Wood', 30] },
  copper1:    { harvestedAtLeast: ['Wood', 45] },
  pick2:      { patchSizeAtMost: ['Stone', 119988] },
  inserters1: { patchSizeAtMost: ['Stone', 119895] },
  drill1:     { patchSizeAtMost: ['Iron Ore', 349998] },
  belts1:     { patchSizeAtMost: ['Iron Ore', 349979] },
  coal1:      { patchSizeAtMost: ['Iron Ore', 349955] },
  storage2:   { patchSizeAtMost: ['Iron Ore', 349935] },
  boiler:     { patchSizeAtMost: ['Coal', 344940] },
  drill2:     { patchSizeAtMost: ['Coal', 344850] },
  wire1:      { patchSizeAtMost: ['Copper Ore', 339980] },
  chip1:      { patchSizeAtMost: ['Copper Ore', 339965] },
  smelt1:     { countAtLeast: ['Stone Furnace', 1] },      // OldApp craftPayout: the first Stone Furnace
  // Deliberate departures, accepted by the user (stage 8.7, Q8.5 and Q8.13):
  inserters2: { placedAtLeast: ['Burner Inserter', 1, 'site'] },
  pole1:      { powerCapacityAtLeast: 1 },
  radar:      { allSitesActive: true },            // stage 8.9 (Q8.16)
  lanes1:     { laneCapReached: true },
  lanes2:     [{ researched: 'lanes1' }, { laneCapReached: true }],   // two conditions: listed as-is
  // Phase 9 (user's research.js, D25 proposal 2): the same point as Green Chips
  redScience: { patchSizeAtMost: ['Copper Ore', 339965] },
  // Stage 9.4 (user's design, D25): Steel Chests once an ore in the inventory is at its cap
  storage3:   [{ researched: 'storage2' }, { oreAtStorageCap: true }],   // 2026-12-30 (D25): Iron Chests done too
  metalwork1: { siteCleared: 3 },          // stage 11.5 (D46)
  bulkManualAdd1: { countAtLeast: ['Firearm Magazine', 1] },   // stage 11.5+ (D47)
  bulkManualAdd2: { researched: 'automation1' },                // D53
};
const OLD_EFFECTS = {                // OldApp.js onUnlock switch
  furnace1:   [{ unlock: 'Stone Furnace' }, { reveal: 'hammer1' }],
  hammer1:    [{ unlockTool: 'Hammer' }],
  smelt1:     [{ unlock: 'Iron Plate' }, { reveal: 'craft1' }],
  craft1:     [{ unlock: 'Gear' }],
  storage1:   [{ addStorage: { Ores: 20, Ingredients: 50 } }],
  storage2:   [{ addStorage: { Ores: 450, Ingredients: 900 } }],
  drill1:     [{ unlock: 'Burner Drill' }],
  pick2:      [{ mineTime: { Stone: 0.5, 'Iron Ore': 0.5, Coal: 0.5, 'Copper Ore': 0.5 } }],   // 1 s → 0.5 s
  axe2:       [{ mineTime: { Wood: 0.5 } }],                                                   // 0.5 s → 0.25 s
  coal1:      [{ unlock: 'Coal' }],
  belts1:     [{ unlock: 'Transport Belt' }, { unlock: 'Belt Lane' }],   // OldApp onUnlock: also the Belt Lane network
  copper1:    [{ unlock: 'Copper Ore' }, { unlock: 'Copper Plate' }],
  inserters1: [{ unlock: 'Burner Inserter' }],
  wire1:      [{ unlock: 'Wire' }],
  chip1:      [{ unlock: 'Electronic Circuit' }],
  // Deliberate departures from the old game, accepted by the user (D25 proposal 7, Q8.9):
  boiler:     [{ unlock: 'Pipe' }, { unlock: 'Boiler' }, { unlock: 'Steam Engine' }, { reveal: 'water' }],
  water:      [{ unlock: 'Water' }, { unlock: 'Offshore Pump' }, { unlock: 'Pipe Lane' }],   // + Pipe Lane (8.5)
  // Stage 8.7 (D25 proposals 4-6, Q8.5):
  drill2:     [{ unlock: 'Electric Drill' }],
  inserters2: [{ unlock: 'Inserter' }],
  pole1:      [{ unlock: 'Small Electric Pole' }, { unlock: 'Pole Lane' }, { reveal: 'drill2' }, { reveal: 'inserters2' }],
  radar:      [{ unlock: 'Radar' }],
  lanes1:     [{ laneCap: 2 }],
  lanes2:     [{ laneCap: 2 }],
  // Phase 9 (D32): redPack became 'labs', paid instantly with 1 Red Science
  redScience: [{ unlock: 'Red Science' }],
  labs:       [{ unlock: 'Lab' }],
  storage3:   [{ addStorage: { Ores: 4500, Ingredients: 9000 } }],   // 500 -> 5,000, 1,000 -> 10,000
  metalwork1: [{ unlock: 'Firearm Magazine' }, { unlock: 'Iron Stick' }, { unlock: 'Light Armour' }, { unlock: 'Pistol' }, { unlock: 'Repair Pack' }],   // 11.5 (D46)
  bulkManualAdd1: [{ bulkAdd: 5 }],   // 11.5+ (D47)
  bulkManualAdd2: [{ bulkAdd: 10 }],  // D53
};

test('research.js matches the old game exactly (visibility and effects)', () => {
  for (const [key, def] of Object.entries(RESEARCH_DEFS)) {
    if (def.units) continue;   // lab (pack) researches are the user's new tree, checked in researchData.test.js
    const old = OLD_VISIBILITY[key];
    expect([key, def.visibleWhen || []]).toEqual([key, Array.isArray(old) ? old : old ? [old] : []]);
    expect([key, def.effects]).toEqual([key, OLD_EFFECTS[key]]);
  }
  expect(RESEARCH_DEFS.smelt1.onReveal).toEqual([{ unlock: 'Brick' }]);   // the first furnace also unlocks Brick
});

// ---------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------
const give = (store, items) => {
  for (const [name, amount] of Object.entries(items)) {
    store.dispatch(store.getState().ores[name]
      ? incrementOreCount({ itemName: name, amount })
      : incrementIngredientCount({ itemName: name, amount }));
  }
};
const show = (store, key) => store.dispatch(setVisibility({ key, isVisible: true }));
const lastAlert = (store) => store.getState().notifications.messages.at(-1)?.text;
const research = (store, key) => store.getState().unlockables[key];

// ---------------------------------------------------------------------
// Researching
// ---------------------------------------------------------------------
test('Stone Furnace research: costs 5 Wood, unlocks the furnace and reveals Hammer', () => {
  const store = makeStore();
  give(store, { Wood: 7 });
  expect(store.dispatch(applyResearch('furnace1'))).toBe(true);
  expect(store.getState().ores['Wood'].count).toBe(2);
  expect(research(store, 'furnace1').unlocked).toBe(true);
  expect(store.getState().ingredients['Stone Furnace'].unlocked).toBe(true);
  expect(research(store, 'hammer1').isVisible).toBe(true);
});

test('not enough resources: alert, nothing taken, not unlocked', () => {
  const store = makeStore();
  give(store, { Wood: 4 });
  expect(store.dispatch(applyResearch('furnace1'))).toBe(false);
  expect(lastAlert(store)).toBe('Not enough resources to unlock this item.');
  expect(store.getState().ores['Wood'].count).toBe(4);
  expect(research(store, 'furnace1').unlocked).toBe(false);
});

test('hidden or already-done research cannot be researched', () => {
  const store = makeStore();
  give(store, { Stone: 10, Wood: 10 });
  expect(store.dispatch(applyResearch('hammer1'))).toBe(false);   // not visible yet
  store.dispatch(applyResearch('furnace1'));
  expect(store.dispatch(applyResearch('furnace1'))).toBe(false);  // already done
  expect(store.getState().ores['Wood'].count).toBe(5);
});

test('Boilers research (F15): no crash; unlocks Pipe, Boiler, Steam Engine and reveals Pump water', () => {
  const store = makeStore();
  give(store, { 'Iron Plate': 30 });
  show(store, 'boiler');
  expect(store.dispatch(applyResearch('boiler'))).toBe(true);
  const ing = store.getState().ingredients;
  expect([ing['Pipe'].unlocked, ing['Boiler'].unlocked, ing['Steam Engine'].unlocked]).toEqual([true, true, true]);
  expect(ing['Offshore Pump'].unlocked).toBe(false);
  expect(research(store, 'water').isVisible).toBe(true);
});

test('Pump water research unlocks Water and the Offshore Pump', () => {
  const store = makeStore();
  give(store, { Stone: 40 });
  show(store, 'water');
  expect(store.dispatch(applyResearch('water'))).toBe(true);
  expect(store.getState().ores['Water'].unlocked).toBe(true);
  expect(store.getState().ingredients['Offshore Pump'].unlocked).toBe(true);
});

test('Hammer research unlocks the Hammer tool', () => {
  const store = makeStore();
  give(store, { Stone: 3 });
  show(store, 'hammer1');
  store.dispatch(applyResearch('hammer1'));
  expect(store.getState().tools.Hammer.unlocked).toBe(true);
});

test('Wooden Crates raise storage: Ores +20, Ingredients +50', () => {
  const store = makeStore();
  give(store, { Wood: 16 });
  show(store, 'storage1');
  store.dispatch(applyResearch('storage1'));
  expect(store.getState().storage).toMatchObject({ Ores: 50, Ingredients: 100, Machines: 20 });
});

test('Long-Handled Axe: Wood takes 0.25 s (5 ticks), stored as a modifier, not a data edit (N5.1)', () => {
  const store = makeStore();
  give(store, { Wood: 5, 'Iron Plate': 4 });
  show(store, 'axe2');
  store.dispatch(applyResearch('axe2'));
  expect(selectMineTime(store.getState(), 'Wood')).toBe(0.25);
  expect(store.getState().modifiers.mineTime).toEqual({ Wood: 0.5 });
  store.dispatch(clearTrees(2));                                       // tree-clearing uses the Get Wood time (D6)
  expect(store.getState().sites.clearing.ticksNeeded).toBe(5);
});

test('Better Pickaxe: Stone, Iron Ore, Coal and Copper Ore mine in 0.5 s', () => {
  const store = makeStore();
  give(store, { Stone: 5, 'Iron Plate': 2 });
  show(store, 'pick2');
  store.dispatch(applyResearch('pick2'));
  for (const ore of ['Stone', 'Iron Ore', 'Coal', 'Copper Ore']) {
    expect(selectMineTime(store.getState(), ore)).toBe(0.5);
  }
  expect(selectMineTime(store.getState(), 'Wood')).toBe(0.5);   // unchanged
});

// ---------------------------------------------------------------------
// Becoming visible (tick step 7)
// ---------------------------------------------------------------------
test('harvesting 20 Wood reveals Long-Handled Axe on the next tick', () => {
  const store = makeStore();
  store.dispatch(incrementHarvested({ itemName: 'Wood', amount: 19 }));
  store.dispatch(simulateTick());
  expect(research(store, 'axe2').isVisible).toBe(false);
  store.dispatch(incrementHarvested({ itemName: 'Wood', amount: 1 }));
  store.dispatch(simulateTick());
  expect(research(store, 'axe2').isVisible).toBe(true);
});

test('mining 12 Stone from the patch reveals Better Pickaxe', () => {
  const store = makeStore();
  store.dispatch(decrementPatchSize({ itemName: 'Stone', amount: 11 }));
  store.dispatch(checkResearchVisibility());
  expect(research(store, 'pick2').isVisible).toBe(false);
  store.dispatch(decrementPatchSize({ itemName: 'Stone', amount: 1 }));
  store.dispatch(checkResearchVisibility());
  expect(research(store, 'pick2').isVisible).toBe(true);
});

test('crafting the first Stone Furnace reveals Furnace Stack and unlocks Brick', () => {
  const store = makeStore();
  give(store, { Stone: 5 });
  store.dispatch(queueCraft('Stone Furnace'));
  store.dispatch(simulateTicks(9));
  expect(research(store, 'smelt1').isVisible).toBe(false);
  store.dispatch(simulateTicks(1));                 // the furnace arrives this tick, the check runs after it
  expect(research(store, 'smelt1').isVisible).toBe(true);
  expect(store.getState().ingredients['Brick'].unlocked).toBe(true);
});

test('Advanced Research (labs) is visible from the start and needs Red Science (D32)', () => {
  const store = makeStore();
  expect(research(store, 'labs').isVisible).toBe(true);
  expect(store.dispatch(applyResearch('labs'))).toBe(false);
});

test('the Phase 9 chain: Red Science research, then labs paid instantly with 1 Red Science (D32)', () => {
  const store = makeStore();
  expect(research(store, 'redScience').isVisible).toBe(false);
  store.dispatch(decrementPatchSize({ itemName: 'Copper Ore', amount: 35 }));   // 339965 left, as Green Chips
  store.dispatch(checkResearchVisibility());
  expect(research(store, 'redScience').isVisible).toBe(true);

  give(store, { 'Copper Plate': 20, Brick: 20 });
  expect(store.dispatch(applyResearch('redScience'))).toBe(true);
  expect(store.getState().ingredients['Red Science'].unlocked).toBe(true);

  give(store, { 'Red Science': 1 });
  expect(store.dispatch(applyResearch('labs'))).toBe(true);
  expect(store.getState().ingredients['Lab'].unlocked).toBe(true);
  expect(store.getState().ingredients['Red Science'].count).toBe(0);   // paid instantly, the bootstrap exception
});

// ---------------------------------------------------------------------
// Repairs, cheats, saves
// ---------------------------------------------------------------------
test('repair a tool back to 100 for its cost', () => {
  const store = makeStore();
  store.dispatch(decrementDurability({ toolName: 'Axe', amount: 10 }));
  expect(store.dispatch(repairTool('Axe'))).toBe(false);
  expect(lastAlert(store)).toBe('Not enough resources to repair Axe');

  give(store, { Stone: 3 });
  expect(store.dispatch(repairTool('Axe'))).toBe(true);
  expect(store.getState().tools.Axe.durability).toBe(100);
  expect(store.getState().ores['Stone'].count).toBe(1);
});

test('cheat adds 50; machines arrive idle', () => {
  const store = makeStore();
  store.dispatch(cheatAdd('Stone'));
  store.dispatch(cheatAdd('Stone Furnace'));
  expect(store.getState().ores['Stone'].count).toBe(50);
  expect(store.getState().ingredients['Stone Furnace']).toMatchObject({ count: 50, idleCount: 50 });
});

test('research upgrades survive save and load', () => {
  const store = makeStore();
  give(store, { Wood: 5, 'Iron Plate': 4 });
  show(store, 'axe2');
  store.dispatch(applyResearch('axe2'));
  const saved = JSON.parse(JSON.stringify(serialize(store.getState())));
  const loaded = makeStore(mergeSaved(rootReducer(undefined, { type: '@@test/init' }), saved));
  expect(selectMineTime(loaded.getState(), 'Wood')).toBe(0.25);
  expect(loaded.getState().unlockables.axe2.unlocked).toBe(true);
});

// ---------------------------------------------------------------------
// Stage 9.4: Steel Chests (user's design) and the first real lab-research effects
// ---------------------------------------------------------------------
test('Steel Chests: hidden while Iron Chests is not researched, even with an ore at its cap', () => {
  const store = makeStore();
  give(store, { Stone: store.getState().storage.Ores });   // an ore at the starting cap
  store.dispatch(checkResearchVisibility());
  expect(research(store, 'storage3').isVisible).toBe(false);
});

test('Steel Chests: an old save showing it without Iron Chests hides it again', () => {
  const store = makeStore();
  store.dispatch(setVisibility({ key: 'storage3', isVisible: true }));   // revealed before the rule
  store.dispatch(checkResearchVisibility());
  expect(research(store, 'storage3').isVisible).toBe(false);
});

test('Steel Chests: appears once an ore is at its cap (no Steel Processing needed), costs 128 Steel, caps 5,000 / 10,000', () => {
  const store = makeStore();
  // Reach the Iron Chests caps the way a player would have: Wooden Crates then Iron Chests
  for (const key of ['storage1', 'storage2']) {
    store.dispatch(setVisibility({ key, isVisible: true }));
    give(store, RESEARCH_DEFS[key].cost);
    expect(store.dispatch(applyResearch(key))).toBe(true);
  }
  expect(store.getState().storage).toMatchObject({ Ores: 500, Ingredients: 1000 });

  give(store, { Stone: 499 });
  store.dispatch(checkResearchVisibility());
  expect(research(store, 'storage3').isVisible).toBe(false);   // one short of the cap
  give(store, { Stone: 1 });                                    // an ore at its cap
  store.dispatch(checkResearchVisibility());
  expect(research(store, 'storage3').isVisible).toBe(true);

  give(store, { Steel: 128 });
  expect(store.dispatch(applyResearch('storage3'))).toBe(true);
  expect(store.getState().storage).toMatchObject({ Ores: 5000, Ingredients: 10000 });
  expect(store.getState().ingredients.Steel.count).toBe(0);
});

test('Steel Processing unlocks Steel; Automation unlocks Assembling Machine 1 (Phase 10, D36) and Long Inserter; Steel Tools makes the Hammer last 5x (D25, 9.4)', () => {
  expect(RESEARCH_DEFS.steel.effects).toEqual([{ unlock: 'Steel' }]);
  expect(RESEARCH_DEFS.automation1.effects).toEqual([{ unlock: 'Assembling Machine 1' }, { unlock: 'Long Inserter' }]);
  expect(RESEARCH_DEFS.steelTools.effects).toEqual([{ toolWear: { Hammer: 0.2 } }]);
  expect(RESEARCH_DEFS.steelTools.requires).toEqual(['steel']);
  expect(RESEARCH_DEFS.electronics.requires).toEqual(['automation1']);
});

test('Steel Tools: a Gear craft wears the Hammer 0.3 instead of 1.5', () => {
  const wearAfterGear = (withSteelTools) => {
    const store = makeStore();
    store.dispatch(unlockTool({ toolName: 'Hammer' }));
    if (withSteelTools) applyEffect(store.dispatch, RESEARCH_DEFS.steelTools.effects[0]);
    give(store, { 'Iron Plate': 2 });
    store.dispatch(queueCraft('Gear'));
    return 100 - store.getState().tools.Hammer.durability;
  };
  expect(wearAfterGear(false)).toBeCloseTo(1.5);
  expect(wearAfterGear(true)).toBeCloseTo(0.3);
});
