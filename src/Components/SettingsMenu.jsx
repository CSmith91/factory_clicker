import React, { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { SofterNightsToggle } from './Night';
import { useBulk } from './BulkContext';
import { selectBulkAmounts } from '../app/repeatAction';

const sameList = (a, b) => a.join() === b.join();

// Bulk change (D47): shown once Bulk Handling is researched. The dropdown lists every bulk
// amount researched (only 5 for now); the switch shows or hides the [−N] / [+N] buttons.
const BulkSettings = () => {
    const { amount, show, setAmount, setShow } = useBulk();
    const amounts = useSelector(selectBulkAmounts, sameList);
    if (amounts.length === 0) return null;
    const chosen = amounts.includes(amount) ? amount : amounts[amounts.length - 1];
    return (
        <>
            <p className="panel-label">Bulk change</p>
            <label className="settings-row">
                Amount
                <select value={chosen} onChange={(e) => setAmount(Number(e.target.value))} aria-label="Bulk amount">
                    {amounts.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
            </label>
            <button className={`softer-nights ${show ? 'on' : ''}`} aria-pressed={show}
                title="Show or hide the bulk buttons beside every + and −" onClick={() => setShow(!show)}>
                Bulk buttons: {show ? 'shown' : 'hidden'}
            </button>
        </>
    );
};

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
                    <BulkSettings />
                    {children}
                </div>
            )}
        </div>
    );
};

export default SettingsMenu;
