import React, { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { selectResearch } from '../app/selectors';
import { canAfford } from '../app/features/research/researchThunks';
import Research from './Research';
import CompletedResearch from './CompletedResearch';
import Cheats from './Cheats';
import { testMode, speedMode } from '../config';

// Research lives on its own screen, like Factorio's technology screen (restyle 3b, D24).
// The top-bar button (or the T key) opens it; Esc, ✕ or clicking outside closes it.
// The game keeps running underneath. A badge on the button counts research you can afford now,
// so the player is told when something is ready instead of having to watch a list.

// How many visible, not-yet-done research entries the player can afford right now.
const selectReadyCount = (state) => Object.values(selectResearch(state))
    .filter(r => r.isVisible && !r.unlocked && canAfford(state, r.cost)).length;

const ResearchScreen = () => {
    const [open, setOpen] = useState(false);
    const ready = useSelector(selectReadyCount);
    const openButton = useRef(null);
    const closeButton = useRef(null);
    const wasOpen = useRef(false);

    // T toggles the screen, Esc closes it. Ignored while typing or with Ctrl/Alt/Cmd held.
    useEffect(() => {
        const onKey = (e) => {
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;
            if (e.key === 't' || e.key === 'T') setOpen(o => !o);
            else if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // Keyboard focus moves into the screen when it opens, and back to the button when it closes.
    useEffect(() => {
        if (open) closeButton.current?.focus();
        else if (wasOpen.current) openButton.current?.focus();
        wasOpen.current = open;
    }, [open]);

    const label = ready > 0 ? `Research (${ready} ready)` : 'Research';

    return (
        <>
            <button
                ref={openButton}
                className="research-open"
                aria-label={label}
                aria-haspopup="dialog"
                aria-expanded={open}
                title="Research (T)"
                onClick={() => setOpen(true)}
            >
                Research
                {ready > 0 && <span className="badge">{ready} ready</span>}
            </button>

            {open && (
                <div className="screen-backdrop" onClick={() => setOpen(false)}>
                    <div
                        className="screen"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Research"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="screen-header">
                            <h2>Research</h2>
                            <button
                                ref={closeButton}
                                className="screen-close"
                                aria-label="Close research"
                                title="Close (Esc)"
                                onClick={() => setOpen(false)}
                            >
                                ✕
                            </button>
                        </div>
                        <div className="screen-body">
                            <div className="screen-column">
                                <h3>Available</h3>
                                {/* testMode shows the cheat grid instead of Research, as the old game did */}
                                {testMode ? <Cheats /> : <Research />}
                                {speedMode && <Cheats />}
                            </div>
                            <div className="screen-column">
                                <h3>Completed</h3>
                                <CompletedResearch />
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default ResearchScreen;
