import React, { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { guideStep, showSpotlight } from '../app/features/guide/guideSteps';
import { hideGuide, dismissSpotlight, finishCombatGuide } from '../app/features/guide/guideSlice';
import { InstantResearch } from './Research';

// The beginner's guide (D39): a "Next step" card under the top bar until Gears is
// researched, an amber outline on the control it is about, and one opening spotlight.
// What to say is decided in app/features/guide/guideSteps.js; this file only shows it.

const sameStep = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const GuideCard = () => {
    const dispatch = useDispatch();
    const step = useSelector(guideStep, sameStep);
    if (!step) return null;
    return (
        <section className="guide-card lit-at-night" aria-label="Next step">
            <div className="guide-text">
                <p className="panel-label">{step.combat ? 'Under attack' : 'Next step'}</p>
                <p role="status">{step.text}</p>
                <button className="link-button" onClick={() => dispatch(step.combat ? finishCombatGuide() : hideGuide())}>Hide guide</button>
            </div>
            {step.goal && <InstantResearch researchKey={step.goal} />}
        </section>
    );
};

// For any control the guide can point at: const mark = useGuideMark(); className={mark('mine:Stone')}
// Gives 'guide-target' (the amber outline) while the current step is about that control.
export const useGuideMark = () => {
    const targets = useSelector(state => (guideStep(state)?.targets || []).join('|'));
    return (id) => (targets.split('|').includes(id) ? 'guide-target' : '');
};

// The opening spotlight's two halves. The darkness is one huge shadow cast by a frame laid
// over the button, so the button is the only thing left lit, wherever it is on the page.
// Clicks pass through: nothing is blocked, and clicking the button itself also ends it.
export const useSpotlight = (siteId) => useSelector(state => showSpotlight(state, siteId));

export const SpotlightHole = () => <span className="spotlight-hole" data-testid="spotlight" aria-hidden="true" />;

export const SpotlightMessage = () => {
    const dispatch = useDispatch();
    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') dispatch(dismissSpotlight()); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [dispatch]);
    return (
        <div className="spotlight-message" role="note">
            <p><b>Start here.</b> You can get Wood by clearing trees. Click "Clear trees".</p>
            <button className="small-button" onClick={() => dispatch(dismissSpotlight())}>Got it</button>
        </div>
    );
};
