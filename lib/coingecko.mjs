/**
 * CoinGecko API + CoinGecko Onchain (GeckoTerminal) Solana Client
 *
 * Supports:
 * - CoinGecko Pro / Analyst API (https://pro-api.coingecko.com/api/v3, x-cg-pro-api-key)
 * - CoinGecko Demo API (https://api.coingecko.com/api/v3, x-cg-demo-api-key)
 * - Public unauthenticated CoinGecko API (https://api.coingecko.com/api/v3)
 * - CoinGecko Onchain / GeckoTerminal Solana DEX Pools (trending_pools & new_pools)
 *
 * Includes 60s TTL in-memory cache, inflight request coalescing, runtime RAM-only API key
 * management, and deterministic Solana long-tail fallback.
 */

import { SOLANA_UNIVERSE, SNAPSHOT_TRENDING_POOLS } from "./snapshot.mjs";

const PUBLIC_API_BASE = "https://api.coingecko.com/api/v3";
const PRO_API_BASE = "https://pro-api.coingecko.com/api/v3";
const GECKOTERMINAL_BASE = "https://api.geckoterminal.com/api/v2";

export const COINGECKO_ATTRIBUTION = {
  label: "Powered by CoinGecko API",
  url: "https://www.coingecko.com/en/api",
  onchainLabel: "CoinGecko Onchain / GeckoTerminal Solana DEX Pools"
};

export function createCoinGeckoClient(options = {}) {
  const ttlMs = Number(options.cacheTtlMs || process.env.CACHE_TTL_MS || 60_000);
  const timeoutMs = Number(options.timeoutMs || 5500);
  const fetchFn = options.fetchImpl || globalThis.fetch;

  // Strictly in-memory runtime API key state (never written to disk, cookies, or localStorage)
  let runtimeKey = (options.apiKey ?? process.env.COINGECKO_API_KEY ?? "").trim();
  let runtimeTier = normalizeTier(options.apiTier ?? process.env.COINGECKO_API_TIER ?? (runtimeKey ? "demo" : "public"));
  let keySource = runtimeKey ? "env" : "none";
  let lastVerifiedAt = null;

  const cache = new Map();
  const inflight = new Map();

  function normalizeTier(tier) {
    const t = String(tier || "").toLowerCase().trim();
    if (t === "pro" || t === "analyst") return "pro";
    if (t === "demo") return "demo";
    return "public";
  }

  function getActiveConfig() {
    if (!runtimeKey) {
      return {
        tier: "public",
        baseUrl: PUBLIC_API_BASE,
        headers: { accept: "application/json" }
      };
    }
    if (runtimeTier === "pro") {
      return {
        tier: "pro",
        baseUrl: PRO_API_BASE,
        headers: {
          accept: "application/json",
          "x-cg-pro-api-key": runtimeKey
        }
      };
    }
    return {
      tier: "demo",
      baseUrl: PUBLIC_API_BASE,
      headers: {
        accept: "application/json",
        "x-cg-demo-api-key": runtimeKey
      }
    };
  }

  function maskKey(k) {
    if (!k) return null;
    if (k.length <= 8) return `${k.slice(0, 2)}••••`;
    return `${k.slice(0, 4)}••••${k.slice(-4)}`;
  }

  function getApiKeyStatus() {
    const active = getActiveConfig();
    return {
      configured: Boolean(runtimeKey),
      tier: active.tier,
      source: keySource,
      maskedKey: maskKey(runtimeKey),
      storage: "server-memory-only",
      lastVerifiedAt,
      cacheTtlMs: ttlMs,
      cacheEntries: cache.size
    };
  }

  function clearRuntimeApiKey() {
    runtimeKey = "";
    runtimeTier = "public";
    keySource = "none";
    lastVerifiedAt = null;
    cache.clear();
    return getApiKeyStatus();
  }

  function setRuntimeApiKey(apiKey, tier = "demo") {
    const cleanKey = String(apiKey || "").trim();
    if (!cleanKey) {
      return clearRuntimeApiKey();
    }
    runtimeKey = cleanKey;
    runtimeTier = normalizeTier(tier === "public" ? "demo" : tier);
    keySource = "runtime-memory";
    cache.clear();
    return getApiKeyStatus();
  }

  async function fetchJsonWithTimeout(url, headers = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchFn(url, {
        method: "GET",
        headers,
        signal: controller.signal
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        const err = new Error(`HTTP ${res.status} from ${url}: ${text.slice(0, 140)}`);
        err.status = res.status;
        throw err;
      }
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function cachedCoalesced(key, loader) {
    const now = Date.now();
    const hit = cache.get(key);
    if (hit && hit.expiresAt > now) {
      return { ...hit.value, cacheHit: true };
    }
    if (inflight.has(key)) {
      return inflight.get(key);
    }
    const promise = (async () => {
      try {
        const value = await loader();
        cache.set(key, { value, expiresAt: Date.now() + ttlMs });
        return { ...value, cacheHit: false };
      } finally {
        inflight.delete(key);
      }
    })();
    inflight.set(key, promise);
    return promise;
  }

  async function testCoinGeckoKey({ apiKey, tier = "demo", activate = true }) {
    const cleanKey = String(apiKey || "").trim();
    const chosenTier = normalizeTier(tier);
    if (!cleanKey) {
      return {
        ok: false,
        tier: chosenTier,
        message: "API key cannot be empty."
      };
    }

    const baseUrl = chosenTier === "pro" ? PRO_API_BASE : PUBLIC_API_BASE;
    const headerName = chosenTier === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key";
    const started = Date.now();

    try {
      const data = await fetchJsonWithTimeout(`${baseUrl}/ping`, {
        accept: "application/json",
        [headerName]: cleanKey
      });
      const latencyMs = Date.now() - started;
      if (activate) {
        runtimeKey = cleanKey;
        runtimeTier = chosenTier;
        keySource = "runtime-memory";
        lastVerifiedAt = new Date().toISOString();
        cache.clear();
      }
      return {
        ok: true,
        tier: chosenTier,
        latencyMs,
        geckoSays: data?.gecko_says || "(V3) To the Moon!",
        status: getApiKeyStatus(),
        message: `Verified CoinGecko ${chosenTier.toUpperCase()} API key in ${latencyMs}ms (stored in server RAM only).`
      };
    } catch (err) {
      return {
        ok: false,
        tier: chosenTier,
        latencyMs: Date.now() - started,
        httpStatus: err.status || null,
        message: `CoinGecko ${chosenTier.toUpperCase()} verification failed: ${err.message}`
      };
    }
  }

  async function fetchSolanaMarkets() {
    const cfg = getActiveConfig();
    const url =
      `${cfg.baseUrl}/coins/markets?vs_currency=usd&category=solana-ecosystem` +
      `&order=market_cap_desc&per_page=40&page=1&sparkline=true&price_change_percentage=24h,7d`;
    const rows = await fetchJsonWithTimeout(url, cfg.headers);
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error("Empty Solana markets payload");
    }
    return rows;
  }

  async function fetchTrendingCoinIds() {
    const cfg = getActiveConfig();
    const data = await fetchJsonWithTimeout(`${cfg.baseUrl}/search/trending`, cfg.headers);
    const ids = new Set();
    for (const entry of data?.coins || []) {
      if (entry?.item?.id) ids.add(entry.item.id);
    }
    return ids;
  }

  async function fetchOnchainSolanaPools() {
    const cfg = getActiveConfig();
    const isPro = cfg.tier === "pro";
    const trendingUrl = isPro
      ? `${PRO_API_BASE}/onchain/networks/solana/trending_pools?page=1`
      : `${GECKOTERMINAL_BASE}/networks/solana/trending_pools?page=1`;
    const newUrl = isPro
      ? `${PRO_API_BASE}/onchain/networks/solana/new_pools?page=1`
      : `${GECKOTERMINAL_BASE}/networks/solana/new_pools?page=1`;

    const headers = isPro ? cfg.headers : { accept: "application/json;version=20230302" };

    const [trendingRes, newRes] = await Promise.allSettled([
      fetchJsonWithTimeout(trendingUrl, headers),
      fetchJsonWithTimeout(newUrl, headers)
    ]);

    const parsePoolList = (payload, category) => {
      const list = Array.isArray(payload?.data) ? payload.data : [];
      return list.slice(0, 6).map((item) => {
        const attr = item?.attributes || {};
        const dexId = item?.relationships?.dex?.data?.id || "Solana DEX";
        return {
          poolAddress: attr.address || item?.id || "unknown",
          name: attr.name || "SOL Pool",
          dex: formatDexName(dexId),
          reserveUsd: Number(attr.reserve_in_usd) || 0,
          volume24hUsd: Number(attr.volume_usd?.h24) || 0,
          priceChange24h: Number(attr.price_change_percentage?.h24) || 0,
          category
        };
      });
    };

    const trendingPools =
      trendingRes.status === "fulfilled" ? parsePoolList(trendingRes.value, "trending") : [];
    const newPools =
      newRes.status === "fulfilled" ? parsePoolList(newRes.value, "new") : [];

    const combined = [...trendingPools.slice(0, 4), ...newPools.slice(0, 2)];
    if (combined.length === 0) {
      throw new Error("No on-chain Solana pools returned");
    }
    return combined;
  }

  async function getSolanaMarketBundle() {
    const cfg = getActiveConfig();
    const cacheKey = `solana_bundle:${cfg.tier}:${runtimeKey ? "keyed" : "public"}`;

    return cachedCoalesced(cacheKey, async () => {
      const [marketsRes, trendingRes, poolsRes] = await Promise.allSettled([
        fetchSolanaMarkets(),
        fetchTrendingCoinIds(),
        fetchOnchainSolanaPools()
      ]);

      const trendingIds =
        trendingRes.status === "fulfilled" ? trendingRes.value : new Set();

      let liveMarketsMap = new Map();
      let liveMarketsCount = 0;
      if (marketsRes.status === "fulfilled") {
        for (const row of marketsRes.value) {
          if (row?.id) liveMarketsMap.set(row.id, row);
        }
        liveMarketsCount = liveMarketsMap.size;
      }

      const tokens = SOLANA_UNIVERSE.map((base) => {
        const live = liveMarketsMap.get(base.id);
        if (!live) {
          return {
            ...base,
            trending: trendingIds.size > 0 ? trendingIds.has(base.id) : base.trending,
            dataOrigin: "snapshot"
          };
        }

        const priceUsd = Number(live.current_price) || base.priceUsd;
        const marketCapUsd = Number(live.market_cap) || base.marketCapUsd;
        const fdvUsd = Math.max(
          Number(live.fully_diluted_valuation) || marketCapUsd || base.fdvUsd,
          marketCapUsd
        );
        const volume24hUsd = Number(live.total_volume) || base.volume24hUsd;
        const circulatingSupply =
          Number(live.circulating_supply) || base.circulatingSupply;
        const totalSupply =
          Number(live.total_supply) ||
          Number(live.max_supply) ||
          Math.max(circulatingSupply, base.totalSupply);
        const rawSpark = live.sparkline_in_7d?.price;
        const sparkline7d =
          Array.isArray(rawSpark) && rawSpark.length >= 7
            ? sampleArray(rawSpark, 14)
            : base.sparkline7d;

        // Scale pool liquidity proportionally if market cap moved meaningfully vs snapshot
        const scaleRatio =
          base.marketCapUsd > 0
            ? clamp(marketCapUsd / base.marketCapUsd, 0.35, 3.0)
            : 1;

        return {
          ...base,
          name: live.name || base.name,
          symbol: String(live.symbol || base.symbol).toUpperCase(),
          priceUsd,
          change24h:
            live.price_change_percentage_24h_in_currency ??
            live.price_change_percentage_24h ??
            base.change24h,
          change7d:
            live.price_change_percentage_7d_in_currency ?? base.change7d,
          marketCapUsd,
          fdvUsd,
          volume24hUsd,
          poolLiquidityUsd: Math.round(base.poolLiquidityUsd * scaleRatio),
          circulatingSupply,
          totalSupply,
          trending: trendingIds.has(base.id) || Boolean(base.trending && trendingIds.size === 0),
          sparkline7d,
          dataOrigin: "live-coingecko"
        };
      });

      const poolsLive = poolsRes.status === "fulfilled";
      const pools = poolsLive ? poolsRes.value : SNAPSHOT_TRENDING_POOLS;

      const liveMatched = tokens.filter((t) => t.dataOrigin === "live-coingecko").length;
      const source =
        liveMatched >= 10 && poolsLive
          ? "live"
          : liveMatched > 0 || poolsLive
          ? "hybrid"
          : "snapshot";

      return {
        fetchedAt: new Date().toISOString(),
        source,
        tier: cfg.tier,
        liveMarketsMatched: liveMatched,
        liveMarketsTotal: liveMarketsCount,
        poolsLive,
        trendingCount: trendingIds.size,
        tokens,
        pools,
        attribution: COINGECKO_ATTRIBUTION
      };
    });
  }

  return {
    getSolanaMarketBundle,
    testCoinGeckoKey,
    setRuntimeApiKey,
    clearRuntimeApiKey,
    getApiKeyStatus,
    clearCache: () => cache.clear()
  };
}

function sampleArray(arr, targetLen) {
  if (arr.length <= targetLen) return arr.map((v) => Number(v) || 0);
  const out = [];
  const step = (arr.length - 1) / (targetLen - 1);
  for (let i = 0; i < targetLen; i++) {
    out.push(Number(arr[Math.round(i * step)]) || 0);
  }
  return out;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function formatDexName(dexId) {
  const s = String(dexId || "Solana DEX")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return s;
}
