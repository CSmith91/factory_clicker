import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { incrementPendingOutput } from '../app/features/patches/patchesSlice';
import { addToBank } from '../app/features/patches/patchesThunks';
import { selectOres, selectStorage, selectBanks, getStorageLimit } from '../app/selectors';

const OreButton = ({ oreName }) => {
    const dispatch = useDispatch();
    const ores = useSelector(selectOres);
    const storage = useSelector(selectStorage);
    const banks = useSelector(selectBanks);
    const pendingMachineOutput = useSelector(state => state.patches.pendingMachineOutput);

    const [isAnimating, setIsAnimating] = useState(false);
    const craftTime = ores[oreName].craftTime;

    const handleClick = () => {
        const banked = banks[oreName] || 0;
        const pending = pendingMachineOutput[oreName] || 0;
        const storageLimit = getStorageLimit(storage, oreName);

        if (banked + pending >= storageLimit) return;
        startMine();
    };

    // NOTE: this setTimeout is replaced by the tick engine in Phase 3 (docs/ROADMAP.md)
    const startMine = () => {
        setIsAnimating(true);

        // Reserve the space in the bank while mining is in progress
        dispatch(incrementPendingOutput({ itemName: oreName, amount: 1 }));

        setTimeout(() => {
            dispatch(addToBank(oreName, 1, 'manual'));

            // Release the reservation
            dispatch(incrementPendingOutput({ itemName: oreName, amount: -1 }));

            setIsAnimating(false);
        }, craftTime * 1000);
    };

    return (
        <div style={{ margin: '10px', position: 'relative' }}>
            <button
                onClick={handleClick}
                className={`mine-button ${isAnimating ? 'animating' : ''}`}
                disabled={isAnimating}
                style={{ '--craft-time': `${craftTime}s` }}
            >
                Get {oreName}
            </button>
        </div>
    );
};

export default OreButton;
