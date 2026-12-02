# Superteam Long Tail Hackathon — Submission Packet

**Track:** `long-tail-analytics-data-and-media-with-coingecko-data` (Analytics, Data & Media)  
**Project Name:** SolPulse Atlas  

---

## 1. Project Name
`SolPulse Atlas`

## 2. One-Line Tagline (Short Description)
`Solana long-tail liquidity rotation, live on-chain SPL holder concentration, FDV overhang analytics, and 1-click shareable SVG media research cards powered by CoinGecko API + Solana RPC.`

## 3. GitHub Repository URL
`https://github.com/joyy28879-netizen/solpulse-analytics`

## 4. Demo Video
Included directly in the repository at `demo.mp4` (`1280×720`, H.264 `avc1`, `42.58s`, `2.81 MB`) — upload `demo.mp4` to Superteam Earn / YouTube / Loom if a hosted video link is requested.

## 5. Full Project Description (Copy-Paste)
**SolPulse Atlas** is a zero-dependency Solana data journalism, quantitative analytics, and media publishing workbench built specifically for the **Analytics, Data & Media** track of the Superteam Long Tail Hackathon.

Long-tail Solana markets suffer from a persistent information gap: headline token prices hide massive **FDV unlock overhang**, thin exit liquidity relative to fully diluted valuation, and concentrated **on-chain SPL holder distributions** or active mint/freeze authorities. Meanwhile, analysts, researchers, and Solana media creators spend hours manually stitching together CoinGecko tables, Solscan holder screens, and Figma graphics just to publish a single token brief.

**SolPulse Atlas solves both problems in one real-time workbench:**

- **Quantitative Long-Tail Risk & Rotation Engine**: Combines CoinGecko market telemetry with on-chain Solana SPL holder metrics to compute **Liquidity-to-FDV Overhang**, **Unlock Dilution Pressure %**, sub-sector **Volume-to-MCap Churn Velocity Z-Scores (`σ`)** across `DeFi`, `DePIN`, `LST`, `Memecoins`, and `Infra`, and a transparent 4-pillar **Composite Long-Tail Health Grade (`A+` through `F`)**.
- **Interactive Data Journalism Visuals**: Features an interactive SVG **Liquidity Depth vs. Holder Concentration Quadrant Scatter** (hover tooltips + click-to-inspect), a clickable 5-sector **Solana Rotation Heatmap**, and a live **On-Chain Solana DEX Pools** feed (trending & new pools).
- **Live Solana Mainnet SPL Mint Concentration Inspector**: Paste **any** Solana SPL mint address to run live `getSlot`, `getTokenSupply`, `getTokenLargestAccounts`, and `getAccountInfo` (`jsonParsed`) RPC calls — immediately computing exact **Top-5 & Top-10 Holder Concentration %**, **HHI Index**, and **Mint / Freeze Authority** risk audits.
- **1-Click Media Publishing & Open Dataset Exports**: Generates crisp `1200×675` Twitter/X-ready standalone SVG research cards via `GET /api/card/:symbol.svg` (plus in-browser PNG export and auto-written editorial post copy) alongside one-click **CSV** (`/api/export.csv`) and **JSON** (`/api/export.json`) dataset exports.

## 6. How CoinGecko API is Used (Copy-Paste)
SolPulse Atlas integrates the CoinGecko API (`lib/coingecko.mjs`) across three tiers — **CoinGecko Pro / Analyst API** (`x-cg-pro-api-key`), **CoinGecko Demo API** (`x-cg-demo-api-key`), and **unauthenticated Public API** — plus **CoinGecko Onchain / GeckoTerminal** Solana DEX pools:

- `GET /api/v3/coins/markets?vs_currency=usd&category=solana-ecosystem&sparkline=true&price_change_percentage=24h,7d` for live prices, market cap, FDV, 24h volume, circulating/total supply, and 7d price curves.
- `GET /api/v3/search/trending` to tag Solana assets breaking into CoinGecko global trending.
- `GET /networks/solana/trending_pools` & `new_pools` (Pro Onchain or GeckoTerminal) for live Solana DEX pool liquidity and 24h volume across Raydium, Orca, Meteora, and PumpSwap.
- `GET /api/v3/ping` powering the built-in **RAM-only CoinGecko API Key Drawer** (`POST /api/test-coingecko-key`, zero disk/cookie/`localStorage` persistence).
- Protected by a **60-second TTL cache**, **inflight request coalescing**, and a deterministic Solana long-tail snapshot fallback so the UI never breaks under public rate limits.
- Displays clear **`Powered by CoinGecko API`** (`https://www.coingecko.com/en/api`) attribution in the UI header/footer, every generated SVG media card, and CSV/JSON exports.

## 7. How Solana is Used (Copy-Paste)
SolPulse Atlas includes a native zero-dependency Solana JSON-RPC client (`lib/solana.mjs`) targeting Solana Mainnet-Beta (`SOLANA_RPC_URL`, defaulting to `https://api.mainnet-beta.solana.com`):

- Calls `getSlot` (`confirmed`) for live network liveness and stamps the confirmed Solana slot onto inspections and SVG media cards.
- Calls `getTokenSupply` and `getTokenLargestAccounts` on any mainnet SPL mint address to compute exact **Top-5 %**, **Top-10 %**, **Top-20 %**, and **HHI concentration** directly from live on-chain token account balances.
- Calls `getAccountInfo` (`encoding: "jsonParsed"`) on the SPL mint account to audit **Mint Authority** (active vs. renounced), **Freeze Authority**, and **SPL Token vs. SPL Token-2022** program ownership.
- Pre-mapped with 20 authentic Solana Mainnet-Beta SPL mints (`JUP`, `RAY`, `JTO`, `ORCA`, `DRIFT`, `KMNO`, `HNT`, `RENDER`, `IO`, `NOS`, `JitoSOL`, `mSOL`, `bSOL`, `BONK`, `WIF`, `POPCAT`, `MEW`, `PYTH`, `W`, `TNSR`) and supports live inspection of any arbitrary SPL mint address.

## 8. Tech Stack & Engineering Highlights
- **Runtime**: Node.js 22+ (`0` external npm dependencies — instant `node server.mjs` startup, zero supply-chain bloat)
- **Frontend**: Vanilla ES2022 + custom interactive SVG visualizations + client-side SVG-to-PNG rasterizer
- **Testing**: `node:test` — **10/10 automated tests passing** (`npm test`) covering holder concentration math, FDV overhang, A+–F composite grading, SVG XML validity & escaping, CoinGecko cache/coalescing/Pro headers, Solana RPC parsing, HTTP endpoints, and API key non-leakage security
- **Deployment**: Non-root `Dockerfile` with healthcheck + `.env.example` with zero committed secrets

## 9. How to Run Locally (Judge Instructions)
```bash
git clone https://github.com/joyy28879-netizen/solpulse-analytics.git
cd solpulse-analytics
npm test   # Verify 10/10 automated tests pass
npm start  # Open http://127.0.0.1:3193
```
Optional: click **API Key** in the top-right bar to test & activate a CoinGecko Demo or Pro API key in RAM, or configure `.env` from `.env.example`.
