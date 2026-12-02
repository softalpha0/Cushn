import { createPrivateKey, sign } from 'node:crypto';
import { Keypair } from '@solana/web3.js';
import type { KeeperChain } from './keeper';

/** Sign a message like a wallet does (ed25519), returning base64. Tests only. */
export function walletSign(kp: Keypair, message: string): string {
  const key = createPrivateKey({
    key: {
      kty: 'OKP',
      crv: 'Ed25519',
      d: Buffer.from(kp.secretKey.slice(0, 32)).toString('base64url'),
      x: Buffer.from(kp.publicKey.toBytes()).toString('base64url'),
    },
    format: 'jwk',
  });
  return sign(null, Buffer.from(message, 'utf8'), key).toString('base64');
}

/** In-memory chain: records creations, can be told to fail or be slow. Tests only. */
export function fakeChain(over: Partial<KeeperChain> = {}) {
  const created: {
    marketId: bigint;
    endTs: number;
    name: string;
    initialPriceBps: number;
    seedRaw: bigint;
  }[] = [];
  const accounts = new Set<string>();
  const chain: KeeperChain & { created: typeof created; accounts: Set<string> } = {
    created,
    accounts,
    authority: 'Auth1111111111111111111111111111111111111111',
    addressFor: (key) => {
      let h = 0n;
      for (const c of key) h = (h * 131n + BigInt(c.charCodeAt(0))) % 2n ** 48n;
      return { marketId: h, pubkey: `mkt_${h.toString(36)}` };
    },
    exists: async (pubkey) => accounts.has(pubkey),
    firstSignature: async () => 'sig_recovered',
    create: async (p) => {
      created.push(p);
      accounts.add(`mkt_${p.marketId.toString(36)}`);
      return { signature: `sig_${created.length}` };
    },
    balances: async () => ({ lamports: 2_000_000_000, usdcRaw: 10_000_000_000n }),
    ...over,
  };
  return chain;
}
