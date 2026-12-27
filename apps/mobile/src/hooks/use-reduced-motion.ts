import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Tracks the OS Reduce Motion accessibility preference (iOS & Android, plus
 * prefers-reduced-motion on web via react-native-web).
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((value) => {
        if (active) setReduced(Boolean(value));
      })
      .catch(() => {});

    const subscription = AccessibilityInfo.addEventListener?.(
      'reduceMotionChanged',
      (value) => {
        if (active) setReduced(Boolean(value));
      }
    );

    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  return reduced;
}
