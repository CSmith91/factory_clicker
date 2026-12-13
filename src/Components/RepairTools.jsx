import React from "react";
import { useSelector, useDispatch } from 'react-redux';
import { selectTools } from '../app/selectors';
import { repairTool } from '../app/features/research/researchThunks';

// Repair buttons for unlocked, worn tools (ported from pre-redux RepairTools + RepairButton in Phase 5).
// The check, cost and alert live in the repairTool thunk.
const RepairTools = () => {
    const dispatch = useDispatch();
    const tools = useSelector(selectTools);
    const worn = Object.entries(tools).filter(([_, tool]) => tool.unlocked && tool.durability < 100);

    if (worn.length === 0) return null;   // old shouldShowRepairTools

    return (
        <>
            <h2>Repairs</h2>
            {worn.map(([toolName, tool]) => (
                <div key={toolName} style={{ margin: '10px' }}>
                    <button onClick={() => dispatch(repairTool(toolName))}>
                        Repair {toolName} ({Object.entries(tool.cost).map(([res, amount]) => `${amount} ${res}`).join(', ')})
                    </button>
                </div>
            ))}
        </>
    );
};

export default RepairTools;
