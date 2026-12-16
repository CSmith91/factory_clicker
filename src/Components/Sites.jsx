import React from 'react';
import { useSelector } from 'react-redux';
import './Sites.css';
import Site from './Site';
import { SITES_PER_ROW } from '../data/sites';

// The Sectors grid. Sites come from Redux (Phase 6); the starting layout is one row
// of three (D6), set in src/data/sites.js. Expansion (8.9) adds rows of SITES_PER_ROW beneath.
const Sites = () => {
    const siteIds = useSelector(state => state.sites.list.map(site => site.id), shallowArray);

    return (
        <div>
            <h2 className="lit-at-night">Sectors</h2>
            <div className="inventory-div">
                <div
                    className="ingredient-grid"
                    style={{ gridTemplateColumns: `repeat(${SITES_PER_ROW}, 1fr)` }}
                >
                    {siteIds.map((siteId) => (
                        <Site key={siteId} siteId={siteId} />
                    ))}
                </div>
            </div>
        </div>
    );
};

// Re-render only when the list of ids actually changes, not on every tick.
const shallowArray = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

export default Sites;
