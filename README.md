# SolPulse Atlas

> **Solana long-tail liquidity rotation, on-chain SPL holder concentration, FDV overhang analytics, and 1-click shareable SVG media research cards — powered by CoinGecko API + Solana RPC.**

Built for the **Superteam Long Tail Hackathon — Track: Analytics, Data & Media** with **zero external npm dependencies** (pure Node.js 22, Vanilla ES2022, interactive SVG visualizations, Docker, and `node:test`).

[![Powered by CoinGecko API](https://img.shields.io/badge/Powered%20by-CoinGecko%20API-10b981?style=flat-square)](https://www.coingecko.com/en/api)
[![Node.js 22](https://img.shields.io/badge/Node.js-22%2B-22d3ee?style=flat-square)](https://nodejs.org)
[![Zero Dependencies](https://img.shields.io/badge/npm%20dependencies-0-a78bfa?style=flat-square)](#architecture)

---

## Product Screenshots

### 1. Atlas & Sector Rotation Workbench
Interactive SVG **Liquidity Depth vs. Holder Concentration Quadrant Scatter**, 5-sector **Solana Rotation Heatmap** (`DeFi`, `DePIN`, `LST`, `Memecoins`, `Infra`), live **CoinGecko Onchain / GeckoTerminal Solana DEX Pools**, and a sortable research matrix.

![SolPulse Atlas — Quadrant Scatter, Sector Rotation Heatmap & Live Solana DEX Pools](docs/screenshot-atlas.png)

### 2. Live Solana Mainnet SPL Mint Concentration Inspector
Inspect **any** Solana Mainnet-Beta SPL token mint live via Solana JSON-RPC: Top-5 & Top-10 holder concentration %, Herfindahl-Hirschman Index (HHI), Mint & Freeze Authority audit, Token vs. Token-2022 detection, and recalculated 4-pillar Composite Health score.

![SolPulse Atlas — Live Solana SPL Mint Concentration & Authority Inspector](docs/screenshot-mint.png)

### 3. 1-Click Shareable SVG Research Card Studio
Generate crisp, Twitter/X & editorial-ready `1200×675` standalone XML SVG research briefs (`GET /api/card/:symbol.svg`), export rasterized PNGs in-browser, copy auto-generated data journalism post copy, or download full **CSV** / **JSON** datasets.

![SolPulse Atlas — 1200x675 Shareable SVG Media Research Card Studio](docs/screenshot-card.png)

> A full 42-second walkthrough video (`1280×720`, H.264) is included in this repository at [`demo.mp4`](demo.mp4).

---

## How CoinGecko API is Used

SolPulse Atlas uses the [CoinGecko API](https://www.coingecko.com/en/api) as its primary market valuation, trending momentum, and on-chain DEX liquidity backbone (`lib/coingecko.mjs`):

1. **Multi-Tier CoinGecko Authentication (`Pro / Analyst`, `Demo`, and `Public`)**:
   - **Pro / Analyst API**: Routes to `https://pro-api.coingecko.com/api/v3` using header `x-cg-pro-api-key` and accesses CoinGecko Pro Onchain endpoints (`/api/v3/onchain/networks/solana/trending_pools` & `new_pools`).
   - **Demo API**: Routes to `https://api.coingecko.com/api/v3` using header `x-cg-demo-api-key`.
   - **Public API**: Works out-of-the-box with zero API key setup, paired with a deterministic Solana long-tail fallback snapshot if upstream public endpoints rate-limit.
2. **Endpoints Consumed**:
   - `GET /api/v3/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=40&page=1&sparkline=true&price_change_percentage=24h,7d` — Live spot prices, market caps, fully diluted valuations (FDV), 24h trading volumes, circulating/total supplies, 24h/7d percentage deltas, and 7-day sparkline curves.
   - `GET /api/v3/search/trending` — Flags Solana long-tail assets breaking into CoinGecko's global trending radar.
   - `GET /networks/solana/trending_pools` & `GET /networks/solana/new_pools` (CoinGecko Onchain / GeckoTerminal) — Live Solana DEX pool reserves, 24h pool volumes, DEX venues (Raydium, Orca, Meteora, PumpSwap), and 24h price moves.
   - `GET /api/v3/ping` — Powers the in-app **CoinGecko API Key Verification Drawer** (`POST /api/test-coingecko-key`).
3. **Production Reliability & Security**:
   - **60-second TTL cache** (`CACHE_TTL_MS=60000`) and **inflight request coalescing** prevent duplicate upstream calls under concurrent load.
   - **RAM-Only API Key Drawer**: Keys tested in the UI live strictly in Node.js server process RAM — never persisted to disk, `.env`, cookies, or `localStorage`, and never returned raw from `/api/coingecko-status`.
4. **Explicit Attribution**:
   - Displays **`Powered by CoinGecko API`** with a direct link to `https://www.coingecko.com/en/api` in the workbench header, footer, every generated `1200×675` SVG media card, and CSV/JSON exports.

---

## How Solana is Used

SolPulse Atlas connects directly to **Solana Mainnet-Beta** via a zero-dependency JSON-RPC 2.0 client (`lib/solana.mjs`) to verify on-chain token risk that price feeds alone cannot show:

1. **Real Solana JSON-RPC Methods (`SOLANA_RPC_URL`, default `https://api.mainnet-beta.solana.com`)**:
   - `getSlot` (`commitment: "confirmed"`) — Displays live Solana network liveness and stamps confirmed slot provenance onto every inspection and exported SVG media card.
   - `getTokenSupply` — Fetches authoritative on-chain SPL total supply and token decimals for any mainnet SPL mint address.
   - `getTokenLargestAccounts` — Retrieves the top 20 largest SPL token accounts on-chain to compute exact **Top-5 Holder Concentration %**, **Top-10 Holder Concentration %**, **Top-20 %**, and the **Herfindahl-Hirschman Index (HHI)** (`0–10,000` scale).
   - `getAccountInfo` (`encoding: "jsonParsed"`) — Audits the SPL Mint account directly on-chain to detect active vs. renounced **Mint Authority**, **Freeze Authority**, and **SPL Token vs. SPL Token-2022** program ownership.
2. **Authentic Mainnet SPL Coverage + Custom Mint Inspection**:
   - Pre-mapped with 20 authentic Solana Mainnet-Beta SPL mints across 5 sub-sectors (`JUP`, `RAY`, `JTO`, `ORCA`, `DRIFT`, `KMNO`, `HNT`, `RENDER`, `IO`, `NOS`, `JitoSOL`, `mSOL`, `bSOL`, `BONK`, `WIF`, `POPCAT`, `MEW`, `PYTH`, `W`, `TNSR`).
   - Analysts can also paste **any arbitrary base58 Solana SPL mint address** into the **SPL Mint Inspector** (`GET /api/mint/:address`) for instant live on-chain concentration and authority auditing.

---

## Quantitative Methodology (`solpulse-v1.0`)

Every asset in `lib/analytics.mjs` is evaluated across four transparent quantitative dimensions:

| Dimension | Core Formula / Signal | Weight |
| :--- | :--- | :---: |
| **Liquidity Depth & Exit Cushion** | `Liquidity-to-FDV % = (Pool Liquidity / FDV) × 100` blended with log-scaled absolute USD DEX pool depth | **30%** |
| **On-Chain Holder Decentralization** | Penalizes Top-10 & Top-5 SPL concentration (`getTokenLargestAccounts`) plus active Mint/Freeze authority (`getAccountInfo`) | **25%** |
| **FDV Overhang & Unlock Pressure** | `FDV / MCap` multiple and `Unlock Dilution % = ((FDV - MCap) / FDV) × 100` (`LOW` → `SEVERE`) | **25%** |
| **Momentum & Churn Velocity** | `Churn Velocity = 24h Volume / Market Cap`, z-scored (`σ`) within each Solana sub-sector (`SURGE`, `ELEVATED`, `NORMAL`, `DORMANT`) + 7d stability | **20%** |

- **Composite Long-Tail Health Grade (`A+` through `F`)**: Weighted 0–100 score mapped deterministically (`90+` → `A+`, `84+` → `A`, …, `<36` → `F`).
- **Quadrant Classification**: Maps every token into *Institutional Depth*, *Deep / Concentrated*, *Thin Float / Watch*, or *High-Risk Long Tail*.
- **Sector Rotation Heatmap**: Aggregates all 5 Solana sub-sectors (`DeFi`, `DePIN`, `LST`, `Memecoins`, `Infra`) by 7d return, 24h acceleration, and global churn z-score into `INFLOW LEADER`, `ROTATING IN`, `NEUTRAL`, or `COOLING`.

---

## Setup & Quickstart

### Prerequisites
- **Node.js 22+** (zero `npm install` packages required!)

### Local Run
```bash
git clone https://github.com/joyy28879-netizen/solpulse-analytics.git
cd solpulse-analytics

# Optional: copy .env.example to .env if you want to set a CoinGecko key or custom Solana RPC
cp .env.example .env

# Start SolPulse Atlas (default: http://127.0.0.1:3193)
npm start
```

### Environment Variables (`.env.example`)
```env
PORT=3193
HOST=127.0.0.1
COINGECKO_API_KEY=
COINGECKO_API_TIER=demo
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
CACHE_TTL_MS=60000
```
> **Security Note:** `.env` is gitignored and no API keys are committed. You can also enter a CoinGecko Demo or Pro key dynamically via the **API Key** drawer in the UI (stored strictly in server process RAM).

### Docker
```bash
docker build -t solpulse-atlas .
docker run -p 3193:3193 --env-file .env.example solpulse-atlas
```

### Automated Verification
```bash
npm test
# Runs 10 unit + HTTP integration tests via node --test (100% pass, ~140ms)
```

---

## REST & Media API Reference

| Endpoint | Description |
| :--- | :--- |
| `GET /api/health` | Service status, uptime, CoinGecko tier/cache stats, and live Solana slot |
| `GET /api/atlas` | Full enriched Solana long-tail dataset, sector rotation heatmap, and live DEX pools |
| `GET /api/mint/:addressOrSymbol` | Live Solana JSON-RPC SPL concentration, HHI, Mint/Freeze authority + CoinGecko merge |
| `GET /api/card/:symbol.svg` | Generates a `1200×675` valid XML SVG research media card (`?download=1` for attachment) |
| `GET /api/export.csv` | RFC-4180 CSV dataset download with CoinGecko attribution |
| `GET /api/export.json` | Structured JSON dataset download with methodology & attribution metadata |
| `GET /api/coingecko-status` | Returns active CoinGecko tier & masked key state (never leaks raw key) |
| `POST /api/test-coingecko-key` | Tests & activates a Demo/Pro CoinGecko key in RAM (`{ apiKey, tier }`) or clears (`{ clear: true }`) |

---

## Architecture

```text
solpulse-analytics/
├── server.mjs           # Zero-dependency Node 22 HTTP server & API router
├── lib/
│   ├── coingecko.mjs    # CoinGecko Pro/Demo/Public + Onchain Solana pools, 60s TTL cache, RAM key manager
│   ├── solana.mjs       # Solana JSON-RPC client (getSlot, getTokenSupply, getTokenLargestAccounts, getAccountInfo)
│   ├── analytics.mjs    # Quantitative FDV overhang, churn z-scores, A+–F health grading, sector heatmap, CSV/JSON
│   ├── card-svg.mjs     # 1200x675 valid XML SVG media research card generator
│   └── snapshot.mjs     # 20 authentic Solana SPL mint mappings + deterministic fallback snapshot
├── public/
│   ├── index.html       # 3-tab dark data journalism workbench + RAM-only API key drawer
│   ├── styles.css       # High-density editorial analytics styling
│   └── app.js           # Interactive SVG Quadrant Scatter, Holder Bar Chart, PNG rasterizer, table sorting
├── tests/
│   └── solpulse.test.mjs# 10 automated node:test unit & HTTP integration tests
├── docs/                # Real headless Chrome PNG screenshots
├── demo.mp4             # 42.6s 1280x720 H.264 walkthrough video
├── Dockerfile           # Production non-root Node 22 Alpine container
└── .env.example         # Documented environment template (zero secrets)
```

---

## Attribution & License

- Market data, trending signals, and on-chain DEX pool telemetry are **[Powered by CoinGecko API](https://www.coingecko.com/en/api)**.
- On-chain SPL token supply, largest account concentration, and mint authority audits are queried directly from **Solana Mainnet-Beta JSON-RPC**.
- Licensed under the **MIT License**.
