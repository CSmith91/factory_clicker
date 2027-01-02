import React from "react";
import { useSelector, useDispatch } from 'react-redux';
import { selectTools } from '../app/selectors';
import { repairTool } from '../app/features/research/researchThunks';
import { getImage } from './Images/images';
import { Stepper } from './MachineControls';
import { equip, unequip, loadAmmo, unloadAmmo, itemsForSlot } from '../app/features/player/playerThunks';
import RoundsBar from './RoundsBar';
import { useGuideMark } from './Guide';
import { PLAYER_MAX_HEALTH, AMMO_SLOT_SIZE } from '../data/player';
import { INGREDIENT_DEFS } from '../data/items';
import { improvedStats } from '../app/features/combat/bonuses';
import './Site.css';   // the shared panel rows (panel-section, control-row, row-icon)

// Which player slot an item goes in ('armour' / 'weapon'), from items.js.
const INGREDIENT_SLOT = Object.fromEntries(Object.entries(INGREDIENT_DEFS).filter(([, d]) => d.slot).map(([n, d]) => [n, d.slot]));

// Weapons, Tools & Repairs (renamed in stage 11.5+, D47: this box is the player): the old Tools condition readout (pre-redux Tools.jsx, rendered by the live
// game's FactorySection) merged with the Phase 5 repair buttons.
// The repair check, cost and alert live in the repairTool thunk.
// Restyle 3d (D24): one card per tool with a condition bar, green → amber → red as it wears.

// Display only: which status colour the bar uses (App.css .condition-*)
const conditionClass = (durability) => (durability > 50 ? 'good' : durability > 20 ? 'worn' : 'bad');
const sameList = (a, b) => a.join() === b.join();
const PACK_HEALTH = INGREDIENT_DEFS['Repair Pack'].repairHealth;   // stage 11.7

// ---------------------------------------------------------------------
// The player's kit (stage 11.5+, D47): this box is the player, not the base.
// Armour and weapon: one item each, taken from its idle pool like a machine (0 / 1, n idle).
// Ammo: one magazine type, up to AMMO_SLOT_SIZE, with [−5] / [+5] once Bulk Handling is
// researched; a slim orange bar shows the rounds left in the magazine being fired.
// Health shows only when it is below full. Appears with Hardcore Metal Work.
// ---------------------------------------------------------------------
const EquipRow = ({ item }) => {
    const dispatch = useDispatch();
    const slot = useSelector(state => state.player[INGREDIENT_SLOT[item]]);
    const idle = useSelector(state => state.ingredients[item]?.idleCount || 0);
    const mark = useGuideMark();   // the combat lesson outlines it (2026-12-30)
    return (
        <div className="control-row">
            <img src={getImage(item)} alt={item} title={item} className="row-icon" />
            {/* No bulk buttons: you can own only one (D47) */}
            <Stepper
                minusLabel={`Unequip ${item}`}
                plusLabel={`Equip ${item}`}
                onMinus={() => dispatch(unequip(item))}
                onPlus={() => dispatch(equip(item))}
                plusMark={mark(`kit:equip:${item}`)}
            >
                {slot === item ? 1 : 0} / 1 <span className="muted">({idle} idle)</span>
            </Stepper>
        </div>
    );
};

const AmmoRow = ({ item }) => {
    const ammo = useSelector(state => state.player.ammo);
    const mine = ammo.item === item;
    const mark = useGuideMark();
    return (
        <div className="control-row">
            <img src={getImage(item)} alt={item} title={item} className="row-icon" />
            <RoundsBar item={item} />
            <Stepper
                minusLabel={`Unload ${item}`}
                plusLabel={`Load ${item}`}
                minusAction={() => unloadAmmo(item)}
                plusAction={() => loadAmmo(item)}
                plusMark={mark(`kit:load:${item}`)}
            >
                {mine ? ammo.count : 0} / {AMMO_SLOT_SIZE}
            </Stepper>
        </div>
    );
};

const PlayerKit = () => {
    const health = useSelector(state => state.player.health);
    const repairHealth = useSelector(state => state.player.repairHealth || 0);   // stage 11.7
    const unlocked = (slot) => (state) => itemsForSlot(slot).filter(name => state.ingredients[name]?.unlocked);
    const armour = useSelector(unlocked('armour'), sameList);
    const weapons = useSelector(unlocked('weapon'), sameList);
    const ammo = useSelector(unlocked('ammo'), sameList);
    // Part-fired magazines the gun cycle kept aside (D56): "Shotgun Shells: 4 rounds"
    const spare = useSelector(state => Object.entries(state.player.spareRounds || {})
        .map(([item, rounds]) => `${item}: ${rounds} round${rounds === 1 ? '' : 's'}`), sameList);
    return (
        <div className="kit-tile">
            {health < PLAYER_MAX_HEALTH && (
                <div className="panel-section">
                    <p className="tool-label">Health: {Math.ceil(health)} / {PLAYER_MAX_HEALTH}</p>
                    <div className={`condition-bar condition-${conditionClass((health / PLAYER_MAX_HEALTH) * 100)}`} aria-hidden="true">
                        <div style={{ width: `${Math.max(0, (health / PLAYER_MAX_HEALTH) * 100)}%` }} />
                    </div>
                </div>
            )}
            <div className="panel-section">
                <p className="panel-label">Armour</p>
                {armour.map(item => <EquipRow key={item} item={item} />)}
            </div>
            <div className="panel-section">
                <p className="panel-label">Weapon</p>
                {weapons.map(item => <EquipRow key={item} item={item} />)}
            </div>
            <div className="panel-section">
                <p className="panel-label">Ammo</p>
                {ammo.map(item => <AmmoRow key={item} item={item} />)}
                {spare.length > 0 && <p className="muted">Kept aside: {spare.join(', ')}</p>}
            </div>
            {repairHealth > 0 && (
                <div className="panel-section">
                    <p className="tool-label">Repair Pack in use: {Math.ceil(repairHealth)} / {PACK_HEALTH} health</p>
                    <div className="condition-bar condition-good" aria-hidden="true">
                        <div style={{ width: `${(repairHealth / PACK_HEALTH) * 100}%` }} />
                    </div>
                </div>
            )}
        </div>
    );
};

// Up to 2 decimals, without trailing zeros: 5.5, 6.05, 11
const stat = (n) => String(Math.round(n * 100) / 100);
const sameLines = (a, b) => a.length === b.length && a.every((l, i) => l.item === b[i].item && l.stat === b[i].stat && l.now === b[i].now);

// What research has improved (Physical Projectile Damage, Weapon Shooting Speed): one line per
// improved stat of an unlocked item, base -> now. Hidden until something is improved.
export const ResearchBonuses = () => {
    const lines = useSelector(improvedStats, sameLines);
    if (lines.length === 0) return null;
    return (
        <div className="bonus-card" role="region" aria-label="Research bonuses">
            <p className="panel-label">Research bonuses</p>
            <ul className="bonus-list">
                {lines.map(({ item, stat: name, base, now, unit }) => (
                    <li key={`${item}|${name}`}>
                        <img src={getImage(item)} alt="" className="row-icon" />
                        <span>{item} {name} {stat(base)}{unit} → <strong>{stat(now)}{unit}</strong></span>
                        <span className="muted"> (+{stat((now / base - 1) * 100)}%)</span>
                    </li>
                ))}
            </ul>
        </div>
    );
};

const RepairTools = () => {
    const dispatch = useDispatch();
    const tools = useSelector(selectTools);
    const unlocked = Object.entries(tools).filter(([_, tool]) => tool.unlocked);
    const kitShown = useSelector(state => Boolean(state.unlockables.metalwork1?.unlocked));

    return (
        <div className="tools">
            <h2 className="lit-at-night">Weapons, Tools &amp; Repairs</h2>
            {kitShown && <PlayerKit />}
            <div className="tool-list">
                {unlocked.map(([toolName, tool]) => (
                    <div key={toolName} className="tool-card">
                        {/* Same readout as the old game: whole percent, rounded down */}
                        <p className="tool-label">
                            {toolName} Condition: {Math.floor(tool.durability)}%
                            {tool.durability <= 0 && ' (broken)'}
                        </p>
                        <div className={`condition-bar condition-${conditionClass(tool.durability)}`} aria-hidden="true">
                            <div style={{ width: `${Math.max(0, Math.min(100, tool.durability))}%` }} />
                        </div>
                        {tool.durability < 100 && (
                            <button className="small-button" onClick={() => dispatch(repairTool(toolName))}>
                                Repair {toolName} ({Object.entries(tool.cost).map(([res, amount]) => `${amount} ${res}`).join(', ')})
                            </button>
                        )}
                    </div>
                ))}
            </div>
            <ResearchBonuses />
        </div>
    );
};

export default RepairTools;
