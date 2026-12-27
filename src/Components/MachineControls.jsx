import React from 'react';
import { useDispatch } from 'react-redux';
import { getImage } from './Images/images';
import { useBulkAmount } from './BulkContext';
import { repeatAction } from '../app/repeatAction';

// Small shared controls for machine panels (restyle step 2, D23). Furnace sites, patch drills
// and inserters all use these, so they look and behave the same everywhere.
// Each control keeps a full text name for screen readers and tests (aria-label), while
// the screen shows compact icons and symbols, like Factorio's machine windows.

// The *Mark props are optional extra classes: the beginner's guide outlines a button with them (D39).

// Bulk buttons (stage 11.5+, D47): pass the action itself (minusAction / plusAction / addAction,
// a function returning the thunk) instead of onMinus / onPlus / onAdd, and the control
// dispatches it once for [−] / [+], and up to N times for [−N] / [+N] (repeatAction).
// The bulk buttons sit outside the single ones and show only once Bulk Handling is
// researched and the Settings switch is on (useBulkAmount).
const bulkLabel = (label, n) => `${label} (${n} at once)`;

// [−N] [−] value [+] [+N]: change how many of something are placed.
export const Stepper = ({ minusLabel, plusLabel, onMinus, onPlus, minusAction, plusAction,
    minusMark = '', plusMark = '', children }) => {
    const dispatch = useDispatch();
    const bulk = useBulkAmount();
    const minus = minusAction ? () => dispatch(minusAction()) : onMinus;
    const plus = plusAction ? () => dispatch(plusAction()) : onPlus;
    return (
        <div className="stepper">
            {bulk && minusAction && (
                <button className="icon-button bulk-button" aria-label={bulkLabel(minusLabel, bulk)} title={bulkLabel(minusLabel, bulk)}
                    onClick={() => dispatch(repeatAction(minusAction, bulk))}>−{bulk}</button>
            )}
            <button className={`icon-button ${minusMark}`} aria-label={minusLabel} title={minusLabel} onClick={minus}>−</button>
            <span className="stepper-value">{children}</span>
            <button className={`icon-button ${plusMark}`} aria-label={plusLabel} title={plusLabel} onClick={plus}>+</button>
            {bulk && plusAction && (
                <button className="icon-button bulk-button" aria-label={bulkLabel(plusLabel, bulk)} title={bulkLabel(plusLabel, bulk)}
                    onClick={() => dispatch(repeatAction(plusAction, bulk))}>+{bulk}</button>
            )}
        </div>
    );
};

// [icon] amount / limit [+] [+N]: one input or fuel slot.
export const SlotRow = ({ item, amount, limit, onAdd, addAction, disabled, disabledTitle, addMark = '' }) => {
    const dispatch = useDispatch();
    const bulk = useBulkAmount();
    const add = addAction ? () => dispatch(addAction()) : onAdd;
    const title = disabled && disabledTitle ? disabledTitle : `Add ${item}`;
    return (
        <div className="slot-row">
            <img className="slot-icon" src={getImage(item)} alt={item} title={item} />
            <span className="slot-amount">{amount}{limit !== undefined && <> / {limit}</>}</span>
            {add && (
                <button className={`icon-button ${addMark}`} aria-label={`Add ${item}`} title={title} onClick={add} disabled={disabled}>
                    +
                </button>
            )}
            {bulk && addAction && (
                <button className="icon-button bulk-button" aria-label={bulkLabel(`Add ${item}`, bulk)}
                    title={disabled && disabledTitle ? disabledTitle : bulkLabel(`Add ${item}`, bulk)}
                    onClick={() => dispatch(repeatAction(addAction, bulk))} disabled={disabled}>
                    +{bulk}
                </button>
            )}
        </div>
    );
};

// A row of item icons; the chosen one is outlined in the accent colour.
export const IconPicker = ({ items, chosen, onPick, markFor = () => '' }) => (
    <div className="icon-picker">
        {items.map(name => (
            <button
                key={name}
                className={`icon-choice ${name === chosen ? 'chosen' : ''} ${markFor(name)}`}
                aria-label={name}
                aria-pressed={name === chosen}
                title={name}
                onClick={() => onPick(name)}
            >
                <img src={getImage(name)} alt="" />
            </button>
        ))}
    </div>
);
