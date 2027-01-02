import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import './Site.css';
import { getImage } from './Images/images';
import { TICK_MS } from '../app/engine/constants';
import { getStorageLimit, selectSiteMachineCap } from '../app/selectors';
import { INGREDIENT_DEFS } from '../data/items';
import { treesForSite } from '../data/sites';
import { fillFraction } from './progress';
import Inserters from './Inserters';
import PowerConnection from './PowerConnection';
import BeltConnection from './BeltConnection';
import { useGuideMark, useSpotlight, SpotlightHole, SpotlightMessage } from './Guide';
import { siteKey } from '../app/features/inserters/locations';
import { showAmount, loadedFuel, slotTakenAlert } from '../app/features/machines/common';
import { Stepper, SlotRow, IconPicker } from './MachineControls';
import { attachPipeLane, detachPipeLane, attachedCount, PIPE_LANE } from '../app/features/attachments/attachmentsThunks';
import { selectPipeLanesNeeded } from '../app/selectors';
import {
    clearTrees, chooseMachineType, chooseRecipe, repurposeSite,
    addMachineToSite, removeMachineFromSite, loadSite, bankSiteOutput,
    choosePower, addEngineToSite, removeEngineFromSite, isPowerSite, powerSiteNote, POWER_BOILER, POWER_ENGINE,
    FUELS, recipeInput, cycleWork, bufferLimit, isBurner, availableRecipes, siteStatus,
    chooseLab, isLabSite, labSiteNote, sitePacks, SCIENCE_PACKS, LAB,
    isAssemblerSite, siteInputs, recipeCost, slotLimit, assemblerSiteNote,
} from '../app/features/sites/sitesThunks';
import { unitWork } from '../app/features/labs/labsThunks';
import { shootTrees, shootingOffered, shotBlocker, shotCooldownTicks, treesPerShot } from '../app/features/sites/sitesThunks';
import { cycleWeapon, ownedGuns } from '../app/features/player/playerThunks';
import RoundsBar from './RoundsBar';
import DamageNote from './DamageNote';
import SwarmBadge, { useUnderAttack } from './SwarmBadge';
import GhostBadge from './GhostBadge';
import Defences from './Defences';
import { nestAt, NEST_BLOCKS, NEST } from '../app/features/nests/nests';
import { describeNests, describeWorms } from '../app/features/nests/guard';
import RaidPriority from './RaidPriority';
import { startRaid, raidBlocker } from '../app/features/raid/raid';

// One site in the Sectors grid. What it shows depends on its status:
// blocked (trees to clear) → empty (choose what to build) → active (a furnace, power, lab or assembler site).
const Site = ({ siteId }) => {
    const site = useSelector(state => state.sites.list.find(s => s.id === siteId));
    if (site.status === 'blocked') return <BlockedSite site={site} />;
    if (site.status === 'empty') return <EmptySite site={site} />;
    if (isPowerSite(site)) return <PowerSite site={site} />;
    if (isLabSite(site)) return <LabSite site={site} />;
    if (isAssemblerSite(site)) return <AssemblerSite site={site} />;
    return <FurnaceSite site={site} />;
};

// ---------------------------------------------------------------------
// Shoot trees (stage 11.5+, D47): above Clear trees once row 2 exists. Greyed out (with the
// reason as its title) without a weapon or ammo, or while the Axe chops this site. After each
// shot the button fills like the chop button while the weapon cools down.
// ---------------------------------------------------------------------
const ShootButton = ({ site }) => {
    const dispatch = useDispatch();
    const offered = useSelector(shootingOffered);
    const blocker = useSelector(state => shotBlocker(state, site.id));
    const cooldown = useSelector(state => state.player.shotCooldown);
    const total = useSelector(shotCooldownTicks);
    const weapon = useSelector(state => state.player.weapon);
    const trees = useSelector(state => treesPerShot(state.player.weapon, state.player.ammo.item));
    // The gun cycle (D56): shown once there's another gun to switch to
    const canCycle = useSelector(state => ownedGuns(state).some(gun => gun !== state.player.weapon));
    if (!offered) return null;
    const cooling = cooldown > 0;
    const progress = cooling ? fillFraction(total - cooldown, total) : 0;
    const perShot = `${trees} tree${trees === 1 ? '' : 's'} and ${trees} Wood a shot`;
    return (
        <div className="shoot-row">
            {canCycle && (
                <button className="small-button gun-cycle" onClick={() => dispatch(cycleWeapon(-1))}
                    aria-label="Previous gun" title="Previous gun">&lt;</button>
            )}
            {canCycle && <span className="gun-name">{weapon || 'No gun'}</span>}
            {canCycle && (
                <button className="small-button gun-cycle" onClick={() => dispatch(cycleWeapon(1))}
                    aria-label="Next gun" title="Next gun">&gt;</button>
            )}
            <button
                className={`mine-button shoot-button ${blocker ? 'inert' : ''}`}
                onClick={() => dispatch(shootTrees(site.id))}
                disabled={Boolean(blocker) || cooling}
                title={blocker || `Shoot trees with the ${weapon}: ${perShot}`}
                style={cooling ? {
                    backgroundPosition: `0 ${progress * 100}%`,
                    transition: `background-position ${TICK_MS}ms linear`,
                } : undefined}
            >
                Shoot trees
            </button>
            <RoundsBar />
        </div>
    );
};

// ---------------------------------------------------------------------
// Blocked: clear the trees, one click at a time (D6)
// ---------------------------------------------------------------------
// ---------------------------------------------------------------------
// Guarded (stage 11.9a, D51): a row-3+ site's Biter Nests must be raided first (11.9b).
// ---------------------------------------------------------------------
const RaidButton = ({ site }) => {
    const dispatch = useDispatch();
    const blocker = useSelector(raidBlocker);
    return (
        <button
            className={`mine-button ${blocker ? 'inert' : ''}`}
            onClick={() => dispatch(startRaid(site.id))}
            disabled={Boolean(blocker)}
            title={blocker || 'Raid: your gun fights the nests and their biters on its own. No retreat.'}
        >
            Raid
        </button>
    );
};

const NestSite = ({ site, guard }) => (
    <div className="site-tile nest-site">
        <p className="site-tile-title">Site #{site.id}</p>
        <img className="site-scenery" src={getImage(NEST)} alt={NEST} />
        <p>{describeNests(guard.types)}</p>
        <p className="muted" title={NEST_BLOCKS}>{Math.round(guard.health).toLocaleString()} health each</p>
        <p className="muted">{guard.worms.length > 0 ? `Guarded by ${describeWorms(guard.worms)}` : 'No worms'}</p>
        <p className="muted">Trees behind them: {treesForSite(site.id) - site.clearProgress}</p>
        <RaidPriority />
        <div className="site-actions"><RaidButton site={site} /></div>
    </div>
);

const BlockedSite = ({ site }) => {
    const guard = useSelector(state => nestAt(state, site.id),
        (a, b) => a?.types === b?.types && a?.worms === b?.worms && a?.health === b?.health);
    if (guard) return <NestSite site={site} guard={guard} />;
    return <TreeSite site={site} />;
};

const TreeSite = ({ site }) => {
    const dispatch = useDispatch();
    const clearing = useSelector(state => state.sites.clearing);
    const axeBroken = useSelector(state => state.tools.Axe.durability <= 0);
    const isMine = clearing?.siteId === site.id;
    const progress = isMine ? fillFraction(clearing.ticksDone, clearing.ticksNeeded) : 0;
    // Inert (no press, no colour change) while the Axe is broken or another site is being cleared.
    const inert = !isMine && (axeBroken || Boolean(clearing));
    const treesLeft = treesForSite(site.id) - site.clearProgress;
    const mark = useGuideMark();               // beginner's guide outline (D39)
    const spotlight = useSpotlight(site.id);   // a brand-new game opens on Site 1's button

    return (
        <div className="site-tile">
            <p className="site-tile-title">Site #{site.id}</p>
            <img className="site-scenery" src={getImage('Tree')} alt="Trees" />
            <p>Trees left: {treesLeft}</p>
            <div className="site-actions">
                <ShootButton site={site} />
                <button
                    className={`mine-button ${inert ? 'inert' : ''} ${mark(`site:${site.id}:clear`)} ${spotlight ? 'spotlit' : ''}`}
                    onClick={() => dispatch(clearTrees(site.id))}
                    disabled={Boolean(clearing) || axeBroken}   // one Axe, one click at a time
                    title={axeBroken ? 'Your Axe is broken. Repair it to clear trees.' : undefined}
                    style={isMine ? {
                        backgroundPosition: `0 ${progress * 100}%`,
                        transition: `background-position ${TICK_MS}ms linear`,
                    } : undefined}
                >
                    Clear trees
                    {spotlight && <SpotlightHole />}
                </button>
            </div>
            {spotlight && <SpotlightMessage />}
        </div>
    );
};

// ---------------------------------------------------------------------
// Empty: choose a purpose, then a machine type. Only unlocked types are offered.
// ---------------------------------------------------------------------
const FURNACE_TYPES = Object.keys(INGREDIENT_DEFS).filter(name => INGREDIENT_DEFS[name].isFurnace);
const ASSEMBLER_TYPES = Object.keys(INGREDIENT_DEFS).filter(name => INGREDIENT_DEFS[name].isAssembler);
// Purposes with a choice of machine type get a second menu listing the unlocked ones.
const MACHINE_TYPES = { Furnace: FURNACE_TYPES, Assembler: ASSEMBLER_TYPES };

// Site functions, and the research that reveals each (stage 8.1, D26). Only revealed ones are
// listed: a new game offers Furnace alone. Assembler is revealed by Automation (stage 10.2, D36).
// Power and Lab have one machine layout each, so choosing them sets up the site straight away.
const PURPOSES = [
    { name: 'Furnace', revealedBy: null },
    { name: 'Power', revealedBy: 'boiler', choose: choosePower },   // "Boilers, Pipes and Steam Engines"
    { name: 'Lab', revealedBy: 'labs', choose: chooseLab },         // "Advanced Research" (stage 9.2, D32)
    { name: 'Assembler', revealedBy: 'automation1' },               // "Automation" (stage 10.2, D36)
];
const CHOOSE = Object.fromEntries(PURPOSES.filter(p => p.choose).map(p => [p.name, p.choose]));

const EmptySite = ({ site }) => {
    const dispatch = useDispatch();
    const [menuOpen, setMenuOpen] = useState(false);
    const [purpose, setPurposeChoice] = useState(null);
    // Beginner's guide (D39): the outline follows the player through the menu to the furnace
    const guided = useGuideMark()(`site:${site.id}:function`);
    // The unlocked machine types for the purpose picked in the first menu.
    const unlockedTypes = useSelector(
        state => (MACHINE_TYPES[purpose] || []).filter(name => state.ingredients[name]?.unlocked),
        (a, b) => a.join() === b.join()
    );
    const purposes = useSelector(
        state => PURPOSES.filter(p => !p.revealedBy || state.unlockables[p.revealedBy]?.unlocked).map(p => p.name),
        (a, b) => a.join() === b.join()
    );

    const toggleMenu = () => {
        setMenuOpen(open => !open);
        setPurposeChoice(null);
    };

    return (
        <div className="site-tile">
            <p className="site-tile-title">Site #{site.id}</p>
            <img className="site-scenery" src={getImage('Landfill')} alt="Landfill" />
            {/* The menu opens under the button (not under the whole tile), so it follows the button
                now that the button sits under the picture (2026-12-28). */}
            <div className="select-function">
                {/* Same style as "Clear trees": an empty site has one clear action, so it gets one button */}
                <button className={`mine-button ${menuOpen ? '' : guided}`} onClick={toggleMenu} aria-expanded={menuOpen}>
                    Select function
                </button>

                {menuOpen && (
                    <div className="menu-popup" onClick={(e) => e.stopPropagation()}>
                        {!purpose ? (
                            <>
                                <p>Select Function:</p>
                                <ul>
                                    {purposes.map(name => (
                                        // Power and Lab have one layout each, so they are chosen straight away
                                        <li key={name} className={name === 'Furnace' ? guided : ''} onClick={() => (CHOOSE[name]
                                            ? dispatch(CHOOSE[name](site.id))
                                            : setPurposeChoice(name))}>{name}</li>
                                    ))}
                                </ul>
                            </>
                        ) : (
                            <>
                                <button onClick={() => setPurposeChoice(null)}>← Back</button>
                                <div className="sub-menu">
                                    {unlockedTypes.length === 0 ? (
                                        <p>No {purpose.toLowerCase()} unlocked yet.</p>
                                    ) : (
                                        <ul>
                                            {unlockedTypes.map(name => (
                                                <li key={name} className={purpose === 'Furnace' ? guided : ''} onClick={() => dispatch(chooseMachineType(site.id, name))}>{name}</li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

// ---------------------------------------------------------------------
// A site's output bank (furnace and assembler sites): the current recipe's output, plus
// anything left from an earlier recipe. Click a tile to bank it; red when it is full.
// ---------------------------------------------------------------------
const BankRow = ({ site }) => {
    const dispatch = useDispatch();
    const storage = useSelector(state => state.storage);
    const mark = useGuideMark();   // beginner's guide outline (D39)
    const bankItems = [...new Set([site.recipeId, ...Object.keys(site.output)])]
        .filter(name => name && (name === site.recipeId || site.output[name] > 0));
    return (
        <div className="site-row bank-row">
            {bankItems.map(name => (
                <div
                    key={name}
                    role="button"
                    aria-label={`Bank ${name} from site ${site.id}`}
                    className={`imgdiv bank-tile ${(site.output[name] || 0) >= getStorageLimit(storage, name) ? 'red-background' : ''} ${mark(`${siteKey(site.id)}:bank:${name}`)}`}
                    onClick={() => dispatch(bankSiteOutput(site.id, name))}
                >
                    <img src={getImage(name)} alt={name} />
                    <span className="img-number">{site.output[name] || 0}</span>
                </div>
            ))}
        </div>
    );
};

// ---------------------------------------------------------------------
// Active: a furnace site
// ---------------------------------------------------------------------
const FurnaceSite = ({ site }) => {
    const underAttack = useUnderAttack(siteKey(site.id));   // swarms (11.6b)
    const dispatch = useDispatch();
    const mark = useGuideMark();   // beginner's guide outline (D39)
    const at = siteKey(site.id);
    const type = site.machineType;
    const cap = useSelector(selectSiteMachineCap);
    const idle = useSelector(state => state.ingredients[type]?.idleCount || 0);
    const recipes = useSelector(state => availableRecipes(state, type), (a, b) => a.join() === b.join());
    const unlockedFuels = useSelector(state => FUELS.filter(name => state.ores[name]?.unlocked ?? state.ingredients[name]?.unlocked),
        (a, b) => a.join() === b.join());
    const glow = useSelector(state => siteStatus(state, site));
    const hasInserters = useSelector(state => Object.values(state.inserters[siteKey(site.id)] || {}).some(g => g.count > 0));
    const hasPoleLane = useSelector(state => attachedCount(state, siteKey(site.id), 'Pole Lane') > 0);

    const limit = bufferLimit(site);
    const input = site.recipeId ? recipeInput(site.recipeId) : null;
    const progress = site.cycle ? Math.min(1, site.cycle.work / cycleWork(type, site.recipeId)) : 0;

    return (
        <div className={`site-tile site-active ${underAttack}`}>
            <p className="site-tile-title">Site #{site.id}: {type}</p>
            <SwarmBadge loc={siteKey(site.id)} />
            <GhostBadge loc={siteKey(site.id)} />
            {/* The old game's glow: green smelting, amber bank full, flashing red input or fuel needed */}
            <div className={`machineOnSite ${glow}`}>
                <img src={getImage(type)} alt={type} style={{ width: '48px', height: '48px' }} />
            </div>

            <Stepper
                minusLabel={`Remove ${type}`}
                plusLabel={`Add ${type}`}
                minusAction={() => removeMachineFromSite(site.id)}
                plusAction={() => addMachineToSite(site.id)}
                minusMark={mark(`${at}:minus`)}
                plusMark={mark(`${at}:plus`)}
            >
                {site.machines} / {cap} <span className="muted">({idle} idle)</span>
            </Stepper>
            <DamageNote loc={siteKey(site.id)} type={type} placed={site.machines} />

            <div className="panel-section">
                <p className="panel-label">Recipe</p>
                {recipes.length === 0
                    ? <p className="muted">No recipe unlocked yet.</p>
                    : <IconPicker items={recipes} chosen={site.recipeId} onPick={name => dispatch(chooseRecipe(site.id, name))}
                        markFor={name => mark(`${at}:recipe:${name}`)} />}
            </div>

            {(input || isBurner(type)) && (
                <div className="panel-section">
                    {input && (
                        <SlotRow item={input.name} amount={site.input} limit={limit}
                            addAction={() => loadSite(site.id, input.name)}
                            addMark={mark(`${at}:add:${input.name}`)} />
                    )}
                    {isBurner(type) && unlockedFuels.map(fuelName => {
                        const occupant = loadedFuel(site.fuel);
                        return (
                            <SlotRow key={fuelName} item={fuelName} amount={showAmount(site.fuel[fuelName])} limit={limit}
                                addAction={() => loadSite(site.id, fuelName)}
                                addMark={mark(`${at}:add:${fuelName}`)}
                                // single fuel slot (D21): another fuel waits until this one burns out
                                disabled={Boolean(occupant) && occupant !== fuelName}
                                disabledTitle={occupant ? slotTakenAlert(occupant) : undefined} />
                        );
                    })}
                </div>
            )}

            <Inserters loc={siteKey(site.id)} />
            <Defences loc={siteKey(site.id)} />
            <PowerConnection loc={siteKey(site.id)} />
            <BeltConnection loc={siteKey(site.id)} />

            {site.recipeId && (
                <progress className="machine-progress" max={1} value={progress} aria-label={`Site ${site.id} progress`} />
            )}

            <BankRow site={site} />

            {site.machines === 0 && !hasInserters && !hasPoleLane && (
                <button className="link-button" onClick={() => dispatch(repurposeSite(site.id))}>Repurpose site</button>
            )}
        </div>
    );
};

// ---------------------------------------------------------------------
// Active: an assembler site (stage 10.2, D36). The furnace layout (Q10.1): machines from
// the idle pool, one recipe, the output bank. Its input is one slot per ingredient, like
// a lab's packs (Q10.5), each holding machines × the per-craft amount (Q10.6).
// Electric: a Pole Lane connects it, and it assembles at the network's satisfaction
// (stage 10.3). Inserters fill its slots and Belt Lanes carry its bank (stage 10.4).
// ---------------------------------------------------------------------
const AssemblerSite = ({ site }) => {
    const underAttack = useUnderAttack(siteKey(site.id));   // swarms (11.6b)
    const dispatch = useDispatch();
    const type = site.machineType;
    const cap = useSelector(selectSiteMachineCap);
    const idle = useSelector(state => state.ingredients[type]?.idleCount || 0);
    const recipes = useSelector(state => availableRecipes(state, type), (a, b) => a.join() === b.join());
    const glow = useSelector(state => siteStatus(state, site));
    const note = useSelector(state => assemblerSiteNote(state, site));
    const hasInserters = useSelector(state => Object.values(state.inserters[siteKey(site.id)] || {}).some(g => g.count > 0));
    const hasPoleLane = useSelector(state => attachedCount(state, siteKey(site.id), 'Pole Lane') > 0);
    const loaded = siteInputs(site);
    const progress = site.cycle ? Math.min(1, site.cycle.work / cycleWork(type, site.recipeId)) : 0;

    return (
        <div className={`site-tile site-active ${underAttack}`}>
            <p className="site-tile-title">Site #{site.id}: {type}</p>
            <SwarmBadge loc={siteKey(site.id)} />
            <GhostBadge loc={siteKey(site.id)} />
            {/* Green assembling, amber bank full, flashing red for no power or missing ingredients */}
            <div className={`machineOnSite ${glow}`} title={site.machines > 0 ? note : undefined}>
                <img src={getImage(type)} alt={type} style={{ width: '48px', height: '48px' }} />
            </div>

            <Stepper
                minusLabel={`Remove ${type}`}
                plusLabel={`Add ${type}`}
                minusAction={() => removeMachineFromSite(site.id)}
                plusAction={() => addMachineToSite(site.id)}
            >
                {site.machines} / {cap} <span className="muted">({idle} idle)</span>
            </Stepper>
            <DamageNote loc={siteKey(site.id)} type={type} placed={site.machines} />

            <div className="panel-section">
                <p className="panel-label">Recipe</p>
                {recipes.length === 0
                    ? <p className="muted">No recipe unlocked yet.</p>
                    : <IconPicker items={recipes} chosen={site.recipeId} onPick={name => dispatch(chooseRecipe(site.id, name))} />}
            </div>

            {site.recipeId && (
                <div className="panel-section">
                    <p className="panel-label">Ingredients</p>
                    {Object.keys(recipeCost(site.recipeId)).map(item => (
                        <SlotRow key={item} item={item} amount={loaded[item] || 0} limit={slotLimit(site, item)}
                            addAction={() => loadSite(site.id, item)} />
                    ))}
                </div>
            )}

            {/* Inserters fill each ingredient slot in turn (stage 10.4, Q10.5, Q10.7) */}
            <Inserters loc={siteKey(site.id)} />
            <Defences loc={siteKey(site.id)} />
            <PowerConnection loc={siteKey(site.id)} />
            <BeltConnection loc={siteKey(site.id)} />

            {site.recipeId && (
                <progress className="machine-progress" max={1} value={progress} aria-label={`Site ${site.id} progress`} />
            )}
            {site.machines > 0 && <p className="muted">{note}</p>}

            <BankRow site={site} />

            {site.machines === 0 && !hasInserters && !hasPoleLane && (
                <button className="link-button" onClick={() => dispatch(repurposeSite(site.id))}>Repurpose site</button>
            )}
        </div>
    );
};

// ---------------------------------------------------------------------
// Active: a lab site (stage 9.2, layout accepted by the user 2026-12-18).
// Labs from the idle pool, science packs (10 per lab, per pack), inserters and
// a power connection. No recipe, fuel, output bank or Belt Lanes (D28).
// It has nothing to research until the research engine (stage 9.3).
// ---------------------------------------------------------------------
const LabSite = ({ site }) => {
    const underAttack = useUnderAttack(siteKey(site.id));   // swarms (11.6b)
    const dispatch = useDispatch();
    const cap = useSelector(selectSiteMachineCap);
    const idle = useSelector(state => state.ingredients[LAB]?.idleCount || 0);
    const packs = useSelector(state => SCIENCE_PACKS.filter(name => state.ingredients[name]?.unlocked),
        (a, b) => a.join() === b.join());
    const glow = useSelector(state => siteStatus(state, site));
    const note = useSelector(state => labSiteNote(state, site));
    const hasInserters = useSelector(state => Object.values(state.inserters[siteKey(site.id)] || {}).some(g => g.count > 0));
    const hasPoleLane = useSelector(state => attachedCount(state, siteKey(site.id), 'Pole Lane') > 0);
    const limit = bufferLimit(site);
    const loaded = sitePacks(site);
    const progress = site.cycle ? Math.min(1, site.cycle.work / unitWork(site.cycle.research)) : 0;

    return (
        <div className={`site-tile site-active ${underAttack}`}>
            <p className="site-tile-title">Site #{site.id}: {LAB}</p>
            <SwarmBadge loc={siteKey(site.id)} />
            <GhostBadge loc={siteKey(site.id)} />
            <div className={`machineOnSite ${glow}`} title={site.machines > 0 ? note : undefined}>
                <img src={getImage(LAB)} alt={LAB} style={{ width: '48px', height: '48px' }} />
            </div>
            <Stepper
                minusLabel={`Remove ${LAB}`}
                plusLabel={`Add ${LAB}`}
                minusAction={() => removeMachineFromSite(site.id)}
                plusAction={() => addMachineToSite(site.id)}
            >
                {site.machines} / {cap} <span className="muted">({idle} idle)</span>
            </Stepper>
            <DamageNote loc={siteKey(site.id)} type={LAB} placed={site.machines} />

            <div className="panel-section">
                <p className="panel-label">Science packs</p>
                {packs.map(name => (
                    <SlotRow key={name} item={name} amount={loaded[name] || 0} limit={limit}
                        addAction={() => loadSite(site.id, name)} />
                ))}
            </div>

            <Inserters loc={siteKey(site.id)} />
            <Defences loc={siteKey(site.id)} />
            <PowerConnection loc={siteKey(site.id)} />

            {site.machines > 0 && (
                <progress className="machine-progress" max={1} value={progress} aria-label={`Site ${site.id} unit progress`} />
            )}
            {site.machines > 0 && <p className="muted">{note}</p>}

            {site.machines === 0 && !hasInserters && !hasPoleLane && (
                <button className="link-button" onClick={() => dispatch(repurposeSite(site.id))}>Repurpose site</button>
            )}
        </div>
    );
};

// ---------------------------------------------------------------------
// Active: a power site (stage 8.4). Boilers (fuelled like furnaces) and Steam Engines,
// each capped at the site cap (Q8.11), and Pipe Lanes to the Water patch (8.5).
// Nothing burns until the power balance adds demand (8.6).
// ---------------------------------------------------------------------
const perSecond = (n) => `${Number(n.toFixed(1))}/s`;

const PowerSite = ({ site }) => {
    const underAttack = useUnderAttack(siteKey(site.id));   // swarms (11.6b)
    const dispatch = useDispatch();
    const cap = useSelector(selectSiteMachineCap);
    const idleBoilers = useSelector(state => state.ingredients[POWER_BOILER]?.idleCount || 0);
    const idleEngines = useSelector(state => state.ingredients[POWER_ENGINE]?.idleCount || 0);
    const unlockedFuels = useSelector(state => FUELS.filter(name => state.ores[name]?.unlocked ?? state.ingredients[name]?.unlocked),
        (a, b) => a.join() === b.join());
    const glow = useSelector(state => siteStatus(state, site));
    const hasInserters = useSelector(state => Object.values(state.inserters[siteKey(site.id)] || {}).some(g => g.count > 0));
    const pipeLanes = useSelector(state => attachedCount(state, siteKey(site.id), PIPE_LANE));
    const pipeLanesNeeded = useSelector(state => selectPipeLanesNeeded(state, site.id));
    const idlePipeLanes = useSelector(state => state.ingredients[PIPE_LANE]?.idleCount || 0);
    const pipeLaneUnlocked = useSelector(state => Boolean(state.ingredients[PIPE_LANE]?.unlocked));
    const note = useSelector(state => powerSiteNote(state, site));
    const steamMade = useSelector(state => state.power.sites[site.id]?.steam || 0);
    const steamUsed = useSelector(state => state.power.sites[site.id]?.steamUsed || 0);
    const steamFill = steamMade > 0 ? Math.min(1, steamUsed / steamMade) : 0;
    const engines = site.engines || 0;
    const limit = bufferLimit(site);
    const occupant = loadedFuel(site.fuel);
    const boilerTitle = glow === 'fuelReq' ? 'Boilers need fuel' : glow ? note : undefined;

    return (
        <div className={`site-tile site-active ${underAttack}`}>
            <p className="site-tile-title">Site #{site.id}: Power</p>
            <SwarmBadge loc={siteKey(site.id)} />
            <GhostBadge loc={siteKey(site.id)} />

            {/* Same size and layout as a furnace site's machine: 48px glow tile, stepper beneath.
                Boiler glow: flashing red for no fuel, then for no water */}
            <div className={`machineOnSite ${glow}`} title={boilerTitle}>
                <img src={getImage(POWER_BOILER)} alt={POWER_BOILER} style={{ width: '48px', height: '48px' }} />
            </div>
            <Stepper
                minusLabel={`Remove ${POWER_BOILER}`}
                plusLabel={`Add ${POWER_BOILER}`}
                minusAction={() => removeMachineFromSite(site.id)}
                plusAction={() => addMachineToSite(site.id)}
            >
                {site.machines} / {cap} <span className="muted">({idleBoilers} idle)</span>
            </Stepper>
            <DamageNote loc={siteKey(site.id)} type={POWER_BOILER} placed={site.machines} />


            <div className="panel-section">
                <p className="panel-label">Boiler fuel</p>
                {unlockedFuels.map(fuelName => (
                    <SlotRow key={fuelName} item={fuelName} amount={showAmount(site.fuel[fuelName])} limit={limit}
                        addAction={() => loadSite(site.id, fuelName)}
                        // single fuel slot (D21): another fuel waits until this one burns out
                        disabled={Boolean(occupant) && occupant !== fuelName}
                        disabledTitle={occupant ? slotTakenAlert(occupant) : undefined} />
                ))}
            </div>

            {(pipeLaneUnlocked || pipeLanes > 0) && (
                <div className="panel-section">
                    <p className="panel-label">Water connection</p>
                    <div className="control-row">
                        <div className={`machineOnSite small ${pipeLanes >= pipeLanesNeeded ? 'active' : ''}`}>
                            <img src={getImage(PIPE_LANE)} alt={PIPE_LANE} title={PIPE_LANE} className="row-icon" />
                        </div>
                        <Stepper
                            minusLabel={`Remove ${PIPE_LANE}`}
                            plusLabel={`Add ${PIPE_LANE}`}
                            minusAction={() => detachPipeLane(site.id)}
                            plusAction={() => attachPipeLane(site.id)}
                        >
                            {pipeLanes} / {pipeLanesNeeded} <span className="muted">({idlePipeLanes} idle)</span>
                        </Stepper>
                    </div>
                </div>
            )}

            <Inserters loc={siteKey(site.id)} />
            <Defences loc={siteKey(site.id)} />

            {/* The Steam Engine sits below everything that feeds the boiler (fuel, water, inserters). */}
            <div className="machineOnSite" title={engines > 0 && steamUsed === 0 ? 'No steam being used' : undefined}>
                <img src={getImage(POWER_ENGINE)} alt={POWER_ENGINE} style={{ width: '48px', height: '48px' }} />
            </div>
            <Stepper
                minusLabel={`Remove ${POWER_ENGINE}`}
                plusLabel={`Add ${POWER_ENGINE}`}
                minusAction={() => removeEngineFromSite(site.id)}
                plusAction={() => addEngineToSite(site.id)}
            >
                {engines} / {cap} <span className="muted">({idleEngines} idle)</span>
            </Stepper>
            <DamageNote loc={siteKey(site.id)} type={POWER_ENGINE} placed={engines} />

            {/* Steam gauge (user's choice): steam is a flow, not stored (D26). It fills to the share
                of the boilers' steam the engines are using; the number is steam used per second.
                It sits in a bank row like a furnace's output bank, on the tile's own background. */}
            <div className="site-row bank-row">
                <div
                    className="imgdiv bank-tile rate-tile steam-tile"
                    style={{ '--fill': steamFill }}
                    data-fill={steamFill}
                    role="status"
                    aria-label="Steam used per second"
                    title={`Steam: ${perSecond(steamUsed)} used of ${perSecond(steamMade)} the boilers can make`}
                >
                    <img src={getImage('Steam')} alt="Steam" />
                    <span className="img-number">{perSecond(steamUsed)}</span>
                </div>
            </div>

            {site.machines > 0 && <p className="muted">{note}</p>}

            {site.machines === 0 && engines === 0 && pipeLanes === 0 && !hasInserters && (
                <button className="link-button" onClick={() => dispatch(repurposeSite(site.id))}>Repurpose site</button>
            )}
        </div>
    );
};

export default Site;
