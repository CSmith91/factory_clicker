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
import Research from './Components/Research';
import Cheats from './Components/Cheats';
import Messages from './Components/Messages';
import AudioPlayer from './Components/AudioPlayer';
// import FactorySection from './Components/FactorySection';
import RepairTools from './Components/RepairTools';
import CompletedResearch from './Components/CompletedResearch';
import Debug from './Components/Debug';
import Sites from './Components/Sites'
import Bus from './Components/Bus'
import ResetGameButton from './Components/ResetGameButton'

// Extras imported
import { testMode, speedMode } from './config'

function App() {

    // The game loop: 20 ticks per second (app/engine/constants.js). Every tick runs simulateTick,
    // which advances mining, hand crafting and research unlocks (and later machines, power...). Pause/step/speed are in the Debug panel.
    useGameLoop();

    // for messages: useAlerts removes each alert 4 seconds after it appeared (max 5 shown) and resets the sound flag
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
                    {/* TEMPORARY testing aid, in every mode (journal T1) */}
                    <ResetGameButton />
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
                        <Bus />
                    </div>
                    <div className='section'>
                        <Inventory />
                    </div>

                    {/* Research, repairs and cheats (Phase 5). Same layout as the old game:
                        testMode shows the cheat grid instead of Research; speedMode adds it below. */}
                    <div className='section'>
                        {testMode ? <Cheats /> : <Research />}
                        <RepairTools />
                        <CompletedResearch />
                        {speedMode && <Cheats />}
                    </div>
                </div>
            </div>
        </>
    );
}

export default App;