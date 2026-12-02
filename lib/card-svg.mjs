/**
 * SolPulse Atlas — Shareable 1200x675 SVG Media Research Card Generator
 *
 * Produces standalone, Twitter/X & editorial-ready 16:9 valid XML SVG infographics
 * combining CoinGecko market telemetry, Solana SPL holder concentration, FDV overhang,
 * volume churn z-score, composite A+–F health grade, 7d sparkline, and explicit
 * "Powered by CoinGecko API" attribution.
 */

import { COINGECKO_ATTRIBUTION } from "./coingecko.mjs";

export function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function fmtUsd(n) {
  const num = Number(n) || 0;
  if (num >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
  if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
  if (num >= 1e3) return `$${(num / 1e3).toFixed(1)}K`;
  return `$${num.toFixed(2)}`;
}

function fmtPrice(p) {
  const num = Number(p) || 0;
  if (num >= 100) return `$${num.toFixed(2)}`;
  if (num >= 1) return `$${num.toFixed(3)}`;
  if (num >= 0.01) return `$${num.toFixed(4)}`;
  return `$${num.toFixed(7)}`;
}

function fmtPct(p) {
  const num = Number(p) || 0;
  return `${num >= 0 ? "+" : ""}${num.toFixed(2)}%`;
}

function gradePalette(grade) {
  const g = String(grade || "C")[0];
  if (g === "A") return { fg: "#34d399", bg: "#064e3b", ring: "#10b981" };
  if (g === "B") return { fg: "#38bdf8", bg: "#0c4a6e", ring: "#0ea5e9" };
  if (g === "C") return { fg: "#fbbf24", bg: "#78350f", ring: "#f59e0b" };
  return { fg: "#fb7185", bg: "#881337", ring: "#f43f5e" };
}

function buildSparklinePaths(values, x, y, width, height) {
  const nums =
    Array.isArray(values) && values.length >= 2
      ? values.map((v) => Number(v) || 0)
      : [1, 1.02, 1.01, 1.04, 1.05];
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const pts = nums.map((val, idx) => {
    const px = x + (idx / (nums.length - 1)) * width;
    const py = y + height - ((val - min) / span) * height;
    return [Number(px.toFixed(1)), Number(py.toFixed(1))];
  });
  const lineD = pts
    .map(([px, py], i) => `${i === 0 ? "M" : "L"}${px},${py}`)
    .join(" ");
  const areaD = `${lineD} L${pts[pts.length - 1][0]},${(y + height).toFixed(1)} L${pts[0][0]},${(y + height).toFixed(1)} Z`;
  const last = pts[pts.length - 1];
  return { lineD, areaD, lastX: last[0], lastY: last[1] };
}

export function renderResearchCardSvg(token, context = {}) {
  const slot = Number(context.slot || 312_485_920).toLocaleString("en-US");
  const timestamp = (context.fetchedAt || new Date().toISOString())
    .replace("T", " ")
    .slice(0, 19) + " UTC";

  const pal = gradePalette(token.grade);
  const score = Math.max(0, Math.min(100, Number(token.compositeScore) || 0));
  const radius = 52;
  const circumference = Number((2 * Math.PI * radius).toFixed(1));
  const dashOffset = Number((circumference * (1 - score / 100)).toFixed(1));

  const ch24 = Number(token.change24h) || 0;
  const ch7d = Number(token.change7d) || 0;
  const ch24Color = ch24 >= 0 ? "#34d399" : "#fb7185";
  const ch7dColor = ch7d >= 0 ? "#34d399" : "#fb7185";
  const sparkColor = ch7d >= 0 ? "#22d3ee" : "#fb7185";

  const spark = buildSparklinePaths(token.sparkline7d, 56, 420, 490, 120);

  const pillars = token.pillars || {
    liquidity: 65,
    holders: 60,
    fdv: 58,
    momentum: 64
  };
  const pillarRows = [
    { label: "Liquidity Depth", value: pillars.liquidity, color: "#22d3ee" },
    { label: "Holder Distribution", value: pillars.holders, color: "#34d399" },
    { label: "FDV & Unlock Health", value: pillars.fdv, color: "#a78bfa" },
    { label: "Momentum & Stability", value: pillars.momentum, color: "#fbbf24" }
  ];

  const pillarBarsSvg = pillarRows
    .map((p, i) => {
      const rowY = 426 + i * 33;
      const barW = Math.round((Math.max(0, Math.min(100, p.value)) / 100) * 320);
      return `
      <text x="616" y="${rowY}" fill="#cbd5e1" font-size="14" font-weight="600">${escapeXml(p.label)}</text>
      <text x="1140" y="${rowY}" fill="#f8fafc" font-size="14" font-weight="700" text-anchor="end">${escapeXml(p.value)}/100</text>
      <rect x="772" y="${rowY - 12}" width="320" height="10" rx="5" fill="#1e293b"/>
      <rect x="772" y="${rowY - 12}" width="${barW}" height="10" rx="5" fill="${p.color}"/>`;
    })
    .join("");

  const mintShort =
    token.mint && token.mint.length > 16
      ? `${token.mint.slice(0, 8)}...${token.mint.slice(-6)}`
      : token.mint || "Solana SPL";

  const zSign = Number(token.sectorChurnZScore) >= 0 ? "+" : "";
  const mintAuthLabel = token.mintAuthorityActive ? "ACTIVE" : "RENOUNCED";
  const mintAuthColor = token.mintAuthorityActive ? "#fbbf24" : "#34d399";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675" role="img" aria-label="${escapeXml(token.name)} (${escapeXml(token.symbol)}) SolPulse Atlas Research Card">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#060a14"/>
      <stop offset="55%" stop-color="#0b1326"/>
      <stop offset="100%" stop-color="#07101f"/>
    </linearGradient>
    <linearGradient id="accentLine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#14f195"/>
      <stop offset="50%" stop-color="#22d3ee"/>
      <stop offset="100%" stop-color="#9945ff"/>
    </linearGradient>
    <linearGradient id="sparkArea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${sparkColor}" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="${sparkColor}" stop-opacity="0.0"/>
    </linearGradient>
    <pattern id="gridPat" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#1e293b" stroke-width="0.7" opacity="0.35"/>
    </pattern>
  </defs>

  <style>
    text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
  </style>

  <!-- Canvas & Editorial Grid -->
  <rect width="1200" height="675" fill="url(#bgGrad)"/>
  <rect width="1200" height="675" fill="url(#gridPat)"/>
  <rect x="0" y="0" width="1200" height="5" fill="url(#accentLine)"/>

  <!-- Header Brand Bar -->
  <rect x="40" y="28" width="1120" height="44" rx="10" fill="#0f172a" stroke="#1e293b" stroke-width="1"/>
  <circle cx="66" cy="50" r="8" fill="#14f195"/>
  <circle cx="66" cy="50" r="4" fill="#060a14"/>
  <text x="84" y="55" fill="#f8fafc" font-size="16" font-weight="800" letter-spacing="0.8">SOLPULSE ATLAS</text>
  <text x="242" y="55" fill="#64748b" font-size="13" font-weight="600">SOLANA LONG-TAIL RESEARCH BRIEF</text>
  <rect x="858" y="37" width="286" height="26" rx="13" fill="#064e3b" stroke="#10b981" stroke-width="1"/>
  <text x="1001" y="54" fill="#6ee7b7" font-size="12" font-weight="700" text-anchor="middle">${escapeXml(COINGECKO_ATTRIBUTION.label)} • SOLANA RPC</text>

  <!-- Hero Token Identity & Composite Grade -->
  <text x="44" y="132" fill="#f8fafc" font-size="44" font-weight="800">${escapeXml(token.name)}</text>
  <rect x="44" y="148" width="108" height="28" rx="6" fill="#1e293b" stroke="#334155"/>
  <text x="98" y="167" fill="#38bdf8" font-size="14" font-weight="700" text-anchor="middle" class="mono">$${escapeXml(token.symbol)}</text>

  <rect x="164" y="148" width="104" height="28" rx="6" fill="#172554" stroke="#2563eb"/>
  <text x="216" y="167" fill="#93c5fd" font-size="13" font-weight="700" text-anchor="middle">${escapeXml(token.sector)}</text>

  <rect x="280" y="148" width="210" height="28" rx="6" fill="#111827" stroke="#334155"/>
  <text x="385" y="167" fill="#cbd5e1" font-size="12" font-weight="600" text-anchor="middle">${escapeXml(token.quadrant || "Long-Tail")}</text>

  <!-- Price & Deltas -->
  <text x="580" y="128" fill="#94a3b8" font-size="13" font-weight="600" letter-spacing="0.6">SPOT PRICE (USD)</text>
  <text x="580" y="170" fill="#f8fafc" font-size="38" font-weight="800" class="mono">${escapeXml(fmtPrice(token.priceUsd))}</text>
  <text x="802" y="130" fill="#94a3b8" font-size="12" font-weight="600">24H DELTA</text>
  <text x="802" y="155" fill="${ch24Color}" font-size="20" font-weight="700" class="mono">${escapeXml(fmtPct(ch24))}</text>
  <text x="802" y="177" fill="${ch7dColor}" font-size="14" font-weight="600" class="mono">7D: ${escapeXml(fmtPct(ch7d))}</text>

  <!-- Grade Ring -->
  <rect x="978" y="88" width="182" height="114" rx="14" fill="#0f172a" stroke="${pal.ring}" stroke-width="1.5"/>
  <circle cx="1044" cy="145" r="${radius}" fill="none" stroke="#1e293b" stroke-width="9"/>
  <circle cx="1044" cy="145" r="${radius}" fill="none" stroke="${pal.ring}" stroke-width="9"
          stroke-dasharray="${circumference}" stroke-dashoffset="${dashOffset}"
          stroke-linecap="round" transform="rotate(-90 1044 145)"/>
  <text x="1044" y="154" fill="${pal.fg}" font-size="34" font-weight="900" text-anchor="middle">${escapeXml(token.grade)}</text>
  <text x="1126" y="128" fill="#94a3b8" font-size="11" font-weight="700" text-anchor="middle">HEALTH</text>
  <text x="1126" y="154" fill="#f8fafc" font-size="24" font-weight="800" text-anchor="middle" class="mono">${escapeXml(score)}</text>
  <text x="1126" y="174" fill="#64748b" font-size="11" font-weight="600" text-anchor="middle">/ 100</text>

  <!-- 4 Metric KPI Cards -->
  <!-- Card 1: Liquidity / FDV Overhang -->
  <rect x="40" y="218" width="268" height="136" rx="12" fill="#0f172a" stroke="#1e293b" stroke-width="1.2"/>
  <text x="60" y="246" fill="#94a3b8" font-size="12" font-weight="700" letter-spacing="0.6">LIQUIDITY / FDV OVERHANG</text>
  <text x="60" y="288" fill="#22d3ee" font-size="30" font-weight="800" class="mono">${escapeXml(token.liquidityToFdvPct)}%</text>
  <text x="60" y="314" fill="#cbd5e1" font-size="13">FDV / MCap: <tspan font-weight="700" fill="#f8fafc">${escapeXml(token.fdvToMcap)}x</tspan></text>
  <text x="60" y="336" fill="#94a3b8" font-size="12">Unlock Dilution: <tspan font-weight="700" fill="#fbbf24">${escapeXml(token.unlockDilutionPct)}%</tspan> (${escapeXml(token.overhangRisk)})</text>

  <!-- Card 2: On-Chain Holder Concentration -->
  <rect x="324" y="218" width="268" height="136" rx="12" fill="#0f172a" stroke="#1e293b" stroke-width="1.2"/>
  <text x="344" y="246" fill="#94a3b8" font-size="12" font-weight="700" letter-spacing="0.6">SPL HOLDER CONCENTRATION</text>
  <text x="344" y="288" fill="#34d399" font-size="30" font-weight="800" class="mono">${escapeXml(token.top10Pct)}%</text>
  <text x="456" y="286" fill="#64748b" font-size="13" font-weight="600">Top-10</text>
  <text x="344" y="314" fill="#cbd5e1" font-size="13">Top-5 Share: <tspan font-weight="700" fill="#f8fafc">${escapeXml(token.top5Pct)}%</tspan></text>
  <text x="344" y="336" fill="#94a3b8" font-size="12">Mint Authority: <tspan font-weight="700" fill="${mintAuthColor}">${escapeXml(mintAuthLabel)}</tspan></text>

  <!-- Card 3: Volume / MCap Churn Velocity -->
  <rect x="608" y="218" width="268" height="136" rx="12" fill="#0f172a" stroke="#1e293b" stroke-width="1.2"/>
  <text x="628" y="246" fill="#94a3b8" font-size="12" font-weight="700" letter-spacing="0.6">VOL / MCAP CHURN VELOCITY</text>
  <text x="628" y="288" fill="#a78bfa" font-size="30" font-weight="800" class="mono">${escapeXml((Number(token.churnVelocity) * 100).toFixed(1))}%</text>
  <text x="628" y="314" fill="#cbd5e1" font-size="13">Sector Z-Score: <tspan font-weight="700" fill="#f8fafc">${escapeXml(zSign)}${escapeXml(token.sectorChurnZScore)}σ</tspan></text>
  <text x="628" y="336" fill="#94a3b8" font-size="12">Rotation Signal: <tspan font-weight="700" fill="#38bdf8">${escapeXml(token.churnSignal)}</tspan></text>

  <!-- Card 4: Market Cap & Pool Depth -->
  <rect x="892" y="218" width="268" height="136" rx="12" fill="#0f172a" stroke="#1e293b" stroke-width="1.2"/>
  <text x="912" y="246" fill="#94a3b8" font-size="12" font-weight="700" letter-spacing="0.6">VALUATION &amp; DEX DEPTH</text>
  <text x="912" y="288" fill="#f8fafc" font-size="30" font-weight="800" class="mono">${escapeXml(fmtUsd(token.marketCapUsd))}</text>
  <text x="912" y="314" fill="#cbd5e1" font-size="13">FDV: <tspan font-weight="700" fill="#f8fafc">${escapeXml(fmtUsd(token.fdvUsd))}</tspan></text>
  <text x="912" y="336" fill="#94a3b8" font-size="12">24h Vol: <tspan font-weight="700" fill="#cbd5e1">${escapeXml(fmtUsd(token.volume24hUsd))}</tspan> • Liq: ${escapeXml(fmtUsd(token.poolLiquidityUsd))}</text>

  <!-- Bottom Left: 7-Day Price Sparkline Panel -->
  <rect x="40" y="374" width="536" height="206" rx="12" fill="#0f172a" stroke="#1e293b" stroke-width="1.2"/>
  <text x="60" y="402" fill="#94a3b8" font-size="12" font-weight="700" letter-spacing="0.6">7-DAY COINGECKO PRICE TRAJECTORY</text>
  <text x="556" y="402" fill="${ch7dColor}" font-size="13" font-weight="700" text-anchor="end" class="mono">${escapeXml(fmtPct(ch7d))}</text>
  <path d="${spark.areaD}" fill="url(#sparkArea)"/>
  <path d="${spark.lineD}" fill="none" stroke="${sparkColor}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${spark.lastX}" cy="${spark.lastY}" r="5" fill="${sparkColor}"/>
  <line x1="56" y1="542" x2="556" y2="542" stroke="#1e293b" stroke-width="1"/>
  <text x="60" y="564" fill="#64748b" font-size="11" class="mono">SPL MINT: ${escapeXml(mintShort)}</text>
  <text x="556" y="564" fill="#64748b" font-size="11" text-anchor="end" class="mono">SLOT #${escapeXml(slot)}</text>

  <!-- Bottom Right: 4-Pillar Composite Breakdown -->
  <rect x="596" y="374" width="564" height="206" rx="12" fill="#0f172a" stroke="#1e293b" stroke-width="1.2"/>
  <text x="616" y="402" fill="#94a3b8" font-size="12" font-weight="700" letter-spacing="0.6">COMPOSITE HEALTH SCORE PILLARS (WEIGHTED A+ TO F)</text>
  ${pillarBarsSvg}
  <text x="616" y="564" fill="#64748b" font-size="11">Weights: Liquidity 30% • Holders 25% • FDV/Unlock 25% • Momentum 20%</text>

  <!-- Footer Attribution Bar -->
  <line x1="40" y1="604" x2="1160" y2="604" stroke="#1e293b" stroke-width="1"/>
  <text x="40" y="636" fill="#94a3b8" font-size="13" font-weight="600">Generated by SolPulse Atlas • ${escapeXml(timestamp)}</text>
  <text x="1160" y="636" fill="#34d399" font-size="13" font-weight="700" text-anchor="end">${escapeXml(COINGECKO_ATTRIBUTION.label)} (${escapeXml(COINGECKO_ATTRIBUTION.url)})</text>
</svg>
`;
}
