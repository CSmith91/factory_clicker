import React from 'react';
import { useSelector } from 'react-redux';
import { getImage } from './Images/images';
import RoundsBar from './RoundsBar';
import { NEST, nestHealth } from '../app/features/nests/nests';
import { NEST_DEFS, ENEMY_DEFS } from '../data/enemies';
import { PLAYER_MAX_HEALTH, DEATH_SLOWDOWN } from '../data/player';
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
    const raid = useSelector(state => state.raid.active);
    const health = useSelector(state => state.player.health);
    const maxNest = useSelector(state => nestHealth(state.pollution.evolution));
    if (!raid) return null;
    const unit = NEST_DEFS[NEST].unit;
    const biterHealth = raid.biters.reduce((sum, hp) => sum + hp, 0);
    const biterMax = raid.biters.length * ENEMY_DEFS[unit].health;
    return (
        <section className="swarm-panel raid-panel lit-at-night" aria-label="Raid">
            <p className="swarm-panel-title">Raid on {raid.where}</p>
            <ul>
                <li className="swarm-row">
                    <span className="raid-label">You</span>
                    <div className="swarm-info">
                        <Bar label="Your health" value={health} max={PLAYER_MAX_HEALTH} level={health > PLAYER_MAX_HEALTH / 2 ? 'good' : health > PLAYER_MAX_HEALTH / 5 ? 'worn' : 'bad'} />
                        <span className="muted">Health {Math.ceil(health)} / {PLAYER_MAX_HEALTH}</span>
                    </div>
                    <RoundsBar />
                </li>
                <li className="swarm-row">
                    <img src={getImage(NEST)} alt="" />
                    <div className="swarm-info">
                        <span><b>{raid.nests.length} of {raid.nestCount} {NEST}{raid.nestCount === 1 ? '' : 's'}</b> left</span>
                        {raid.nests.map((n, i) => (
                            <Bar key={i} label={`${NEST} ${i + 1} health`} value={n.hp} max={maxNest} level="bad" />
                        ))}
                        {raid.nests.length > 0 && (
                            <span className="muted">Health {raid.nests.map(n => Math.round(n.hp).toLocaleString()).join(', ')} / {Math.round(maxNest).toLocaleString()}</span>
                        )}
                    </div>
                </li>
                <li className="swarm-row">
                    <img src={getImage(unit)} alt="" />
                    <div className="swarm-info">
                        <span><b>{raid.biters.length} {unit}{raid.biters.length === 1 ? '' : 's'}</b></span>
                        <Bar label="Biters' health" value={biterHealth} max={biterMax} level="bad" />
                        <span className="muted">Health {Math.ceil(biterHealth)} / {biterMax}</span>
                    </div>
                </li>
            </ul>
        </section>
    );
};

// After dying in a raid (stage 11.9c, D51): a red top-bar note while the hands are slowed.
export const RecoveringBadge = () => {
    const seconds = useSelector(recoverySecondsLeft);
    if (seconds <= 0) return null;
    return (
        <span className="recovering-badge lit-at-night" role="status"
            title={`You died in a raid. Hand mining, Find Wood, tree clearing and hand crafting take ${DEATH_SLOWDOWN} times as long until you recover.`}>
            Recovering {seconds} s
        </span>
    );
};

export default RaidPanel;
