import { Keypair } from '@solana/web3.js';
import { describe, expect, it } from 'vitest';
import {
  NONCE_TTL_MS,
  NonceStore,
  RateLimiter,
  isWallet,
  requestMessage,
  verifySignature,
} from './auth';
import { walletSign } from './test-helpers';

describe('verifySignature (TDD §15)', () => {
  const kp = Keypair.generate();
  const wallet = kp.publicKey.toBase58();
  const msg = requestMessage('abc123');

  it('accepts the wallet’s own signature', () => {
    expect(verifySignature(wallet, msg, walletSign(kp, msg))).toBe(true);
  });
  it('rejects another wallet, another message, or junk', () => {
    const other = Keypair.generate();
    expect(verifySignature(wallet, msg, walletSign(other, msg))).toBe(false);
    expect(verifySignature(wallet, requestMessage('zzz'), walletSign(kp, msg))).toBe(false);
    expect(verifySignature(wallet, msg, 'bm90IGEgc2ln')).toBe(false);
    expect(verifySignature('nope', msg, walletSign(kp, msg))).toBe(false);
  });
});

describe('NonceStore', () => {
  it('is single-use, bound to the wallet, and expires after 5 minutes', () => {
    let t = 1_000;
    const store = new NonceStore(() => t);
    const a = store.issue('walletA');
    expect(store.consume('walletB', a.nonce)).toBe(false); // wrong wallet burns it
    expect(store.consume('walletA', a.nonce)).toBe(false);
    const b = store.issue('walletA');
    expect(store.consume('walletA', b.nonce)).toBe(true);
    expect(store.consume('walletA', b.nonce)).toBe(false); // replay
    const c = store.issue('walletA');
    t += NONCE_TTL_MS + 1;
    expect(store.consume('walletA', c.nonce)).toBe(false);
  });
});

describe('RateLimiter', () => {
  it('allows `limit` hits per window then reports seconds to wait', () => {
    let t = 0;
    const rl = new RateLimiter(1, 30_000, () => t);
    expect(rl.hit('w')).toBe(0);
    t = 10_000;
    expect(rl.hit('w')).toBe(20);
    expect(rl.hit('other')).toBe(0);
    t = 30_000;
    expect(rl.hit('w')).toBe(0);
  });
});

describe('isWallet', () => {
  it('accepts base58 public keys only', () => {
    expect(isWallet(Keypair.generate().publicKey.toBase58())).toBe(true);
    expect(isWallet('hello')).toBe(false);
    expect(isWallet(42)).toBe(false);
  });
});
