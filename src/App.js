import React from 'react';
import { useSelector } from 'react-redux';
import './App.css';

// game engine (Phase 3): the fixed-timestep loop that drives everything
import { useGameLoop } from './app/engine/useGameLoop';

// hooks imported
import { useAlerts } from './hooks/useAlerts';
import { useUiPref } from './hooks/useUiPref';

// Components imported
import Patches from './Components/Patches';
// import ResourceSection from './Components/ResourceSection';
import Inventory from './Components/Inventory';
import ResearchScreen from './Components/ResearchScreen';
import PowerScreen from './Components/PowerScreen';
import PollutionScreen from './Components/PollutionScreen';
import ExpansionScreen from './Components/ExpansionScreen';
import Night, { SOFTER_NIGHTS_PREF } from './Components/Night';
import SettingsMenu from './Components/SettingsMenu';
import { BulkContext, BULK_AMOUNT_PREF, SHOW_BULK_PREF } from './Components/BulkContext';
import DayNightHud from './Components/DayNightHud';
import { PauseButton, PausedBanner } from './Components/PauseControl';
import SwarmPanel, { AttackButton } from './Components/SwarmPanel';
import RaidPanel, { RecoveringBadge } from './Components/RaidPanel';
import { GuideCard } from './Components/Guide';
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
    // which advances mining, hand crafting and research unlocks (and later machines, power...).
    // The player pauses with the top-bar button or Space (PauseControl); step/speed are in the Debug panel.
    useGameLoop();

    // for messages: useAlerts removes each alert 4 seconds after it appeared (max 5 shown) and resets the sound flag
    useAlerts();
    const messages = useSelector(state => state.notifications.messages);

    // "Softer nights" (stage 8.10, Q8.17d): held here so the toggle and the night overlay share it
    const [softerNights, setSofterNights] = useUiPref(SOFTER_NIGHTS_PREF, false);
    // Bulk add/remove (stage 11.5+, D47): per-browser choices, offered in Settings once researched
    const [bulkAmount, setBulkAmount] = useUiPref(BULK_AMOUNT_PREF, 5);
    const [showBulk, setShowBulk] = useUiPref(SHOW_BULK_PREF, true);
    const bulk = React.useMemo(() => ({ amount: bulkAmount, show: showBulk, setAmount: setBulkAmount, setShow: setShowBulk }),
        [bulkAmount, showBulk, setBulkAmount, setShowBulk]);

    return (
        <BulkContext.Provider value={bulk}>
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
                    <PollutionScreen />
                    <AttackButton />
                    <RecoveringBadge />
                    <ExpansionScreen />
                    <DayNightHud />
                    <SettingsMenu softerNights={softerNights} setSofterNights={setSofterNights} />
                    <PauseButton />
                </div>
                <PausedBanner />
                {/* Swarms (stage 11.6d, D48): opens on each new wave; does not block play */}
                <SwarmPanel />
                {/* The raid (stage 11.9b, D51): a watched autobattle while it runs */}
                <RaidPanel />
                {/* Beginner's guide (D39): one next step at a time, until Gears is researched */}
                <GuideCard />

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

            {/* Day and night (stage 8.10): over the factory, under screens and alerts */}
            <Night softer={softerNights} />
        </BulkContext.Provider>
    );
}

export default App;