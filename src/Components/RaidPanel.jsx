import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { getImage } from './Images/images';
import RoundsBar from './RoundsBar';
import { NEST } from '../app/features/nests/nests';
import { describeNests, describeWorms } from '../app/features/nests/guard';
import { retreatRaid, raidPriority, maxHealthIn } from '../app/features/raid/raid';
import { ENEMY_ORDER, describeEnemies } from '../app/features/pollution/waveMix';
import RaidPriority from './RaidPriority';
import { ENEMY_DEFS, WORM_DEFS } from '../data/enemies';
import { PLAYER_MAX_HEALTH, DEATH_SLOWDOWN, DEATH_SLOWDOWN_SECONDS } from '../data/player';
import { recoverySecondsLeft } from '../app/features/player/recovery';

// =====================================================================
// RAID PANEL (stage 11.9b, D51): the watched autobattle, under the top bar while a raid runs.
// It only shows the fight; tick step 5d (raid.js) runs it. Lit at night.
// =====================================================================

const Bar = ({ label, value, max, level }) => (
    <div className={`condition-bar condition-${level}`} role="meter" aria-label={label}
        aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.ceil(value)}>
        <div style={{ width: `${max > 0 ? Math.max(0, value / max) * 100 : 0}%` }} />
    </div>
);

const RaidPanel = () => {
    const dispatch = useDispatch();
    const raid = useSelector(state => state.raid.active);
    const health = useSelector(state => state.player.health);
    const evolution = useSelector(state => state.pollution.evolution);
    const priority = useSelector(raidPriority);
    if (!raid) return null;
    const rows = {
        units: <UnitsRow key="units" units={raid.units} />,
        worms: raid.wormCount > 0 ? <WormsRow key="worms" worms={raid.worms} wormCount={raid.wormCount} /> : null,
        nests: <NestsRow key="nests" raid={raid} evolution={evolution} />,
    };
    return (
        <section className="swarm-panel raid-panel lit-at-night" aria-label="Raid">
            <div className="raid-panel-head">
                <p className="swarm-panel-title">Raid on {raid.where}</p>
                <RaidPriority />
                <button className="repair-button raid-retreat" onClick={() => dispatch(retreatRaid())}
                    title={`Pull back: keep your kit and health; the nests and worms recover, and your hands are slowed for ${DEATH_SLOWDOWN_SECONDS} s.`}>
                    Retreat
                </button>
            </div>
            <ul>
                <li className="swarm-row">
                    <span className="raid-label">You</span>
                    <div className="swarm-info">
                        <Bar label="Your health" value={health} max={PLAYER_MAX_HEALTH} level={health > PLAYER_MAX_HEALTH / 2 ? 'good' : health > PLAYER_MAX_HEALTH / 5 ? 'worn' : 'bad'} />
                        <span className="muted">Health {Math.ceil(health)} / {PLAYER_MAX_HEALTH}</span>
                    </div>
                    <RoundsBar />
                </li>
                {priority.map(group => rows[group])}
            </ul>
        </section>
    );
};

// In the gun's order (the priority), each group: how many are left and their health
const NestsRow = ({ raid, evolution }) => {
    const kinds = [...new Set(raid.nests.map(n => n.type))];
    return (
        <li className="swarm-row">
            <img src={getImage(kinds[0] || NEST)} alt="" />
            <div className="swarm-info">
                <span><b>{raid.nests.length} of {raid.nestCount} nest{raid.nestCount === 1 ? '' : 's'}</b> left{raid.nests.length > 0 ? `: ${describeNests(raid.nests.map(n => n.type))}` : ''}</span>
                {raid.nests.map((n, i) => (
                    <Bar key={i} label={`${n.type} ${i + 1} health`} value={n.hp} max={maxHealthIn('nests', n.type, evolution)} level="bad" />
                ))}
                {raid.nests.length > 0 && (
                    <span className="muted">Health {raid.nests.map(n => Math.round(n.hp).toLocaleString()).join(', ')} / {Math.round(maxHealthIn('nests', raid.nests[0].type, evolution)).toLocaleString()}</span>
                )}
            </div>
        </li>
    );
};

const WormsRow = ({ worms, wormCount }) => (
    <li className="swarm-row">
        <img src={getImage(worms[0]?.type || 'Small Worm')} alt="" />
        <div className="swarm-info">
            <span><b>{worms.length} of {wormCount} worm{wormCount === 1 ? '' : 's'}</b> left{worms.length > 0 ? `: ${describeWorms(worms.map(w => w.type))}` : ''}</span>
            {worms.map((w, i) => (
                <Bar key={i} label={`${w.type} ${i + 1} health`} value={w.hp} max={WORM_DEFS[w.type].health} level="bad" />
            ))}
        </div>
    </li>
);

const UnitsRow = ({ units }) => {
    const counts = Object.fromEntries(ENEMY_ORDER.map(t => [t, units.filter(u => u.type === t).length]).filter(([, n]) => n > 0));
    const now = units.reduce((sum, u) => sum + u.hp, 0);
    const max = units.reduce((sum, u) => sum + ENEMY_DEFS[u.type].health, 0);
    const first = ENEMY_ORDER.find(t => counts[t]) || 'Small Biter';
    return (
        <li className="swarm-row">
            <img src={getImage(first)} alt="" />
            <div className="swarm-info">
                <span><b>{units.length === 0 ? 'No biters' : describeEnemies(counts)}</b></span>
                <Bar label="Biters' health" value={now} max={max} level="bad" />
                <span className="muted">Health {Math.ceil(now).toLocaleString()} / {max.toLocaleString()}</span>
            </div>
        </li>
    );
};

// After dying in a raid (stage 11.9c, D51) or retreating (D57): a red top-bar note while the hands are slowed.
export const RecoveringBadge = () => {
    const seconds = useSelector(recoverySecondsLeft);
    if (seconds <= 0) return null;
    return (
        <span className="recovering-badge lit-at-night" role="status"
            title={`You died in or retreated from a raid. Hand mining, Find Wood, tree clearing and hand crafting take ${DEATH_SLOWDOWN} times as long until you recover.`}>
            Recovering {seconds} s
        </span>
    );
};

export default RaidPanel;
