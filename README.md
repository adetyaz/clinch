# Clinch

**Grow it. Clinch it.**

Long Tail hackathon entry: CoinGecko API x Superteam, Seeker Mobile Apps track.

**Deadline:** Dec 15, 23:59 UTC (00:59 Lagos on Dec 16)
**Claim free CoinGecko Analyst key by:** Dec 12, 23:59 UTC

---

## 1. The idea in one line

Save for something real (a trip, rent, a laptop) by keeping part of your money safe and letting the rest grow in the market, with a coach on your phone that keeps you on track and locks in your goal when you hit it.

## 2. The problem

- Money sitting in a bank or stablecoin doesn't grow.
- Investing can grow it, but one bad week right before you need the money can wreck your plans, and nobody warns you.
- Savings apps don't invest. Investing apps don't care about your deadline.

## 3. How it works

1. **Set a goal.** Name, amount, date. Example: "Zanzibar, $5,000, by August 1."
2. **Two jars per goal.**
   - **Safe:** USDC. Doesn't move.
   - **Grow:** a few tokens you pick (for example SOL, gold, a stock token like Apple). This is the part trying to beat a savings account.
3. **The coach checks every day.**
   - Green: on track. Amber: a bit behind. Red: off track.
   - It also watches for danger: a Grow pick crashing or its liquidity draining.
4. **When you fall behind, your phone buzzes with a plan.** Example: "You're $180 behind. SOL dropped 15% this week. Top up $180, push your date 3 weeks, or move $300 from SOL into Safe." Each option shows the numbers.
5. **As the date gets closer, more moves into Safe**, so a crash the week before can't hurt you.
6. **Clinch the goal (lock it).** The moment your total reaches the goal, the app moves exactly the goal amount into Safe. Your goal is protected, and anything above it stays in Grow.
   - Example: goal $5,000, you have $1,000 Safe + $4,300 Grow = $5,300. Lock moves $4,000 of Grow into Safe. Now $5,000 is safe and $300 keeps growing.
7. **You approve every move with one tap**, signed in your own wallet. The coach suggests. It never moves money on its own (unless you switch on auto-lock when you create the goal, see decisions below).

## 4. Why it's a consumer app with an agent inside

- The **app** is what you see: goals, progress, buttons.
- The **coach** is the agent: it watches prices, projects where you'll land by the date, spots risky drops, and explains its suggestions in plain words with your numbers.
- Decisions come from rules and math (reliable). An LLM only writes the explanation (friendly).

## 5. Why it only makes sense on a phone

- Push notifications when you fall behind or a pick crashes.
- One-tap approval through the wallet (Mobile Wallet Adapter / Seeker Connect).
- It's a habit app you check like your bank app.



## 7. What was checked before choosing this (Dec 9 to 10)

About 20 ideas were checked against existing products and Long Tail entries. Almost all were taken (rug alarms, token safety checks, pay with any token, token pets, token card battlers, weekend stock forecasts, DePIN trackers, carbon offsets, crypto education).

Goal savings apps exist (Goalz, Fundory, AutoVault, Dily, Cashflow), but they keep money in stablecoins or yield. None found that:
- invest part of the goal,
- tell you when you've fallen behind and how to catch up,
- move you to safety as the date nears,
- lock in the goal when you hit it.

## 8. Track rules (Seeker Mobile Apps)

- Start from an official template: `npx solana-mobile@latest create` (Expo template).
- Native Android only. PWAs and wrapped web apps are rejected.
- Wallet flow must work when judges install the APK (connect and sign through MWA or Seeker Connect).
- CoinGecko data must be core to the product and attributed wherever it's shown ("Data by CoinGecko").
- No API key in the APK or the repo. Call CoinGecko through our own backend.
- Works on devnet or mainnet.
- No Seeker phone needed: an Android emulator with the Fake Wallet works.
- Bonus: Seeker-specific features (SKR, Seeker Genesis Token) and being ready for the dApp Store.
- Judges ask: does it only make sense on a phone, and does the wallet flow work from the APK?

Submissions in each track (Dec 10): Seeker 83, Consumer 231, Trading 268, Analytics 309, AI Agents 354.

Prizes (Seeker): 1st $3,000 USDC + 3 Seekers, 2nd $2,000 + 2 Seekers, 3rd $1,250 + 1 Seeker. 4th and 5th: 1 Seeker + API plan, no cash.

## 9. What to submit

- Public GitHub repo
- Installable APK linked from the README (a GitHub release works)
- Demo video, up to 3 minutes, showing the wallet flow (unlisted YouTube is fine)
- README with: setup steps, `.env.example` with no real keys, "How CoinGecko API is used", "How Solana Mobile is used", 2 to 4 screenshots or GIFs
- An X post is encouraged, not required

## 10. Backend plan (proposal, to discuss)

### Pieces

| Piece | What it does |
|---|---|
| **Mobile app** (Expo, from the Solana Mobile template) | Screens, wallet connect and signing (MWA), push notification handling |
| **Backend API** (Node + TypeScript, small) | Holds the CoinGecko key, stores goals, runs the coach, sends push notifications, prepares swaps |
| **Database** | Goals, deposits, what each goal holds, coach suggestions, push tokens |
| **Coach worker** | Runs on a timer, checks every goal, decides if a nudge is needed |
| **Solana program** (Anchor, small, optional) | Holds the Safe jar USDC for each goal with a date rule |

### Backend jobs

1. **CoinGecko proxy.** The app never sees the key. Backend calls CoinGecko and caches results for a minute or two so we stay inside rate limits.
   - Prices: simple price, onchain token price
   - Real-world assets (gold, stock tokens): RWA endpoints
   - Danger signals: a token's top pools (liquidity), recent trades (sell pressure)
2. **Goals.** Create, read, update. Each goal stores: name, amount, date, Grow picks, deposits, current holdings, status.
3. **Coach (every 15 minutes).**
   - Value each goal: Safe + Grow at live prices.
   - Work out where it should be today on the path to the date.
   - Green, amber or red.
   - Check danger: big price drop, liquidity drain on a Grow pick.
   - Check the safety schedule: is it time to move more into Safe?
   - Check lock: has the goal been hit?
   - If something needs action, build 2 or 3 options with numbers, then ask the LLM to write one short friendly message.
4. **Push notifications.** Expo push service. The app registers its push token with the backend.
5. **Moves between jars.** Backend gets the live CoinGecko price, signs it, and builds the `rebalance` transaction. The app shows it, the user signs in the wallet, the backend confirms it on-chain.

### Where the money sits (decided: devnet, Dec 11)

Jupiter and real stock tokens don't exist on devnet, so the app runs its own small market on devnet:

- **Test USDC:** our own devnet mint. The app has a "Get test USDC" button so judges can try it with the Fake Wallet.
- **Mirror tokens:** devnet tokens that copy real assets (SOL, gold, Apple, Nvidia), priced at **live CoinGecko prices**.
- **Goal vault program (Anchor):** one vault per goal holding both jars.
  - `create_goal`: name, amount, date
  - `deposit`: test USDC into Safe
  - `rebalance`: move value between Safe and Grow. Buying a mirror token takes USDC and mints the token at the live price. Selling burns it and pays USDC back.
  - `lock_goal`: move exactly the goal amount into Safe
  - `withdraw`: after the date, or early with an extra confirm
- **Prices:** the backend signs each price it gets from CoinGecko. The program only accepts prices signed by the backend's key and not older than a minute or two.
- **Honest note for judges:** on devnet the backend is trusted for prices. On mainnet, swaps would go through Jupiter and prices through an oracle like Pyth. Say this in the README and the video.

### Stack (proposal)

- API: Node + Hono or Express, TypeScript
- DB: Postgres (Supabase or Neon free tier) or SQLite to start
- Scheduler: a cron inside the API process, or the host's cron
- LLM for wording: Groq (free tier)
- Push: Expo push notifications
- Swaps: our own devnet program at CoinGecko prices (Jupiter on mainnet later)
- Hosting: Railway, Fly.io or Render (needs a long-running process for the cron)
- Program: Anchor, devnet

## 11. Decisions

Decided:
- **Network:** devnet, with our own test USDC and mirror tokens priced by CoinGecko (Dec 11).
- **Where the money sits:** in the goal vault program (both jars).
- **Auto-lock:** ON by default, can be switched off per goal (Dec 11).
  - How it works safely: when the coach sees the goal is hit, the backend calls `lock_goal`. The program only lets that call move value *inside the goal's own vault* (Grow to Safe). It can never send money out. Withdrawals always need the user's signature.
- **Grow tokens:** no fixed list (Dec 11). Any token CoinGecko prices can be a Grow pick.
  - The user browses by CoinGecko category: Memecoins, Real-world assets (gold, stocks), DeFi, AI, Layer 1s and more, or searches by name.
  - The program creates a mirror token for a CoinGecko ID the first time someone picks it.
  - Every pick gets a risk label from CoinGecko data (price swings, real liquidity, holder spread). Memecoins and thin tokens are marked high risk and the coach warns before they go in.
  - Devnet mirror market has unlimited liquidity, so the coach uses the **real** token's liquidity from CoinGecko on-chain data to warn when a real sale that size would be hard.

- **Name:** Clinch. Tagline "Grow it. Clinch it." (Dec 11). Locking the goal is called "clinching" it.
  - Checked: no app or token called Clinch. Nearest is Clinc, an old savings app (2016), different spelling.
  - Rejected: Lockin (an app "Lock your money to your goals", a crypto profit-lock advice tool, and a Solana memecoin), Nugget (Nuggets MFB, a Nigerian bank), Hoard (crypto app and Solana token), Ingot, Aurade, Tradeau, Gildex, Goalpost.

## 12. Must have vs. cut if short

**Must have**
- Create a goal
- Two jars with live CoinGecko prices
- Green, amber, red status with the gap in dollars
- Coach check with plain-language options
- One-tap approve and sign
- Push notification when behind or a pick crashes
- Lock the goal

**Cut if short on time**
- Automatic move to Safe as the date nears (show as a suggestion instead)
- Monthly auto top-ups
- More than one goal
- SKR or Genesis Token extras

## 13. Housekeeping

- Never commit `.env` files or keys.
