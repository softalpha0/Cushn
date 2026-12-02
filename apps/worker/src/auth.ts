import { createPublicKey, randomBytes, verify } from 'node:crypto';
import { PublicKey } from '@solana/web3.js';

/**
 * Signed requests (TDD §15, D-7): GET /auth/nonce → the wallet signs "Cushn request: <nonce>"
 * → the server checks the ed25519 signature and that the nonce is unused and < 5 min old.
 * Nonces live in memory: one worker process, and losing them on restart only means asking again.
 */
export const NONCE_TTL_MS = 5 * 60_000;
const MAX_NONCES = 10_000;

export const requestMessage = (nonce: string) => `Cushn request: ${nonce}`;

export function isWallet(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 32 || value.length > 44) return false;
  try {
    return new PublicKey(value).toBase58() === value;
  } catch {
    return false;
  }
}

export class NonceStore {
  private readonly nonces = new Map<string, { wallet: string; expiresAt: number }>();
  constructor(private readonly now: () => number = Date.now) {}

  issue(wallet: string): { nonce: string; expiresAt: number } {
    const t = this.now();
    if (this.nonces.size >= MAX_NONCES) {
      for (const [k, v] of this.nonces) if (v.expiresAt <= t) this.nonces.delete(k);
      if (this.nonces.size >= MAX_NONCES) throw new Error('Too many open nonces');
    }
    const nonce = randomBytes(16).toString('hex');
    const expiresAt = t + NONCE_TTL_MS;
    this.nonces.set(nonce, { wallet, expiresAt });
    return { nonce, expiresAt };
  }

  /** True once per nonce, only for the wallet it was issued to, only before it expires. */
  consume(wallet: string, nonce: string): boolean {
    const entry = this.nonces.get(nonce);
    if (!entry) return false;
    this.nonces.delete(nonce);
    return entry.wallet === wallet && entry.expiresAt > this.now();
  }
}

/** Verify an ed25519 signature (base64) of `message` by `wallet` (base58 public key). */
export function verifySignature(wallet: string, message: string, signatureB64: string): boolean {
  try {
    const raw = new PublicKey(wallet).toBytes();
    const key = createPublicKey({
      key: { kty: 'OKP', crv: 'Ed25519', x: Buffer.from(raw).toString('base64url') },
      format: 'jwk',
    });
    const sig = Buffer.from(signatureB64, 'base64');
    if (sig.length !== 64) return false;
    return verify(null, Buffer.from(message, 'utf8'), key, sig);
  } catch {
    return false;
  }
}

/** Fixed-window counter: at most `limit` hits per `windowMs` per key. Returns seconds to wait, or 0. */
export class RateLimiter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();
  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  hit(key: string): number {
    const t = this.now();
    if (this.hits.size > 50_000) {
      for (const [k, v] of this.hits) if (v.resetAt <= t) this.hits.delete(k);
    }
    const entry = this.hits.get(key);
    if (!entry || entry.resetAt <= t) {
      this.hits.set(key, { count: 1, resetAt: t + this.windowMs });
      return 0;
    }
    if (entry.count >= this.limit) return Math.ceil((entry.resetAt - t) / 1000);
    entry.count++;
    return 0;
  }
}
