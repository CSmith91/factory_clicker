import { createSlice } from '@reduxjs/toolkit';

// Only what changes during play. Definitions (cost, title, desc) are in src/data/research.js
const initialState = {
  furnace1: { isVisible: true, unlocked: false },
  hammer1: { isVisible: false, unlocked: false },
  smelt1: { isVisible: false, unlocked: false },
  craft1: { isVisible: false, unlocked: false },
  storage1: { isVisible: false, unlocked: false },
  storage2: { isVisible: false, unlocked: false },
  axe2: { isVisible: false, unlocked: false },
  pick2: { isVisible: false, unlocked: false },
  drill1: { isVisible: false, unlocked: false },
  coal1: { isVisible: false, unlocked: false },
  belts1: { isVisible: false, unlocked: false },
  copper1: { isVisible: false, unlocked: false },
  inserters1: { isVisible: false, unlocked: false },
  wire1: { isVisible: false, unlocked: false },
  chip1: { isVisible: false, unlocked: false },
  boiler: { isVisible: false, unlocked: false },
  drill2: { isVisible: false, unlocked: false },
  water: { isVisible: false, unlocked: false },
  pole1: { isVisible: false, unlocked: false },
  inserters2: { isVisible: false, unlocked: false },
  radar: { isVisible: false, unlocked: false },
  lanes1: { isVisible: false, unlocked: false },
  lanes2: { isVisible: false, unlocked: false },
  redScience: { isVisible: false, unlocked: false },
  labs: { isVisible: true, unlocked: false },
  storage3: { isVisible: false, unlocked: false },
  metalwork1: { isVisible: false, unlocked: false },
  bulkManualAdd1: { isVisible: false, unlocked: false },
  bulkManualAdd2: { isVisible: false, unlocked: false },
  automation1: { isVisible: false, unlocked: false },
  steel: { isVisible: false, unlocked: false },
  military1: { isVisible: false, unlocked: false },
  logistics1: { isVisible: false, unlocked: false },
  optics: { isVisible: false, unlocked: false },
  walls: { isVisible: false, unlocked: false },
  greenScience: { isVisible: false, unlocked: false },
  turrets: { isVisible: false, unlocked: false },
  electronics: { isVisible: false, unlocked: false },
  steelTools: { isVisible: false, unlocked: false },
  physicalProjectileDamage1: { isVisible: false, unlocked: false },
  weaponShootingSpeed1: { isVisible: false, unlocked: false },
  fasterInserter: { isVisible: false, unlocked: false },
  heavyArmour: { isVisible: false, unlocked: false }
};

const unlockablesSlice = createSlice({
  name: 'unlockables',
  initialState,
  reducers: {
    unlockItem: (state, action) => {
      const key = action.payload;
      if (state[key]) {
        state[key].unlocked = true;
      }
    },
    setVisibility: (state, action) => {
      const { key, isVisible } = action.payload;
      if (state[key]) {
        state[key].isVisible = isVisible;
      }
    },
  }
});

export const { unlockItem, setVisibility } = unlockablesSlice.actions;
export default unlockablesSlice.reducer;