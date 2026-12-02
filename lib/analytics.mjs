/**
 * SolPulse Atlas — Quantitative Long-Tail Risk & Rotation Engine
 *
 * Computes:
 * 1. Liquidity-to-FDV Overhang Ratio & Unlock Dilution Pressure
 * 2. Volume-to-MCap Churn Velocity (z-scored within Solana sub-sectors & globally)
 * 3. On-chain Holder Concentration Risk (Top-5 %, Top-10 %, Mint/Freeze Authority)
 * 4. Composite Long-Tail Health Grade (A+ through F) across 4 transparent pillars
 * 5. Sector Rotation Heatmap across DeFi, DePIN, LST, Memecoins, and Infra
 * 6. RFC-4180 CSV & structured JSON dataset exports
 */

import { SECTORS } from "./snapshot.mjs";
import { COINGECKO_ATTRIBUTION } from "./coingecko.mjs";

export const METHODOLOGY_VERSION = "solpulse-v1.0";

export function computeFdvOverhang({ marketCapUsd, fdvUsd, poolLiquidityUsd }) {
  const mcap = Math.max(Number(marketCapUsd) || 0, 1);
  const fdv = Math.max(Number(fdvUsd) || mcap, mcap);
  const liq = Math.max(Number(poolLiquidityUsd) || 0, 0);

  const fdvToMcap = Number((fdv / mcap).toFixed(2));
  const unlockDilutionPct = Number(
    clamp(((fdv - mcap) / fdv) * 100, 0, 100).toFixed(1)
  );
  const liquidityToFdvPct = Number(
    clamp((liq / fdv) * 100, 0, 100).toFixed(2)
  );
  const liquidityToMcapPct = Number(
    clamp((liq / mcap) * 100, 0, 100).toFixed(2)
  );

  let overhangRisk = "LOW";
  if (fdvToMcap >= 3.5 || unlockDilutionPct >= 70) {
    overhangRisk = "SEVERE";
  } else if (fdvToMcap >= 2.0 || unlockDilutionPct >= 45) {
    overhangRisk = "ELEVATED";
  } else if (fdvToMcap >= 1.35 || unlockDilutionPct >= 25) {
    overhangRisk = "MODERATE";
  }

  return {
    fdvToMcap,
    unlockDilutionPct,
    liquidityToFdvPct,
    liquidityToMcapPct,
    overhangRisk
  };
}

export function scoreToGrade(score) {
  const s = Number(score) || 0;
  if (s >= 90) return "A+";
  if (s >= 84) return "A";
  if (s >= 79) return "A-";
  if (s >= 74) return "B+";
  if (s >= 69) return "B";
  if (s >= 64) return "B-";
  if (s >= 58) return "C+";
  if (s >= 52) return "C";
  if (s >= 46) return "C-";
  if (s >= 36) return "D";
  return "F";
}

export function computeCompositeHealth({
  liquidityToFdvPct,
  poolLiquidityUsd,
  top5Pct,
  top10Pct,
  mintAuthorityActive = false,
  freezeAuthorityActive = false,
  unlockDilutionPct,
  fdvToMcap,
  churnVelocity,
  change24h = 0,
  change7d = 0,
  sector = "DeFi"
}) {
  // Pillar 1: Liquidity Depth Score (0-100, weight 30%)
  // Combines exit liquidity relative to FDV + absolute on-chain pool depth (log scale)
  const ratioComponent = clamp((Math.log10(Math.max(liquidityToFdvPct, 0.05) * 10 + 1) / Math.log10(80)) * 70, 0, 70);
  const absComponent = clamp((Math.log10(Math.max(poolLiquidityUsd, 10_000) / 10_000) / 4.5) * 30, 0, 30);
  const liquidityScore = Math.round(clamp(ratioComponent + absComponent, 0, 100));

  // Pillar 2: Holder Decentralization Score (0-100, weight 25%)
  // Penalizes high top-5 & top-10 concentration + active mint/freeze authority
  // Note: LST protocols require program-controlled mint authority for staking deposits, so apply a smaller penalty
  const concPenalty = Math.max(0, (top10Pct - 20) * 1.15) + Math.max(0, (top5Pct - 15) * 0.75);
  const mintPenalty = mintAuthorityActive ? (sector === "LST" ? 4 : 14) : 0;
  const freezePenalty = freezeAuthorityActive ? 20 : 0;
  const holderScore = Math.round(clamp(100 - concPenalty - mintPenalty - freezePenalty, 0, 100));

  // Pillar 3: FDV Overhang & Supply Score (0-100, weight 25%)
  const dilutionPenalty = unlockDilutionPct * 0.85;
  const multiplePenalty = Math.max(0, (fdvToMcap - 1.2) * 8);
  const fdvScore = Math.round(clamp(100 - dilutionPenalty - multiplePenalty, 0, 100));

  // Pillar 4: Momentum & Stability Score (0-100, weight 20%)
  // Rewards steady volume velocity (0.04 to 0.35) and constructive 7d trend without severe dump/whipsaw
  const churnHealth =
    churnVelocity >= 0.04 && churnVelocity <= 0.45
      ? 72
      : churnVelocity > 0.45
      ? clamp(72 - (churnVelocity - 0.45) * 35, 38, 72)
      : clamp(35 + churnVelocity * 900, 20, 72);
  const trendAdj = clamp(change7d * 0.9, -24, 22);
  const whipsawPenalty = Math.abs(change24h) > 18 ? (Math.abs(change24h) - 18) * 1.1 : 0;
  const momentumScore = Math.round(clamp(churnHealth + trendAdj - whipsawPenalty, 0, 100));

  const compositeScore = Math.round(
    liquidityScore * 0.30 +
      holderScore * 0.25 +
      fdvScore * 0.25 +
      momentumScore * 0.20
  );

  const grade = scoreToGrade(compositeScore);

  return {
    compositeScore,
    grade,
    pillars: {
      liquidity: liquidityScore,
      holders: holderScore,
      fdv: fdvScore,
      momentum: momentumScore
    }
  };
}

export function analyzeUniverse(tokens = []) {
  // Step 1: Compute base metrics per token
  const baseRows = tokens.map((t) => {
    const marketCapUsd = Math.max(Number(t.marketCapUsd) || 0, 1);
    const fdvUsd = Math.max(Number(t.fdvUsd) || marketCapUsd, marketCapUsd);
    const volume24hUsd = Math.max(Number(t.volume24hUsd) || 0, 0);
    const poolLiquidityUsd = Math.max(Number(t.poolLiquidityUsd) || 0, 0);
    const churnVelocity = Number((volume24hUsd / marketCapUsd).toFixed(4));

    const overhang = computeFdvOverhang({
      marketCapUsd,
      fdvUsd,
      poolLiquidityUsd
    });

    const top5Pct = Number(t.holdersBaseline?.top5Pct ?? t.top5Pct ?? 35);
    const top10Pct = Number(t.holdersBaseline?.top10Pct ?? t.top10Pct ?? 50);
    const top20Pct = Number(t.holdersBaseline?.top20Pct ?? t.top20Pct ?? 62);
    const mintAuthorityActive = Boolean(
      t.holdersBaseline?.mintAuthorityActive ?? t.mintAuthorityActive ?? false
    );
    const freezeAuthorityActive = Boolean(
      t.holdersBaseline?.freezeAuthorityActive ?? t.freezeAuthorityActive ?? false
    );

    const health = computeCompositeHealth({
      liquidityToFdvPct: overhang.liquidityToFdvPct,
      poolLiquidityUsd,
      top5Pct,
      top10Pct,
      mintAuthorityActive,
      freezeAuthorityActive,
      unlockDilutionPct: overhang.unlockDilutionPct,
      fdvToMcap: overhang.fdvToMcap,
      churnVelocity,
      change24h: Number(t.change24h) || 0,
      change7d: Number(t.change7d) || 0,
      sector: t.sector
    });

    return {
      ...t,
      marketCapUsd,
      fdvUsd,
      volume24hUsd,
      poolLiquidityUsd,
      churnVelocity,
      top5Pct,
      top10Pct,
      top20Pct,
      mintAuthorityActive,
      freezeAuthorityActive,
      ...overhang,
      ...health
    };
  });

  // Step 2: Z-score Volume-to-MCap Churn Velocity globally and within each Solana sub-sector
  const globalStats = meanAndStd(baseRows.map((r) => r.churnVelocity));
  const sectorStatsMap = new Map();
  for (const sector of SECTORS) {
    const vals = baseRows.filter((r) => r.sector === sector).map((r) => r.churnVelocity);
    sectorStatsMap.set(sector, meanAndStd(vals));
  }

  const enrichedTokens = baseRows
    .map((r) => {
      const sStats = sectorStatsMap.get(r.sector) || globalStats;
      const sectorChurnZScore = Number(computeZ(r.churnVelocity, sStats).toFixed(2));
      const globalChurnZScore = Number(computeZ(r.churnVelocity, globalStats).toFixed(2));
      const churnSignal =
        sectorChurnZScore >= 1.0 || globalChurnZScore >= 1.25
          ? "SURGE"
          : sectorChurnZScore >= 0.35
          ? "ELEVATED"
          : sectorChurnZScore <= -0.8
          ? "DORMANT"
          : "NORMAL";

      const quadrant = classifyQuadrant(r.liquidityToFdvPct, r.top10Pct);

      return {
        ...r,
        sectorChurnZScore,
        globalChurnZScore,
        churnSignal,
        quadrant
      };
    })
    .sort((a, b) => b.compositeScore - a.compositeScore || b.marketCapUsd - a.marketCapUsd);

  // Step 3: Build Sector Rotation Heatmap across all 5 Solana sub-sectors
  const sectorHeatmap = SECTORS.map((sector) => {
    const group = enrichedTokens.filter((t) => t.sector === sector);
    if (group.length === 0) {
      return {
        sector,
        tokenCount: 0,
        totalMarketCapUsd: 0,
        totalVolume24hUsd: 0,
        avgChange24h: 0,
        avgChange7d: 0,
        avgChurnVelocity: 0,
        avgGlobalChurnZ: 0,
        medianFdvToMcap: 1,
        avgTop10Pct: 0,
        avgHealthScore: 0,
        avgGrade: "C",
        rotationScore: 0,
        rotationSignal: "NEUTRAL",
        leaderSymbol: "-"
      };
    }

    const totalMarketCapUsd = group.reduce((s, t) => s + t.marketCapUsd, 0);
    const totalVolume24hUsd = group.reduce((s, t) => s + t.volume24hUsd, 0);
    const avgChange24h = round2(avg(group.map((t) => t.change24h)));
    const avgChange7d = round2(avg(group.map((t) => t.change7d)));
    const avgChurnVelocity = Number(avg(group.map((t) => t.churnVelocity)).toFixed(4));
    const avgGlobalChurnZ = round2(avg(group.map((t) => t.globalChurnZScore)));
    const medianFdvToMcap = round2(median(group.map((t) => t.fdvToMcap)));
    const avgTop10Pct = round2(avg(group.map((t) => t.top10Pct)));
    const avgHealthScore = Math.round(avg(group.map((t) => t.compositeScore)));

    // Rotation score combines 7d momentum + 24h acceleration + volume churn z-score
    const rotationScore = round2(avgChange7d * 0.45 + avgChange24h * 0.8 + avgGlobalChurnZ * 8.5);
    let rotationSignal = "NEUTRAL";
    if (rotationScore >= 12) rotationSignal = "INFLOW LEADER";
    else if (rotationScore >= 5) rotationSignal = "ROTATING IN";
    else if (rotationScore <= -2) rotationSignal = "COOLING";

    const leader = [...group].sort((a, b) => b.change7d - a.change7d)[0];

    return {
      sector,
      tokenCount: group.length,
      totalMarketCapUsd,
      totalVolume24hUsd,
      avgChange24h,
      avgChange7d,
      avgChurnVelocity,
      avgGlobalChurnZ,
      medianFdvToMcap,
      avgTop10Pct,
      avgHealthScore,
      avgGrade: scoreToGrade(avgHealthScore),
      rotationScore,
      rotationSignal,
      leaderSymbol: leader?.symbol || "-"
    };
  }).sort((a, b) => b.rotationScore - a.rotationScore);

  // Step 4: Summary KPIs
  const summary = {
    trackedTokens: enrichedTokens.length,
    totalMarketCapUsd: enrichedTokens.reduce((s, t) => s + t.marketCapUsd, 0),
    totalFdvUsd: enrichedTokens.reduce((s, t) => s + t.fdvUsd, 0),
    totalVolume24hUsd: enrichedTokens.reduce((s, t) => s + t.volume24hUsd, 0),
    totalPoolLiquidityUsd: enrichedTokens.reduce((s, t) => s + t.poolLiquidityUsd, 0),
    medianFdvToMcap: round2(median(enrichedTokens.map((t) => t.fdvToMcap))),
    avgUnlockDilutionPct: round2(avg(enrichedTokens.map((t) => t.unlockDilutionPct))),
    avgTop10ConcentrationPct: round2(avg(enrichedTokens.map((t) => t.top10Pct))),
    avgCompositeScore: Math.round(avg(enrichedTokens.map((t) => t.compositeScore))),
    topRotatingSector: sectorHeatmap[0]?.sector || "DeFi",
    topRotatingSignal: sectorHeatmap[0]?.rotationSignal || "NEUTRAL",
    topGradedSymbol: enrichedTokens[0]?.symbol || "JitoSOL",
    gradeDistribution: countGrades(enrichedTokens)
  };

  return {
    methodologyVersion: METHODOLOGY_VERSION,
    summary,
    sectorHeatmap,
    tokens: enrichedTokens
  };
}

function classifyQuadrant(liquidityToFdvPct, top10Pct) {
  const deepLiquidity = liquidityToFdvPct >= 2.2;
  const distributed = top10Pct < 48;
  if (deepLiquidity && distributed) return "Institutional Depth";
  if (deepLiquidity && !distributed) return "Deep / Concentrated";
  if (!deepLiquidity && distributed) return "Thin Float / Watch";
  return "High-Risk Long Tail";
}

function countGrades(tokens) {
  const buckets = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  for (const t of tokens) {
    const letter = t.grade?.[0] || "C";
    if (letter in buckets) buckets[letter]++;
  }
  return buckets;
}

export function toCsv(tokens = []) {
  const headers = [
    "symbol",
    "name",
    "sector",
    "mint",
    "price_usd",
    "change_24h_pct",
    "change_7d_pct",
    "market_cap_usd",
    "fdv_usd",
    "volume_24h_usd",
    "pool_liquidity_usd",
    "fdv_to_mcap",
    "unlock_dilution_pct",
    "liquidity_to_fdv_pct",
    "churn_velocity",
    "sector_churn_zscore",
    "churn_signal",
    "top5_holder_pct",
    "top10_holder_pct",
    "mint_authority_active",
    "composite_score",
    "health_grade",
    "quadrant",
    "data_origin",
    "attribution"
  ];

  const lines = [headers.join(",")];
  for (const t of tokens) {
    const row = [
      t.symbol,
      t.name,
      t.sector,
      t.mint,
      t.priceUsd,
      t.change24h,
      t.change7d,
      t.marketCapUsd,
      t.fdvUsd,
      t.volume24hUsd,
      t.poolLiquidityUsd,
      t.fdvToMcap,
      t.unlockDilutionPct,
      t.liquidityToFdvPct,
      t.churnVelocity,
      t.sectorChurnZScore,
      t.churnSignal,
      t.top5Pct,
      t.top10Pct,
      t.mintAuthorityActive,
      t.compositeScore,
      t.grade,
      t.quadrant,
      t.dataOrigin || "snapshot",
      COINGECKO_ATTRIBUTION.label
    ].map(csvEscape);
    lines.push(row.join(","));
  }
  return lines.join("\n") + "\n";
}

export function toJsonExport(atlasPayload) {
  return {
    product: "SolPulse Atlas",
    methodologyVersion: METHODOLOGY_VERSION,
    exportedAt: new Date().toISOString(),
    attribution: COINGECKO_ATTRIBUTION,
    solana: atlasPayload.solana || null,
    summary: atlasPayload.summary,
    sectorHeatmap: atlasPayload.sectorHeatmap,
    tokens: atlasPayload.tokens
  };
}

function csvEscape(val) {
  const s = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function meanAndStd(values) {
  if (!values.length) return { mean: 0, std: 1 };
  const m = avg(values);
  const variance = avg(values.map((v) => (v - m) ** 2));
  const std = Math.sqrt(variance);
  return { mean: m, std: std > 1e-6 ? std : 1 };
}

function computeZ(value, stats) {
  return (value - stats.mean) / (stats.std || 1);
}

function avg(arr) {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + Number(b || 0), 0) / arr.length;
}

function median(arr) {
  if (!arr.length) return 0;
  const sorted = [...arr].map(Number).sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function round2(n) {
  return Number((Number(n) || 0).toFixed(2));
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
