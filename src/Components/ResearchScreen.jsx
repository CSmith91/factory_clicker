import React from 'react';
import { useScreenToggle } from '../hooks/useScreenToggle';
import { useSelector } from 'react-redux';
import { selectResearch } from '../app/selectors';
import { canAfford } from '../app/features/research/researchThunks';
import { RESEARCH_DEFS } from '../data/research';
import Research from './Research';
import CompletedResearch from './CompletedResearch';
import Cheats from './Cheats';
import { testMode, speedMode } from '../config';

// Research lives on its own screen, like Factorio's technology screen (restyle 3b, D24).
// The top-bar button (or the T key) opens it; Esc, ✕ or clicking outside closes it.
// The game keeps running underneath. A badge on the button counts research you can afford now,
// so the player is told when something is ready instead of having to watch a list.

// How many visible, not-yet-done research entries the player can afford right now.
export const selectReadyCount = (state) => Object.values(selectResearch(state))
    .filter(r => r.isVisible && !r.unlocked && r.cost && canAfford(state, r.cost)).length;   // pack researches (labs) aren't "ready" here

// Labs are standing idle: a Lab site exists, a pack research is on offer, and none is chosen.
export const selectNoResearchChosen = (state) =>
    state.sites.list.some(site => site.purpose === 'lab') && !state.labResearch.active &&
    Object.entries(RESEARCH_DEFS).some(([key, def]) =>
        def.units && state.unlockables[key]?.isVisible && !state.unlockables[key]?.unlocked);

const ResearchScreen = () => {
    const [open, setOpen, openButton, closeButton] = useScreenToggle('t');
    const ready = useSelector(selectReadyCount);
    const idleLabs = useSelector(selectNoResearchChosen);
    // The button flashes amber when there is something to do here (user's choice, 2026-12-18).
    const attention = ready > 0 || idleLabs;

    const label = [ready > 0 && `${ready} ready`, idleLabs && 'no research selected'].filter(Boolean).join(', ');

    return (
        <>
            <button
                ref={openButton}
                className="research-open"
                aria-label={label ? `Research (${label})` : 'Research'}
                aria-haspopup="dialog"
                aria-expanded={open}
                title="Research (T)"
                onClick={() => setOpen(true)}
            >
                Research
                {ready > 0 && <span className="badge">{ready} ready</span>}
                {/* The flash: an amber copy of the button's face, laid exactly over it on a layer above
                    the night (user's choice, 2026-12-19). It fades in and out, so the button seems to turn
                    amber and back. At night the grey button beneath darkens, but the amber copy doesn't.
                    It is decoration (aria-hidden, clicks pass through): the real button stays the one control. */}
                {attention && (
                    <span className="attention-flash" data-testid="research-attention" aria-hidden="true">
                        Research
                        {ready > 0 && <span className="badge">{ready} ready</span>}
                    </span>
                )}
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
