// Data integrity for src/data/research.js (stage 9.4).
// A wrong name in a data file fails silently (a research that never appears, F24)
// or loudly (a crash when it is researched, F15/F23). These checks catch both
// before the game runs. Each test collects every problem it finds, so a failure
// lists all the bad entries at once.
import { RESEARCH_DEFS } from '../../../data/research';
import { ORE_DEFS, INGREDIENT_DEFS } from '../../../data/items';
import { TOOL_DEFS } from '../../../data/tools';
import { rootReducer } from '../../store';

const initial = rootReducer(undefined, { type: '@@test/init' });
const slice = initial.unlockables;
const ITEMS = { ...ORE_DEFS, ...INGREDIENT_DEFS };
const entries = Object.entries(RESEARCH_DEFS);
const packEntries = entries.filter(([, def]) => def.units);

test('every research has a slice entry, and every slice entry a definition', () => {
  const problems = [
    ...entries.filter(([key]) => !slice[key]).map(([key]) => `${key}: no line in researchSlice.js`),
    ...Object.keys(slice).filter(key => !RESEARCH_DEFS[key]).map(key => `${key}: in researchSlice.js but not research.js`),
  ];
  expect(problems).toEqual([]);
});

test('every effect names something that exists (no unlock crash, F15/F23)', () => {
  const problems = [];
  for (const [key, def] of entries) {
    for (const effect of [...(def.effects || []), ...(def.onReveal || [])]) {
      if (effect.unlock && !ITEMS[effect.unlock]) problems.push(`${key}: unlocks '${effect.unlock}', not an item`);
      // unlock sets state[item].unlocked, so the item also needs its slice line (the F15 crash)
      if (effect.unlock && ITEMS[effect.unlock] && !initial.ingredients[effect.unlock] && !initial.ores[effect.unlock]) {
        problems.push(`${key}: unlocks '${effect.unlock}', which has no line in ingredientsSlice.js or oresSlice.js`);
      }
      if (effect.unlockTool && !TOOL_DEFS[effect.unlockTool]) problems.push(`${key}: unlockTool '${effect.unlockTool}', not a tool`);
      if (effect.reveal && !RESEARCH_DEFS[effect.reveal]) problems.push(`${key}: reveals '${effect.reveal}', not a research`);
    }
  }
  expect(problems).toEqual([]);
});

test('every cost names a real item; instant researches have a cost', () => {
  const problems = [];
  for (const [key, def] of entries) {
    if (!def.units && typeof def.cost !== 'object') problems.push(`${key}: no cost (and not a lab research)`);
    for (const item of Object.keys({ ...def.cost, ...def.unitCost })) {
      if (!ITEMS[item]) problems.push(`${key}: costs '${item}', not an item`);
    }
  }
  expect(problems).toEqual([]);
});

test('conditions name real ores, items and researches (F24: "Copper" instead of "Copper Ore")', () => {
  const problems = [];
  for (const [key, def] of entries) {
    for (const condition of def.visibleWhen || []) {
      for (const [type, args] of Object.entries(condition)) {
        if (['harvestedAtLeast', 'patchSizeAtMost'].includes(type) && !ORE_DEFS[args[0]]) problems.push(`${key}: ${type} '${args[0]}', not an ore`);
        if (['countAtLeast', 'placedAtLeast'].includes(type) && !ITEMS[args[0]]) problems.push(`${key}: ${type} '${args[0]}', not an item`);
        if (type === 'researched' && !RESEARCH_DEFS[args]) problems.push(`${key}: researched '${args}', not a research`);
      }
    }
  }
  expect(problems).toEqual([]);
});

test('lab researches follow the template (D32): units, science-pack unitCost, unitTime, requires; no cost or visibleWhen', () => {
  expect(packEntries.length).toBeGreaterThan(0);
  const problems = [];
  for (const [key, def] of packEntries) {
    if (!Number.isInteger(def.units) || def.units < 1) problems.push(`${key}: units must be a whole number above 0`);
    if (!(def.unitTime > 0)) problems.push(`${key}: unitTime must be above 0`);
    if (!def.unitCost || Object.keys(def.unitCost).length === 0) problems.push(`${key}: no unitCost`);
    for (const pack of Object.keys(def.unitCost || {})) {
      if (!INGREDIENT_DEFS[pack]?.isSciencePack) problems.push(`${key}: unitCost '${pack}' is not a science pack`);
    }
    if (!Array.isArray(def.requires)) problems.push(`${key}: requires must be a list ([] for none)`);
    if (def.cost || def.visibleWhen) problems.push(`${key}: lab researches have no cost or visibleWhen`);
  }
  expect(problems).toEqual([]);
});

test('requires only names lab researches, and the tree has no loops', () => {
  const problems = [];
  for (const [key, def] of packEntries) {
    for (const r of def.requires || []) {
      if (!RESEARCH_DEFS[r]?.units) problems.push(`${key}: requires '${r}', not a lab research`);
    }
  }
  const done = new Set();
  const walk = (key, path) => {
    if (path.includes(key)) {
      problems.push(`loop: ${[...path, key].join(' -> ')}`);
      return;
    }
    if (done.has(key) || !RESEARCH_DEFS[key]?.units) return;
    for (const r of RESEARCH_DEFS[key].requires || []) walk(r, [...path, key]);
    done.add(key);
  };
  for (const [key] of packEntries) walk(key, []);
  expect(problems).toEqual([]);
});
