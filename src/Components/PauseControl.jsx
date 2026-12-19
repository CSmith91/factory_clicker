import React, { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { togglePause } from '../app/features/debug/debugSlice';

// Pausing the game (user's request, 2026-12-19). The answers it follows:
//   - a Pause / Resume button in the top bar, and Space toggles it from anywhere;
//   - "plan while paused": only the simulation stops (the game loop runs no ticks, so no
//     mining, smelting, crafting, research, inserters, belts, power or day/night). Instant
//     actions still work: placing machines, loading slots, choosing recipes, queueing crafts;
//   - the pause is not saved: a reload always starts running (like the hidden-tab pause, D34).
// It shares the one `paused` flag in the debug slice (not saved), so the debug panel's
// Pause and Step buttons still work alongside it.

export const selectPaused = (state) => state.debug.paused;

const TYPING = ['INPUT', 'TEXTAREA', 'SELECT'];
const isSpace = (e) => e.code === 'Space' || e.key === ' ';

// Space always pauses or resumes, even when a button has focus: a browser would otherwise
// "press" the focused button with Space. Keyboard players press buttons with Enter instead.
const useSpaceToPause = () => {
    const dispatch = useDispatch();
    useEffect(() => {
        const ignore = (e) => e.ctrlKey || e.altKey || e.metaKey || TYPING.includes(e.target?.tagName);
        const onKeyDown = (e) => {
            if (!isSpace(e) || ignore(e)) return;
            e.preventDefault();                     // no button press, no page scroll
            if (!e.repeat) dispatch(togglePause()); // holding Space doesn't flicker
        };
        const onKeyUp = (e) => {
            if (isSpace(e) && !ignore(e)) e.preventDefault();   // some browsers press buttons on key-up
        };
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
        };
    }, [dispatch]);
};

// The top-bar button. Amber while paused, so the state is visible at a glance.
// Kept lit at night: it is how you resume.
export const PauseButton = () => {
    const dispatch = useDispatch();
    const paused = useSelector(selectPaused);
    useSpaceToPause();
    return (
        <button
            className={`pause-button lit-at-night ${paused ? 'paused' : ''}`}
            aria-pressed={paused}
            title={paused ? 'Resume the game (Space)' : 'Pause the game (Space)'}
            onClick={() => dispatch(togglePause())}
        >
            {paused ? 'Resume' : 'Pause'}
        </button>
    );
};

// A banner across the page while paused, so a frozen factory never looks like a bug.
export const PausedBanner = () => {
    const paused = useSelector(selectPaused);
    if (!paused) return null;
    return (
        <div className="paused-banner lit-at-night" role="status">
            <b>Paused.</b> Nothing moves until you resume (press Resume or Space). You can still plan: place machines, load slots, choose recipes.
        </div>
    );
};
