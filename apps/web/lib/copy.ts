/**
 * Interface text, by key. Source of truth: DESIGN.md Part E (UX writing).
 * Components never hard-code user-facing strings; they call t('key').
 * Only keys used by screens built so far are listed; more are added per feature.
 */
export const copy = {
  // §3 Global
  'nav.connect': 'Connect',

  // §4 S-01 Landing
  'hero.kicker': 'For leveraged traders on Solana',
  'hero.title': 'Get your margin back if price hits your liquidation level.',
  'hero.sub':
    'Cushn is liquidation cover for perps on Phoenix and Jupiter. You pay a small, fixed amount now. If price reaches the level you pick before your cover ends, you get paid in USDC.',
  'landing.exampleTitle': 'Example',
  'landing.example1': 'You have a SOL long with $100 margin. You get liquidated near $66.',
  'landing.example2': 'You pay $8.16 now for cover that ends Friday.',
  'landing.example3': 'SOL touches $66 before then: you get $100.',
  'landing.example4': "It doesn't: you've spent $8.16, and your position carries on as before.",
  'landing.ctaHint':
    'Connect to see your positions and pick cover. Nothing is bought until you confirm in your wallet.',
  'landing.forYouTitle': 'Is this for you?',
  'landing.forYou1': 'You have a leveraged long or short on Phoenix or Jupiter Perps.',
  'landing.forYou2': "You're worried a sudden wick could liquidate you.",
  'landing.forYou3': "You'd rather pay a small, known amount than lose your whole margin.",
  'landing.needTitle': 'What you need to try it',
  'landing.need1': 'A Solana wallet: Solflare or Phantom.',
  'landing.need2':
    'Free test money. This is a test version on Solana devnet, so no real money is used. After you connect, tap “Get 1,000 test USDC”. For network fees, get devnet SOL at faucet.solana.com.',
  'landing.need3': 'No open position? Tap “Cover manually” and type one in to try it.',
  'landing.openInSolflare': 'Open in Solflare',
  'landing.cta': 'Connect wallet',
  'landing.goToPositions': 'Go to your positions',
  'landing.howItWorks': 'How it works',
  'landing.step1': 'Connect your wallet',
  'landing.step2': 'Pick a position, how long to cover it, and how much you want back',
  'landing.step3': 'Get paid in USDC if price hits your level before the end time',
  'landing.statsUsers': 'Traders',
  'landing.statsCovers': 'Covers bought',
  'landing.statsPaid': 'Paid out',
  'landing.resolutionsTitle': 'Latest results',
  'landing.noResolutions': 'No results yet. The first ones will show here with their proof.',
  'landing.demoMeterLabel': 'Example: SOL at {price}, covered at {strike}',

  // C-07 cushion meter labels (DESIGN Part D diagram) and caption (Part E builder.meterCaption)
  'meter.liq': 'Liq',
  'meter.strike': 'Strike',
  'meter.now': 'Now',
  'builder.meterCaption': '{amount} ({pct}) until cover pays',

  // §3 Global (navigation, banners, common)
  'nav.positions': 'Positions',
  'nav.covers': 'Covers',
  'nav.stats': 'Stats',
  'nav.more': 'More',
  // S-12 Settings (Feature 20)
  'settings.title': 'Settings',
  'settings.telegramTitle': 'Telegram alerts',
  'settings.telegramHint': "Get a message when your cover's price is touched and when it settles.",
  'settings.linkTelegram': 'Get Telegram alerts',
  'settings.unlinkTelegram': 'Turn off Telegram alerts',
  'settings.linked': 'Telegram alerts are on.',
  'settings.waiting': 'Tap Start in Telegram, then come back here.',
  'settings.unavailable': "Telegram alerts aren't available right now.",
  'settings.unlinked': 'Telegram alerts are off.',
  'settings.howItWorks': 'How Cushn works and the risks',
  'common.close': 'Close',
  'common.retry': 'Try again',
  'banner.offline': "You're offline. Showing the last data we had.",
  'offline.disabled': "You're offline. Reconnect to continue.",
  'banner.wrongNetwork':
    'Your wallet is on the wrong network. Switch to Solana {cluster} to continue.',
  'banner.buyingPaused':
    'New cover is paused while we check something. Your existing covers are safe and still pay out.',
  'banner.resolvingLate': "Results are taking longer than usual. Your payout isn't affected.",

  // C-05 status badge words (DESIGN Part C S-08 status table, Part B C-05)
  'status.live': 'Live',
  'status.touched': 'Touched',
  'status.ready': 'Ready',
  'status.redeemed': 'Redeemed',
  'status.expired': 'Expired',
  'status.resolving': 'Resolving',
  'status.new': 'New market',

  // §4 S-04 builder (used by C-06 quote breakdown)
  'builder.youPay': 'You pay',
  'builder.paidIfHit': 'You get if hit',
  'builder.fee': 'Fee (2%)',
  'builder.multiple': 'If hit, that pays {x} what you pay.',
  'builder.summary':
    'You pay {total} now. If {asset} {move} {strike} before {time}, you get {payout}. If not, you get nothing back.',
  'builder.moveDown': 'falls to',
  'builder.moveUp': 'rises to',
  'builder.payoutAt': 'Paid out at',
  'builder.nextPrice': 'New price in {s}s',
  'builder.quoteExpired': 'This price is out of date.',
  'builder.refreshQuote': 'Get a new price',
  'builder.opening': 'Opening market… {s}s',
  'builder.bestMatch': 'Best match · {gap} from your liq',
  'builder.gapWarn': 'Big gap: price could liquidate you without touching this strike.',
  'builder.beyondLiqWarn':
    'This strike is past your liquidation price. You could be liquidated before cover pays.',
  'error.quoteUnavailable': "Can't get a price right now. Retrying…",

  // C-07 meter no-data state (DESIGN Part D)
  'meter.noData': 'Price unavailable',
  // Screen-reader text for C-07 (sentence from DESIGN Part D C-07 a11y)
  'meter.a11y': '{asset} at {price}. Cover pays at {strike}, {pct} away.',
  'meter.a11yLiq': 'Liquidation at {liq}.',

  // §3 Global: wallet menu, toasts
  'nav.walletMenu': 'Wallet menu',
  'nav.disconnect': 'Disconnect',
  'common.copy': 'Copy',
  'common.viewExplorer': 'View on explorer',
  'toast.copied': 'Copied',
  'toast.disconnected': 'Wallet disconnected',
  'error.E-01': 'You cancelled in your wallet. Nothing was sent.',
  'error.generic': 'Something went wrong on our side. Nothing was sent. Try again in a moment.',

  // §4 S-02 Connect
  'connect.title': 'Connect a wallet',
  'connect.body': 'Cushn only reads your positions. You approve every trade yourself.',
  'connect.waiting': 'Check your wallet…',
  'connect.notInstalled': 'Not installed — get {wallet}',
  'connect.mobileWallet': 'Use mobile wallet',
  'connect.newToWallets': 'New to wallets? Get Phantom',
  'connect.otherWallets': 'Other wallets',
  'connect.noWallets': 'No Solana wallet found in this browser.',
  'connect.openInWallet': 'On a phone, open Cushn inside your wallet app:',
  'connect.openInPhantom': 'Open in Phantom',
  'connect.openInSolflare': 'Open in Solflare',

  // Network note while Cushn runs on devnet (TDD D-4; Feature 5 decision, Dec 2)
  'network.devnetNote': 'Demo on Solana devnet. Test money only.',

  // §4 S-03 Positions
  'positions.title': 'Positions',
  'positions.cardTitle': '{asset} {side} {leverage}x',
  'positions.cardTitleCross': '{asset} {side} · cross',
  'positions.venuePhoenix': 'Phoenix',
  'positions.venueJupiter': 'Jupiter',
  'positions.entry': 'Entry',
  'positions.size': 'Size',
  'positions.liq': 'Liq',
  'positions.liqEstimate': 'estimate',
  'positions.away': '{pct} away',
  'positions.notCovered': 'Not covered',
  'positions.coverThis': 'Cover this',
  'positions.coverThisA11y': 'Cover this {asset} {side}',
  'positions.crossNotSupported':
    'This cross-margin account has other positions, so its liquidation price depends on all of them. Cover it manually.',
  'positions.crossSingleNote':
    'Cross margin: this price moves if you open more positions or withdraw cash.',
  'positions.updatedAgo': 'Updated {ago}',
  'positions.empty': 'No open perps found on Phoenix or Jupiter for this wallet.',
  'positions.openPhoenix': 'Open a trade on Phoenix',
  'positions.openJupiter': 'Open a trade on Jupiter',
  'positions.coverManually': 'No position here? Cover manually',
  'positions.venueError': "Couldn't load your {venue} positions. Showing the rest.",
  'error.positionsUnavailable': "Can't load your positions right now.",
  'common.refresh': 'Refresh',

  // S-11 Manual cover (DESIGN Part E)
  'manual.title': 'Cover manually',
  'manual.asset': 'Asset',
  'manual.side': 'Side',
  'manual.long': 'Long',
  'manual.short': 'Short',
  'manual.liq': 'Liquidation price',
  'manual.margin': 'Your margin',
  'manual.marginHelp':
    'The money you opened this position with. Next, you choose how much of it you want paid back.',
  'manual.liqHelp': "Find it on your exchange's position screen.",
  'manual.currentPrice': 'Current price {price}',
  'manual.continue': 'Continue to cover',
  'manual.errorAsset': 'Pick an asset.',
  'manual.errorSide': 'Pick long or short.',
  'manual.errorNumber': 'Enter a number, like 143.20.',
  'manual.errorLiqSide': 'For a {side}, liquidation is {dir} the current price ({price}).',
  'manual.errorLiqRange': "That's more than 50% from the current price. Check the number.",
  'manual.errorMargin': 'Enter between $1 and $10,000.',
  'manual.errorNoPrice': "Can't check this without the current price. Try again in a moment.",
  'manual.below': 'below',
  'manual.above': 'above',

  // §4 S-04 Builder (DESIGN Part E)
  'common.back': 'Back',
  'builder.title': 'Cover {asset} {side}',
  'builder.header': 'Liquidation {liq} · Your margin {margin}',
  'builder.lengthLabel': 'Cover length',
  'builder.length.5m': '5 min',
  'builder.length.15m': '15 min',
  'builder.length.1h': '1 hour',
  'builder.length.4h': '4 hours',
  'builder.length.24h': '24 hours',
  'builder.length.7d': '7 days',
  'builder.length.30d': '30 days',
  'builder.endsAt': 'Ends {time}',
  'builder.strikeLabel': 'Strike',
  'builder.strikeDown': 'Lower strike to {value}',
  'builder.strikeUp': 'Raise strike to {value}',
  'builder.openMarketTag': 'Open market',
  'builder.newMarketTag': 'New market · opens in about 30 seconds',
  'builder.tooClose': 'Too close to the current price',
  'builder.gapContinue': 'I understand, continue',
  'builder.coverageLabel': 'How much you get back if price hits',
  'builder.coverageHint': 'Part of your margin. More back costs more.',
  'builder.dirDown': 'falling',
  'builder.dirUp': 'rising',
  'builder.exposureNote':
    'Reduced to {room}: Cushn limits how much cover on {asset} {dir} is open at once, so one crash can’t take more than it can pay.',
  'builder.exposureFull':
    'Cushn has sold as much cover on {asset} {dir} as its limits allow right now. More opens up as markets end.',
  'error.exposureFull':
    'Cushn can only take {room} more of this cover right now, so one crash can’t take more than it can pay. Pick a smaller amount. Nothing was sent.',
  'builder.openMarket': 'Open market',
  'builder.capReached': 'No new markets today. Pick an open one.',
  'builder.review': 'Review cover',
  'builder.capNote': 'Reduced to the {cap} maximum per cover.',
  'error.E-09': "Couldn't open that market right now. These open markets are close to it:",
  'error.E-09none':
    "Couldn't open that market right now, and no other markets are open near it. Try again in a minute.",
  'error.E-12': 'Too many requests. Try again in {s}s.',
  'error.badCoverLink':
    "That cover link isn't valid. Go back to your positions and tap Cover this.",

  // §4 S-05 Review (DESIGN Part E)
  'review.title': 'Review your cover',
  'review.question': 'You get paid if {asset} touches {strike} before {time}',
  'review.networkFee': 'Network fee',
  'review.payoutNote': 'Paid out at the end time, not the moment price touches.',
  'review.disclosureCheck':
    'I understand cover pays after the end time, the market program it uses isn’t audited, and Cushn settles markets using Pyth prices.',
  'review.readRisks': 'Read the risks',
  'review.confirm': 'Confirm in wallet',
  'review.waitingWallet': 'Waiting for your wallet…',

  // §4 S-06 Transaction
  'tx.pending': 'Confirming on Solana…',
  'tx.successBuy': "You're covered. {payout} if {asset} hits {strike} before {time}.",
  'tx.fail': "That didn't go through. No funds moved.",
  'tx.slow': 'This is taking longer than usual. Check the explorer, or check again.',
  'tx.tryAgain': 'Try again',
  'tx.checkAgain': 'Check again',
  'tx.done': 'Done',

  // §5 Errors used by the buy flow
  'error.E-02': 'You need {need} USDC. You have {have}. Nothing was sent.',
  'error.E-02devnet':
    'You need {need} test USDC. You have {have}. Tap “Get 1,000 test USDC”; other devnet USDC doesn’t work here. Nothing was sent.',
  'faucet.getUsdc': 'Get 1,000 test USDC',
  'faucet.getting': 'Asking the faucet…',
  'faucet.sent': '1,000 test USDC is on its way. It arrives in a few seconds.',
  'faucet.cooldown': 'This wallet already got test USDC in the last hour. Try again later.',
  'faucet.failed': "The test faucet didn't answer. Try again in a minute.",
  'faucet.getSol': 'Get devnet SOL for fees (faucet.solana.com, pick Devnet)',
  'faucet.cardTitle': 'Get free test money',
  'faucet.cardBody':
    'Cushn runs on Solana devnet for now, with free test money: test USDC for cover, devnet SOL for network fees.',
  'error.E-04': 'Add about 0.01 SOL to pay network fees. Nothing was sent.',
  'error.E-05': 'The price changed to {new}. Nothing was sent. Confirm the new price?',
  'error.E-06':
    'This market just closed to new cover. Nothing was sent. Pick another strike or length.',
  'error.E-07': "That didn't go through. No funds moved. Try again.",

  'tx.viewCover': 'View cover',
  'tx.successRedeem': '{amount} USDC is in your wallet.',
  'covers.redeem': 'Redeem {amount}',
  'cover.redeemed': 'Redeemed {amount}',
  'cover.shareBlink': 'Share as Blink',
  'blink.kicker': 'Cushn · liquidation cover',
  'blink.connect': 'Connect wallet to buy',
  'blink.acceptLabel': 'I understand cover can expire worthless.',
  'blink.howItWorks': 'How it works',
  'blink.tickFirst': 'Tick the box to confirm you understand the risk.',
  'blink.preparing': 'Preparing…',
  'blink.signing': 'Approve in your wallet…',
  'blink.cancelled': 'You cancelled in your wallet. Nothing was sent.',
  'blink.failed': "Can't prepare the buy right now. Try again in a minute.",
  'blink.loadFailed': "Couldn't load this cover. Check your connection and try again.",
  'blink.closed': 'This market is closed to new cover.',
  'cover.shareBlinkHint': 'Anyone with the link can buy this cover from their wallet.',
  'cover.shareBlinkCopied': 'Link copied.',
  'cover.shareBlinkFailed': "Couldn't copy the link. Long-press to copy it: {url}",
  'proof.feedManual': 'Manual devnet test (not a real price touch)',

  // §4 S-07 / S-08 Covers (DESIGN Part E)
  'covers.title': 'My covers',
  'covers.sectionReady': 'Ready to redeem',
  'covers.sectionTouched': 'Touched',
  'covers.sectionActive': 'Active',
  'covers.sectionPast': 'Past',
  'covers.showPast': 'Show past covers',
  'covers.empty': 'No covers yet.',
  'covers.goToPositions': 'Cover a position',
  'cover.title': '{asset} {dir} {strike}',
  'cover.below': 'below',
  'cover.above': 'above',
  'cover.endsIn': 'Ends in {countdown}',
  'cover.liveNow': 'Now {price} · {amount} ({pct}) to the strike',
  'cover.liveAtStrike': 'Now {price} · at the strike',
  'cover.yourCover': 'Your cover · {payout} if hit',
  'cover.yourCoverLabel': 'Your cover',
  'cover.payoutLine': '{payout} if hit',
  'cover.youPaid': 'You paid',
  'cover.paidLine': '{cost} · fee {fee}',
  'cover.bought': 'Bought',
  'cover.howResolvesTitle': 'How this resolves',
  'cover.howResolves': 'Pays if the Pyth {asset}/USD price is at or {dir} {strike} before the end.',
  'cover.touched': "Price touched {strike}. You'll be paid at the end time, in {countdown}.",
  'cover.resolving': 'Settling this market. Usually takes a few minutes.',
  'cover.expired': 'Ended — price never reached {strike}.',
  'error.coversUnavailable': "Can't load your covers right now.",
  'error.coverNotFound': "We couldn't find that cover in this wallet.",

  // §4 S-10 Stats (DESIGN Part E)
  'stats.title': 'Stats',
  'stats.users': 'Traders',
  'stats.covers': 'Covers',
  'stats.volume': 'Volume',
  'stats.fees': 'Fees',
  'stats.paid': 'Paid out',
  'stats.excludesCushn': "Counts real traders only. Cushn's own wallets are excluded.",
  'stats.empty': 'No covers yet.',
  'stats.stale': 'Last updated {ago}',
  'stats.recentTitle': 'Recent results',
  'stats.liveTitle': 'Open for cover now',
  'stats.liveEnds': 'Ends in {countdown}',
  'stats.liveHeld': '{count} covers · {payout} if hit',
  'stats.liveNone': 'No covers in this market yet',
  'stats.liveGet': 'Get this cover',
  'stats.liveEmpty': 'No markets are open right now. A new one opens when a trader needs it.',
  'stats.reservesTitle': "Cushn's money",
  'stats.seeded': 'Seeded',
  'stats.seededSub': 'into {count} markets',
  'stats.atRisk': 'Could still pay out',
  'stats.atRiskSub': 'if every open cover hits · {count} markets',
  'stats.reclaimed': 'Back to Cushn',
  'stats.reclaimedSub': 'from {count} settled markets',
  'stats.reservesNote':
    'Payouts come from each market’s own pool on Solana (Cushn’s seed plus what traders paid), not from a promise. Every result has a public proof.',
  'stats.limitsTitle': "Cushn's limits",
  'stats.limitsSide': '{asset} {dir}',
  'stats.limitsTotal': 'All open cover',
  'stats.limitsOf': '{open} of {cap}',
  'stats.limitsNote':
    'Open cover is what Cushn would pay if every open cover hit. A crash hits every cover on the same asset and direction at once, so Cushn caps each of those, and the total. When a limit is full, new cover waits until markets end.',
  'stats.hedgeTitle': 'How Cushn would hedge',
  'stats.hedgeIntro':
    'Cushn’s pool is USDC, but what it owes moves with the price: “falls to” cover pays when the price drops. So the hedge is on the asset itself: a short that gains what those covers pay if price reaches their strikes. “Rises to” cover needs a long, and the two cancel out.',
  'stats.hedgeOpen': '{asset}: {down} if every “falls to” hits · {up} if every “rises to” hits',
  'stats.hedgeShort': 'Short {units} {asset} (about {usd})',
  'stats.hedgeLong': 'Long {units} {asset} (about {usd})',
  'stats.hedgeNone': 'No hedge needed: they cancel out',
  'stats.hedgeCost':
    'If {asset} moves 5% the other way, this hedge loses about {cost}. That’s why Cushn would hedge only the net, not every cover in full.',
  'stats.hedgeEmpty': 'No open cover to hedge right now.',
  'stats.hedgeLoading': 'Loading prices…',
  'stats.hedgeDevnet':
    'Plan only. On devnet no orders are placed: hedging for real needs mainnet perps and real money.',
  'stats.resultYes': 'Touched · paid',
  'stats.resultNo': 'Not touched',
  'error.statsUnavailable': "Can't load stats right now.",

  // §4 S-09 Proof (DESIGN Part E)
  'proof.title': 'Market proof',
  'proof.rule':
    'Touched if Pyth {asset}/USD is at or {dir} {strike} at any moment before {time}, using prices with confidence ≤ 0.5% and age ≤ {age} s.',
  'proof.live': 'No result yet. This page fills in when the market ends.',
  'proof.awaitingResolution': 'Price touched the strike. The market settles at {time}.',
  'proof.noTouch': 'Price never reached the strike before the end. Result: not touched.',
  'proof.share': 'Copy link',
  'proof.question': 'Market',
  'proof.result': 'Result',
  'proof.resultYes': 'Touched: price reached the strike',
  'proof.touchPrice': 'Touch price',
  'proof.touchTime': 'Touch time',
  'proof.feed': 'Price feed',
  'proof.feedOnchain': 'Pyth {asset}/USD price account on Solana',
  'proof.resolveTx': 'Resolve transaction',
  'proof.marketAddress': 'Market address',
  'proof.createTx': 'Created',
  'tx.viewProof': 'View proof',
  'error.proofNotFound': "There's no Cushn market at this address.",

  // Where the money comes from (S-01 summary, S-13 full; DESIGN Part E §4)
  'money.title': 'Where the money comes from',
  'money.p1':
    "You still get liquidated on your exchange. Cushn doesn't touch your position; your cover is a separate market on Solana.",
  'money.p2':
    'What you pay goes into that market’s pool, next to the $500 Cushn puts in when it opens the market. The pool sits on-chain, not with Cushn.',
  'money.p3':
    "If price touches your strike before the end time, the pool pays you the amount you chose. If it doesn't, you get nothing back and Cushn keeps what you paid.",
  'money.fullExample': 'See it with numbers',
  'money.exampleTitle': 'Example: $100 back for $8',
  'money.exampleIntro':
    'A trader with $100 margin wants $100 back if price hits. The price is $8.00, plus the 2% fee ($0.16; half goes to Cushn for opening the market). Cushn seeded the market with $500.',
  'money.colTouched': 'Price touches',
  'money.colNot': "Price doesn't touch",
  'money.rowSeed': 'Cushn puts in',
  'money.rowPaid': 'Trader pays in',
  'money.rowPayout': 'Pool pays the trader',
  'money.rowBack': 'Back to Cushn',
  'money.rowTrader': 'For the trader',
  'money.rowCushn': 'For Cushn',
  'money.seedTouched': '$500.00',
  'money.seedNot': '$500.00',
  'money.paidTouched': '$8.00',
  'money.paidNot': '$8.00',
  'money.payoutTouched': '$100.00',
  'money.payoutNot': '$0.00',
  'money.backTouched': '$408.00',
  'money.backNot': '$508.00',
  'money.traderTouched': 'Liquidated, but gets $100 back: out $8.16, not $100',
  'money.traderNot': 'Keeps the position; the cover cost $8.16',
  'money.cushnTouched': 'Down $92.00',
  'money.cushnNot': 'Up $8.00, plus $0.08 of the fee',
  'money.otherSideTitle': 'So who pays a win?',
  'money.otherSide':
    'Cushn does, through the pool it funds: it takes the other side of every cover. The price follows the chance of a touch. Paying $8 for $100 means about an 8% chance: in 100 markets like this, Cushn keeps $8 in about 92 (92 × $8 = $736) and pays $92 in about 8 (8 × $92 = $736). So it roughly breaks even and earns its share of the fee. If touches happen more often than the price says, Cushn loses money. That is its real risk, and why amounts are capped.',
  'money.basis':
    'Cover pays on the Pyth price touching your strike, not on your exchange’s own liquidation. The quote shows the gap between the two.',
  'money.limitsTitle': 'What stops one crash from draining Cushn?',
  'money.limits':
    'Limits on open cover. Cushn adds up what it would pay if every open cover hit, for each asset and direction (all “SOL falls to” cover together, because a crash hits them all at once) and in total. When a limit is full, the app sells a smaller amount or none until markets end. The live numbers are on Stats.',
  'money.hedgeTitle': 'Can Cushn hedge a crash?',
  'money.hedge':
    'Yes, on the asset, not the stablecoin. “SOL falls to” cover pays when SOL drops, so a SOL short gains at the same time. If $100 is owed when SOL falls from $72 to $66 (8.33%), a $1,200 short gains $100 at that point. A full hedge costs money when price goes the other way, so Cushn would hedge only what’s left after “falls to” and “rises to” cover cancel out. Stats shows the plan from live numbers. On devnet it’s a plan only, no orders.',
  'money.seeStats': "See Cushn's money on Stats: seeded, could still pay out, back to Cushn",

  // S-15 Back a market (Feature 27, outside depositors)
  'back.title': 'Back a market',
  'back.intro':
    'Earn what traders pay by taking the other side of their cover. You add test USDC to one market’s pool, next to Cushn’s $500.',
  'back.howTitle': 'How backing works',
  'back.how1':
    'Your money goes into that market’s pool on Solana, recorded under your own wallet. Cushn never holds it.',
  'back.how2':
    'If price doesn’t touch the strike, the pool keeps what traders paid. You get your money back plus your share of it.',
  'back.how3':
    'If price touches, the pool pays the traders first. You get back less than you put in, and in a big move you can lose most of it.',
  'back.how4': 'Your money stays in until the market ends. Then you collect your share here.',
  'back.risk':
    'The market program isn’t audited, and this is test money on devnet. Only back what you’re fine losing.',
  'back.openTitle': 'Markets you can back',
  'back.openEmpty': 'No markets are open right now. A new one opens when a trader needs cover.',
  'back.marketTitle': '{asset} {move} {strike}',
  'back.sold': '{payout} of cover sold · ends in {countdown}',
  'back.amountLabel': 'How much to add',
  'back.cta': 'Back with {amount}',
  'back.connect': 'Connect your wallet to back a market',
  'back.mineTitle': 'Markets you backed',
  'back.mineEmpty': 'You haven’t backed a market yet.',
  'back.mineError': 'Can’t load your backed markets right now.',
  'back.youAdded': 'You added {amount}',
  'back.stateOpen': 'Running · ends {time}',
  'back.stateSettling': 'Ended · settling, usually a few minutes',
  'back.stateDone': 'Collected, or nothing left to collect',
  'back.claim': 'Collect {amount}',
  'back.success': 'You added {amount} to this market.',
  'back.claimed': '{amount} is on its way to your wallet.',
  'back.noUsdc': 'Not enough test USDC. Tap “Get 1,000 test USDC” on Positions. Nothing was sent.',
  'back.closed': 'This market just closed. Pick another. Nothing was sent.',
  'settings.back': 'Back a market and earn',
  'landing.backTitle': 'Want to earn instead?',
  'landing.backText':
    'Back a market: add test USDC to a pool and earn what traders pay when price doesn’t touch. You take the loss when it does.',
  'landing.backLink': 'Back a market',
  'money.depositors':
    'Anyone can add to these pools too: see Back a market. Depositors earn what traders pay when price doesn’t touch and take the loss when it does, and the pool money stays on Solana under their own wallet.',

  // S-13 How it works (DESIGN Part E §4 S-13 and §8 FAQ)
  'howItWorks.title': 'How Cushn works',
  'howItWorks.risksTitle': 'The risks, plainly',
  'howItWorks.backToApp': 'Back to Cushn',
  'faq.q1': 'Is this insurance?',
  'faq.a1':
    'No. You pay a fixed amount for a set time. If price touches your strike before the end time, you get the amount you chose; if not, you get nothing back. Cushn takes the other side.',
  'faq.q2': 'When do I get paid?',
  'faq.a2': 'At the end time, even if price touched earlier. You redeem in My covers.',
  'faq.q3': "What if I'm liquidated without the strike being touched?",
  'faq.a3':
    "Cover doesn't pay. That's why the builder shows the gap between your strike and liquidation price.",
  'faq.q4': 'Who decides the result?',
  'faq.a4':
    'Cushn settles each market from Pyth prices using a fixed rule. Every result has a public proof page.',
  'faq.q5': 'What are the risks?',
  'faq.a5':
    "The market program Cushn uses isn't audited, payouts wait until the end time, and Cushn settles markets. Amounts are capped while we're new.",
  'faq.q6': 'What does it cost?',
  'faq.a6': 'The price shown when you choose cover, plus a 2% fee and a tiny Solana network fee.',

  // Footer
  'footer.github': 'GitHub',
  'footer.builtOn': 'Built on Solana with pm-AMM markets and Pyth prices.',
  'footer.home': 'Cushn home',
} as const;

export type CopyKey = keyof typeof copy;

/** Look up a copy key and fill `{name}` placeholders. Throws on a missing variable. */
export function t(key: CopyKey, vars: Record<string, string> = {}): string {
  return copy[key].replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = vars[name];
    if (value === undefined) throw new Error(`Missing copy variable "${name}" for key "${key}"`);
    return value;
  });
}
