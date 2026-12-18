// all patches
import wood from './wood.png'
import ironOre from './iron_ore.png'
import copperOre from './copper_ore.png'
import stone from './stone.png'
import coal from './coal.png'
import water from './water.png'
import uraniumOre from './uranium_ore.png'
import crudeOil from './crude_oil.png'
// all ingredients
import burnerDrill from './burner_drill.png'
import electricDrill from './electric_drill.png'
import stoneFurnace from './stone_furnace.png'
import steelFurnace from './steel_furnace.png'
import electricFurnace from './electric_furnace.png'
import brick from './brick.png'
import ironPlate from './iron_plate.png'
import copperPlate from './copper_plate.png'
import steel from './steel.png'
import plastic from './plastic.png'
import gear from './gear.png'
import burnerInserter from './burner_inserter.png'
import inserter from './inserter.png'
import longInserter from './long_inserter.png'
import fastInserter from './fast_inserter.png'
import stackInserter from './stack_inserter.png'
import belt from './belt.png'
import fastBelt from './fast_belt.png'
import expressBelt from './express_belt.png'
import wire from './wire.png'
import chip1 from './green_chip.png'
import chip2 from './red_chip.png'
import boiler from './boiler.png'
import steamEngine from './steam_engine.png'
import pipe from './pipe.png'
import offshorePump from './offshore_pump.png'
import steam from './steam.png'
import smallElectricPole from './small_electric_pole.png'
import radar from './radar.png'
import redSciencePack from './red_science_pack.png'
import lab from './lab.png'
// networks
import beltLane1 from './underground_belt.png'
import beltLane2 from './fast_underground_belt.png'
import beltLane3 from './express_underground_belt.png'
import pipeLane from './pipe_to_ground.png'
import poleLane1 from './power_switch.png'
// scenery (not items)
import tree from './tree.png'
import landfill from './landfill.png'
// placeholder for anything without a sprite (decision D10)
import placeholder from './placeholder.svg'
// menu images
import group1 from './logistics.png'
import group2 from './production.png'
import group3 from './intermediate_products.png'
import group4 from './military.png'

const images = {
    // Ores
    'Wood': wood,
    'Stone': stone,
    'Iron Ore': ironOre,
    'Coal': coal,
    'Copper Ore': copperOre,
    'Water': water,
    'Crude Oil': crudeOil,
    'Uranium Ore': uraniumOre,
  
    // Ingredients
    "Transport Belt": belt,
    "Fast Transport Belt": fastBelt,
    "Express Transport Belt": expressBelt,
    "Burner Inserter": burnerInserter,
    "Inserter": inserter,
    "Long Inserter": longInserter,
    "Fast Inserter": fastInserter, 
    "Stack Inserter": stackInserter,
    'Offshore Pump': offshorePump,
    'Burner Drill': burnerDrill,
    'Electric Drill': electricDrill,
    'Stone Furnace': stoneFurnace,
    'Steel Furnace': steelFurnace,
    'Electric Furnace': electricFurnace,
    'Boiler': boiler,
    'Steam Engine': steamEngine,
    'Brick': brick,
    'Iron Plate': ironPlate,
    'Copper Plate': copperPlate,
    'Steel': steel,
    'Plastic': plastic,
    'Gear': gear,
    'Pipe': pipe,
    'Wire': wire,
    "Electronic Circuit": chip1,
    "Advanced Circuit": chip2,
    'Steam': steam,
    'Small Electric Pole': smallElectricPole,
    'Radar': radar,
    'Lab': lab,

    // Science Packs
    'Red Science': redSciencePack,

    // Networks
    "Belt Lane": beltLane1,
    "Fast Belt Lane": beltLane2,
    "Express Belt Lane": beltLane3,
    "Pipe Lane": pipeLane,
    'Pole Lane': poleLane1,

    // Menu Items
    "Logistics": group1,
    "Production": group2,
    "Intermediate Products": group3,
    "Military": group4,
    // Scenery
    'Tree': tree,           // shown on sites that still have trees to clear
    'Landfill': landfill,   // shown on cleared sites with no function chosen yet
  };
  
  // Use this instead of images[name]: it falls back to the placeholder when an item has no sprite yet.
  // To give an item a real sprite, import the file above and add it to the map (the user does this, per D10).
  export const getImage = (name) => images[name] || placeholder;

  export default images;