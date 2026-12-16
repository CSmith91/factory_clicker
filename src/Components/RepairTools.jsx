import React from "react";
import { useSelector, useDispatch } from 'react-redux';
import { selectTools } from '../app/selectors';
import { repairTool } from '../app/features/research/researchThunks';

// Tools & Repairs: the old Tools condition readout (pre-redux Tools.jsx, rendered by the live
// game's FactorySection) merged with the Phase 5 repair buttons.
// The repair check, cost and alert live in the repairTool thunk.
// Restyle 3d (D24): one card per tool with a condition bar, green → amber → red as it wears.

// Display only: which status colour the bar uses (App.css .condition-*)
const conditionClass = (durability) => (durability > 50 ? 'good' : durability > 20 ? 'worn' : 'bad');
const RepairTools = () => {
    const dispatch = useDispatch();
    const tools = useSelector(selectTools);
    const unlocked = Object.entries(tools).filter(([_, tool]) => tool.unlocked);

    return (
        <div className="tools">
            <h2 className="lit-at-night">Tools &amp; Repairs</h2>
            <div className="tool-list">
                {unlocked.map(([toolName, tool]) => (
                    <div key={toolName} className="tool-card">
                        {/* Same readout as the old game: whole percent, rounded down */}
                        <p className="tool-label">
                            {toolName} Condition: {Math.floor(tool.durability)}%
                            {tool.durability <= 0 && ' (broken)'}
                        </p>
                        <div className={`condition-bar condition-${conditionClass(tool.durability)}`} aria-hidden="true">
                            <div style={{ width: `${Math.max(0, Math.min(100, tool.durability))}%` }} />
                        </div>
                        {tool.durability < 100 && (
                            <button className="small-button" onClick={() => dispatch(repairTool(toolName))}>
                                Repair {toolName} ({Object.entries(tool.cost).map(([res, amount]) => `${amount} ${res}`).join(', ')})
                            </button>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

export default RepairTools;
