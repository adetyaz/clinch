# Clinch

**Grow it. Clinch it.**

Clinch is an Android app for saving toward a real goal, such as a trip, rent or a laptop. Part of your money stays safe and part grows in the market. A coach on your phone tells you when you fall behind. The moment you hit your goal, Clinch locks it in ("clinches" it), so a crash the next week can't take it away.

Built for Long Tail (CoinGecko API x Superteam), Seeker Mobile Apps track. Runs on Solana devnet with test money.

- **APK:** [Download clinch.apk](https://github.com/adetyaz/clinch/releases/latest/download/clinch.apk) (Android, arm64)
- **Demo video:** _link_

| Goals | Goal detail | Coach | Clinched |
|---|---|---|---|
| _screenshot_ | _screenshot_ | _screenshot_ | _screenshot_ |

---

## How it works

1. **Set a goal:** a name, an amount and a date. For example, "Zanzibar, $5,000, by August 1."
2. **Each goal has two jars.**
   - **Safe** holds USDC and doesn't move.
   - **Grow** holds up to 5 tokens you pick from anything CoinGecko prices: SOL, tokenized gold, stock tokens, memecoins. Every pick shows a risk label.
3. **The coach checks every 15 minutes.** It values each goal at live CoinGecko prices and compares it with where you should be by now.
   - **Green:** on track.
   - **Amber:** a little behind.
   - **Red:** well behind.
   - **Danger:** a pick crashes, its real liquidity drains, or sellers pile in.
4. **When you fall behind, your phone buzzes with options that show the numbers.** For example: "You're $180 behind. Top up $180, push your date 3 weeks, or move $300 from SOL to Safe."
5. **As the date gets close, the coach moves you toward Safe.** The share in Grow is capped by time left: 70% with more than a year to go, 0% in the last month.
6. **Clinch.** When Safe plus Grow reaches the target, Clinch sells Grow (riskiest pick first) until Safe holds exactly the target. Anything above the target keeps growing.
   - Example: goal $5,000, with $1,000 in Safe and $4,300 in Grow. Clinching moves $4,000 into Safe, so $5,000 is safe and $300 is still growing.
7. **You sign every move in your wallet.** The one exception is auto-clinch. It's on by default and can be switched off per goal, and it can only move value inside the goal's own vault. Withdrawals always need your signature.

---

## How CoinGecko API is used

CoinGecko data drives every decision in Clinch. The app never calls CoinGecko itself. It calls the Clinch backend, which holds the API key and caches responses to stay inside rate limits.

| What Clinch does | CoinGecko endpoint |
|---|---|
| Live prices for every buy, sell, clinch and goal valuation. The backend co-signs each price into the Solana transaction. | `/simple/price` (with 24h change and `last_updated_at`) |
| Browse tokens by category with price changes over 24h, 7d and 30d | `/coins/markets?category=…` |
| Categories: Popular, Memecoins, Gold, Stocks, Real-world assets, DeFi, AI, Layer 1, Solana ecosystem. Resolved by name at runtime. | `/coins/categories/list` |
| Search any token by name | `/search` |
| Token detail, categories and Solana contract address | `/coins/{id}` |
| Price charts on token pages | `/coins/{id}/market_chart` |
| **Tokenized stocks, ETFs and commodities:** browse and search assets, and compare every token of one asset with the average price | `/rwas/list`, `/rwas/markets`, `/rwas/{id}`, `/rwas/{id}/market_chart` |
| DEX price of a token on Solana | `/onchain/simple/networks/solana/token_price/{address}` |
| **Real liquidity** of the token, used for risk labels and "liquidity drain" danger alerts | `/onchain/networks/solana/tokens/{address}/pools` |
| **Sell pressure:** buys vs sells in the last hour on the top pool | `/onchain/networks/solana/pools/{pool}/trades` |
| Holder concentration (top 10 holders' share), on plans that include it | `/onchain/networks/solana/tokens/{address}/top_holders` |

**Risk labels** (low, medium, high) combine price swings over 24h, 7d and 30d with market cap, real on-chain liquidity, holder spread and category. Memecoins and thin tokens are marked high risk, and the app warns before you add one: "This token's real liquidity is $40k. Big swings are likely."

**Tokenized assets.** One stock can have several tokens from different issuers at different prices. Pick "Apple" and Clinch shows each token, its issuer, whether it's on Solana, and how far its price is from CoinGecko's average across that asset's tokens. That average is the reference price, not the stock exchange price.

**Danger alerts** fire on a 24h drop of 20% or more, liquidity falling by more than 30%, or sells above 3x buys (and at least $5k) in the last hour.

**If CoinGecko is slow or rate-limited,** the backend serves the last cached price and the app shows "Prices from 5 min ago". Danger alerts are skipped until prices are fresh, and no transaction is built on a stale price.

Every screen that shows CoinGecko data says "Data provided by CoinGecko" and links to coingecko.com.

---

## How Solana Mobile is used

- **Built on the official template.** The first commit in this repo is the untouched `expo-kit-anchor` template from `npx solana-mobile@latest create`. Everything after it is Clinch.
- **Mobile Wallet Adapter** (`@wallet-ui/react-native-kit`):
  - `connect` to connect the wallet.
  - `signMessage` for Sign-In With Solana. You sign a short message once and the backend verifies the Ed25519 signature. Nothing is spent.
  - `signTransactions` for every money move: get test USDC, create a goal, deposit, buy a pick, move to Safe, clinch, withdraw, change settings.
- **Native Android only.** Expo dev client and release APK, with Android push notifications (Firebase Cloud Messaging, sent straight from the Clinch API) for coach alerts, plus haptics on confirm.
- **No SOL needed.** The backend pays fees and rent on devnet, so a fresh wallet can run the whole flow.
- **Any MWA wallet works:** Seed Vault on Seeker, or Phantom and Solflare on any Android phone.

### Signing flow

1. The app asks the backend to build a move (`/tx/build`).
2. The backend fetches a fresh CoinGecko price, builds the transaction, and signs it as the fee payer and price authority.
3. The wallet signs it through MWA.
4. The app sends it back (`/tx/send`). The backend checks the message wasn't changed, sends it to devnet and confirms it.
5. The app shows the new numbers and a link to the transaction on Solana Explorer.

Quotes are valid for about 2 minutes. If the wallet takes longer, the app says "Price changed" and gets a fresh quote.

---

## Architecture

```
Android app (Expo)  ──HTTPS──▶  Clinch API (Node, Hono)  ──▶  CoinGecko API
   │  MWA                            │   coach (cron, every 15 min)
   ▼                                 │   Postgres, Firebase push, Groq (wording only)
 Wallet                              ▼
                              Solana devnet: Clinch program (Anchor)
```

### Solana program (`app/anchor/programs/clinch`)

One vault per goal holds both jars. The program mints its own **test USDC**, plus a **mirror token** for each CoinGecko ID the first time someone picks it, priced at the live CoinGecko price.

| Instruction | What it does |
|---|---|
| `faucet` | 1,000 test USDC per wallet, with a cooldown |
| `register_mirror` | Creates the mirror mint for a CoinGecko ID |
| `create_goal`, `deposit` | Creates the goal vault (Safe) and adds USDC |
| `rebalance` | Buys a pick (burns Safe USDC, mints the mirror) or sells one (burns the mirror, mints USDC into Safe) at a co-signed price |
| `clinch` | Sells picks in order until Safe equals the target, then marks the goal clinched. Needs the owner's signature unless auto-clinch is on. |
| `set_auto_clinch`, `extend_deadline` | Goal settings |
| `withdraw`, `close_goal` | After the date, or early with an extra confirm. Grow must be empty first. |

**Price checks:** every priced instruction must be signed by the backend's price authority key. The program rejects a price of zero, a price older than 2 minutes, and a timestamp in the future. A clinched goal can never drop below its target in Safe.

**Honest note on prices:** on devnet the backend is trusted for prices: it signs live CoinGecko prices, and the program checks the signature and age. On mainnet, swaps would go through Jupiter and prices through an oracle such as Pyth.

### Coach (`api/src/coach`)

Rules make the decisions and an LLM only writes the wording.

- **Status:** compares the goal's value with a straight-line path from its start to the target by the date.
- **Options:** top up, extend the date, move a pick to Safe, or clinch. Each comes with dollar amounts.
- **Wording:** Groq can reword the template message only if every number survives and the text stays under 40 words. Otherwise the template is used.
- **Pushes:** at most one per goal every 6 hours. Danger, clinched and goal-hit alerts go out immediately. If push is off, the same message shows as a banner on the goal screen.

---

## Repo layout

```
app/                    Expo app (from the Solana Mobile template)
  src/app/              screens (expo-router)
  anchor/programs/clinch  Anchor program, unit tests and LiteSVM integration tests
api/                    Backend: Hono, Postgres, coach, CoinGecko client, tx builder
website/                Landing page
.env.example            Points to api/.env.example and app/.env.example
```

## Run it locally

In short:

```bash
# Program (Linux or WSL with the Anchor toolchain)
cd app/anchor && anchor build && cargo test -p clinch && anchor deploy --provider.cluster devnet

# Backend
cd api && cp .env.example .env    # fill in the keys
pnpm install && pnpm db:migrate && pnpm setup:devnet && pnpm dev

# App (Android emulator or phone with an MWA wallet such as Phantom or Solflare, set to devnet)
cd app && cp .env.example .env
pnpm install && pnpm android
```

Tests: `cd api && pnpm test` (coach rules, price maths, auth, program encoding) and `cd app/anchor && cargo test -p clinch` (program maths and the full on-chain flow).

## Security

- The CoinGecko key, the price authority key and every other secret live only in the backend's environment. None of them are in the app, the APK or this repo.
- The price authority key is separate from the admin key.
- `.env` files are git-ignored. Only `.env.example` files with variable names are committed.
- The release APK bundle is searched for key strings before each release.

## Data

Data provided by [CoinGecko](https://www.coingecko.com/en/api).
