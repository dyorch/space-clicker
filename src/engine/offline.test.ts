import { describe, expect, it } from 'vitest';
import { OFFLINE_CAP_SEC } from './constants';
import { computeOfflineEarnings } from './offline';

describe('computeOfflineEarnings', () => {
  it('grants full passive production for the elapsed time', () => {
    const grant = computeOfflineEarnings(5, 600);
    expect(grant.earned).toBe(3_000);
    expect(grant.effectiveSec).toBe(600);
    expect(grant.capped).toBe(false);
  });

  it('caps at the offline limit', () => {
    const grant = computeOfflineEarnings(2, OFFLINE_CAP_SEC * 3);
    expect(grant.earned).toBe(2 * OFFLINE_CAP_SEC);
    expect(grant.effectiveSec).toBe(OFFLINE_CAP_SEC);
    expect(grant.capped).toBe(true);
  });

  it('is not flagged capped exactly at the limit', () => {
    const grant = computeOfflineEarnings(1, OFFLINE_CAP_SEC);
    expect(grant.capped).toBe(false);
  });

  it('grants nothing for negative elapsed time (clock skew)', () => {
    const grant = computeOfflineEarnings(5, -3_600);
    expect(grant.earned).toBe(0);
    expect(grant.effectiveSec).toBe(0);
    expect(grant.capped).toBe(false);
  });

  it('grants nothing with zero production', () => {
    const grant = computeOfflineEarnings(0, 3_600);
    expect(grant.earned).toBe(0);
  });

  it('respects a custom cap', () => {
    const grant = computeOfflineEarnings(10, 500, 100);
    expect(grant.earned).toBe(1_000);
    expect(grant.capped).toBe(true);
  });
});
