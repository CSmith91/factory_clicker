import { useEffect, useRef, useState } from 'react';

// A full-page screen opened from the top bar (Research: T, Power: P).
// The key toggles it and Esc closes it, ignored while typing or with Ctrl/Alt/Cmd held.
// Keyboard focus moves to the close button when it opens, and back to the opening button
// when it closes. Returns [open, setOpen, openButtonRef, closeButtonRef].
export const useScreenToggle = (hotkey) => {
    const [open, setOpen] = useState(false);
    const openButton = useRef(null);
    const closeButton = useRef(null);
    const wasOpen = useRef(false);

    useEffect(() => {
        const onKey = (e) => {
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;
            if (e.key.toLowerCase() === hotkey) setOpen(o => !o);
            else if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [hotkey]);

    useEffect(() => {
        if (open) closeButton.current?.focus();
        else if (wasOpen.current) openButton.current?.focus();
        wasOpen.current = open;
    }, [open]);

    return [open, setOpen, openButton, closeButton];
};
