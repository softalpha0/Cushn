import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { clusterConfig, type ClusterConfig } from './config';

/** Repo root, from packages/pm-amm-client/src. */
const REPO_ROOT = resolve(__dirname, '..', '..', '..');

/**
 * Scripts are devnet-only until Feature 19 (mainnet needs Benjamin's approval to spend).
 * Reads MARKETS_CLUSTER / RPC_URL from the environment; refuses anything but devnet.
 */
export function devnetConfig(): ClusterConfig {
  const cluster = process.env.MARKETS_CLUSTER ?? 'devnet';
  if (cluster !== 'devnet') {
    throw new Error(
      `This script only runs on devnet (MARKETS_CLUSTER=${cluster}). Mainnet needs explicit approval.`,
    );
  }
  return clusterConfig('devnet', process.env.RPC_URL || undefined);
}

/**
 * Load the market-authority keypair. Path from AUTHORITY_KEYPAIR (relative to the repo root
 * or absolute), default keys/devnet-authority.json. The key is never printed.
 */
export function loadAuthority(): Keypair {
  const path = resolve(REPO_ROOT, process.env.AUTHORITY_KEYPAIR ?? 'keys/devnet-authority.json');
  let raw: string;
  try {
    raw = readFileSync(path, 'utf8');
  } catch {
    throw new Error(
      `Keypair file not found at ${path}. Set AUTHORITY_KEYPAIR or create it (HACKATHON.md §6 step 6).`,
    );
  }
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw) as number[]));
}

export const usd = (raw: number) => `${(raw / 1_000_000).toFixed(2)} USDC`;
export const sol = (lamports: number) => `${(lamports / LAMPORTS_PER_SOL).toFixed(4)} SOL`;
export const pct = (p: number) => `${(p * 100).toFixed(2)}%`;
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const nowSecs = () => Math.floor(Date.now() / 1000);

/** "2026-12-01 22:05:09" style UTC stamp for market names. */
export const stamp = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
