import { useSelector, useDispatch } from 'react-redux';

// Import child components & images as usual
import OreButton from './OreButton';
// import Bus from '../../pre-redux/Components/Bus';
// import Machines from '../../pre-redux/Components/Machines';
import { getImage } from './Images/images';


// Import selectors and thunks
import { selectOres, selectStorage, selectBanks, getStorageLimit, selectAnySiteBlocked } from '../app/selectors';
import { bankItem } from '../app/features/patches/patchesThunks';

const Patches = () => {

    // Select ores and unlockables from Redux store
    const dispatch = useDispatch();
    const ores = useSelector(selectOres);
    const banks = useSelector(selectBanks);
    const storage = useSelector(selectStorage);
    const treesRemain = useSelector(selectAnySiteBlocked);   // D7: the Wood patch is hidden until every site is cleared
    const isStorageFull = (itemName) => (banks[itemName] || 0) >= getStorageLimit(storage, itemName);


    return(
        <div>
            <h2>Resource Patches</h2>
            {Object.entries(ores)
            .filter(([oreName, oreData]) => oreData.unlocked && !(oreName === 'Wood' && treesRemain))
            .map(([oreName, oreData]) => (
            <div key={oreName + 'HarvestDiv'}>
                <h3>{oreName}</h3>
                <div key={oreName + 'Div'} className={'oreDiv'}>
                    {oreData.canHandMine ? (
                        <div style={{ marginTop: '-3px' }}>
                            <OreButton oreName={oreName} />
                        </div>
                    ) : (<></>)}
                    <div 
                        key={oreName+"ImgDiv"} 
                        className={`imgdiv ${isStorageFull(oreName) ? 'red-background' : ''}`} 
                        onClick={() => dispatch(bankItem(oreName))} 
                    >
                        <img src={getImage(oreName)} alt={`${oreName} Img`} />
                        <span className="img-number">{banks[oreName] || 0}</span>
                    </div>   
                </div>
                {oreData.patch !== undefined ? (
                    <p>{oreName} patch remaining: {oreData.patch.size}</p> 
                ) : (
                    <p>{oreName} harvested: {oreData.harvested}</p> 
                )}
                {/* DRILLS */}
                {oreData.canDrill ? (
                    <p>Remove when Machines is up</p>
                    // <Machines machineType={"drill"} />
                    ) : (<></>)}
            </div>
            ))}
        </div>
    )
}

export default Patches