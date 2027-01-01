import { useSelector, useDispatch } from 'react-redux';

import OreButton from './OreButton';
import PatchDrills from './PatchDrills';
import PatchPumps from './PatchPumps';
import PowerConnection from './PowerConnection';
import BeltConnection from './BeltConnection';
import { getImage } from './Images/images';
import SwarmBadge, { useUnderAttack } from './SwarmBadge';
import GhostBadge from './GhostBadge';
import Defences from './Defences';
import { PatchInserters } from './Inserters';
import { patchNeedsInserters } from '../app/features/inserters/locations';
import { useUiPref } from '../hooks/useUiPref';
import { useGuideMark } from './Guide';

import { selectOres, selectStorage, selectBanks, getStorageLimit, selectAnySiteBlocked } from '../app/selectors';
import { bankItem } from '../app/features/patches/patchesThunks';
import { DRILL_TYPES, drillStatus } from '../app/features/drills/drillsThunks';
import { spareFluid, spareFraction, fluidSupply } from '../app/features/pumps/pumpsThunks';

// Resource patches (restyle 3a, D24). Each patch is a card with a coloured edge for its
// ore, and can be collapsed to a thumbnail that still banks with one click.
const Patches = () => {
    const ores = useSelector(selectOres);
    const treesRemain = useSelector(selectAnySiteBlocked);   // D7: the Wood patch is hidden until every site is cleared

    return (
        <div>
            <h2 className="lit-at-night">Resource Patches</h2>
            <div className="patch-list">
                {Object.entries(ores)
                    .filter(([oreName, oreData]) => oreData.unlocked && !(oreName === 'Wood' && treesRemain))
                    .map(([oreName]) => <PatchCard key={oreName} ore={oreName} />)}
            </div>
        </div>
    );
};

// CSS class for the ore's colour edge, e.g. "Iron Ore" → "ore-iron-ore" (colours in App.css)
const oreClass = (ore) => `ore-${ore.toLowerCase().replace(/\s+/g, '-')}`;

const PatchCard = ({ ore }) => {
    const dispatch = useDispatch();
    const mark = useGuideMark();   // beginner's guide outline (D39)
    const oreData = useSelector(state => selectOres(state)[ore]);
    const bank = useSelector(state => selectBanks(state)[ore] || 0);
    const full = useSelector(state => (selectBanks(state)[ore] || 0) >= getStorageLimit(selectStorage(state), ore));
    const drillsWorking = useSelector(state => DRILL_TYPES.some(t => drillStatus(state, ore, t) === 'active'));
    const pumping = useSelector(state => fluidSupply(state, ore) > 0);
    // Shown as a whole number (user's choice); the fill and the simulation keep the exact value.
    const spare = useSelector(state => Math.round(spareFluid(state, ore)));
    const spareFill = useSelector(state => spareFraction(state, ore));
    const [collapsed, setCollapsed] = useUiPref(`patch-collapsed:${ore}`, false);
    const isFluid = Boolean(oreData.isFluid);
    const working = drillsWorking || pumping;
    const underAttack = useUnderAttack(`patch:${ore}`);   // swarms (11.6b)
    // A water or oil patch with turrets gets inserters, and so a power connection (user, 2027-01-01)
    const feedsHere = useSelector(state => patchNeedsInserters(state, ore));

    // The same bank slot is used expanded and collapsed: click to move the bank into the inventory.
    // A fluid patch has no bank: its slot is a gauge of spare flow per second, and can't be clicked (stage 8.3).
    // It fills with blue from the bottom: full = all pump capacity spare, half = half spare, empty = add a pump.
    const bankTile = isFluid ? (
        <div
            className="imgdiv bank-tile rate-tile"
            style={{ '--fill': spareFill }}
            data-fill={spareFill}
            role="status"
            aria-label={`${ore} spare per second`}
            title={`Spare ${ore}: ${spare.toLocaleString()} per second`}
        >
            <img src={getImage(ore)} alt={`${ore} Img`} />
            <span className="img-number">{spare.toLocaleString()}/s</span>
        </div>
    ) : (
        <div
            role="button"
            aria-label={`Bank ${ore}`}
            className={`imgdiv bank-tile ${full ? 'red-background' : ''} ${mark(`bank:${ore}`)}`}
            onClick={() => dispatch(bankItem(ore))}
        >
            <img src={getImage(ore)} alt={`${ore} Img`} />
            <span className="img-number">{bank}</span>
        </div>
    );

    if (collapsed) {
        return (
            <div className={`patch-card collapsed ${oreClass(ore)} ${working ? 'drills-working' : ''} ${underAttack}`} title={ore}>
                {bankTile}
                <SwarmBadge loc={`patch:${ore}`} />
                <GhostBadge loc={`patch:${ore}`} />
                <button
                    className={`collapse-toggle ${mark(`mine:${ore}`)}`}   // the mining button is inside
                    aria-label={`Expand ${ore}`}
                    aria-expanded="false"
                    onClick={() => setCollapsed(false)}
                >
                    ▸
                </button>
            </div>
        );
    }

    const remaining = isFluid ? 'infinite'
        : oreData.patch !== undefined
        ? `${oreData.patch.size.toLocaleString()} left`
        : `${oreData.harvested} harvested`;

    return (
        <div className={`patch-card ${oreClass(ore)} ${working ? 'drills-working' : ''} ${underAttack}`}>
            <div className="patch-header">
                <img className="patch-icon" src={getImage(ore)} alt="" />
                <span className="patch-name">{ore}</span>
                <span className="patch-remaining muted">{remaining}</span>
                <button
                    className="collapse-toggle"
                    aria-label={`Collapse ${ore}`}
                    aria-expanded="true"
                    onClick={() => setCollapsed(true)}
                >
                    ▾
                </button>
            </div>
            <SwarmBadge loc={`patch:${ore}`} />
            <GhostBadge loc={`patch:${ore}`} />
            <div className="oreDiv">
                {oreData.canHandMine && <OreButton oreName={ore} />}
                {bankTile}
            </div>
            {oreData.canDrill && <PatchDrills ore={ore} />}
            {(oreData.canDrill || feedsHere) && <PowerConnection loc={`patch:${ore}`} />}
            {oreData.canBus && <BeltConnection loc={`patch:${ore}`} />}
            {isFluid && <PatchPumps fluid={ore} />}
            <PatchInserters ore={ore} />
            <Defences loc={`patch:${ore}`} />
        </div>
    );
};

export default Patches;
