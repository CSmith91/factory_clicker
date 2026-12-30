import React, { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useScreenToggle } from '../hooks/useScreenToggle';
import { getImage } from './Images/images';
import { expansionUnlocked, nextRowCost, findRow, RADAR } from '../app/features/expansion/expansionThunks';
import { itemCount } from '../app/inventory';
import { siteRow, selectRowsFound } from '../app/selectors';
import { SITES_PER_ROW } from '../data/sites';
import { markExpansionSeen } from '../app/features/guide/guideSlice';

// The Expansion screen (stage 8.9, Q8.16). It opens from the top bar, or with E, once Radar is
// researched. Spend Radars to find the next row of sites; they arrive covered in trees.
// The map, biter nests and military equipment come later (ROADMAP: military and biters).
const ExpansionScreen = () => {
    const dispatch = useDispatch();
    const [open, setOpen, openButton, closeButton] = useScreenToggle('e');
    const unlocked = useSelector(expansionUnlocked);
    const rowsFound = useSelector(selectRowsFound);
    const cost = useSelector(nextRowCost);
    const radars = useSelector(state => itemCount(state, RADAR));
    const rows = useSelector(state => {
        const byRow = {};
        for (const site of state.sites.list) (byRow[siteRow(site.id)] ??= []).push(site.status);
        return Object.entries(byRow).map(([row, statuses]) => `${row}:${statuses.join(',')}`);
    }, (a, b) => a.join('|') === b.join('|'));
    // New with Radar (2026-12-30): outlined, like a guide step, until it is first opened
    const seen = useSelector(state => state.guide.expansionSeen);
    useEffect(() => { if (open && !seen) dispatch(markExpansionSeen()); }, [open, seen, dispatch]);

    if (!unlocked) return null;   // appears with the Radar research

    const affordable = radars >= cost;

    return (
        <>
            <button
                ref={openButton}
                className={`research-open ${seen ? '' : 'guide-target'}`}
                aria-haspopup="dialog"
                aria-expanded={open}
                title="Expansion (E)"
                onClick={() => setOpen(true)}
            >
                Expansion
                {affordable && <span className="badge">ready</span>}
            </button>

            {open && (
                <div className="screen-backdrop" onClick={() => setOpen(false)}>
                    <div className="screen" role="dialog" aria-modal="true" aria-label="Expansion" onClick={(e) => e.stopPropagation()}>
                        <div className="screen-header">
                            <h2>Expansion</h2>
                            <button ref={closeButton} className="screen-close" aria-label="Close expansion" title="Close (Esc)"
                                onClick={() => setOpen(false)}>✕</button>
                        </div>

                        <h3 className="power-heading">Your base</h3>
                        <ul className="expansion-rows">
                            {rows.map(entry => {
                                const [row, statuses] = entry.split(':');
                                const n = Number(row);
                                const first = (n - 1) * SITES_PER_ROW + 1;
                                const blocked = statuses.split(',').filter(s => s === 'blocked').length;
                                return (
                                    <li key={row}>
                                        <strong>Row {n}</strong>: sites {first}–{first + SITES_PER_ROW - 1}
                                        <span className="muted">
                                            {n === 1 ? ' (home)' : ''}
                                            {blocked > 0 ? `, ${blocked} still covered in trees` : ''}
                                            {n > 1 ? `. Connections here need ${n} lanes each.` : ''}
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>

                        <h3 className="power-heading">Scout a new row</h3>
                        <div className="control-row">
                            <img src={getImage(RADAR)} alt={RADAR} title={RADAR} className="row-icon" />
                            <button
                                onClick={() => dispatch(findRow())}
                                disabled={!affordable}
                                title={affordable ? undefined : `You have ${radars} of ${cost} Radars`}
                            >
                                Find row {rowsFound + 2}: spend {cost} Radars
                            </button>
                            <span className="muted">({radars} owned)</span>
                        </div>
                        <p className="muted">
                            New sites arrive covered in trees. Each search costs twice the last.
                        </p>
                    </div>
                </div>
            )}
        </>
    );
};

export default ExpansionScreen;
