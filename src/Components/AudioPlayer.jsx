import React, { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import noise from './Audio/cannot.wav'

const AudioPlayer = () => {
  // addAlert sets playAudio to true; useAlerts sets it back to false shortly afterwards
  const play = useSelector(state => state.notifications.playAudio);
  const audioRef = useRef(null);

  useEffect(() => {
    if (play && audioRef.current) {
      audioRef.current.play().catch(error => {
        console.error('Error playing audio:', error);
      });
    }
  }, [play]);

  return (
    <audio ref={audioRef} src={noise} />
  );
};

export default AudioPlayer;
