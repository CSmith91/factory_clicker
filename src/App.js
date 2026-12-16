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
import ResearchScreen from './Components/ResearchScreen';
import PowerScreen from './Components/PowerScreen';
import ExpansionScreen from './Components/ExpansionScreen';
import Messages from './Components/Messages';
import AudioPlayer from './Components/AudioPlayer';
// import FactorySection from './Components/FactorySection';
import RepairTools from './Components/RepairTools';
import Debug from './Components/Debug';
import Sites from './Components/Sites'
import ResetGameButton from './Components/ResetGameButton'

// Extras imported
import { testMode } from './config'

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

                </div>

                {/* Top bar: Research opens its own screen (3b, D24). Cheats live inside it in test/speed mode.
                    The ⚡ power gauge opens the Power screen (stage 8.6), once Boilers are researched. */}
                <div className="top-bar">
                    <ResearchScreen />
                    <PowerScreen />
                    <ExpansionScreen />
                </div>

                {/* Three columns: patches | sites | inventory with tools (3b, D24) */}
                <div className="columns">
                    <div className='section section-patches'>
                        <Patches />
                    </div>
                    <div className='section section-sectors'>
                        <Sites />
                    </div>
                    <div className='section section-inventory'>
                        <Inventory />
                        <RepairTools />
                    </div>
                </div>
            </div>
        </>
    );
}

export default App;