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
import filterInserter from './filter_inserter.png'
import stackFilterInserter from './stack_filter_inserter.png'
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
import assemblingMachine1 from './assembling_machine_1.png'
import repairPack from './repair_pack.png'
import firearmMagazine from './firearm_magazine.png'
import ironStick from './iron_stick.png'
import lightArmour from './light_armor.png'
import pistol from './pistol.png'
import gunTurret from './gun_turret.png'
import wall from './wall.png'
import heavyArmour from './heavy_armor.png'
import smg from './submachine_gun.png'
import shotgun from './shotgun.png'
import shotgunShells from './shotgun_shells.png'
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
// research tiles
import automation1Img from './automation-1.png';
import steelProcessing from './steel-processing.png';
import military1Img from './military-1.png';
import logistics1Img from './logistics-1.png';
import opticsImg from './optics.png';
import stoneWalls from './stone-walls.png';
import electronicsImg from './electronics.png';
import greenScienceImg from './green-science-pack.png';
import turretsImg from './turrets.png';
import steelAxe from './steel-axe.png';
import armourMaking from './armor-making.png';
import fasterInserter from './fast-inserter.png';
import physicalProjectileDamage1 from './physical-projectile-damage-1.png';
import weaponShootingSpeed1 from './weapon-shooting-speed-1.png';
// enemies
import biterNest from './biter_nest.png';
import spitterNest from './spitter_nest.png';
import smallBiter from './small_biter.png';
import mediumBiter from './medium_biter.png';
import bigBiter from './big_biter.png';
import behemothBiter from './behemoth_biter.png';
import smallSpitter from './small_spitter.png';
import mediumSpitter from './medium_spitter.png';
import bigSpitter from './big_spitter.png';
import behemothSpitter from './behemoth_spitter.png';
import smallWorm from './small_worm.png';
import mediumWorm from './medium_worm.png';
import bigWorm from './big_worm.png';
import behemothWorm from './behemoth_worm.png';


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
    "Filter Inserter": filterInserter,
    "Stack Inserter": stackInserter,
    "Stack Filter Inserter": stackFilterInserter,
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
    'Assembling Machine 1': assemblingMachine1,
    'Lab': lab,
    'Pistol': pistol,
    'Repair Pack': repairPack,
    'Iron Stick': ironStick,
    'Firearm Magazine': firearmMagazine,
    'Light Armour': lightArmour,
    'Gun Turret': gunTurret,
    'Stone Wall': wall,
    'Heavy Armour': heavyArmour,
    'Submachine Gun': smg,
    'Shotgun': shotgun,
    'Shotgun Shells': shotgunShells,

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

    // Enemies
    'Biter Nest': biterNest,
    'Spitter Nest': spitterNest,
    'Small Biter': smallBiter,
    'Medium Biter': mediumBiter,
    'Big Biter': bigBiter,
    'Behemoth Biter': behemothBiter,
    'Small Spitter': smallSpitter,
    'Medium Spitter': mediumSpitter,
    'Big Spitter': bigSpitter,
    'Behemoth Spitter': behemothSpitter,
    'Small Worm': smallWorm,
    'Medium Worm': mediumWorm,
    'Big Worm': bigWorm,
    'Behemoth Worm': behemothWorm,

};
  
  // Use this instead of images[name]: it falls back to the placeholder when an item has no sprite yet.
  // To give an item a real sprite, import the file above and add it to the map (the user does this, per D10).
  export const getImage = (name) => images[name] || placeholder;

  // Research icons (2026-12-19): the picture on each lab (Factorio) research card, keyed by the
  // research's id in src/data/research.js (e.g. steel, automation1), NOT its title.
  // The user adds them by hand (D10): import the file at the top, then add  id: importName  here.
  export const researchImages = {
      automation1: automation1Img,
      steel: steelProcessing,
      military1: military1Img,
      logistics1: logistics1Img,
      optics: opticsImg,
      walls: stoneWalls,
      electronics: electronicsImg,
      greenScience: greenScienceImg,
      turrets: turretsImg,
      steelTools: steelAxe,
      heavyArmour: armourMaking,
      fasterInserter: fasterInserter,
      physicalProjectileDamage1: physicalProjectileDamage1,
      weaponShootingSpeed1: weaponShootingSpeed1,
  };

  // Falls back to the placeholder until a research has its own icon.
  export const getResearchImage = (key) => researchImages[key] || placeholder;

  export default images;