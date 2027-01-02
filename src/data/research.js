// =====================================================================
// STATIC RESEARCH DEFINITIONS (data-driven design, see docs/ARCHITECTURE.md)
//
// What each research IS: its cost, title and description, plus (Phase 5):
//   effects:     what happens when it is researched (replaces OldApp's onUnlock switch)
//   visibleWhen: when it appears in the Research panel (replaces pre-redux/snippets.js).
//                Every condition listed must hold. No visibleWhen = only an effect can reveal it.
//   onReveal:    effects applied the moment it appears (the old first-furnace trigger)
// What the player has done with it (isVisible, unlocked) lives in
// src/app/features/research/researchSlice.js.
//
// Effect types:   { unlock: 'Gear' }                       an ore or ingredient becomes available
//                 { reveal: 'hammer1' }                    another research appears
//                 { unlockTool: 'Hammer' }
//                 { addStorage: { Ores: 20 } }             raise storage caps
//                 { mineTime: { Wood: 0.5 } }              multiply hand-mining time (a modifier in state, note N5.1)
//                 { bulkAdd: 5 }                           a bulk amount for the [-N]/[+N] buttons (D47)
// Condition types: { harvestedAtLeast: ['Wood', 20] }      ores[...].harvested >= n
//                  { patchSizeAtMost: ['Stone', 119988] }  the patch has shrunk to n or less (here: 12 mined)
//                  { countAtLeast: ['Stone Furnace', 1] }  you own at least n
//                  { siteCleared: 3 }                      site 3's trees are cleared (Phase 11)
//
// Lab (pack) researches, Phase 9 (D32). Researched by labs, one unit at a
// time per lab; one active research, chosen on the Research screen.
//   automation: { title: 'Automation', desc: 'Assemblers...',
//       units: 10,                         // how many units
//       unitCost: { "Red Science": 1 },    // packs per unit
//       unitTime: 10,                      // seconds per unit (lab speed 1)
//       requires: [],                      // ids researched first;
//                                          // [] = appears once 'labs' is done
//       effects: [] },                     // same effect types as above
// No 'cost' and no visibleWhen: 'requires' decides when it appears.
// Also add  automation: { isVisible: false, unlocked: false }  to
// src/app/features/research/researchSlice.js.
//
// RULE (decision D9): Claude never adds or edits entries here. The user does.
// Exception (D17): effects/visibleWhen/onReveal were transcribed by Claude from the old code,
// values unchanged; research.test.js checks them against the old code's numbers.
// =====================================================================

export const RESEARCH_DEFS = {
    furnace1: { cost: { Wood: 5 }, title: 'Stone Furnace', desc: 'You can do something with all that stone and iron, you just need the space...',
               effects: [{ unlock: 'Stone Furnace' }, { reveal: 'hammer1' }] },
    hammer1: { cost: { Stone: 3 }, title: 'Hammer', desc: 'If we have a hammer, we can craft a stone furnace!',
               effects: [{ unlockTool: 'Hammer' }] },
    smelt1: { cost: { Brick: 3 }, title: 'Furnace Stack', desc: 'We can add our furnace to Site #1. Adding enough stone into the furnace (TWO per brick) and fuel, we can make brick.',
               effects: [{ unlock: 'Iron Plate' }, { reveal: 'craft1' }],
               visibleWhen: [{ countAtLeast: ['Stone Furnace', 1] }], onReveal: [{ unlock: 'Brick' }] },
    craft1: { cost: { "Iron Plate": 2 }, title: 'Gears', desc: 'The "tutorial" is ending. Make a couple of iron plates and you\'ll see things starting to open up.',
               effects: [{ unlock: 'Gear' }] },
    storage1: { cost: { Wood: 16 }, title: 'Wooden Crates', desc: 'Store more ores and ingredients both at source and in your inventory.',
               effects: [{ addStorage: { Ores: 20, Ingredients: 50 } }],
               visibleWhen: [{ harvestedAtLeast: ['Wood', 30] }] },
    storage2: { cost: { "Iron Plate": 64 }, title: 'Iron Chests', desc: 'Store much more ores and ingredients both at source and in your inventory.',
               effects: [{ addStorage: { Ores: 450, Ingredients: 900 } }],
               visibleWhen: [{ patchSizeAtMost: ['Iron Ore', 349935] }] },
    axe2: { cost: { Wood: 5, "Iron Plate": 4 }, title: 'Long-Handled Axe', desc: 'Chop wood faster with this bad boy.',
               effects: [{ mineTime: { Wood: 0.5 } }],
               visibleWhen: [{ harvestedAtLeast: ['Wood', 20] }] },
    pick2: { cost: { Stone: 5, "Iron Plate": 2 }, title: 'Better Pickaxe', desc: 'Surely there\'s some way to automate this...',
               effects: [{ mineTime: { Stone: 0.5, 'Iron Ore': 0.5, Coal: 0.5, 'Copper Ore': 0.5 } }],
               visibleWhen: [{ patchSizeAtMost: ['Stone', 119988] }] },
    drill1: { cost: { Gear: 10 }, title: 'Drills!', desc: 'Getting all that ore out the ground manually is tiresome. This is what we need.',
               effects: [{ unlock: 'Burner Drill' }],
               visibleWhen: [{ patchSizeAtMost: ['Iron Ore', 349998] }] },
    coal1: { cost: { Stone: 50 }, title: 'Black Rock', desc: 'I wonder what that black colored rock is...',
               effects: [{ unlock: 'Coal' }],
               visibleWhen: [{ patchSizeAtMost: ['Iron Ore', 349955] }] },
    belts1: { cost: { Gear: 30 }, title: 'Transport Belts', desc: 'Move goods automatically from mining sites.',
               effects: [{ unlock: 'Transport Belt' }, { unlock: 'Belt Lane' }],   // as the old onUnlock (Belt Lane network)
               visibleWhen: [{ patchSizeAtMost: ['Iron Ore', 349979] }] },
    copper1: { cost: { Stone: 35, Brick: 15 }, title: 'Copper', desc: 'This resource will open a lot of (electronic) doors...',
               effects: [{ unlock: 'Copper Ore' }, { unlock: 'Copper Plate' }],
               visibleWhen: [{ harvestedAtLeast: ['Wood', 45] }] },
    inserters1: { cost: { "Copper Ore": 30 }, title: 'Burner Inserters', desc: 'Add resources automatically to drills and furnaces.',
               effects: [{ unlock: 'Burner Inserter' }],
               visibleWhen: [{ patchSizeAtMost: ['Stone', 119895] }] },
    wire1: { cost: { "Copper Plate": 5 }, title: 'Copper Wire', desc: 'We can pass electricity through this.',
               effects: [{ unlock: 'Wire' }],
               visibleWhen: [{ patchSizeAtMost: ['Copper Ore', 339980] }] },
    chip1: { cost: { Wire: 20 }, title: 'Green Chips', desc: 'Unlock the power of the computer chip!',
               effects: [{ unlock: 'Electronic Circuit' }],
               visibleWhen: [{ patchSizeAtMost: ['Copper Ore', 339965] }] },
    boiler: { cost: { "Iron Plate": 30 }, title: 'Boilers, Pipes and Steam Engines', desc: 'Big machines are coming - are you ready?',
               effects: [{ unlock: 'Pipe' }, { unlock: 'Boiler' }, { unlock: 'Steam Engine' }, { reveal: 'water' }],
               visibleWhen: [{ patchSizeAtMost: ['Coal', 344940] }] },
    drill2: { cost: { "Electronic Circuit": 5 }, title: 'Electric Drills', desc: 'Faster than burner drills and don\'t require fuel.',
               effects: [{ unlock: 'Electric Drill' }],   // Q8.5 (2026-12-16); pole1 can also reveal it
               visibleWhen: [{ patchSizeAtMost: ['Coal', 344850] }] },
    water: { cost: { Stone: 40 }, title: 'Pump water', desc: 'We need water for our boilers...',
               effects: [{ unlock: 'Water' }, { unlock: 'Offshore Pump' }, { unlock: 'Pipe Lane' }] },   // revealed by 'boiler' (Q8.9, 2026-12-15)
    pole1: { cost: { Wire: 50 }, title: 'Small Electric Poles', desc: 'You need poles to carry the power to other sites, silly.',
               effects: [{ unlock: 'Small Electric Pole' }, { unlock: 'Pole Lane' }, { reveal: 'drill2' }, { reveal: 'inserters2' }],
               visibleWhen: [{ powerCapacityAtLeast: 1 }] },   // Q8.13: the first power capacity (stage 8.7)
    inserters2: { cost: { "Copper Ore": 30 }, title: 'Electric Inserters', desc: 'The standard inserter. You will grow to love them.',
               effects: [{ unlock: 'Inserter' }],   // Q8.5 (2026-12-16); pole1 also reveals it
               visibleWhen: [{ placedAtLeast: ['Burner Inserter', 1, 'site'] }] },
    metalwork1: { cost: { "Iron Plate": 20 }, title: 'Hardcore Metal Work',
        desc: 'Something is out there. Best be ready for it: guns, ammo, armour and something to patch things up.',
        effects: [{ unlock: 'Firearm Magazine' }, { unlock: 'Iron Stick' }, { unlock: 'Light Armour' }, { unlock: 'Pistol' }, { unlock: 'Repair Pack' }],
        visibleWhen: [{ siteCleared: 3 }] },   // Phase 11 (D40): site 3's trees cleared
    bulkManualAdd1: { cost: { "Inserter": 20 }, title: 'Bulk Handling',
        desc: 'Why move one when you can move five? Adds +5 and -5 buttons beside every + and -.',
        effects: [{ bulkAdd: 5 }],      // D47: +5/-5 buttons; Settings shows/hides them
        visibleWhen: [{ countAtLeast: ['Firearm Magazine', 1] }] },   // D47: own 1 magazine
    radar: { cost: { "Electronic Circuit": 50 }, title: 'Radar',
               desc: 'Scan the world beyond your base - such that it may become yours. Hopefully there\'s nothing else out there...',
               effects: [{ unlock: 'Radar' }],     // also opens the Expansion screen (stage 8.9)
               visibleWhen: [{ allSitesActive: true }] },   // Q8.16: every site in use
    lanes1: { cost: { Brick: 100 }, title: 'More Lanes',
               desc: 'Pave way for more belts, poles and pipes! Paving. Brick paving. Geddit?',
               effects: [{ laneCap: 2 }],               // every lane type: 4 -> 8
               visibleWhen: [{ laneCapReached: true }] },   // Q8.16d: any lane type at its cap
    lanes2: { cost: { Brick: 500 }, title: 'Even More Lanes',
               desc: 'I wanted to make another paving joke, but I bricked it.',
               effects: [{ laneCap: 2 }],               // every lane type: 8 -> 16
               visibleWhen: [{ researched: 'lanes1' }, { laneCapReached: true }] },
    // lanes3 (100 Concrete, 16 -> 32) waits for Concrete (earmarked, Q8.16d)
    storage3: { cost: { Steel: 128 }, title: 'Steel Chests',
               desc: 'Store vastly more ores and ingredients both at source and in your inventory.',
               effects: [{ addStorage: { Ores: 4500, Ingredients: 9000 } }],   // 500 -> 5,000 and 1,000 -> 10,000
               visibleWhen: [{ researched: 'storage2' }, { oreAtStorageCap: true }] },   // Iron Chests done, and any ore in the inventory at its cap
    redScience: { cost: { "Copper Plate": 20, "Brick": 20 }, title: 'Red Science', desc: 'The first of a beautiful colourful bottle of magic science juice.',
            effects: [{ unlock: 'Red Science' }],
            visibleWhen: [{ patchSizeAtMost: ['Copper Ore', 339965] }] },
    bulkManualAdd2: { cost: { "Long Inserter": 20 }, title: 'Bulk Handling 2',
        desc: 'Why move five when you can move ten? Adds 10 to the bulk amounts in Settings.',
        effects: [{ bulkAdd: 10 }],     // D53: the Settings dropdown offers 5 or 10
        visibleWhen: [{ researched: 'automation1' }] },   // D53: once Automation is researched
    labs: { cost: { "Red Science": 1 }, title: 'Advanced Research', desc: 'End of Stage 1. Opens the door to ALL automation.',
               effects: [{ unlock: 'Lab' }] },   // unlocks labs as an ingredient (machine) and also the site
   // conventional Factorio research tree below
    automation1: { title: 'Automation',
        desc: 'This is it. The end of the beginning. Machines that can craft anything you can craft. And more.',
        units: 10, unitCost: { "Red Science": 1 }, unitTime: 10,
        requires: [],
        effects: [{ unlock: 'Assembling Machine 1' }, { unlock: 'Long Inserter' }] },
    steel: { title: 'Steel Processing',
        desc: 'Stronger than iron, five times as expensive, and well worth it.',
        units: 50, unitCost: { "Red Science": 1}, unitTime: 5,
        requires: [],
        effects: [{ unlock: 'Steel' }] },   // Factorio: Steel (plate); the Steel Chest is the pre-Factorio storage3 research
    military1: { title: 'Military',
        desc: 'Wage an even larger war on the trees.',
        units: 15, unitCost: { "Red Science": 1}, unitTime: 15,
        requires: [],
        effects: [{unlock: "Submachine Gun"}, {unlock: "Shotgun"}, {unlock: "Shotgun Shells"}] },  
    logistics1: { title: 'Logistics',
        desc: 'Sushi never tasted so good.',
        units: 20, unitCost: { "Red Science": 1}, unitTime: 15,
        requires: [],
        effects: [] },   // Factorio: Underground Belt, Splitter
    optics: { title: 'Optics',
        desc: 'Let there be light.',
        units: 10, unitCost: { "Red Science": 1}, unitTime: 15,
        requires: [],
        effects: [] },   // Factorio: Lamp
    walls: { title: 'Stone Walls',
        desc: 'Protect your base from uninvited guests.',
        units: 10, unitCost: { "Red Science": 1}, unitTime: 10,
        requires: [],
        effects: [{ unlock: 'Stone Wall' }] },   // Factorio: Stone Wall
    greenScience: { title: 'Green Science',
        desc: 'The green flavour science juice will give you more logistics.',
        units: 75, unitCost: { "Red Science": 1}, unitTime: 5,
        requires: [],
        effects: [] },   // Factorio: Logistic science pack (Green Science)
    turrets: { title: 'Turrets',
        desc: 'Automated killing. Now we\'re talking.',
        units: 10, unitCost: { "Red Science": 1}, unitTime: 10,
        requires: [],
        effects: [{ unlock: 'Gun Turret' }] },   // Factorio: Gun Turret
    electronics: { title: 'Electronics',
        desc: 'You get nothing unlocking this, other than it\'s potential.',
        units: 30, unitCost: { "Red Science": 1}, unitTime: 15,
        requires: ['automation1'],
        effects: [] },   
    steelTools: { title: 'Steel Tools',
        desc: 'Make your hammer last longer.',
        units: 50, unitCost: { "Red Science": 1}, unitTime: 30,
        requires: ['steel'],
        effects: [{ toolWear: { Hammer: 0.2 } }] },   // lasts 5x as long
    heavyArmour: { title: 'Heavy Armour',
        desc: 'Time for some proper raids.',
        units: 30, unitCost: { "Red Science": 1}, unitTime: 30,
        requires: ['steel', 'military1'],
        effects: [{ unlock: 'Heavy Armour'}] },
    physicalProjectileDamage1: { title: 'Physical Projectile Damage 1',
        desc: 'Pack a bigger punch. +10% of one.',
        units: 100, unitCost: { "Red Science": 1}, unitTime: 30,
        requires: ['military1'],
        effects: [{ ammoDamage: { bullet: 0.1, shotgunShell: 0.1 } },
                  { turretDamage: { 'Gun Turret': 0.1 } }] },
                  // bullet damage +10%, gun turret damage +10%, shotgun shell damage +10%
    weaponShootingSpeed1: { title: 'Weapon Shooting Speed 1',
        desc: 'Pew pew 10% faster',
        units: 100, unitCost: { "Red Science": 1}, unitTime: 30,
        requires: ['military1'], 
        effects: [{ shootingSpeed: { bullet: 0.1, shotgunShell: 0.1 } }] },
                  // bullet shooting speed +10%, shotgun shell shooting speed +10%
    fasterInserter: { title: 'Fast Inserter',
        desc: 'Need for speed: Insert faster.',
        units: 30, unitCost: { "Red Science": 1}, unitTime: 15,
        requires: ['electronics'],
        effects: [{ unlock: 'Fast Inserter'}] }, // later: { unlock: 'Filter Inserter'}, once its mechanic is decided
};
