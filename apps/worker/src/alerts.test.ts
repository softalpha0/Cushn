import { PGlite } from '@electric-sql/pglite';
import { Keypair } from '@solana/web3.js';
import { runMigrations, schema } from 'db';
import { drizzle } from 'drizzle-orm/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  Alerts,
  LINK_CODE_TTL_MS,
  LinkCodes,
  alertText,
  telegramApi,
  type Telegram,
} from './alerts';
import { requestMessage } from './auth';
import { publicAppUrl } from './env';
import { buildServer } from './server';
import { walletSign } from './test-helpers';

let db: ReturnType<typeof drizzle<typeof schema>>;
beforeEach(async () => {
  const pg = new PGlite();
  await runMigrations(pg);
  db = drizzle(pg, { schema });
});

const APP = 'https://cushn.example';
const WALLET = Keypair.generate().publicKey.toBase58();

/** Fake Telegram: records sent messages; inbox for getUpdates; can fail N sends. */
function fakeTelegram(failSends = 0) {
  const sent: { chat: bigint; text: string }[] = [];
  const inbox: { updateId: number; chatId: bigint; text: string }[] = [];
  let fails = failSends;
  const tg: Telegram = {
    username: async () => 'cushn_bot',
    updates: async (offset) => inbox.filter((m) => m.updateId >= offset),
    send: async (chat, text) => {
      if (fails-- > 0) throw new Error('Telegram sendMessage: Too Many Requests');
      sent.push({ chat, text });
    },
  };
  return { tg, sent, inbox };
}
const alerts = (tg: Telegram | null, codes?: LinkCodes) =>
  new Alerts({ db, telegram: tg, appUrl: APP, codes, sleep: async () => undefined });

const market = async (over: Partial<typeof schema.markets.$inferInsert> = {}) =>
  (
    await db
      .insert(schema.markets)
      .values({
        pubkey: 'MktA',
        marketId: 1n,
        asset: 'SOL',
        direction: 'down',
        strike: '57',
        endTs: new Date('2026-12-03T12:00:00Z'),
        seedUsdc: '500',
        status: 'touched',
        createTx: 'c1',
        ...over,
      })
      .returning()
  )[0]!;
const cover = (marketId: number, wallet: string, tokens: string, i: number, isInternal = false) =>
  db.insert(schema.covers).values({
    wallet,
    marketId,
    tokens,
    costUsdc: '1',
    feeUsdc: '0.02',
    buyTx: `buy${i}`,
    isInternal,
  });

describe('linking through the bot (F-11, S-12)', () => {
  it('/start <code> links the wallet once; the code is single-use and expires in 10 min', async () => {
    const { tg, sent, inbox } = fakeTelegram();
    let now = 0;
    const a = alerts(tg, new LinkCodes(() => now));
    const link = await a.deepLink(WALLET);
    expect(link).toMatch(/^https:\/\/t\.me\/cushn_bot\?start=[A-Za-z0-9_-]{16}$/);
    const code = link.split('start=')[1]!;
    inbox.push({ updateId: 1, chatId: 42n, text: `/start ${code}` });
    expect(await a.pollOnce()).toBe(1);
    expect(await a.isLinked(WALLET)).toBe(true);
    expect(sent[0]!.text).toContain(`Alerts are on for wallet ${WALLET.slice(0, 4)}…`);
    // replaying the same code from another chat does not move the link
    inbox.push({ updateId: 2, chatId: 99n, text: `/start ${code}` });
    await a.pollOnce();
    expect(sent[1]!.text).toContain('This link has expired');
    const rows = await db.select().from(schema.alertLinks);
    expect(rows).toEqual([expect.objectContaining({ wallet: WALLET, telegramChat: 42n })]);
    // an old code is refused
    const late = (await a.deepLink(WALLET)).split('start=')[1]!;
    now += LINK_CODE_TTL_MS + 1;
    inbox.push({ updateId: 3, chatId: 7n, text: `/start ${late}` });
    await a.pollOnce();
    expect(sent[2]!.text).toContain('This link has expired');
  });

  it('/stop and unlink remove the link', async () => {
    const { tg, inbox, sent } = fakeTelegram();
    const a = alerts(tg);
    await db.insert(schema.alertLinks).values({ wallet: WALLET, telegramChat: 42n });
    inbox.push({ updateId: 1, chatId: 42n, text: '/stop' });
    await a.pollOnce();
    expect(await a.isLinked(WALLET)).toBe(false);
    expect(sent[0]!.text).toContain('Alerts are off');
    await db.insert(schema.alertLinks).values({ wallet: WALLET, telegramChat: 42n });
    await a.unlink(WALLET);
    expect(await a.isLinked(WALLET)).toBe(false);
  });
});

describe('sending alerts (AC-13, DESIGN Part E §7)', () => {
  it('sends to linked holders only, with their total payout; never to internal wallets', async () => {
    const { tg, sent } = fakeTelegram();
    const m = await market();
    const other = Keypair.generate().publicKey.toBase58();
    const cushn = Keypair.generate().publicKey.toBase58();
    await cover(m.id, WALLET, '100.50', 1);
    await cover(m.id, WALLET, '200.16', 2);
    await cover(m.id, other, '50', 3); // not linked
    await cover(m.id, cushn, '10', 4, true); // Cushn's own wallet (D-6)
    await db.insert(schema.alertLinks).values([
      { wallet: WALLET, telegramChat: 42n },
      { wallet: cushn, telegramChat: 77n },
    ]);
    expect(await alerts(tg).notify({ kind: 'touched', market: m })).toBe(1);
    expect(sent).toEqual([
      {
        chat: 42n,
        text: `⚡ SOL touched $57.00. Your cover pays $300.66 at 12:00 UTC. Proof: ${APP}/proof/MktA`,
      },
    ]);
  });

  it('retries a failed send 3 times, then drops it without throwing', async () => {
    const m = await market();
    await cover(m.id, WALLET, '10', 1);
    await db.insert(schema.alertLinks).values({ wallet: WALLET, telegramChat: 42n });
    const twice = fakeTelegram(2);
    expect(await alerts(twice.tg).notify({ kind: 'ready', market: m })).toBe(1);
    const always = fakeTelegram(3);
    expect(await alerts(always.tg).notify({ kind: 'ready', market: m })).toBe(0);
  });

  it('does nothing without a bot token', async () => {
    const m = await market();
    expect(await alerts(null).notify({ kind: 'touched', market: m })).toBe(0);
    await expect(alerts(null).deepLink(WALLET)).rejects.toThrow(/not configured/);
  });

  it('message texts follow DESIGN Part E §7', async () => {
    const m = await market();
    expect(alertText({ kind: 'ready', market: m }, 300.66, APP)).toBe(
      `✓ Your SOL cover settled YES. Redeem $300.66: ${APP}/covers/MktA`,
    );
    expect(alertText({ kind: 'expired', market: m }, 1, APP)).toBe(
      `Your SOL cover ended without a touch. Proof: ${APP}/proof/MktA`,
    );
    expect(alertText({ kind: 'endingSoon', market: m, price: 60 }, 1, APP)).toBe(
      'Your SOL cover ends in 1 hour. Price is 5.0% from your strike.',
    );
  });

  it('warns "ending soon" once per market', async () => {
    const { tg, sent } = fakeTelegram();
    const m = await market({ status: 'live' });
    await cover(m.id, WALLET, '10', 1);
    await db.insert(schema.alertLinks).values({ wallet: WALLET, telegramChat: 42n });
    const a = alerts(tg);
    await a.notify({ kind: 'endingSoon', market: m, price: 60 });
    await a.notify({ kind: 'endingSoon', market: m, price: 60 });
    expect(sent).toHaveLength(1);
  });
});

describe('the real Bot API client keeps the token out of errors', () => {
  it('reports only Telegram’s description', async () => {
    const fake = (async () =>
      new Response(JSON.stringify({ ok: false, description: 'Unauthorized' }), {
        status: 401,
      })) as unknown as typeof fetch;
    const err = await telegramApi('123:SECRET', fake)
      .send(1n, 'x')
      .catch((e: Error) => e);
    expect(String(err)).toBe('Error: Telegram sendMessage: Unauthorized');
    expect(String(err)).not.toContain('SECRET');
  });
});

describe('alert routes (TDD §12, signed like /markets/request)', () => {
  const server = (a?: Alerts) =>
    buildServer({
      db,
      cluster: 'devnet',
      allowedOrigins: ['http://localhost:3000'],
      getSlot: async () => 1,
      alerts: a,
    });
  const signed = async (app: ReturnType<typeof server>, kp: Keypair) => {
    const wallet = kp.publicKey.toBase58();
    const { nonce } = (await app.inject({ url: `/auth/nonce?wallet=${wallet}` })).json();
    return { wallet, nonce, signature: walletSign(kp, requestMessage(nonce)) };
  };

  it('status → link-code → linked → unlink', async () => {
    const { tg, inbox } = fakeTelegram();
    const a = alerts(tg);
    const app = server(a);
    const kp = Keypair.generate();
    const wallet = kp.publicKey.toBase58();
    expect((await app.inject({ url: `/alerts/status?wallet=${wallet}` })).json()).toEqual({
      enabled: true,
      linked: false,
    });
    const res = await app.inject({
      method: 'POST',
      url: '/alerts/link-code',
      payload: await signed(app, kp),
    });
    expect(res.statusCode).toBe(200);
    const code = res.json().deepLink.split('start=')[1];
    inbox.push({ updateId: 1, chatId: 5n, text: `/start ${code}` });
    await a.pollOnce();
    expect((await app.inject({ url: `/alerts/status?wallet=${wallet}` })).json().linked).toBe(true);
    // unlink is signed too (a second signed POST waits out the 30 s wallet limit in real use;
    // a fresh server here has a fresh limiter)
    const app2 = server(a);
    const un = await app2.inject({
      method: 'POST',
      url: '/alerts/unlink',
      payload: await signed(app2, kp),
    });
    expect(un.json()).toEqual({ linked: false });
    expect(await a.isLinked(wallet)).toBe(false);
  });

  it('refuses a forged signature, and answers 503 when alerts are off', async () => {
    const app = server(alerts(fakeTelegram().tg));
    const kp = Keypair.generate();
    const s = await signed(app, kp);
    const forged = await app.inject({
      method: 'POST',
      url: '/alerts/link-code',
      payload: { ...s, signature: walletSign(Keypair.generate(), requestMessage(s.nonce)) },
    });
    expect(forged.statusCode).toBe(401);
    const off = server(alerts(null));
    expect((await off.inject({ url: `/alerts/status?wallet=${s.wallet}` })).json()).toEqual({
      enabled: false,
      linked: false,
    });
    const res = await off.inject({
      method: 'POST',
      url: '/alerts/link-code',
      payload: await signed(off, kp),
    });
    expect(res.statusCode).toBe(503);
    expect(res.json().error.code).toBe('ALERTS_UNAVAILABLE');
  });
});

describe('links in alerts point at the live app (bug 10)', () => {
  it('skips localhost in ALLOWED_ORIGINS; PUBLIC_APP_URL wins; trailing slash dropped', () => {
    const origins = ['http://localhost:3000', 'https://cushn-web-6euh.vercel.app/'];
    expect(publicAppUrl(undefined, origins)).toBe('https://cushn-web-6euh.vercel.app');
    expect(publicAppUrl('https://cushn.xyz/', origins)).toBe('https://cushn.xyz');
    expect(publicAppUrl(undefined, ['http://localhost:3000'])).toBe('http://localhost:3000');
    expect(publicAppUrl(undefined, [])).toBe('http://localhost:3000');
  });
});
