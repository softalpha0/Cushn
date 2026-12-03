import { randomBytes } from 'node:crypto';
import { schema } from 'db';
import { and, eq, sql } from 'drizzle-orm';

/**
 * Telegram alerts (Feature 20, F-11, DP-8, TDD §13.5). Best-effort: a Telegram failure is retried
 * 3 times, then logged and dropped; it never blocks settling or reclaiming.
 *
 * Linking: the app gets a one-time code from POST /alerts/link-code (signed by the wallet) and
 * opens https://t.me/<bot>?start=<code>. The worker reads the bot's messages with long polling
 * (getUpdates, no webhook), stores wallet ↔ chat in alert_links and replies. /stop unlinks.
 * The bot token is a secret: it is never logged, and Telegram errors are logged without the URL.
 */

export const LINK_CODE_TTL_MS = 10 * 60_000;
const SEND_TRIES = 3;

export interface TelegramMessage {
  updateId: number;
  chatId: bigint;
  text: string;
}

export interface Telegram {
  /** The bot's @username (from getMe), for the deep link. */
  username(): Promise<string>;
  /** New messages after `offset` (long poll: waits up to `timeoutSecs` for one). */
  updates(offset: number, timeoutSecs: number): Promise<TelegramMessage[]>;
  send(chatId: bigint, text: string): Promise<void>;
}

/** The real Telegram Bot API (https://core.telegram.org/bots/api). */
export function telegramApi(token: string, fetchFn: typeof fetch = fetch): Telegram {
  const call = async <T>(method: string, body: object, timeoutMs = 15_000): Promise<T> => {
    const res = await fetchFn(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      result?: T;
      description?: string;
    } | null;
    // The URL holds the token: report only Telegram's own description.
    if (!json?.ok)
      throw new Error(`Telegram ${method}: ${json?.description ?? `HTTP ${res.status}`}`);
    return json.result as T;
  };
  return {
    async username() {
      return (await call<{ username: string }>('getMe', {})).username;
    },
    async updates(offset, timeoutSecs) {
      const r = await call<
        { update_id: number; message?: { chat: { id: number }; text?: string } }[]
      >(
        'getUpdates',
        { offset, timeout: timeoutSecs, allowed_updates: ['message'] },
        (timeoutSecs + 10) * 1000,
      );
      return r.map((u) => ({
        updateId: u.update_id,
        chatId: BigInt(u.message?.chat.id ?? 0),
        text: u.message?.text ?? '',
      }));
    },
    async send(chatId, text) {
      await call('sendMessage', {
        chat_id: chatId.toString(),
        text,
        link_preview_options: { is_disabled: true },
      });
    },
  };
}

/** One-time link codes, in memory (one worker process; a restart just means asking again). */
export class LinkCodes {
  private readonly codes = new Map<string, { wallet: string; expiresAt: number }>();
  constructor(private readonly now: () => number = Date.now) {}

  issue(wallet: string): string {
    const t = this.now();
    for (const [k, v] of this.codes) if (v.expiresAt <= t) this.codes.delete(k);
    // Telegram start parameters: up to 64 chars of A–Z a–z 0–9 _ -.
    const code = randomBytes(12).toString('base64url');
    this.codes.set(code, { wallet, expiresAt: t + LINK_CODE_TTL_MS });
    return code;
  }

  /** The wallet for a code, once, before it expires. */
  consume(code: string): string | null {
    const entry = this.codes.get(code);
    if (!entry) return null;
    this.codes.delete(code);
    return entry.expiresAt > this.now() ? entry.wallet : null;
  }
}

type Market = typeof schema.markets.$inferSelect;
export type AlertEvent =
  | { kind: 'touched'; market: Market }
  | { kind: 'ready'; market: Market }
  | { kind: 'expired'; market: Market }
  | { kind: 'endingSoon'; market: Market; price: number };

const usd = (v: number) => `$${v.toFixed(2)}`;
const shortWallet = (w: string) => `${w.slice(0, 4)}…${w.slice(-4)}`;
const utcTime = (d: Date) => `${d.toISOString().slice(11, 16)} UTC`;

/** DESIGN Part E §7 texts (the only place emoji are used). Exported for tests. */
export function alertText(e: AlertEvent, payout: number, appUrl: string): string {
  const m = e.market;
  const proof = `${appUrl}/proof/${m.pubkey}`;
  switch (e.kind) {
    case 'touched':
      return `⚡ ${m.asset} touched ${usd(Number(m.strike))}. Your cover pays ${usd(payout)} at ${utcTime(m.endTs)}. Proof: ${proof}`;
    case 'ready':
      return `✓ Your ${m.asset} cover settled YES. Redeem ${usd(payout)}: ${appUrl}/covers/${m.pubkey}`;
    case 'expired':
      return `Your ${m.asset} cover ended without a touch. Proof: ${proof}`;
    case 'endingSoon': {
      const pct = (Math.abs(e.price - Number(m.strike)) / e.price) * 100;
      return `Your ${m.asset} cover ends in 1 hour. Price is ${pct.toFixed(1)}% from your strike.`;
    }
  }
}

export interface AlertsDeps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- drizzle instances differ by driver
  db: any;
  /** null when TELEGRAM_BOT_TOKEN is not set: linking answers 503, alerts are skipped. */
  telegram: Telegram | null;
  /** The web app's address, for links in messages. */
  appUrl: string;
  codes?: LinkCodes;
  log?: { info: (o: object, m: string) => void; error: (o: object, m: string) => void };
  sleep?: (ms: number) => Promise<void>;
}

export class Alerts {
  readonly codes: LinkCodes;
  private offset = 0;
  private botName: string | null = null;
  private stopped = false;
  /** Markets already warned "ending soon" (in memory: at worst one repeat after a restart). */
  private readonly warned = new Set<number>();

  constructor(private readonly d: AlertsDeps) {
    this.codes = d.codes ?? new LinkCodes();
  }

  get enabled() {
    return this.d.telegram !== null;
  }

  /** The deep link for a new one-time code. */
  async deepLink(wallet: string): Promise<string> {
    if (!this.d.telegram) throw new Error('Telegram alerts are not configured');
    this.botName ??= await this.d.telegram.username();
    return `https://t.me/${this.botName}?start=${this.codes.issue(wallet)}`;
  }

  async isLinked(wallet: string): Promise<boolean> {
    const rows = await this.d.db
      .select({ w: schema.alertLinks.wallet })
      .from(schema.alertLinks)
      .where(eq(schema.alertLinks.wallet, wallet));
    return rows.length > 0;
  }

  async unlink(wallet: string): Promise<void> {
    await this.d.db.delete(schema.alertLinks).where(eq(schema.alertLinks.wallet, wallet));
  }

  /** Handle one bot message: "/start <code>" links, "/stop" unlinks. Exported for tests via the class. */
  async handle(msg: TelegramMessage): Promise<void> {
    const tg = this.d.telegram;
    if (!tg || msg.chatId === 0n) return;
    const text = msg.text.trim();
    if (text === '/stop') {
      await this.d.db
        .delete(schema.alertLinks)
        .where(eq(schema.alertLinks.telegramChat, msg.chatId));
      await this.reply(
        msg.chatId,
        'Alerts are off. Turn them on again from Cushn → More → Settings.',
      );
      return;
    }
    const code = /^\/start\s+([A-Za-z0-9_-]{1,64})$/.exec(text)?.[1];
    const wallet = code ? this.codes.consume(code) : null;
    if (!wallet) {
      await this.reply(
        msg.chatId,
        'This link has expired. Open Cushn → More → Settings → Get Telegram alerts to get a new one.',
      );
      return;
    }
    await this.d.db
      .insert(schema.alertLinks)
      .values({ wallet, telegramChat: msg.chatId })
      .onConflictDoUpdate({
        target: schema.alertLinks.wallet,
        set: { telegramChat: msg.chatId, linkedAt: new Date() },
      });
    this.d.log?.info({ wallet }, 'telegram linked');
    await this.reply(
      msg.chatId,
      `Alerts are on for wallet ${shortWallet(wallet)}. You'll hear from us when your cover's price is touched and when it settles. Send /stop to turn them off.`,
    );
  }

  /** One long-poll round. Returns how many messages were handled. */
  async pollOnce(timeoutSecs = 25): Promise<number> {
    if (!this.d.telegram) return 0;
    const msgs = await this.d.telegram.updates(this.offset, timeoutSecs);
    for (const m of msgs) {
      this.offset = Math.max(this.offset, m.updateId + 1);
      try {
        await this.handle(m);
      } catch (err) {
        this.d.log?.error(
          { error: err instanceof Error ? err.message : String(err) },
          'telegram message failed',
        );
      }
    }
    return msgs.length;
  }

  /** Poll until stop(); waits 5 s after an error (e.g. Telegram down). */
  async run(): Promise<void> {
    const sleep = this.d.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    while (!this.stopped && this.d.telegram) {
      try {
        await this.pollOnce();
      } catch (err) {
        this.d.log?.error(
          { error: err instanceof Error ? err.message : String(err) },
          'telegram poll failed; retrying',
        );
        await sleep(5_000);
      }
    }
  }
  stop() {
    this.stopped = true;
  }

  /** Send one event to every linked wallet holding cover in that market (real traders only, D-6). */
  async notify(e: AlertEvent): Promise<number> {
    if (!this.d.telegram) return 0;
    if (e.kind === 'endingSoon') {
      if (this.warned.has(e.market.id)) return 0;
      this.warned.add(e.market.id);
    }
    const holders = (await this.d.db
      .select({
        chat: schema.alertLinks.telegramChat,
        tokens: sql<string>`sum(${schema.covers.tokens})`,
      })
      .from(schema.covers)
      .innerJoin(schema.alertLinks, eq(schema.alertLinks.wallet, schema.covers.wallet))
      .where(and(eq(schema.covers.marketId, e.market.id), eq(schema.covers.isInternal, false)))
      .groupBy(schema.alertLinks.telegramChat)) as { chat: bigint | string; tokens: string }[];
    let sent = 0;
    for (const h of holders) {
      const ok = await this.reply(BigInt(h.chat), alertText(e, Number(h.tokens), this.d.appUrl));
      if (ok) sent++;
    }
    if (holders.length)
      this.d.log?.info(
        { market: e.market.pubkey, kind: e.kind, sent, of: holders.length },
        'alerts sent',
      );
    return sent;
  }

  /** Send with up to 3 tries; false (logged) if they all fail. */
  private async reply(chatId: bigint, text: string): Promise<boolean> {
    const sleep = this.d.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    for (let i = 1; i <= SEND_TRIES; i++) {
      try {
        await this.d.telegram!.send(chatId, text);
        return true;
      } catch (err) {
        if (i === SEND_TRIES) {
          this.d.log?.error(
            { error: err instanceof Error ? err.message : String(err) },
            'telegram send failed; alert dropped',
          );
          return false;
        }
        await sleep(1_000 * i);
      }
    }
    return false;
  }
}
