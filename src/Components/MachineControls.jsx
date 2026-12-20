import React from 'react';
import { getImage } from './Images/images';

// Small shared controls for machine panels (restyle step 2, D23). Furnace sites, patch drills
// and inserters all use these, so they look and behave the same everywhere.
// Each control keeps a full text name for screen readers and tests (aria-label), while
// the screen shows compact icons and symbols, like Factorio's machine windows.

// The *Mark props are optional extra classes: the beginner's guide outlines a button with them (D39).

// [−] value [+]: change how many of something are placed.
export const Stepper = ({ minusLabel, plusLabel, onMinus, onPlus, minusMark = '', plusMark = '', children }) => (
    <div className="stepper">
        <button className={`icon-button ${minusMark}`} aria-label={minusLabel} title={minusLabel} onClick={onMinus}>−</button>
        <span className="stepper-value">{children}</span>
        <button className={`icon-button ${plusMark}`} aria-label={plusLabel} title={plusLabel} onClick={onPlus}>+</button>
    </div>
);

// [icon] amount / limit [+]: one input or fuel slot.
export const SlotRow = ({ item, amount, limit, onAdd, disabled, disabledTitle, addMark = '' }) => (
    <div className="slot-row">
        <img className="slot-icon" src={getImage(item)} alt={item} title={item} />
        <span className="slot-amount">{amount}{limit !== undefined && <> / {limit}</>}</span>
        {onAdd && (
            <button
                className={`icon-button ${addMark}`}
                aria-label={`Add ${item}`}
                title={disabled && disabledTitle ? disabledTitle : `Add ${item}`}
                onClick={onAdd}
                disabled={disabled}
            >
                +
            </button>
        )}
    </div>
);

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
