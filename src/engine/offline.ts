import { OFFLINE_CAP_SEC } from './constants';
import type { OfflineGrant } from './types';

/**
 * Pure offline-earnings calculation: full passive production for the elapsed
 * time, clamped to [0, capSec]. Negative elapsed (clock skew) grants nothing.
 */
export function computeOfflineEarnings(
  sps: number,
  elapsedSec: number,
  capSec: number = OFFLINE_CAP_SEC,
): OfflineGrant {
  const clamped = Math.max(0, elapsedSec);
  const effectiveSec = Math.min(clamped, capSec);
  return {
    earned: sps > 0 ? sps * effectiveSec : 0,
    elapsedSec,
    effectiveSec,
    capped: clamped > capSec,
  };
}
