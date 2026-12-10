import { useEffect, useRef, useState } from 'react';
import { createShakeDetector } from '../lib/shake';

/** True when the device can report motion (Android phones; not most desktops). */
function motionSupported(): boolean {
  return typeof window !== 'undefined' && 'DeviceMotionEvent' in window && window.matchMedia('(pointer: coarse)').matches;
}

/**
 * Shake to roll (#158). Off on every open and refresh (never saved), and turned off again
 * whenever the app goes to the background. `onShake` runs once per jolt, after a cooldown.
 */
export function useShake(onShake: () => void) {
  const [supported] = useState(motionSupported);
  const [on, setOn] = useState(false);
  const handler = useRef(onShake);
  useEffect(() => {
    handler.current = onShake;
  });

  useEffect(() => {
    const offWhenHidden = () => {
      if (document.visibilityState === 'hidden') setOn(false);
    };
    const off = () => setOn(false);
    document.addEventListener('visibilitychange', offWhenHidden);
    window.addEventListener('pagehide', off);
    return () => {
      document.removeEventListener('visibilitychange', offWhenHidden);
      window.removeEventListener('pagehide', off);
    };
  }, []);

  useEffect(() => {
    if (!on) return;
    const detect = createShakeDetector();
    const onMotion = (event: DeviceMotionEvent) => {
      if (detect(event.acceleration, event.accelerationIncludingGravity, event.timeStamp)) handler.current();
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [on]);

  return { supported, on, setOn };
}
