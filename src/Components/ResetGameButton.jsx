import React from 'react';
import { wipeSave } from '../app/persistence';

// TEMPORARY (testing aid, requested 2026-12-13): shown in every mode, not just debug.
// Remove before release; see the journal (T1).
// Same action as the Debug panel's "Wipe save", behind a final browser confirmation.
const ResetGameButton = () => {
    const handleReset = () => {
        if (window.confirm('Reset the game? Your save will be deleted and this cannot be undone.')) {
            wipeSave();
        }
    };

    return <button onClick={handleReset}>Reset game</button>;
};

export default ResetGameButton;
