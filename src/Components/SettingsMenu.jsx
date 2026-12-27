import React, { useEffect, useRef, useState } from 'react';
import { SofterNightsToggle } from './Night';

// Settings (stage 11.5+, D47): a top-bar button with a small dropdown for choices about how
// you play, not what you play. Softer nights lives here; the bulk add choices join it once
// they are researched (step B). Like Pollution and Power, the button goes dark at night
// (the user's choice): it stays clickable, just harder to see.
// Esc, the button again, or a click anywhere outside closes it.
const SettingsMenu = ({ softerNights, setSofterNights, children }) => {
    const [open, setOpen] = useState(false);
    const wrapper = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
        const onPointer = (e) => {
            if (wrapper.current && !wrapper.current.contains(e.target)) setOpen(false);
        };
        window.addEventListener('keydown', onKey);
        document.addEventListener('mousedown', onPointer);
        return () => {
            window.removeEventListener('keydown', onKey);
            document.removeEventListener('mousedown', onPointer);
        };
    }, [open]);

    return (
        <div className="settings-menu" ref={wrapper}>
            <button
                className={`settings-button ${open ? 'open' : ''}`}
                aria-expanded={open}
                aria-haspopup="true"
                title="Settings"
                onClick={() => setOpen(o => !o)}
            >
                Settings
            </button>
            {open && (
                <div className="settings-panel" role="dialog" aria-label="Settings">
                    <p className="panel-label">Night</p>
                    <SofterNightsToggle softer={softerNights} setSofter={setSofterNights} />
                    {children}
                </div>
            )}
        </div>
    );
};

export default SettingsMenu;
