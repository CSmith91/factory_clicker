import React from 'react';
import { useSelector } from 'react-redux';
import { useScreenToggle } from '../hooks/useScreenToggle';
import { pollutionSources } from '../app/features/pollution/pollutionThunks';

// Pollution (stage 11.1, D41): a top-bar button, always shown, with the rate made per minute.
// It, or O, opens a screen like the Power screen: made, absorbed and the pool, then every
// polluting machine. Per minute, Factorio's unit. Trees absorb from stage 11.2 and
// evolution joins in 11.3.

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
    const rate = sources.reduce((total, s) => total + s.perMinute, 0);

    return (
        <>
            <button
                ref={openButton}
                className="lit-at-night"
                aria-haspopup="dialog"
                aria-expanded={open}
                title="Pollution (O)"
                onClick={() => setOpen(true)}
            >
                Pollution {perMinute(rate)}
            </button>

            {open && (
                <div className="screen-backdrop" onClick={() => setOpen(false)}>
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
                            <p className="power-value" aria-label="Absorbed">{perMinute(0)}</p>
                            <p className="power-value" aria-label="Pool">{amount(pool)}</p>
                            <p className="power-value" aria-label="Made in total">{amount(made)}</p>
                        </div>
                        <p className="muted">Pollution not absorbed collects in the pool. Trees will absorb it in a later stage.</p>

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
