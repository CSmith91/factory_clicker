import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { getImage } from './Images/images';
import {
    BELT_TYPES, laneDef, laneSpeed, originList, nextLaneToClear,
    clearLane, placeBelt, removeBelt, setOrigin,
} from '../app/features/bus/busThunks';
import { itemCount } from '../app/inventory';

const sameList = (a, b) => a.join() === b.join();
const listOf = (map) => Object.entries(map).map(([item, n]) => `${n} ${item}`).join(', ');

// The belt bus (Phase 7c, D19): one section beneath Sectors. Each lane carries items from
// the bank it is pointed at into the inventory, one at a time.
const Bus = () => {
    const lanes = useSelector(state => state.bus.lanes.map(l => l.no), sameList);
    const beltsUnlocked = useSelector(state => BELT_TYPES.some(b => state.ingredients[b]?.unlocked));
    if (!beltsUnlocked) return null;   // appears with the Transport Belts research (it unlocks Belt Lane)

    return (
        <div>
            <h2>Bus</h2>
            <div className="bus-div">
                {lanes.map(no => <Lane key={no} no={no} />)}
            </div>
        </div>
    );
};

const Lane = ({ no }) => {
    const dispatch = useDispatch();
    const lane = useSelector(state => state.bus.lanes.find(l => l.no === no));
    const isNext = useSelector(state => nextLaneToClear(state) === no);
    const def = laneDef(no);
    const canAfford = useSelector(state => Object.entries(def.cost).every(([item, n]) => itemCount(state, item) >= n));
    const origins = useSelector(originList, (a, b) => sameList(a.map(o => o.key + o.label), b.map(o => o.key + o.label)));
    const placeable = useSelector(state => BELT_TYPES.filter(b => (state.ingredients[b]?.idleCount || 0) > 0), sameList);

    if (!lane.unlocked) {
        return <div className="site-tile lane-locked"><p className="site-tile-title">Lane {no}</p><p className="muted">Locked</p></div>;
    }
    if (!lane.clear) {
        return (
            <div className="site-tile">
                <p className="site-tile-title">Lane {no}</p>
                {isNext ? (
                    // Like the old Expansion button, coloured like a research card:
                    // green if affordable, greyed with a red edge if not (App.css .research-card)
                    <button
                        onClick={() => dispatch(clearLane(no))}
                        disabled={!canAfford}
                        className={`research-card ${canAfford ? 'affordable' : 'unaffordable'}`}
                    >
                        Clear lane {no}
                        <br />
                        {canAfford ? `Use ${listOf(def.cost)}` : `(Requires ${listOf(def.cost)})`}
                        <br />
                        Gain: {listOf(def.gain)}
                    </button>
                ) : (
                    <p className="muted">Clear lane {no - 1} first</p>
                )}
            </div>
        );
    }

    const speedClass = lane.belt
        ? (laneSpeed(lane.belt) >= 5 ? 'flashing-fast' : laneSpeed(lane.belt) >= 3 ? 'flashing-medium' : 'flashing-slow')
        : '';

    return (
        <div className="site-tile site-active">
            <p className="site-tile-title">Lane {no}</p>
            {lane.belt ? (
                <div className="site-row">
                    <div className={lane.trip ? speedClass : ''}>
                        <img src={getImage(lane.belt)} alt={lane.belt} className="row-icon" />
                    </div>
                    <span>{laneSpeed(lane.belt)}/s</span>
                    <button className="link-button" onClick={() => dispatch(removeBelt(no))}>Remove</button>
                </div>
            ) : (
                <div className="site-row">
                    {placeable.length === 0 && <span className="muted">No idle Belt Lanes</span>}
                    {placeable.map(b => (
                        <button key={b} className="small-button" onClick={() => dispatch(placeBelt(no, b))}>Place {b}</button>
                    ))}
                </div>
            )}
            <label className="lane-origin">
                From:{' '}
                <select
                    aria-label={`Lane ${no} origin`}
                    value={lane.origin || ''}
                    onChange={(e) => dispatch(setOrigin(no, e.target.value))}
                >
                    <option value="">(none)</option>
                    {origins.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
                    {/* keep a site that is no longer active selectable, so the choice isn't lost silently */}
                    {lane.origin && !origins.some(o => o.key === lane.origin) && (
                        <option value={lane.origin}>{lane.origin} (inactive)</option>
                    )}
                </select>
            </label>
            {lane.trip && (
                <progress className="machine-progress" max={1} value={Math.min(1, lane.trip.progress)} aria-label={`Lane ${no} carrying ${lane.trip.item}`} />
            )}
        </div>
    );
};

export default Bus;
