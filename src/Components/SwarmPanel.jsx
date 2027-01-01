import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { getImage } from './Images/images';
import RoundsBar from './RoundsBar';
import { fillFraction } from './progress';
import { setPanelOpen, hasStarted, phaseOf, AT_WALLS, CLOSING } from '../app/features/swarms/swarmsSlice';
import { fightBack, swarmHealth, maxSwarmHealth } from '../app/features/swarms/swarms';
import { weaponBlocker, shotCooldownTicks } from '../app/features/sites/sitesThunks';
import { TICK_MS } from '../app/engine/constants';
import { useGuideMark } from './Guide';

// =====================================================================
// SWARM PANEL (stage 11.6d, D48). Under the top bar; it doesn't block play.
// It opens by itself on each new wave; the red Attack button (lit at night, shown while any
// swarm lives) hides or shows it. Each swarm: its enemies, total health, and Fight Back.
// D53 step 4: it lists only swarms that have started attacking (approaching ones are badges
// on their place), each with where it is: closing in, at the walls, or inside.
// =====================================================================

const selectCount = (state) => state.swarms.list.filter(hasStarted).length;
const sameIds = (a, b) => a.length === b.length && a.every((s, i) => s === b[i]);
const PHASE_TEXT = { [CLOSING]: 'Closing in', [AT_WALLS]: 'At the walls' };

export const AttackButton = () => {
    const dispatch = useDispatch();
    const count = useSelector(selectCount);
    const open = useSelector(state => state.swarms.panelOpen);
    const mark = useGuideMark();   // the combat lesson outlines it (2026-12-30)
    if (count === 0) return null;
    return (
        <button
            className={`attack-button lit-at-night ${mark('swarm:open')}`}
            aria-expanded={open}
            aria-controls="swarm-panel"
            title={`${count} ${count === 1 ? 'swarm is' : 'swarms are'} attacking. ${open ? 'Hide' : 'Show'} the swarm panel.`}
            onClick={() => dispatch(setPanelOpen(!open))}
        >
            Attack
        </button>
    );
};

const FightBackButton = ({ id }) => {
    const dispatch = useDispatch();
    const blocker = useSelector(state => weaponBlocker(state, 'fight back'));
    const cooldown = useSelector(state => state.player.shotCooldown);
    const total = useSelector(state => shotCooldownTicks(state.player.weapon));
    const cooling = cooldown > 0;
    const progress = cooling ? fillFraction(total - cooldown, total) : 0;
    const mark = useGuideMark();
    return (
        <div className="shoot-row">
            <button
                className={`mine-button shoot-button ${blocker ? 'inert' : ''} ${mark(`swarm:fight:${id}`)}`}
                onClick={() => dispatch(fightBack(id))}
                disabled={Boolean(blocker) || cooling}
                title={blocker || 'Fight back: each round hits the weakest biter'}
                style={cooling ? {
                    backgroundPosition: `0 ${progress * 100}%`,
                    transition: `background-position ${TICK_MS}ms linear`,
                } : undefined}
            >
                Fight back
            </button>
            <RoundsBar />
        </div>
    );
};

const SwarmRow = ({ swarm }) => {
    const n = swarm.biters.length;
    const health = Math.ceil(swarmHealth(swarm));
    const max = maxSwarmHealth(swarm);
    return (
        <li className="swarm-row">
            <img src={getImage(swarm.enemy)} alt="" />
            <div className="swarm-info">
                <span><b>{n} {swarm.enemy}{n === 1 ? '' : 's'}</b> at {swarm.where}</span>
                <div className="condition-bar condition-bad" role="meter" aria-label={`Swarm health at ${swarm.where}`}
                    aria-valuemin={0} aria-valuemax={max} aria-valuenow={health}>
                    <div style={{ width: `${max > 0 ? (health / max) * 100 : 0}%` }} />
                </div>
                <span className="muted">Health {health} / {max} · {PHASE_TEXT[phaseOf(swarm)] || 'Inside'}</span>
            </div>
            <FightBackButton id={swarm.id} />
        </li>
    );
};

const SwarmPanel = () => {
    const swarms = useSelector(state => state.swarms.list.filter(hasStarted), sameIds);
    const open = useSelector(state => state.swarms.panelOpen);
    if (!open || swarms.length === 0) return null;
    return (
        <section id="swarm-panel" className="swarm-panel lit-at-night" aria-label="Swarms attacking">
            <p className="swarm-panel-title">Under attack</p>
            <ul>
                {swarms.map(swarm => <SwarmRow key={swarm.id} swarm={swarm} />)}
            </ul>
        </section>
    );
};

export default SwarmPanel;
