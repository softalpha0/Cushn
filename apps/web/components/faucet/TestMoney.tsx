'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { marketsConnection } from '@/lib/buy';
import { t } from '@/lib/copy';
import {
  type ClaimResult,
  DEVNET_MUSDC_MINT,
  IS_DEVNET,
  SOL_FAUCET,
  claimTestUsdc,
} from '@/lib/faucet';

/**
 * Feature 24 (F-22): devnet test money. "Get 1,000 test USDC" claims pm-AMM test USDC for the
 * connected wallet; "Get devnet SOL" links to faucet.solana.com (it has a captcha, so no tap).
 * Renders nothing on mainnet.
 */
export function GetTestUsdc({ wallet, onSent }: { wallet: string; onSent?: () => void }) {
  const [state, setState] = useState<'idle' | 'busy' | ClaimResult>('idle');
  if (!IS_DEVNET) return null;
  const claim = async () => {
    setState('busy');
    const r = await claimTestUsdc(wallet);
    setState(r);
    if (r === 'sent') onSent?.();
  };
  return (
    <div className="grid gap-2">
      {state !== 'sent' && (
        <Button
          variant="secondary"
          fullWidth
          loading={state === 'busy'}
          loadingLabel={t('faucet.getting')}
          onClick={() => void claim()}
        >
          {t('faucet.getUsdc')}
        </Button>
      )}
      {state !== 'idle' && state !== 'busy' && (
        <p role="status" className={`text-small ${state === 'sent' ? 'text-safe' : 'text-muted'}`}>
          {t(
            state === 'sent'
              ? 'faucet.sent'
              : state === 'cooldown'
                ? 'faucet.cooldown'
                : 'faucet.failed',
          )}
        </p>
      )}
    </div>
  );
}

export function GetDevnetSol() {
  if (!IS_DEVNET) return null;
  return (
    <a
      href={SOL_FAUCET}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-11 items-center text-small text-accent underline"
    >
      {t('faucet.getSol')} ↗
    </a>
  );
}

/** Test-money balances of a wallet on the markets cluster (devnet). */
async function devnetBalances(wallet: string): Promise<{ usdcRaw: bigint; lamports: number }> {
  const conn = marketsConnection();
  const owner = new PublicKey(wallet);
  const [lamports, accounts] = await Promise.all([
    conn.getBalance(owner),
    conn.getParsedTokenAccountsByOwner(owner, { mint: new PublicKey(DEVNET_MUSDC_MINT) }),
  ]);
  const usdcRaw = accounts.value.reduce(
    (sum, a) =>
      sum +
      BigInt(
        (a.account.data.parsed as { info: { tokenAmount: { amount: string } } }).info.tokenAmount
          .amount,
      ),
    0n,
  );
  return { usdcRaw, lamports };
}

/** Positions (S-03): a card when the connected wallet has no test USDC or almost no SOL. */
export function TestMoneyCard() {
  const { publicKey } = useWallet();
  const wallet = publicKey?.toBase58() ?? '';
  const queryClient = useQueryClient();
  const balances = useQuery({
    queryKey: ['devnet-balances', wallet],
    queryFn: () => devnetBalances(wallet),
    enabled: IS_DEVNET && wallet !== '',
    refetchInterval: 30_000,
  });
  if (!IS_DEVNET || !balances.data) return null;
  const needUsdc = balances.data.usdcRaw === 0n;
  const needSol = balances.data.lamports < 10_000_000; // V-03: 0.01 SOL for fees
  if (!needUsdc && !needSol) return null;
  return (
    <section className="grid gap-3 rounded-md border border-border bg-surface p-4">
      <h2 className="font-heading text-h2 font-bold">{t('faucet.cardTitle')}</h2>
      <p className="text-small text-muted">{t('faucet.cardBody')}</p>
      {needUsdc && (
        <GetTestUsdc
          wallet={wallet}
          onSent={() =>
            setTimeout(
              () => void queryClient.invalidateQueries({ queryKey: ['devnet-balances', wallet] }),
              5_000,
            )
          }
        />
      )}
      {needSol && <GetDevnetSol />}
    </section>
  );
}
