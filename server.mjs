/**
 * SolPulse Atlas — Zero-Dependency HTTP Server & API Gateway
 *
 * Node.js 22 native HTTP server orchestrating:
 * - CoinGecko API (Pro / Demo / Public) + CoinGecko Onchain Solana pools
 * - Solana Mainnet-Beta JSON-RPC (SPL supply, largest holders, mint authority, slot)
 * - Quantitative Long-Tail Risk & Rotation Engine
 * - 1200x675 Shareable SVG Research Card Generator
 * - CSV & JSON Dataset Exports
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createCoinGeckoClient, COINGECKO_ATTRIBUTION } from "./lib/coingecko.mjs";
import { createSolanaClient } from "./lib/solana.mjs";
import {
  analyzeUniverse,
  computeCompositeHealth,
  computeFdvOverhang,
  toCsv,
  toJsonExport
} from "./lib/analytics.mjs";
import { renderResearchCardSvg } from "./lib/card-svg.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

function loadDotEnvIfPresent() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  try {
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore malformed .env
  }
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    ...extraHeaders
  });
  res.end(body);
}

function sendText(res, statusCode, contentType, body, extraHeaders = {}) {
  res.writeHead(statusCode, {
    "content-type": contentType,
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    ...extraHeaders
  });
  res.end(body);
}

async function readJsonBody(req, maxBytes = 16_384) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON request body"));
      }
    });
    req.on("error", reject);
  });
}

export function createAppServer(options = {}) {
  const startedAt = Date.now();
  const coingecko = options.coingecko || createCoinGeckoClient(options.coingeckoOptions || {});
  const solana = options.solana || createSolanaClient(options.solanaOptions || {});

  async function buildAtlasPayload() {
    const [marketBundle, solSlot] = await Promise.all([
      coingecko.getSolanaMarketBundle(),
      solana.getNetworkSlot()
    ]);

    const analysis = analyzeUniverse(marketBundle.tokens);

    return {
      product: "SolPulse Atlas",
      fetchedAt: marketBundle.fetchedAt,
      source: marketBundle.source,
      coingecko: {
        ...coingecko.getApiKeyStatus(),
        liveMarketsMatched: marketBundle.liveMarketsMatched,
        poolsLive: marketBundle.poolsLive,
        cacheHit: marketBundle.cacheHit,
        attribution: COINGECKO_ATTRIBUTION
      },
      solana: solSlot,
      methodologyVersion: analysis.methodologyVersion,
      summary: analysis.summary,
      sectorHeatmap: analysis.sectorHeatmap,
      pools: marketBundle.pools,
      tokens: analysis.tokens
    };
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
      const pathname = url.pathname;
      const method = (req.method || "GET").toUpperCase();

      // Health endpoint
      if (method === "GET" && pathname === "/api/health") {
        const solSlot = await solana.getNetworkSlot();
        return sendJson(res, 200, {
          status: "ok",
          service: "solpulse-atlas",
          uptimeSec: Math.round((Date.now() - startedAt) / 1000),
          coingecko: coingecko.getApiKeyStatus(),
          solana: solSlot,
          attribution: COINGECKO_ATTRIBUTION
        });
      }

      // CoinGecko API key status (never exposes raw key)
      if (method === "GET" && pathname === "/api/coingecko-status") {
        return sendJson(res, 200, {
          ...coingecko.getApiKeyStatus(),
          attribution: COINGECKO_ATTRIBUTION
        });
      }

      // In-memory CoinGecko API Key tester & activator (zero disk/cookie/localStorage persistence)
      if (method === "POST" && pathname === "/api/test-coingecko-key") {
        const body = await readJsonBody(req);
        if (body.clear === true) {
          const status = coingecko.clearRuntimeApiKey();
          return sendJson(res, 200, {
            ok: true,
            cleared: true,
            status,
            message: "Cleared in-memory CoinGecko API key. Reverted to public CoinGecko mode."
          });
        }
        const result = await coingecko.testCoinGeckoKey({
          apiKey: body.apiKey,
          tier: body.tier || "demo",
          activate: body.activate !== false
        });
        return sendJson(res, result.ok ? 200 : 400, result);
      }

      // Main Atlas Analytics endpoint
      if (method === "GET" && pathname === "/api/atlas") {
        const atlas = await buildAtlasPayload();
        return sendJson(res, 200, atlas);
      }

      // Live Solana SPL Mint Concentration & Authority Inspector
      if (method === "GET" && pathname.startsWith("/api/mint/")) {
        const target = decodeURIComponent(pathname.slice("/api/mint/".length)).trim();
        if (!target) {
          return sendJson(res, 400, { error: "Missing Solana SPL mint address or token symbol" });
        }
        try {
          const [mintInfo, atlas] = await Promise.all([
            solana.inspectMint(target),
            buildAtlasPayload()
          ]);

          const matchedToken =
            atlas.tokens.find(
              (t) =>
                t.mint === mintInfo.mint ||
                t.symbol.toLowerCase() === target.toLowerCase()
            ) || null;

          // Recompute composite health incorporating live on-chain Solana concentration + authority
          let liveAssessment = null;
          if (matchedToken) {
            const overhang = computeFdvOverhang({
              marketCapUsd: matchedToken.marketCapUsd,
              fdvUsd: matchedToken.fdvUsd,
              poolLiquidityUsd: matchedToken.poolLiquidityUsd
            });
            const health = computeCompositeHealth({
              liquidityToFdvPct: overhang.liquidityToFdvPct,
              poolLiquidityUsd: matchedToken.poolLiquidityUsd,
              top5Pct: mintInfo.top5Pct,
              top10Pct: mintInfo.top10Pct,
              mintAuthorityActive: mintInfo.mintAuthorityActive,
              freezeAuthorityActive: mintInfo.freezeAuthorityActive,
              unlockDilutionPct: overhang.unlockDilutionPct,
              fdvToMcap: overhang.fdvToMcap,
              churnVelocity: matchedToken.churnVelocity,
              change24h: matchedToken.change24h,
              change7d: matchedToken.change7d,
              sector: matchedToken.sector
            });
            liveAssessment = {
              ...matchedToken,
              top5Pct: mintInfo.top5Pct,
              top10Pct: mintInfo.top10Pct,
              top20Pct: mintInfo.top20Pct,
              mintAuthorityActive: mintInfo.mintAuthorityActive,
              freezeAuthorityActive: mintInfo.freezeAuthorityActive,
              ...overhang,
              ...health
            };
          } else {
            const health = computeCompositeHealth({
              liquidityToFdvPct: 0.8,
              poolLiquidityUsd: 250_000,
              top5Pct: mintInfo.top5Pct,
              top10Pct: mintInfo.top10Pct,
              mintAuthorityActive: mintInfo.mintAuthorityActive,
              freezeAuthorityActive: mintInfo.freezeAuthorityActive,
              unlockDilutionPct: 0,
              fdvToMcap: 1.0,
              churnVelocity: 0.08,
              change24h: 0,
              change7d: 0,
              sector: "Long-Tail"
            });
            liveAssessment = {
              symbol: mintInfo.symbol,
              name: mintInfo.name,
              sector: "Long-Tail SPL",
              mint: mintInfo.mint,
              top5Pct: mintInfo.top5Pct,
              top10Pct: mintInfo.top10Pct,
              mintAuthorityActive: mintInfo.mintAuthorityActive,
              freezeAuthorityActive: mintInfo.freezeAuthorityActive,
              ...health
            };
          }

          return sendJson(res, 200, {
            mint: mintInfo,
            market: matchedToken,
            liveAssessment,
            attribution: COINGECKO_ATTRIBUTION
          });
        } catch (err) {
          const status = err.code === "INVALID_MINT" ? 400 : 502;
          return sendJson(res, status, { error: err.message, code: err.code || "MINT_ERROR" });
        }
      }

      // Shareable 1200x675 SVG Media Research Card
      if (method === "GET" && pathname.startsWith("/api/card/")) {
        let rawSym = decodeURIComponent(pathname.slice("/api/card/".length)).trim();
        if (rawSym.toLowerCase().endsWith(".svg")) {
          rawSym = rawSym.slice(0, -4);
        }
        const atlas = await buildAtlasPayload();
        const token = atlas.tokens.find(
          (t) =>
            t.symbol.toLowerCase() === rawSym.toLowerCase() ||
            t.id.toLowerCase() === rawSym.toLowerCase() ||
            t.mint === rawSym
        );
        if (!token) {
          return sendJson(res, 404, {
            error: `Token "${rawSym}" not found in SolPulse Atlas universe`
          });
        }
        const svg = renderResearchCardSvg(token, {
          slot: atlas.solana?.slot,
          fetchedAt: atlas.fetchedAt
        });
        const download = url.searchParams.get("download") === "1";
        const extra = download
          ? {
              "content-disposition": `attachment; filename="solpulse-${token.symbol.toLowerCase()}-card.svg"`
            }
          : {};
        return sendText(res, 200, "image/svg+xml; charset=utf-8", svg, extra);
      }

      // CSV Dataset Export
      if (method === "GET" && pathname === "/api/export.csv") {
        const atlas = await buildAtlasPayload();
        const csv = toCsv(atlas.tokens);
        return sendText(res, 200, "text/csv; charset=utf-8", csv, {
          "content-disposition": 'attachment; filename="solpulse-atlas-solana-longtail.csv"'
        });
      }

      // JSON Dataset Export
      if (method === "GET" && pathname === "/api/export.json") {
        const atlas = await buildAtlasPayload();
        const payload = toJsonExport(atlas);
        return sendJson(res, 200, payload, {
          "content-disposition": 'attachment; filename="solpulse-atlas-solana-longtail.json"'
        });
      }

      // Static files from public/
      if (method === "GET" || method === "HEAD") {
        const relPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
        const resolved = path.resolve(PUBLIC_DIR, relPath);
        if (!resolved.startsWith(PUBLIC_DIR + path.sep) && resolved !== PUBLIC_DIR) {
          return sendText(res, 403, "text/plain; charset=utf-8", "Forbidden");
        }
        if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
          const ext = path.extname(resolved).toLowerCase();
          const mime = MIME_TYPES[ext] || "application/octet-stream";
          const content = fs.readFileSync(resolved);
          res.writeHead(200, {
            "content-type": mime,
            "x-content-type-options": "nosniff",
            "cache-control": "no-cache"
          });
          if (method === "HEAD") return res.end();
          return res.end(content);
        }
      }

      return sendJson(res, 404, { error: `Not found: ${pathname}` });
    } catch (err) {
      return sendJson(res, 500, {
        error: "Internal server error",
        detail: err?.message || "Unknown error"
      });
    }
  });

  return { server, coingecko, solana };
}

// Start standalone server when executed directly
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  loadDotEnvIfPresent();
  const port = Number(process.env.PORT || 3193);
  const host = process.env.HOST || "127.0.0.1";
  const { server } = createAppServer();
  server.listen(port, host, () => {
    console.log(`SolPulse Atlas listening on http://${host}:${port}`);
  });
}
