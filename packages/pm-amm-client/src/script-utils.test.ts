import { afterEach, describe, expect, it } from 'vitest';
import { devnetConfig } from './script-utils';

describe('devnetConfig', () => {
  afterEach(() => {
    delete process.env.MARKETS_CLUSTER;
  });
  it('defaults to devnet', () => expect(devnetConfig().cluster).toBe('devnet'));
  it('refuses to run scripts against mainnet', () => {
    process.env.MARKETS_CLUSTER = 'mainnet-beta';
    expect(() => devnetConfig()).toThrow(/devnet/);
  });
});
