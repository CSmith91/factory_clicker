import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { removeAlert, stopAudio, ALERT_MS } from '../app/features/notifications/notificationsSlice';

// UI-only timers (allowed outside the game loop, Phase 3): alerts are display, not simulation.
export const useAlerts = () => {
  const messages = useSelector(state => state.notifications.messages);
  const playAudio = useSelector(state => state.notifications.playAudio);
  const dispatch = useDispatch();

  // Every alert gets its own 4 s life, counted from when it appeared. (Before, only the newest
  // alert had a timer, so each new alert kept the older ones on screen longer.)
  useEffect(() => {
    const now = Date.now();
    const timers = messages.map(msg =>
      setTimeout(() => dispatch(removeAlert(msg.id)), Math.max(0, msg.createdAt + ALERT_MS - now))
    );
    return () => timers.forEach(clearTimeout);
  }, [messages, dispatch]);

  useEffect(() => {
    if (playAudio) {
      const timer = setTimeout(() => {
        dispatch(stopAudio());
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [playAudio, dispatch]);
};
