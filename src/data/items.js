// =====================================================================
// STATIC ITEM DEFINITIONS (data-driven design, see docs/ARCHITECTURE.md)
//
// This file holds what an item IS: its cost, craft time, group, machine
// stats and so on. These values never change during play.
// What the player HAS (count, unlocked, idleCount, patch size...) lives in
// the Redux slices (src/app/features/ores and .../ingredients).
// The selectors in src/app/selectors.js merge the two back together.
//
// RULE (decision D9): Claude never adds or edits entries here. The user does.
// To add an item, copy an existing entry's format, then add its changing
// fields (count, unlocked, plus idleCount for machines) to the
// matching slice's initialState.
// =====================================================================

// Raw resources: hand-mined, drilled or pumped
export const ORE_DEFS = {
    "Wood":        { canHandMine: true,  fuelValue: 2, craftTime: 0.5 },
    "Stone":       { canHandMine: true,  canFurnace: true, canDrill: true, canBus: true, craftTime: 1 },
    "Iron Ore":    { canHandMine: true,  canFurnace: true, canDrill: true, canBus: true, craftTime: 1 },
    "Coal":        { canHandMine: true,  canDrill: true, fuelValue: 4, canBus: true, craftTime: 1 },
    "Copper Ore":  { canHandMine: true,  canFurnace: true, canDrill: true, canBus: true, craftTime: 1 },
    "Water":       { canHandMine: false, isFluid: true, craftTime: 1 },
    "Crude Oil":   { canHandMine: false, isFluid: true, craftTime: 1 },
    "Uranium Ore": { canHandMine: false, canDrill: true, canBus: true, needsAcid: true, craftTime: 2 }
};

// Fluids that are made, not mined: they flow between machines within
// a tick and are never stored in the inventory (D26).
// energyPerUnit is in kJ.
export const FLUID_DEFS = {
    "Steam": { isFluid: true, energyPerUnit: 30 },
};

// Everything that is crafted, smelted or built.
// group: inventory tab and row (l = Logistics, p = Production, i = Intermediate Products)
// Units (D26): energy, energyUse, powerOut in kW;
//   fuelValue (ORE_DEFS) in MJ; fluidIn / fluidOut in
//   units per second at full load. Machine ports:
//   fluidIn / fluidOut / powerOut (see docs/ARCHITECTURE.md).
export const INGREDIENT_DEFS = {
    "Transport Belt":         { group: 'l2', cost: { "Gear": 1, "Iron Plate": 1 },                                           multiplier: 2, isCraftable: true,  craftTime: 0.5, beltSpeed: 1.875 },
    "Fast Transport Belt":    { group: 'l2', cost: { "Gear": 5, "Transport Belt": 1 },                                                      isCraftable: true,  craftTime: 0.5, beltSpeed: 3.75 },
    "Express Transport Belt": { group: 'l2', cost: { "Fast Transport Belt": 1, "Gear": 10, "Lubricant": 20 },                               isCraftable: false, craftTime: 0.5, beltSpeed: 5.625 },
    "Burner Inserter":        { group: 'l3', cost: { "Gear": 1, "Iron Plate": 1 },                                                          isCraftable: true,  craftTime: 0.5, isMachine: true, isInserter: true, isBurner: true,                      maxCarry: 1, machineSpeed: 0.6, maxHealth: 100, inserterBand: 1 },
    "Inserter":               { group: 'l3', cost: { "Electronic Circuit": 1, "Gear": 1, "Iron Plate": 1 },                                 isCraftable: true,  craftTime: 0.5, isMachine: true, isInserter: true,                                      maxCarry: 1, machineSpeed: 0.83, energy: { "idle": 0.4, "active": 13 }, maxHealth: 150, inserterBand: 1 },
    "Long Inserter":          { group: 'l3', cost: { "Inserter": 1, "Gear": 1, "Iron Plate": 1 },                                           isCraftable: true,  craftTime: 0.5, isMachine: true, isInserter: true,                                      maxCarry: 1, machineSpeed: 1.2,  energy: { "idle": 0.4, "active": 18 }, maxHealth: 160, inserterBand: 2 },
    "Fast Inserter":          { group: 'l3', cost: { "Electronic Circuit": 2, "Inserter": 1, "Iron Plate": 2 },                             isCraftable: true,  craftTime: 0.5, isMachine: true, isInserter: true,                                      maxCarry: 1, machineSpeed: 2.31, energy: { "idle": 0.5, "active": 46 }, maxHealth: 150, inserterBand: 1 },
    "Filter Inserter":        { group: 'l3', cost: { "Electronic Circuit": 4, "Fast Inserter": 1 },                                          isCraftable: true,  craftTime: 0.5, isMachine: true, isInserter: true,                                      maxCarry: 1, machineSpeed: 2.31, energy: { "idle": 0.5, "active": 52 }, maxHealth: 150, inserterBand: 3 },
    "Stack Inserter":         { group: 'l3', cost: { "Advanced Circuit": 1, "Electronic Circuit": 15, "Fast Inserter": 1, "Gear": 15 },    isCraftable: true,  craftTime: 0.5, isMachine: true, isInserter: true,                                       maxCarry: 2, machineSpeed: 2.31, energy: { "idle": 1,   "active": 132 }, maxHealth: 160, inserterBand: 1 },
    "Stack Filter Inserter":  { group: 'l3', cost: { "Electronic Circuit": 5, "Stack Inserter": 1 },                                         isCraftable: true,  craftTime: 0.5, isMachine: true, isInserter: true,                                       maxCarry: 2, machineSpeed: 2.31, energy: { "idle": 1,   "active": 132 }, maxHealth: 160, inserterBand: 3 },
    "Small Electric Pole":    { group: 'l4', cost: { "Wood": 1, "Wire": 2 },                                                multiplier: 2, isCraftable: true,  craftTime: 0.5 },
    "Pipe":                   { group: 'l4', cost: { "Iron Plate": 1},                                                                      isCraftable: true, craftTime: 0.5 },
    "Boiler":                 { group: 'p2', cost: { "Pipe": 4, "Stone Furnace": 1},                                                        isCraftable: true, craftTime: 0.5, isMachine: true,                     isBurner: true, energyUse: 1800, fluidIn: { "Water": 60 }, fluidOut: { "Steam": 60 }, pollution: 30, maxHealth: 200 },
    "Steam Engine":           { group: 'p2', cost: { "Gear": 8, "Iron Plate": 10, "Pipe": 5},                                               isCraftable: true, craftTime: 0.5, isMachine: true, fluidIn: { "Steam": 30 }, powerOut: 900, maxHealth: 400 },
    "Burner Drill":           { group: 'p3', cost: { "Iron Plate": 3, "Gear": 3, "Stone Furnace": 1 },                                      isCraftable: true,  craftTime: 2,   isMachine: true, isDrill: true,   isBurner: true,                       machineSpeed: 0.25, pollution: 12, maxHealth: 150 },
    "Electric Drill":         { group: 'p3', cost: { "Electronic Circuit": 3, "Gear": 5, "Iron Plate": 10 },                                isCraftable: true,  craftTime: 2,   isMachine: true, isDrill: true,                                         machineSpeed: 0.5, energy: { "idle": 0, "active": 90 }, pollution: 10, maxHealth: 300 },
    "Offshore Pump":          { group: 'p3', cost: { "Gear": 2, "Pipe": 3},                                                                 isCraftable: true, craftTime: 0.5, isMachine: true, fluidOut: { "Water": 1200 }, maxHealth: 150 },
    "Stone Furnace":          { group: 'p4', cost: { "Stone": 5 },                                                                           isCraftable: true,  craftTime: 0.5, isMachine: true, isFurnace: true, isBurner: true,                      machineSpeed: 1, pollution: 2, maxHealth: 200 },
    "Steel Furnace":          { group: 'p4', cost: { "Steel": 6, "Brick": 10 },                                                              isCraftable: true,  craftTime: 3,   isMachine: true, isFurnace: true, isBurner: true,                      machineSpeed: 2, pollution: 4, maxHealth: 300 },
    "Electric Furnace":       { group: 'p4', cost: { "Advanced Circuit": 5, "Steel": 10, "Brick": 10 },                                     isCraftable: true,  craftTime: 5,   isMachine: true, isFurnace: true, isBurner: false,                      machineSpeed: 2, energy: { "idle": 6, "active": 180 }, pollution: 1, maxHealth: 350 },
    "Assembling Machine 1":   { group: 'p5', cost: { "Electronic Circuit": 3, "Gear": 5, "Iron Plate": 9 },                          isCraftable: true,  craftTime: 0.5, isMachine: true, isAssembler: true,                                    machineSpeed: 0.5, energy: { "idle": 2.5, "active": 75 }, pollution: 4, maxHealth: 300 },
    "Lab":                    { group: 'p5', cost: { "Electronic Circuit": 10, "Gear": 10, "Transport Belt": 4 },                         isCraftable: true,  craftTime: 2,   isMachine: true, isLab: true,                                          researchSpeed: 1, energy: { "idle": 0, "active": 60 }, maxHealth: 150 },
    "Brick":                  { group: 'i3', cost: { "Stone": 2 },                                                                           isCraftable: false, craftTime: 3.2, canBus: true, isRaw: true },
    "Iron Plate":             { group: 'i3', cost: { "Iron Ore": 1 },                                                                        isCraftable: false, craftTime: 3.2, canFurnace: true, canBus: true, isRaw: true },
    "Copper Plate":           { group: 'i3', cost: { "Copper Ore": 1 },                                                                      isCraftable: false, craftTime: 3.2, canBus: true, isRaw: true },
    "Steel":                  { group: 'i3', cost: { "Iron Plate": 5 },                                                                      isCraftable: false, craftTime: 16,  canBus: true },
    "Plastic":                { group: 'i3', cost: { "Coal": 1, "Petroleum": 20 },                                           multiplier: 2, isCraftable: false, craftTime: 1 },
    "Wire":                   { group: 'i5', cost: { "Copper Plate": 1 },                                                    multiplier: 2, isCraftable: true,  craftTime: 0.5 },
    "Gear":                   { group: 'i5', cost: { "Iron Plate": 2 },                                                                      isCraftable: true,  craftTime: 0.5 },
    "Iron Stick":             { group: 'i5', cost: { "Iron Plate": 1 },                                                    multiplier: 2, isCraftable: true,  craftTime: 0.5 },
    "Electronic Circuit":     { group: 'i5', cost: { "Wire": 3, "Iron Plate": 1 },                                                           isCraftable: true,  craftTime: 0.5 },
    "Advanced Circuit":       { group: 'i5', cost: { "Wire": 4, "Electronic Circuit": 2, "Plastic": 2 },                                    isCraftable: true,  craftTime: 6 },
    // Science packs (Phase 9): labs take anything with isSciencePack
    "Red Science":            { group: 'i6', cost: { "Copper Plate": 1, "Gear": 1 },                                                        isCraftable: true,  craftTime: 5, isSciencePack: true },
    // Military
    "Radar":                  { group: 'm1', cost: { "Electronic Circuit": 5, "Gear": 5, "Iron Plate": 10 },                               isCraftable: true,  craftTime: 0.5 },
    "Firearm Magazine":       { group: 'm2', cost: { "Iron Plate": 4 },                                                                      isCraftable: true,  craftTime: 1, slot: 'ammo', magazineSize: 10, damage: 5, damageType: 'physical', ammoCategory: 'bullet' },
    "Shotgun Shells":         { group: 'm2', cost: { "Copper Plate": 2, "Iron Plate": 2 },                                                 isCraftable: true,  craftTime: 3, slot: 'ammo', magazineSize: 10, damage: 5, pellets: 12, damageType: 'physical', ammoCategory: 'shotgunShell' },
    "Pistol":                 { group: 'm1', cost: { "Copper Plate": 5, "Iron Plate": 5 },                                                  isCraftable: true,  craftTime: 5, isEquipment: true, slot: 'weapon', max: 1, fireRate: 4, ammoCategory: 'bullet', treesPerShot: 2 },
    "Submachine Gun":         { group: 'm1', cost: { "Gear": 10, "Copper Plate": 5, "Iron Plate": 10 },                                  isCraftable: true,  craftTime: 10, isEquipment: true, slot: 'weapon', max: 1, fireRate: 10, ammoCategory: 'bullet', treesPerShot: 2 },
    "Shotgun":                { group: 'm1', cost: { "Copper Plate": 10, "Gear": 5, "Iron Plate": 15, "Wood": 5 },                         isCraftable: true,  craftTime: 10, isEquipment: true, slot: 'weapon', max: 1, fireRate: 1, ammoCategory: 'shotgunShell', treesPerShot: 12 },
    "Light Armour":           { group: 'm4', cost: { "Iron Plate": 40 },                                                                     isCraftable: true,  craftTime: 3, isEquipment: true, slot: 'armour', max: 1,
                              resistances: { physical: { flat: 3, percent: 20 }, acid: { flat: 0, percent: 20 }, explosion: { flat: 2, percent: 20 }, fire: { flat: 0, percent: 10 } } },
    "Heavy Armour":           { group: 'm4', cost: { "Copper Plate": 100, "Steel": 50 },                                                   isCraftable: true,  craftTime: 8, isEquipment: true, slot: 'armour', max: 1,
                              resistances: { physical: { flat: 6, percent: 30 }, acid: { flat: 0, percent: 40 }, explosion: { flat: 20, percent: 30 }, fire: { flat: 0, percent: 30 } } },
    "Gun Turret":             { group: 'm9', cost: { "Gear": 10, "Copper Plate": 10, "Iron Plate": 20 },                                   isCraftable: true,  craftTime: 8, isDefence: true, maxHealth: 400, range: 18, fireRate: 10, ammoCategory: 'bullet' },   // D53: range in tiles, rounds per second (Factorio)
    "Stone Wall":             { group: 'm8', cost: { "Brick": 5 },                                                                           isCraftable: true,  craftTime: 0.5, isDefence: true, maxHealth: 350,   // D53
                              resistances: { acid: { flat: 0, percent: 80 }, explosion: { flat: 10, percent: 30 }, fire: { flat: 0, percent: 100 }, impact: { flat: 45, percent: 60 }, laser: { flat: 0, percent: 70 }, physical: { flat: 3, percent: 20 } } },
    "Repair Pack":            { group: 'p1', cost: { "Electronic Circuit": 2, "Gear": 2 },                                                   isCraftable: true,  craftTime: 0.5, repairHealth: 600, repairPerClick: 50 },
    // Lanes
    "Belt Lane":         { group: 'l2', cost: { "Transport Belt": 50 },         isCraftable: true, craftTime: 10, isBelt: true, max: 4, beltOf: "Transport Belt" },
    "Fast Belt Lane":    { group: 'l2', cost: { "Fast Transport Belt": 50 },    isCraftable: true, craftTime: 20, isBelt: true, max: 4, beltOf: "Fast Transport Belt" },
    "Express Belt Lane": { group: 'l2', cost: { "Express Transport Belt": 50 }, isCraftable: true, craftTime: 30, isBelt: true, max: 4, beltOf: "Express Transport Belt" },
    "Pipe Lane":         { group: 'l4', cost: { "Pipe": 100 },                  isCraftable: true, craftTime: 10, isPipeLane: true, max: 4 },
    "Pole Lane":         { group: 'l4', cost: { "Small Electric Pole": 50 },  isCraftable: true, craftTime: 10, isPoleLane: true, max: 4 },
};
