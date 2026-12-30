import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useScreenToggle } from '../hooks/useScreenToggle';
import { loadFraction, gaugeLevel } from '../app/features/power/powerThunks';
import { changeTestLoad } from '../app/features/power/powerSlice';
import { fluidSupply } from '../app/features/pumps/pumpsThunks';
import { Stepper } from './MachineControls';
import { testMode, speedMode } from '../config';

// The power network (stage 8.6, D26). A top-bar ⚡ gauge shows the load (demand ÷ capacity,
// one scale: over 100% means machines slow to capacity ÷ demand, Q8.2). Clicking it, or P,
// opens the Power screen, laid out like the legacy Power panel (Power.jsx): the network's
// totals in a grid, then each Power site and the water it uses.

const TEST_LOAD_STEP = 450;   // kW: half a Steam Engine per click (test/speed mode only)

const kW = (n) => `${Math.round(n).toLocaleString()} kW`;
const percent = (load) => (load === Infinity ? 'no power' : `${Math.round(load * 100)}%`);

const GAUGE_TITLES = {
    idle: 'Power: nothing is using power',
    ok: 'Power: plenty of spare capacity',
    near: 'Power: nearly at capacity - build more soon',
    short: 'Power: overloaded - electric machines slow down',
};

const PowerScreen = () => {
    const dispatch = useDispatch();
    const [open, setOpen, openButton, closeButton] = useScreenToggle('p');
    const balance = useSelector(state => state.power);
    const powerSites = useSelector(state => state.sites.list.filter(s => s.status === 'active' && s.purpose === 'power'),
        (a, b) => a.length === b.length && a.every((s, i) => s === b[i]));
    const waterSupply = useSelector(state => fluidSupply(state, 'Water'));
    const revealed = useSelector(state => Boolean(state.unlockables.boiler?.unlocked));

    if (!revealed) return null;   // appears with "Boilers, Pipes and Steam Engines"

    const load = loadFraction(balance);
    const level = gaugeLevel(load);

    return (
        <>
            <button
                ref={openButton}
                className={`power-open lit-at-night gauge-${level}`}
                aria-label={`Power: ${load === null ? 'no demand' : percent(load) + ' load'}`}
                aria-haspopup="dialog"
                aria-expanded={open}
                title={`${GAUGE_TITLES[level]} (P)`}
                onClick={() => setOpen(true)}
            >
                Power <span className="top-bar-number power-number">{load === null ? '—' : percent(load)}</span>
            </button>

            {open && (
                <div className="screen-backdrop" onClick={() => setOpen(false)}>
                    <div className="screen" role="dialog" aria-modal="true" aria-label="Power" onClick={(e) => e.stopPropagation()}>
                        <div className="screen-header">
                            <h2>Power</h2>
                            <button ref={closeButton} className="screen-close" aria-label="Close power" title="Close (Esc)"
                                onClick={() => setOpen(false)}>✕</button>
                        </div>

                        {/* The legacy grid: labels, then values ("Stored" returns with accumulators) */}
                        <div className="power-grid">
                            <p className="power-cell">Demand</p>
                            <p className="power-cell">Generated</p>
                            <p className="power-cell">Capacity</p>
                            <p className="power-cell">Satisfaction</p>
                            <p className="power-value" aria-label="Demand">{kW(balance.demand)}</p>
                            <p className="power-value" aria-label="Generated">{kW(balance.output)}</p>
                            <p className="power-value" aria-label="Capacity">{kW(balance.capacity)}</p>
                            <p className={`power-value gauge-text-${level}`} aria-label="Satisfaction">
                                {Math.round(balance.satisfaction * 100)}%
                            </p>
                        </div>
                        {level === 'short' && (
                            <p className="muted">Electric machines run at {Math.round(balance.satisfaction * 100)}% speed. Add boilers, engines or water.</p>
                        )}

                        <h3 className="power-heading">Power sites</h3>
                        {powerSites.length === 0
                            ? <p className="muted">No Power site yet: give a cleared site the Power function.</p>
                            : (
                                <table className="power-sites">
                                    <thead>
                                        <tr><th>Site</th><th>Boilers</th><th>Engines</th><th>Generating</th><th>Can make</th></tr>
                                    </thead>
                                    <tbody>
                                        {powerSites.map(site => (
                                            <tr key={site.id}>
                                                <td>#{site.id}</td>
                                                <td>{site.machines}</td>
                                                <td>{site.engines || 0}</td>
                                                <td>{kW(balance.sites[site.id]?.output || 0)}</td>
                                                <td>{kW(balance.sites[site.id]?.capacity || 0)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        <p className="muted">
                            Water: using {Math.round(balance.waterDraw).toLocaleString()} of {waterSupply.toLocaleString()} /s from the pumps.
                        </p>

                        {(testMode || speedMode) && (
                            <div className="panel-section">
                                <p className="panel-label">Test load (until real consumers arrive)</p>
                                <Stepper
                                    minusLabel="Lower test load"
                                    plusLabel="Raise test load"
                                    onMinus={() => dispatch(changeTestLoad(-TEST_LOAD_STEP))}
                                    onPlus={() => dispatch(changeTestLoad(TEST_LOAD_STEP))}
                                >
                                    {kW(balance.testLoad)}
                                </Stepper>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );
};

export default PowerScreen;
