import { useState, useCallback } from 'react';

// Remembered UI choices (e.g. which patches are collapsed), kept in their own
// localStorage key, separate from the game save. They are preferences about how the
// page looks, not game state, so they survive "Reset game" and never touch saves.
export const UI_PREFS_KEY = 'factory-clicker-ui';

const readAll = () => {
    try {
        return JSON.parse(window.localStorage.getItem(UI_PREFS_KEY)) || {};
    } catch (e) {
        return {};   // storage blocked or corrupt: fall back to defaults
    }
};

// Works like useState, but the value is remembered across reloads under `name`.
export const useUiPref = (name, fallback) => {
    const [value, setValue] = useState(() => {
        const saved = readAll()[name];
        return saved === undefined ? fallback : saved;
    });
    const set = useCallback((next) => {
        setValue(next);
        try {
            window.localStorage.setItem(UI_PREFS_KEY, JSON.stringify({ ...readAll(), [name]: next }));
        } catch (e) {
            // storage blocked: the choice just isn't remembered
        }
    }, [name]);
    return [value, set];
};
