import React, { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import cannot from './Audio/cannot.wav'
import unlock from './Audio/unlock.wav'

// Which file each alert sound plays. addAlert(text) asks for 'cannot';
// a finished lab research asks for 'unlock' (user's choice, 2026-12-18).
const SOUNDS = { cannot, unlock };

const AudioPlayer = () => {
  // addAlert sets playAudio to a sound name; useAlerts sets it back to false shortly afterwards
  const play = useSelector(state => state.notifications.playAudio);
  const audioRefs = useRef({});

  useEffect(() => {
    const audio = play && audioRefs.current[play];
    if (audio) {
      audio.currentTime = 0;
      audio.play().catch(error => {
        console.error('Error playing audio:', error);
      });
    }
  }, [play]);

  return (
    <>
      {Object.entries(SOUNDS).map(([name, src]) => (
        <audio key={name} ref={el => { audioRefs.current[name] = el; }} src={src} />
      ))}
    </>
  );
};

export default AudioPlayer;
