import React, { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { selectTimeOfDay, shownDarkness } from '../app/features/daylight/daylight';
import { LIGHT_RADIUS_PX } from '../data/daylight';

export const SOFTER_NIGHTS_PREF = 'softer-nights';

// Darkness rounded to 1%, so the overlay redraws ~100 times a dusk, not every tick.
const roundTo = (n) => Math.round(n * 100) / 100;

// The night (stage 8.10). A fixed layer over the factory, below the full-page screens,
// alerts and craft queue. Clicks pass through it. A radial hole in it (LIGHT_RADIUS_PX)
// follows the mouse; without a mouse it sits on the focused control (keyboard) or the
// last tap (touch) (Q8.17c). The position goes straight into CSS variables, so moving
// the mouse never re-renders React. `softer` comes from App, which also feeds the toggle.
const Night = ({ softer }) => {
    const layer = useRef(null);
    const darkness = useSelector(state => roundTo(shownDarkness(selectTimeOfDay(state), softer)));

    useEffect(() => {
        const place = (x, y) => {
            layer.current?.style.setProperty('--light-x', `${x}px`);
            layer.current?.style.setProperty('--light-y', `${y}px`);
        };
        place(window.innerWidth / 2, window.innerHeight / 2);   // until the player moves
        const onPointer = (e) => place(e.clientX, e.clientY);    // mouse moves, touch taps
        const onFocus = (e) => {
            const r = e.target?.getBoundingClientRect?.();
            if (r) place(r.left + r.width / 2, r.top + r.height / 2);
        };
        window.addEventListener('pointermove', onPointer);
        window.addEventListener('pointerdown', onPointer);
        window.addEventListener('focusin', onFocus);
        return () => {
            window.removeEventListener('pointermove', onPointer);
            window.removeEventListener('pointerdown', onPointer);
            window.removeEventListener('focusin', onFocus);
        };
    }, []);

    return (
        <div
            ref={layer}
            className="night"
            aria-hidden="true"
            data-testid="night"
            data-darkness={darkness}
            style={{ '--darkness': darkness, '--light-radius': `${LIGHT_RADIUS_PX}px` }}
        />
    );
};

// The top-bar switch for "Softer nights" (Q8.17d). App remembers it per browser (useUiPref).
export const SofterNightsToggle = ({ softer, setSofter }) => {
    return (
        <button
            className={`softer-nights ${softer ? 'on' : ''}`}
            aria-pressed={softer}
            title="Softer nights: the page never gets more than half dark"
            onClick={() => setSofter(!softer)}
        >
            Softer nights: {softer ? 'on' : 'off'}
        </button>
    );
};

export default Night;
