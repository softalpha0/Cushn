import { PublicKey } from '@solana/web3.js';

/**
 * pm-AMM deployments. Source: https://predict-pm-amm.dev/llms.txt (read Dec 1, 2026)
 * and HACKATHON.md §5.1. Same program on both clusters; only the collateral mint differs.
 */
export const PM_AMM_PROGRAM_ID = new PublicKey('GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y');

export type Cluster = 'devnet' | 'mainnet-beta';

export interface ClusterConfig {
  cluster: Cluster;
  rpcUrl: string;
  /** USDC mint used as collateral (6 decimals). */
  usdcMint: PublicKey;
}

export const CLUSTERS: Record<Cluster, Omit<ClusterConfig, 'rpcUrl'> & { defaultRpcUrl?: string }> =
  {
    devnet: {
      cluster: 'devnet',
      defaultRpcUrl: 'https://api.devnet.solana.com',
      usdcMint: new PublicKey('3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ'), // mUSDC (test, no value)
    },
    'mainnet-beta': {
      cluster: 'mainnet-beta',
      // No default: mainnet needs our own RPC URL from .env (never a hard-coded key).
      usdcMint: new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'), // real USDC
    },
  };

/** Build a cluster config. Mainnet requires an explicit RPC URL. */
export function clusterConfig(cluster: Cluster, rpcUrl?: string): ClusterConfig {
  const base = CLUSTERS[cluster];
  const url = rpcUrl ?? base.defaultRpcUrl;
  if (!url) throw new Error(`An RPC URL is required for ${cluster}`);
  return { cluster, rpcUrl: url, usdcMint: base.usdcMint };
}

export function explorerTx(signature: string, cluster: Cluster): string {
  const suffix = cluster === 'mainnet-beta' ? '' : `?cluster=${cluster}`;
  return `https://explorer.solana.com/tx/${signature}${suffix}`;
}

export function explorerAddress(address: string, cluster: Cluster): string {
  const suffix = cluster === 'mainnet-beta' ? '' : `?cluster=${cluster}`;
  return `https://explorer.solana.com/address/${address}${suffix}`;
}

/** 1 USDC = 1,000,000 base units (6 decimals). */
export const USDC_DECIMALS = 6;
export const USDC_BASE = 1_000_000;
