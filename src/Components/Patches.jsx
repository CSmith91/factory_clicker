import { useSelector, useDispatch } from 'react-redux';

import OreButton from './OreButton';
import PatchDrills from './PatchDrills';
import { getImage } from './Images/images';
import { useUiPref } from '../hooks/useUiPref';

import { selectOres, selectStorage, selectBanks, getStorageLimit, selectAnySiteBlocked } from '../app/selectors';
import { bankItem } from '../app/features/patches/patchesThunks';
import { DRILL_TYPES, drillStatus } from '../app/features/drills/drillsThunks';

// Resource patches (restyle 3a, D24). Each patch is a card with a coloured edge for its
// ore, and can be collapsed to a thumbnail that still banks with one click.
const Patches = () => {
    const ores = useSelector(selectOres);
    const treesRemain = useSelector(selectAnySiteBlocked);   // D7: the Wood patch is hidden until every site is cleared

    return (
        <div>
            <h2>Resource Patches</h2>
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
    const oreData = useSelector(state => selectOres(state)[ore]);
    const bank = useSelector(state => selectBanks(state)[ore] || 0);
    const full = useSelector(state => (selectBanks(state)[ore] || 0) >= getStorageLimit(selectStorage(state), ore));
    const drillsWorking = useSelector(state => DRILL_TYPES.some(t => drillStatus(state, ore, t) === 'active'));
    const [collapsed, setCollapsed] = useUiPref(`patch-collapsed:${ore}`, false);

    // The same bank slot is used expanded and collapsed: click to move the bank into the inventory.
    const bankTile = (
        <div
            role="button"
            aria-label={`Bank ${ore}`}
            className={`imgdiv bank-tile ${full ? 'red-background' : ''}`}
            onClick={() => dispatch(bankItem(ore))}
        >
            <img src={getImage(ore)} alt={`${ore} Img`} />
            <span className="img-number">{bank}</span>
        </div>
    );

    if (collapsed) {
        return (
            <div className={`patch-card collapsed ${oreClass(ore)} ${drillsWorking ? 'drills-working' : ''}`} title={ore}>
                {bankTile}
                <button
                    className="collapse-toggle"
                    aria-label={`Expand ${ore}`}
                    aria-expanded="false"
                    onClick={() => setCollapsed(false)}
                >
                    ▸
                </button>
            </div>
        );
    }

    const remaining = oreData.patch !== undefined
        ? `${oreData.patch.size.toLocaleString()} left`
        : `${oreData.harvested} harvested`;

    return (
        <div className={`patch-card ${oreClass(ore)} ${drillsWorking ? 'drills-working' : ''}`}>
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
            <div className="oreDiv">
                {oreData.canHandMine && <OreButton oreName={ore} />}
                {bankTile}
            </div>
            {oreData.canDrill && <PatchDrills ore={ore} />}
        </div>
    );
};

export default Patches;
