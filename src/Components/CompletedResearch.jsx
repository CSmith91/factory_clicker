import React from "react";
import { useSelector } from 'react-redux';
import { selectResearch } from '../app/selectors';

// List of finished research (ported from pre-redux in Phase 5). Shown inside ResearchScreen (3b).
const CompletedResearch = () => {
    const research = useSelector(selectResearch);
    const done = Object.entries(research).filter(([_, r]) => r.unlocked);

    return (
        <div className="completed-list">
            {done.length > 0 ? (
                done.map(([key, r]) => <p key={key}>{r.title}</p>)
            ) : (
                <p className="muted">No research completed yet.</p>
            )}
        </div>
    );
};

export default CompletedResearch;
