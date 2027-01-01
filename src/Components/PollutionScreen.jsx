import React from 'react';
import { useSelector } from 'react-redux';
import { useScreenToggle } from '../hooks/useScreenToggle';
import { attacksStarted, cooldownTicksLeft, nextWaveSize, nextWave as selectNextWave, poolForWave } from '../app/features/pollution/attacks';
import { describeEnemies } from '../app/features/pollution/waveMix';
import { TICKS_PER_SECOND } from '../app/engine/constants';
import { shortNumber } from '../app/format';
import { pollutionSources, absorbingPerMinute, absorptionPerMinute, forestRows, forestHealth, evolutionShares } from '../app/features/pollution/pollutionThunks';

// Pollution (stage 11.1, D41): a top-bar button, always shown, with the rate made per minute.
// It, or O, opens a screen like the Power screen: made, absorbed and the pool, then every
// polluting machine. Per minute, Factorio's unit. Trees absorb from the pool (stage 11.2,
// D42). Evolution (stage 11.3, D43) as Factorio shows it: 4 decimals, and each source's share.
// Attacks (stage 11.4, D44): when the next wave can set off, and the last one.

const perMinute = (n) => `${n.toLocaleString(undefined, { maximumFractionDigits: 1 })} /min`;
const amount = (n) => n.toLocaleString(undefined, { maximumFractionDigits: 1 });

// Re-render only when the list's numbers change, not on every tick
const sameSources = (a, b) => a.length === b.length && a.every((s, i) =>
    s.where === b[i].where && s.machine === b[i].machine && s.count === b[i].count && s.perMinute === b[i].perMinute);

const PollutionScreen = () => {
    const [open, setOpen, openButton, closeButton] = useScreenToggle('o');
    const sources = useSelector(pollutionSources, sameSources);
    const pool = useSelector(state => state.pollution.pool);
    const made = useSelector(state => state.pollution.made);
    const absorbing = useSelector(absorbingPerMinute);
    const capacity = useSelector(absorptionPerMinute);
    const rows = useSelector(forestRows);
    const health = useSelector(forestHealth);
    const wood = useSelector(state => state.ores.Wood.harvested);
    const evolution = useSelector(state => state.pollution.evolution);
    const shares = useSelector(evolutionShares, (a, b) => a.time === b.time && a.pollution === b.pollution && a.nests === b.nests);
    const pct = (n) => `${Math.round(n * 100)}%`;
    const started = useSelector(attacksStarted);
    const cooldown = useSelector(state => Math.ceil(cooldownTicksLeft(state) / TICKS_PER_SECOND));
    const size = useSelector(nextWaveSize);
    const wave = useSelector(selectNextWave);   // rolled ahead (D53 step 5); null for a tick while it re-rolls
    const lastAttack = useSelector(state => state.pollution.lastAttack);
    // Saves from before step 5 recorded only a number of small biters
    const lastEnemies = lastAttack && (lastAttack.enemies || { 'Small Biter': lastAttack.biters });
    let nextWave;
    if (!started) nextWave = 'Attacks can begin once you have crafted your first Pistol.';
    else if (cooldown > 0) nextWave = `The next wave can't come for ${cooldown} s.`;
    else if (!wave) nextWave = `The next wave will have ${size} ${size === 1 ? 'enemy' : 'enemies'}.`;
    else nextWave = `A wave of ${describeEnemies(wave)} comes when the pool reaches ${Math.ceil(poolForWave(wave))}: the pollution has to reach the nests first.`;
    const rate = sources.reduce((total, s) => total + s.perMinute, 0);

    return (
        <>
            <button
                ref={openButton}
                aria-haspopup="dialog"
                aria-expanded={open}
                title="Pollution (O)"
                onClick={() => setOpen(true)}
            >
                Pollution <span className="top-bar-number pollution-number">{shortNumber(rate)}/min</span>
            </button>

            {open && (
                <div className="screen-backdrop screen-top" onClick={() => setOpen(false)}>
                    <div className="screen" role="dialog" aria-modal="true" aria-label="Pollution" onClick={(e) => e.stopPropagation()}>
                        <div className="screen-header">
                            <h2>Pollution</h2>
                            <button ref={closeButton} className="screen-close" aria-label="Close pollution" title="Close (Esc)"
                                onClick={() => setOpen(false)}>✕</button>
                        </div>

                        <div className="power-grid">
                            <p className="power-cell">Made</p>
                            <p className="power-cell">Absorbed</p>
                            <p className="power-cell">Pool</p>
                            <p className="power-cell">Made in total</p>
                            <p className="power-value" aria-label="Made">{perMinute(rate)}</p>
                            <p className="power-value" aria-label="Absorbed">{perMinute(absorbing)}</p>
                            <p className="power-value" aria-label="Pool">{amount(pool)}</p>
                            <p className="power-value" aria-label="Made in total">{amount(made)}</p>
                        </div>
                        <p className="muted">Pollution the trees can't absorb collects in the pool.</p>

                        <h3 className="power-heading">Forest</h3>
                        <p aria-label="Forest">
                            {rows} {rows === 1 ? 'row' : 'rows'} of forest can absorb up to {perMinute(capacity)}:
                            {' '}{Math.round(health * 100)}% of full strength after {wood.toLocaleString()} Wood harvested.
                        </p>

                        <h3 className="power-heading">Evolution</h3>
                        <p aria-label="Evolution">
                            The enemy has evolved to {evolution.toFixed(4)} ({(evolution * 100).toFixed(2)}%).
                            {' '}From time {pct(shares.time)}, pollution {pct(shares.pollution)}, nests destroyed {pct(shares.nests)}.
                        </p>

                        <h3 className="power-heading">Attacks</h3>
                        <p aria-label="Next wave">{nextWave}</p>
                        {lastAttack && (
                            <p className="muted" aria-label="Last attack">Last attack: {describeEnemies(lastEnemies)} at {lastAttack.where}.</p>
                        )}

                        <h3 className="power-heading">Polluting now</h3>
                        {sources.length === 0
                            ? <p className="muted">Nothing is polluting. Furnaces, drills, boilers and assemblers pollute while they work.</p>
                            : (
                                <table className="power-sites">
                                    <thead>
                                        <tr><th>Where</th><th>Machine</th><th>Count</th><th>Pollution</th></tr>
                                    </thead>
                                    <tbody>
                                        {sources.map(s => (
                                            <tr key={`${s.where}-${s.machine}`}>
                                                <td>{s.where}</td>
                                                <td>{s.machine}</td>
                                                <td>{s.count}</td>
                                                <td>{perMinute(s.perMinute)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                    </div>
                </div>
            )}
        </>
    );
};

export default PollutionScreen;
