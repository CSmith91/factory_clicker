import React from "react";
import { useSelector, useDispatch } from 'react-redux';
import { selectTools } from '../app/selectors';
import { repairTool } from '../app/features/research/researchThunks';

// Tools & Repairs: the old Tools condition readout (pre-redux Tools.jsx, rendered by the live
// game's FactorySection) merged with the Phase 5 repair buttons.
// The repair check, cost and alert live in the repairTool thunk.
const RepairTools = () => {
    const dispatch = useDispatch();
    const tools = useSelector(selectTools);
    const unlocked = Object.entries(tools).filter(([_, tool]) => tool.unlocked);

    return (
        <>
            <h2>Tools &amp; Repairs</h2>
            {unlocked.map(([toolName, tool]) => (
                <div key={toolName} style={{ margin: '10px' }}>
                    {/* Same readout as the old game: whole percent, rounded down */}
                    <p>
                        {toolName} Condition: {Math.floor(tool.durability)}%
                        {tool.durability <= 0 && ' (broken)'}
                    </p>
                    {tool.durability < 100 && (
                        <button onClick={() => dispatch(repairTool(toolName))}>
                            Repair {toolName} ({Object.entries(tool.cost).map(([res, amount]) => `${amount} ${res}`).join(', ')})
                        </button>
                    )}
                </div>
            ))}
        </>
    );
};

export default RepairTools;
