import React from 'react';
import { useSelector } from 'react-redux';
import { selectTimeOfDay, phaseOf } from '../app/features/daylight/daylight';
import { DAY_LENGTH_SECONDS, DUSK_START, NIGHT_START, DAWN_START } from '../data/daylight';

// The day/night HUD in the top bar (user's choice, 2026-12-16): a sine wave whose crest is
// the middle of the day (t = 0.25) and whose trough is the middle of the night (t = 0.75),
// with a dot for now and the phase beside it. It stays lit at night (.lit-at-night).
const W = 96;   // px
const H = 28;
const PAD = 4;

const xAt = (t) => PAD + t * (W - 2 * PAD);
const yAt = (t) => H / 2 - Math.cos(2 * Math.PI * (t - 0.25)) * (H / 2 - PAD);

const WAVE = Array.from({ length: 49 }, (_, i) => i / 48)
    .map((t, i) => `${i === 0 ? 'M' : 'L'}${xAt(t).toFixed(1)},${yAt(t).toFixed(1)}`)
    .join(' ');

const LABEL = { day: 'Day', dusk: 'Dusk', night: 'Night', dawn: 'Dawn' };
const NEXT = { day: ['dusk', DUSK_START], dusk: ['night', NIGHT_START], night: ['dawn', DAWN_START], dawn: ['day', 1] };

const minSec = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const DayNightHud = () => {
    // Rounded to whole game seconds, so the HUD redraws once a second, not every tick.
    const t = useSelector(state => Math.floor(selectTimeOfDay(state) * DAY_LENGTH_SECONDS) / DAY_LENGTH_SECONDS);
    const phase = phaseOf(t);
    const [next, at] = NEXT[phase];
    const untilNext = minSec((at - t) * DAY_LENGTH_SECONDS);

    return (
        <div
            className="day-night-hud lit-at-night"
            role="img"
            aria-label={`Time of day: ${LABEL[phase]}. ${LABEL[next]} in ${untilNext}.`}
            title={`${LABEL[phase]}: ${LABEL[next].toLowerCase()} in ${untilNext} (game time)`}
        >
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
                <line className="hud-horizon" x1={PAD} y1={H / 2} x2={W - PAD} y2={H / 2} />
                <path className="hud-wave" d={WAVE} />
                <circle className={`hud-dot hud-dot-${phase}`} cx={xAt(t)} cy={yAt(t)} r={3.5} />
            </svg>
            <span className="hud-phase">{LABEL[phase]}</span>
        </div>
    );
};

export default DayNightHud;
