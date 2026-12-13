import React from 'react';
import { useSelector } from 'react-redux';
import './App.css';

// game engine (Phase 3): the fixed-timestep loop that drives everything
import { useGameLoop } from './app/engine/useGameLoop';

// hooks imported
import { useAlerts } from './hooks/useAlerts';

// Components imported
import Patches from './Components/Patches';
// import ResourceSection from './Components/ResourceSection';
import Inventory from './Components/Inventory';
// import Research from './Components/Research';
// import TestMode from './Components/TestMode';
import Messages from './Components/Messages';
import AudioPlayer from './Components/AudioPlayer';
// import FactorySection from './Components/FactorySection';
// import RepairTools from './Components/RepairTools';
// import CompletedResearch from './Components/CompletedResearch';
import Debug from './Components/Debug';
import Sites from './Components/Sites'

// Extras imported
import { testMode } from './config'

// // Big spoopy scripts (refactored) imported
// import singleBulkRefundExt from './utils/singleBulkRefund';
// import deleteBulkQueueByOneExt from './utils/deleteBulkQueueByOne'

function App() {

    // The game loop: 20 ticks per second (app/engine/constants.js). Every tick runs simulateTick,
    // which advances mining (and later crafting, machines, power...). Pause/step/speed are in the Debug panel.
    useGameLoop();

    // for messages: useAlerts removes each alert after 5 seconds and resets the sound flag
    useAlerts();
    const messages = useSelector(state => state.notifications.messages);

    return (
        <>
            <div className="App" style={{ padding: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    {/* Alert Section */}
                    <div className='alerts'>
                    {messages.length > 0 && (
                        <Messages />
                    )}
                    <AudioPlayer />
                    </div>

                    {/* Debug buttons */}
                    <div className='debug'>
                    {testMode && (
                        <Debug />
                    )}
                    </div>

                    {/* Factory Section */} 
                    <div className='section'>
                        <Patches />
                    </div>
                    <div className='section'>
                        <Sites />
                    </div>
                    <div className='section'>
                        <Inventory />
                    </div>
                </div>
            </div>
        </>
    );
}

export default App;