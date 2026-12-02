import test from "node:test";
import assert from "node:assert/strict";

import { SOLANA_UNIVERSE } from "../lib/snapshot.mjs";
import {
  computeHolderConcentration,
  createSolanaClient,
  isValidSolanaAddress
} from "../lib/solana.mjs";
import {
  analyzeUniverse,
  computeCompositeHealth,
  computeFdvOverhang,
  scoreToGrade,
  toCsv,
  toJsonExport
} from "../lib/analytics.mjs";
import { renderResearchCardSvg } from "../lib/card-svg.mjs";
import { createCoinGeckoClient } from "../lib/coingecko.mjs";
import { createAppServer } from "../server.mjs";

test("1. SPL Holder Concentration math computes exact Top-5, Top-10, HHI, and risk tiers", () => {
  const totalSupply = 1_000_000;
  const mockAccounts = [
    { address: "Acct1111", uiAmount: 200_000 }, // 20%
    { address: "Acct2222", uiAmount: 150_000 }, // 15%
    { address: "Acct3333", uiAmount: 100_000 }, // 10%
    { address: "Acct4444", uiAmount: 50_000 },  // 5%
    { address: "Acct5555", uiAmount: 40_000 },  // 4% -> top5 = 54%
    { address: "Acct6666", uiAmount: 30_000 },  // 3%
    { address: "Acct7777", uiAmount: 25_000 },  // 2.5%
    { address: "Acct8888", uiAmount: 20_000 },  // 2%
    { address: "Acct9999", uiAmount: 15_000 },  // 1.5%
    { address: "Acct0000", uiAmount: 10_000 },  // 1% -> top10 = 64%
    { address: "AcctExtra", uiAmount: 5_000 }   // 0.5% -> top20 = 64.5%
  ];

  const res = computeHolderConcentration(mockAccounts, totalSupply);
  assert.equal(res.top5Pct, 54);
  assert.equal(res.top10Pct, 64);
  assert.equal(res.top20Pct, 64.5);
  assert.equal(res.concentrationTier, "HIGHLY CONCENTRATED");
  assert.equal(res.largestAccounts.length, 10);
  assert.equal(res.largestAccounts[0].address, "Acct1111");
  assert.ok(res.hhiIndex > 700, `Expected HHI > 700, got ${res.hhiIndex}`);

  assert.equal(isValidSolanaAddress("JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN"), true);
  assert.equal(isValidSolanaAddress("not-a-valid-mint!"), false);
});

test("2. FDV Overhang & Unlock Dilution Pressure calculates multiples and risk tiers", () => {
  const healthy = computeFdvOverhang({
    marketCapUsd: 1_000_000_000,
    fdvUsd: 1_000_000_000,
    poolLiquidityUsd: 80_000_000
  });
  assert.equal(healthy.fdvToMcap, 1);
  assert.equal(healthy.unlockDilutionPct, 0);
  assert.equal(healthy.liquidityToFdvPct, 8);
  assert.equal(healthy.overhangRisk, "LOW");

  const heavy = computeFdvOverhang({
    marketCapUsd: 200_000_000,
    fdvUsd: 1_000_000_000,
    poolLiquidityUsd: 5_000_000
  });
  assert.equal(heavy.fdvToMcap, 5);
  assert.equal(heavy.unlockDilutionPct, 80);
  assert.equal(heavy.liquidityToFdvPct, 0.5);
  assert.equal(heavy.overhangRisk, "SEVERE");
});

test("3. Composite Long-Tail Health Grading cleanly separates A+ through F risk profiles", () => {
  const strong = computeCompositeHealth({
    liquidityToFdvPct: 9.5,
    poolLiquidityUsd: 180_000_000,
    top5Pct: 18,
    top10Pct: 26,
    mintAuthorityActive: false,
    freezeAuthorityActive: false,
    unlockDilutionPct: 0,
    fdvToMcap: 1.0,
    churnVelocity: 0.14,
    change24h: 3.5,
    change7d: 14,
    sector: "DeFi"
  });
  assert.ok(strong.compositeScore >= 84, `Expected >= 84, got ${strong.compositeScore}`);
  assert.ok(strong.grade.startsWith("A"), `Expected A grade, got ${strong.grade}`);

  const toxic = computeCompositeHealth({
    liquidityToFdvPct: 0.08,
    poolLiquidityUsd: 25_000,
    top5Pct: 72,
    top10Pct: 89,
    mintAuthorityActive: true,
    freezeAuthorityActive: true,
    unlockDilutionPct: 88,
    fdvToMcap: 8.5,
    churnVelocity: 0.005,
    change24h: -26,
    change7d: -42,
    sector: "Infra"
  });
  assert.ok(toxic.compositeScore < 36, `Expected < 36, got ${toxic.compositeScore}`);
  assert.equal(toxic.grade, "F");

  assert.equal(scoreToGrade(94), "A+");
  assert.equal(scoreToGrade(75), "B+");
  assert.equal(scoreToGrade(53), "C");
  assert.equal(scoreToGrade(40), "D");
  assert.equal(scoreToGrade(22), "F");
});

test("4. Universe Analytics computes sub-sector churn z-scores & 5-sector rotation heatmap", () => {
  const analysis = analyzeUniverse(SOLANA_UNIVERSE);
  assert.equal(analysis.tokens.length, 20);
  assert.equal(analysis.sectorHeatmap.length, 5);
  assert.ok(analysis.summary.totalMarketCapUsd > 0);
  assert.ok(analysis.summary.medianFdvToMcap >= 1);

  const sectorNames = new Set(analysis.sectorHeatmap.map((s) => s.sector));
  for (const expected of ["DeFi", "DePIN", "LST", "Memecoins", "Infra"]) {
    assert.ok(sectorNames.has(expected), `Missing sector ${expected}`);
  }

  for (const t of analysis.tokens) {
    assert.ok(Number.isFinite(t.sectorChurnZScore));
    assert.ok(["SURGE", "ELEVATED", "NORMAL", "DORMANT"].includes(t.churnSignal));
    assert.ok(typeof t.grade === "string" && t.grade.length >= 1);
  }
});

test("5. Shareable 1200x675 SVG Media Research Card emits valid XML with CoinGecko attribution & escaping", () => {
  const analysis = analyzeUniverse(SOLANA_UNIVERSE);
  const sample = {
    ...analysis.tokens[0],
    name: "Jupiter <Test & Co>",
    symbol: "JUP"
  };

  const svg = renderResearchCardSvg(sample, {
    slot: 312_999_111,
    fetchedAt: "2026-12-02T16:00:00.000Z"
  });

  assert.ok(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(svg.includes('xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.includes('width="1200" height="675"'));
  assert.ok(svg.includes("Powered by CoinGecko API"));
  assert.ok(svg.includes("https://www.coingecko.com/en/api"));
  assert.ok(svg.includes("Jupiter &lt;Test &amp; Co&gt;"), "XML special characters must be escaped");
  assert.ok(!svg.includes("Jupiter <Test & Co>"), "Raw unescaped characters must not appear");
  assert.ok(svg.trim().endsWith("</svg>"));
});

test("6. CSV & JSON dataset exports include RFC-4180 escaping and CoinGecko attribution", () => {
  const analysis = analyzeUniverse(SOLANA_UNIVERSE);
  const customTokens = [
    { ...analysis.tokens[0], name: 'Raydium, "SOL" AMM' },
    analysis.tokens[1]
  ];
  const csv = toCsv(customTokens);
  const lines = csv.trim().split("\n");
  assert.equal(lines.length, 3);
  assert.ok(lines[0].includes("liquidity_to_fdv_pct"));
  assert.ok(lines[1].includes('"Raydium, ""SOL"" AMM"'));
  assert.ok(lines[1].includes("Powered by CoinGecko API"));

  const jsonOut = toJsonExport({
    ...analysis,
    solana: { slot: 312_000_000, source: "live-rpc" }
  });
  assert.equal(jsonOut.product, "SolPulse Atlas");
  assert.equal(jsonOut.attribution.label, "Powered by CoinGecko API");
  assert.equal(jsonOut.tokens.length, 20);
});

test("7. CoinGecko client supports Pro/Demo key headers, 60s TTL cache, and inflight coalescing", async () => {
  let fetchCalls = 0;
  const seenHeaders = [];

  const mockFetch = async (url, opts = {}) => {
    fetchCalls++;
    seenHeaders.push({ url, headers: opts.headers || {} });

    if (url.endsWith("/ping")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ gecko_says: "(V3) To the Moon!" })
      };
    }
    if (url.includes("/coins/markets")) {
      return {
        ok: true,
        status: 200,
        json: async () => [
          {
            id: "jupiter-exchange-solana",
            symbol: "jup",
            name: "Jupiter",
            current_price: 1.05,
            market_cap: 1_800_000_000,
            fully_diluted_valuation: 7_350_000_000,
            total_volume: 250_000_000,
            circulating_supply: 1_714_000_000,
            total_supply: 7_000_000_000,
            price_change_percentage_24h_in_currency: 8.2,
            price_change_percentage_7d_in_currency: 19.4,
            sparkline_in_7d: { price: [0.9, 0.92, 0.95, 0.99, 1.01, 1.03, 1.05] }
          }
        ]
      };
    }
    if (url.includes("/search/trending")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ coins: [{ item: { id: "jupiter-exchange-solana" } }] })
      };
    }
    if (url.includes("pools")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            {
              id: "solana_pool_1",
              attributes: {
                address: "58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2",
                name: "JUP / SOL",
                reserve_in_usd: "42000000",
                volume_usd: { h24: "95000000" },
                price_change_percentage: { h24: "8.2" }
              },
              relationships: { dex: { data: { id: "raydium_clmm" } } }
            }
          ]
        })
      };
    }
    throw new Error(`Unexpected URL ${url}`);
  };

  const cg = createCoinGeckoClient({ fetchImpl: mockFetch, cacheTtlMs: 60_000 });

  // Verify Pro API key header routing
  const pingRes = await cg.testCoinGeckoKey({
    apiKey: "CG-TEST-PRO-KEY-9999",
    tier: "pro",
    activate: true
  });
  assert.equal(pingRes.ok, true);
  assert.equal(pingRes.tier, "pro");
  assert.equal(seenHeaders[0].headers["x-cg-pro-api-key"], "CG-TEST-PRO-KEY-9999");
  assert.ok(seenHeaders[0].url.startsWith("https://pro-api.coingecko.com/api/v3/ping"));

  // Concurrent calls must coalesce into a single batch of upstream calls
  const [b1, b2] = await Promise.all([
    cg.getSolanaMarketBundle(),
    cg.getSolanaMarketBundle()
  ]);
  const callsAfterFirst = fetchCalls;
  const b3 = await cg.getSolanaMarketBundle();
  assert.equal(fetchCalls, callsAfterFirst, "Third call should be served from 60s TTL cache");
  assert.equal(b3.cacheHit, true);
  assert.equal(b1.tokens.find((t) => t.symbol === "JUP").priceUsd, 1.05);
  assert.equal(b2.poolsLive, true);

  // Clear RAM-only key
  const cleared = cg.clearRuntimeApiKey();
  assert.equal(cleared.configured, false);
  assert.equal(cleared.tier, "public");
});

test("8. Solana RPC client parses live getTokenSupply, getTokenLargestAccounts, and Mint Authority", async () => {
  const mockSolFetch = async (_url, opts) => {
    const req = JSON.parse(opts.body);
    if (req.method === "getSlot") {
      return { ok: true, status: 200, json: async () => ({ result: 315_123_456 }) };
    }
    if (req.method === "getTokenSupply") {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          result: { value: { uiAmount: 1_000_000, decimals: 6 } }
        })
      };
    }
    if (req.method === "getTokenLargestAccounts") {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          result: {
            value: [
              { address: "Whale111111111111111111111111111111111111111", uiAmount: 180_000 },
              { address: "Whale222222222222222222222222222222222222222", uiAmount: 120_000 },
              { address: "Whale333333333333333333333333333333333333333", uiAmount: 70_000 },
              { address: "Whale444444444444444444444444444444444444444", uiAmount: 50_000 },
              { address: "Whale555555555555555555555555555555555555555", uiAmount: 30_000 }
            ]
          }
        })
      };
    }
    if (req.method === "getAccountInfo") {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          result: {
            value: {
              owner: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
              data: { parsed: { info: { mintAuthority: null, freezeAuthority: null } } }
            }
          }
        })
      };
    }
    throw new Error(`Unexpected RPC method ${req.method}`);
  };

  const sol = createSolanaClient({ fetchImpl: mockSolFetch });
  const info = await sol.inspectMint("JUP");
  assert.equal(info.source, "live-rpc");
  assert.equal(info.slot, 315_123_456);
  assert.equal(info.top5Pct, 45);
  assert.equal(info.mintAuthorityActive, false);
  assert.equal(info.freezeAuthorityActive, false);

  await assert.rejects(() => sol.inspectMint("invalid!!!"), { code: "INVALID_MINT" });
});

test("9. HTTP endpoints (/api/health, /api/atlas, /api/mint/:addr, /api/card/:sym.svg, /api/export.csv & .json)", async () => {
  // Use fast offline mocks so test suite is 100% deterministic & instant
  const failFetch = async () => {
    throw new Error("Offline test mode");
  };
  const { server } = createAppServer({
    coingeckoOptions: { fetchImpl: failFetch },
    solanaOptions: { fetchImpl: failFetch }
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Health
    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, "ok");
    assert.equal(health.attribution.label, "Powered by CoinGecko API");

    // 2. Atlas
    const atlasRes = await fetch(`${base}/api/atlas`);
    assert.equal(atlasRes.status, 200);
    const atlas = await atlasRes.json();
    assert.equal(atlas.tokens.length, 20);
    assert.equal(atlas.sectorHeatmap.length, 5);
    assert.ok(atlas.pools.length >= 4);

    // 3. Mint inspector (symbol lookup + fallback)
    const mintRes = await fetch(`${base}/api/mint/JUP`);
    assert.equal(mintRes.status, 200);
    const mintData = await mintRes.json();
    assert.equal(mintData.mint.symbol, "JUP");
    assert.ok(mintData.mint.top10Pct > 0);
    assert.ok(mintData.liveAssessment.grade);

    // 4. SVG research media card
    const cardRes = await fetch(`${base}/api/card/JUP.svg`);
    assert.equal(cardRes.status, 200);
    assert.ok(cardRes.headers.get("content-type").includes("image/svg+xml"));
    const cardSvg = await cardRes.text();
    assert.ok(cardSvg.includes("SOLPULSE ATLAS"));
    assert.ok(cardSvg.includes("Powered by CoinGecko API"));

    // 5. CSV & JSON exports
    const csvRes = await fetch(`${base}/api/export.csv`);
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.headers.get("content-type").includes("text/csv"));
    const csvText = await csvRes.text();
    assert.ok(csvText.includes("JUP,Jupiter,DeFi"));

    const jsonRes = await fetch(`${base}/api/export.json`);
    assert.equal(jsonRes.status, 200);
    const jsonPayload = await jsonRes.json();
    assert.equal(jsonPayload.tokens.length, 20);

    // 6. Static UI index.html
    const htmlRes = await fetch(`${base}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes("SOLPULSE ATLAS"));
    assert.ok(html.includes("Powered by CoinGecko API"));

    // 7. Unknown card returns 404
    const missRes = await fetch(`${base}/api/card/DOESNOTEXIST.svg`);
    assert.equal(missRes.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("10. Security: /api/coingecko-status never exposes raw API key & POST /api/test-coingecko-key clears cleanly", async () => {
  const mockFetch = async (url) => {
    if (url.endsWith("/ping")) {
      return { ok: true, status: 200, json: async () => ({ gecko_says: "(V3) To the Moon!" }) };
    }
    throw new Error("Unexpected call");
  };
  const { server } = createAppServer({
    coingeckoOptions: { fetchImpl: mockFetch },
    solanaOptions: { fetchImpl: async () => { throw new Error("offline"); } }
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const secret = "CG-SUPER-SECRET-TOKEN-VALUE-12345";
    const postRes = await fetch(`${base}/api/test-coingecko-key`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ apiKey: secret, tier: "demo", activate: true })
    });
    assert.equal(postRes.status, 200);

    const statusRes = await fetch(`${base}/api/coingecko-status`);
    const statusText = await statusRes.text();
    assert.ok(!statusText.includes(secret), "Raw API key must never be leaked in status response");
    const statusJson = JSON.parse(statusText);
    assert.equal(statusJson.configured, true);
    assert.equal(statusJson.storage, "server-memory-only");

    const clearRes = await fetch(`${base}/api/test-coingecko-key`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ clear: true })
    });
    assert.equal(clearRes.status, 200);
    const cleared = await clearRes.json();
    assert.equal(cleared.status.configured, false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
