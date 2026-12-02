/**
 * SolPulse Atlas — Client Workbench (Vanilla ES2022, Zero External Dependencies)
 * Strictly zero localStorage/cookie persistence for API keys.
 */

const state = {
  atlas: null,
  activeTab: "atlas",
  selectedSymbol: "JUP",
  selectedSector: "ALL",
  searchQuery: "",
  sortKey: "compositeScore",
  sortDir: "desc",
  mintData: null,
  cardSymbol: "JUP"
};

const QUICK_SYMBOLS = ["JUP", "RAY", "JTO", "BONK", "DRIFT", "HNT", "PYTH", "WIF", "KMNO", "JitoSOL"];

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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
  return `$${num.toFixed(6)}`;
}

function fmtNum(n) {
  const num = Number(n) || 0;
  if (num >= 1e12) return `${(num / 1e12).toFixed(2)}T`;
  if (num >= 1e9) return `${(num / 1e9).toFixed(2)}B`;
  if (num >= 1e6) return `${(num / 1e6).toFixed(2)}M`;
  if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`;
  return num.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function fmtPct(n, decimals = 2) {
  const num = Number(n) || 0;
  return `${num >= 0 ? "+" : ""}${num.toFixed(decimals)}%`;
}

function gradeClass(grade) {
  const g = String(grade || "C")[0];
  if (g === "A") return "g-a";
  if (g === "B") return "g-b";
  if (g === "C") return "g-c";
  return "g-d";
}

function gradeColor(grade) {
  const g = String(grade || "C")[0];
  if (g === "A") return "#34d399";
  if (g === "B") return "#38bdf8";
  if (g === "C") return "#fbbf24";
  return "#fb7185";
}

/* ---------------- Navigation ---------------- */

function switchTab(tab, opts = {}) {
  if (!["atlas", "mint", "card"].includes(tab)) tab = "atlas";
  state.activeTab = tab;

  $$(".nav-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  });
  $$(".view").forEach((view) => {
    view.classList.toggle("active", view.id === `view-${tab}`);
  });

  if (tab === "mint") {
    const target = opts.mint || state.mintData?.mint?.mint || state.selectedSymbol || "JUP";
    if (opts.mint || !state.mintData) {
      inspectMint(target);
    }
  } else if (tab === "card") {
    const sym = opts.symbol || state.cardSymbol || state.selectedSymbol || "JUP";
    selectCardSymbol(sym);
  }
}

/* ---------------- Atlas Loading & Rendering ---------------- */

async function loadAtlas() {
  const res = await fetch("/api/atlas");
  if (!res.ok) throw new Error(`HTTP ${res.status} loading /api/atlas`);
  const data = await res.json();
  state.atlas = data;

  const slotStr = Number(data.solana?.slot || 0).toLocaleString("en-US");
  const tierLabel = (data.coingecko?.tier || "public").toUpperCase();
  const srcLabel =
    data.source === "live"
      ? "LIVE"
      : data.source === "hybrid"
      ? "HYBRID"
      : "SNAPSHOT";

  $("#telemetryText").textContent = `CoinGecko ${tierLabel} (${srcLabel}) • Slot #${slotStr}`;
  $("#methodologyChip").textContent = data.methodologyVersion || "solpulse-v1.0";
  $("#poolsSourceChip").textContent = data.coingecko?.poolsLive ? "LIVE ONCHAIN POOLS" : "SOLANA DEX POOLS";

  renderKpis(data);
  renderQuadrantScatter(data.tokens);
  renderSelectedBar(state.selectedSymbol);
  renderSectorHeatmap(data.sectorHeatmap);
  renderPools(data.pools);
  renderSectorFilterPills(data.sectorHeatmap);
  renderTable();
  populateCardControls(data.tokens);
  populateMintChips(data.tokens);
}

function renderKpis(data) {
  const s = data.summary;
  $("#kpiMcap").textContent = fmtUsd(s.totalMarketCapUsd);
  $("#kpiMcapSub").textContent = `${s.trackedTokens} SPL tokens • 24h Vol ${fmtUsd(s.totalVolume24hUsd)}`;

  $("#kpiFdv").textContent = `${s.medianFdvToMcap}x`;
  $("#kpiFdvSub").textContent = `Avg unlock dilution ${s.avgUnlockDilutionPct}% • FDV ${fmtUsd(s.totalFdvUsd)}`;

  $("#kpiTop10").textContent = `${s.avgTop10ConcentrationPct}%`;
  $("#kpiTop10Sub").textContent = `Mean Health ${s.avgCompositeScore}/100 • Top: ${s.topGradedSymbol}`;

  $("#kpiSector").textContent = s.topRotatingSector;
  $("#kpiSectorSub").textContent = `Signal: ${s.topRotatingSignal} • 5 Solana sub-sectors`;
}

function renderQuadrantScatter(tokens) {
  const svg = $("#quadrantSvg");
  const W = 680;
  const H = 330;
  const pad = { top: 24, right: 24, bottom: 38, left: 54 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  // X: log10(liquidityToFdvPct) from 0.25% to 20%
  const minLogX = Math.log10(0.25);
  const maxLogX = Math.log10(20);
  const xPos = (liqPct) => {
    const clamped = Math.max(0.25, Math.min(20, Number(liqPct) || 0.25));
    const norm = (Math.log10(clamped) - minLogX) / (maxLogX - minLogX);
    return pad.left + norm * plotW;
  };

  // Y: top10Pct from 20% (top = healthiest) to 82% (bottom = most concentrated)
  const minY = 20;
  const maxY = 82;
  const yPos = (top10) => {
    const clamped = Math.max(minY, Math.min(maxY, Number(top10) || 50));
    const norm = (clamped - minY) / (maxY - minY);
    return pad.top + norm * plotH;
  };

  const midX = xPos(2.2);
  const midY = yPos(48);

  const xTicks = [0.3, 1, 2.2, 5, 15];
  const yTicks = [25, 40, 55, 70];

  const maxVol = Math.max(...tokens.map((t) => t.volume24hUsd), 1);
  const radiusFor = (vol) => 6.5 + Math.sqrt(Math.max(vol, 0) / maxVol) * 13;

  let markup = `
    <!-- Quadrant Backgrounds -->
    <rect x="${midX}" y="${pad.top}" width="${pad.left + plotW - midX}" height="${midY - pad.top}" fill="rgba(20, 241, 149, 0.055)"/>
    <rect x="${pad.left}" y="${midY}" width="${midX - pad.left}" height="${pad.top + plotH - midY}" fill="rgba(251, 113, 133, 0.055)"/>

    <!-- Grid Lines -->
    ${xTicks
      .map((val) => {
        const x = xPos(val).toFixed(1);
        return `
          <line x1="${x}" y1="${pad.top}" x2="${x}" y2="${pad.top + plotH}" stroke="#1e2d4a" stroke-dasharray="3,4" stroke-width="1"/>
          <text x="${x}" y="${H - 18}" fill="#64748b" font-size="10" text-anchor="middle" class="mono">${val}%</text>
        `;
      })
      .join("")}
    ${yTicks
      .map((val) => {
        const y = yPos(val).toFixed(1);
        return `
          <line x1="${pad.left}" y1="${y}" x2="${pad.left + plotW}" y2="${y}" stroke="#1e2d4a" stroke-dasharray="3,4" stroke-width="1"/>
          <text x="${pad.left - 8}" y="${Number(y) + 3}" fill="#64748b" font-size="10" text-anchor="end" class="mono">${val}%</text>
        `;
      })
      .join("")}

    <!-- Quadrant Dividers -->
    <line x1="${midX.toFixed(1)}" y1="${pad.top}" x2="${midX.toFixed(1)}" y2="${pad.top + plotH}" stroke="#334155" stroke-width="1.3"/>
    <line x1="${pad.left}" y1="${midY.toFixed(1)}" x2="${pad.left + plotW}" y2="${midY.toFixed(1)}" stroke="#334155" stroke-width="1.3"/>

    <!-- Quadrant Labels -->
    <text x="${pad.left + plotW - 8}" y="${pad.top + 15}" fill="#34d399" font-size="10" font-weight="700" text-anchor="end" opacity="0.9">INSTITUTIONAL DEPTH (DEEP + DISTRIBUTED)</text>
    <text x="${pad.left + 8}" y="${pad.top + 15}" fill="#38bdf8" font-size="10" font-weight="700" opacity="0.85">THIN FLOAT / WATCH</text>
    <text x="${pad.left + plotW - 8}" y="${pad.top + plotH - 8}" fill="#fbbf24" font-size="10" font-weight="700" text-anchor="end" opacity="0.85">DEEP / CONCENTRATED</text>
    <text x="${pad.left + 8}" y="${pad.top + plotH - 8}" fill="#fb7185" font-size="10" font-weight="700" opacity="0.9">HIGH-RISK LONG TAIL</text>

    <!-- Axis Titles -->
    <text x="${pad.left + plotW / 2}" y="${H - 4}" fill="#94a3b8" font-size="10.5" font-weight="600" text-anchor="middle">Liquidity-to-FDV Depth Ratio (log scale) →</text>
    <text x="14" y="${pad.top + plotH / 2}" fill="#94a3b8" font-size="10.5" font-weight="600" text-anchor="middle" transform="rotate(-90 14 ${pad.top + plotH / 2})">← Lower Top-10 Holder Concentration %</text>
  `;

  // Sort larger bubbles behind smaller ones for easy clicking + nudge overlapping labels
  const sortedNodes = [...tokens].sort((a, b) => b.volume24hUsd - a.volume24hUsd);
  const placedLabels = [];

  for (const t of sortedNodes) {
    const cx = xPos(t.liquidityToFdvPct);
    const cy = yPos(t.top10Pct);
    const r = radiusFor(t.volume24hUsd);
    const color = gradeColor(t.grade);
    const isSel = t.symbol === state.selectedSymbol;
    let labelX = cx;
    let labelY = cy - r - 4 < pad.top + 10 ? cy + r + 11 : cy - r - 4;

    for (const prev of placedLabels) {
      if (Math.abs(labelX - prev.x) < 34 && Math.abs(labelY - prev.y) < 12) {
        labelY = cy + r + 11;
        if (Math.abs(labelY - prev.y) < 12) {
          labelX = cx + (cx > midX ? 18 : -18);
        }
      }
    }
    placedLabels.push({ x: labelX, y: labelY });

    markup += `
      <g class="scatter-node" data-symbol="${esc(t.symbol)}">
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}"
                fill="${color}" fill-opacity="${isSel ? "0.42" : "0.24"}"
                stroke="${isSel ? "#ffffff" : color}" stroke-width="${isSel ? "2.4" : "1.5"}"/>
        <text x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}" fill="${isSel ? "#ffffff" : "#e2e8f0"}"
              font-size="${isSel ? "11" : "9.5"}" font-weight="${isSel ? "800" : "700"}" text-anchor="middle">${esc(t.symbol)}</text>
      </g>
    `;
  }

  svg.innerHTML = markup;

  const tooltip = $("#scatterTooltip");
  const wrap = $("#scatterWrap");

  svg.querySelectorAll(".scatter-node").forEach((node) => {
    const sym = node.dataset.symbol;
    const token = tokens.find((x) => x.symbol === sym);
    if (!token) return;

    node.addEventListener("mouseenter", (e) => {
      tooltip.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <strong>${esc(token.name)} (${esc(token.symbol)})</strong>
          <span class="grade-badge ${gradeClass(token.grade)}">${esc(token.grade)}</span>
        </div>
        <div class="mono" style="font-size:11px;color:#cbd5e1;">
          Price: ${fmtPrice(token.priceUsd)} (${fmtPct(token.change24h)})<br>
          Liq/FDV: ${token.liquidityToFdvPct}% • Overhang: ${token.fdvToMcap}x<br>
          Top-10 Holders: ${token.top10Pct}% • Churn Z: ${token.sectorChurnZScore >= 0 ? "+" : ""}${token.sectorChurnZScore}σ
        </div>
        <div style="font-size:10px;color:#22d3ee;margin-top:4px;">Click to select &amp; inspect</div>
      `;
      tooltip.classList.remove("hidden");
      positionTooltip(e, wrap, tooltip);
    });

    node.addEventListener("mousemove", (e) => positionTooltip(e, wrap, tooltip));
    node.addEventListener("mouseleave", () => tooltip.classList.add("hidden"));

    node.addEventListener("click", () => {
      state.selectedSymbol = sym;
      renderQuadrantScatter(state.atlas.tokens);
      renderSelectedBar(sym);
    });
  });
}

function positionTooltip(e, wrap, tooltip) {
  const rect = wrap.getBoundingClientRect();
  let left = e.clientX - rect.left + 14;
  let top = e.clientY - rect.top - 12;
  if (left + 220 > rect.width) left = Math.max(8, left - 240);
  if (top + 100 > rect.height) top = Math.max(8, rect.height - 108);
  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
}

function renderSelectedBar(symbol) {
  const token = state.atlas?.tokens?.find((t) => t.symbol === symbol);
  if (!token) return;

  $("#selectedInfo").innerHTML = `
    <strong>${esc(token.name)} ($${esc(token.symbol)})</strong>
    <span class="grade-badge ${gradeClass(token.grade)}" style="margin:0 6px;">${esc(token.grade)} (${token.compositeScore})</span>
    <span class="mono">Liq/FDV ${token.liquidityToFdvPct}% • Overhang ${token.fdvToMcap}x • Top-10 ${token.top10Pct}% • Churn ${token.sectorChurnZScore >= 0 ? "+" : ""}${token.sectorChurnZScore}σ</span>
  `;

  $("#selectedActions").innerHTML = `
    <button class="btn btn-secondary btn-sm" id="selInspectBtn">Inspect SPL Mint</button>
    <button class="btn btn-primary btn-sm" id="selCardBtn">Media Card →</button>
  `;

  $("#selInspectBtn").addEventListener("click", () => switchTab("mint", { mint: token.mint }));
  $("#selCardBtn").addEventListener("click", () => switchTab("card", { symbol: token.symbol }));
}

function renderSectorHeatmap(sectors) {
  const container = $("#sectorHeatmap");
  container.innerHTML = sectors
    .map((s) => {
      const sigClass =
        s.rotationSignal === "INFLOW LEADER"
          ? "sig-leader"
          : s.rotationSignal === "ROTATING IN"
          ? "sig-rotating"
          : s.rotationSignal === "COOLING"
          ? "sig-cooling"
          : "sig-neutral";
      const ch7Class = s.avgChange7d >= 0 ? "pos" : "neg";
      const zSign = s.avgGlobalChurnZ >= 0 ? "+" : "";
      return `
        <div class="heat-row" data-sector="${esc(s.sector)}" title="Click to filter table to ${esc(s.sector)}">
          <div>
            <div class="heat-sector">${esc(s.sector)}</div>
            <div class="heat-sub">${s.tokenCount} assets • ${esc(s.leaderSymbol)}</div>
          </div>
          <div>
            <span class="heat-signal ${sigClass}">${esc(s.rotationSignal)}</span>
            <div class="heat-sub mono">FDV/MC ${s.medianFdvToMcap}x • Top10 ${s.avgTop10Pct}%</div>
          </div>
          <div class="mono ${ch7Class}" style="text-align:right;font-weight:700;">
            ${fmtPct(s.avgChange7d, 1)}
            <div class="heat-sub">7d avg</div>
          </div>
          <div class="mono" style="text-align:right;color:#a78bfa;font-weight:700;">
            ${zSign}${s.avgGlobalChurnZ}σ
            <div class="heat-sub">churn z</div>
          </div>
          <div style="text-align:right;">
            <span class="grade-badge ${gradeClass(s.avgGrade)}">${esc(s.avgGrade)}</span>
          </div>
        </div>
      `;
    })
    .join("");

  container.querySelectorAll(".heat-row").forEach((row) => {
    row.addEventListener("click", () => {
      const sec = row.dataset.sector;
      state.selectedSector = state.selectedSector === sec ? "ALL" : sec;
      renderSectorFilterPills(state.atlas.sectorHeatmap);
      renderTable();
    });
  });
}

function renderPools(pools) {
  const grid = $("#poolsGrid");
  grid.innerHTML = pools
    .slice(0, 6)
    .map((p) => {
      const chClass = Number(p.priceChange24h) >= 0 ? "pos" : "neg";
      const catChip =
        p.category === "new"
          ? `<span class="chip chip-amber">NEW</span>`
          : `<span class="chip chip-cyan">HOT</span>`;
      return `
        <div class="pool-card">
          <div class="pool-top">
            <span>${esc(p.name)}</span>
            ${catChip}
          </div>
          <div class="pool-meta mono">
            <span>${esc(p.dex)}</span>
            <span class="${chClass}">${fmtPct(p.priceChange24h, 1)}</span>
          </div>
          <div class="pool-meta mono">
            <span>Liq ${fmtUsd(p.reserveUsd)}</span>
            <span>Vol ${fmtUsd(p.volume24hUsd)}</span>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderSectorFilterPills(sectors) {
  const list = ["ALL", ...sectors.map((s) => s.sector)];
  const wrap = $("#sectorFilterPills");
  wrap.innerHTML = list
    .map(
      (sec) =>
        `<button class="filter-pill ${state.selectedSector === sec ? "active" : ""}" data-sector="${esc(sec)}">${esc(sec)}</button>`
    )
    .join("");

  wrap.querySelectorAll(".filter-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedSector = btn.dataset.sector;
      renderSectorFilterPills(state.atlas.sectorHeatmap);
      renderTable();
    });
  });
}

function buildMiniSparkSvg(values, change7d) {
  const nums = Array.isArray(values) && values.length >= 2 ? values : [1, 1];
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const pts = nums
    .map((v, i) => {
      const x = (i / (nums.length - 1)) * 64 + 2;
      const y = 20 - ((v - min) / span) * 16;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const color = Number(change7d) >= 0 ? "#14f195" : "#fb7185";
  return `<svg class="mini-spark" viewBox="0 0 68 22"><polyline fill="none" stroke="${color}" stroke-width="1.8" points="${pts}"/></svg>`;
}

function renderTable() {
  if (!state.atlas) return;
  const q = state.searchQuery.trim().toLowerCase();
  const rows = state.atlas.tokens
    .filter((t) => {
      if (state.selectedSector !== "ALL" && t.sector !== state.selectedSector) return false;
      if (!q) return true;
      return (
        t.symbol.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.mint.toLowerCase().includes(q) ||
        t.sector.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const k = state.sortKey;
      const av = a[k];
      const bv = b[k];
      const mult = state.sortDir === "asc" ? 1 : -1;
      if (typeof av === "string") return av.localeCompare(bv) * mult;
      return ((Number(av) || 0) - (Number(bv) || 0)) * mult;
    });

  const tbody = $("#atlasTableBody");
  tbody.innerHTML = rows
    .map((t) => {
      const ch7Class = t.change7d >= 0 ? "pos" : "neg";
      const ch24Class = t.change24h >= 0 ? "pos" : "neg";
      const zSign = t.sectorChurnZScore >= 0 ? "+" : "";
      const zColor =
        t.churnSignal === "SURGE"
          ? "#34d399"
          : t.churnSignal === "ELEVATED"
          ? "#22d3ee"
          : t.churnSignal === "DORMANT"
          ? "#64748b"
          : "#cbd5e1";

      return `
        <tr>
          <td>
            <div class="asset-cell">
              <div>
                <span class="asset-sym">${esc(t.symbol)}</span>
                ${t.trending ? `<span class="trend-tag">TRENDING</span>` : ""}
                <div class="asset-name">${esc(t.name)}</div>
              </div>
            </div>
          </td>
          <td><span class="chip chip-muted">${esc(t.sector)}</span></td>
          <td class="num mono">${fmtPrice(t.priceUsd)}</td>
          <td class="num mono">
            <div class="${ch7Class}" style="font-weight:700;">${fmtPct(t.change7d, 1)}</div>
            <div class="${ch24Class}" style="font-size:10.5px;">24h ${fmtPct(t.change24h, 1)}</div>
          </td>
          <td>${buildMiniSparkSvg(t.sparkline7d, t.change7d)}</td>
          <td class="num mono">
            <div>${fmtUsd(t.marketCapUsd)}</div>
            <div class="muted" style="font-size:10.5px;">FDV ${fmtUsd(t.fdvUsd)}</div>
          </td>
          <td class="num mono" style="color:#22d3ee;font-weight:700;">${t.liquidityToFdvPct}%</td>
          <td class="num mono">
            <div>${t.fdvToMcap}x</div>
            <div class="muted" style="font-size:10.5px;">${t.unlockDilutionPct}% locked</div>
          </td>
          <td class="num mono" style="color:${zColor};font-weight:700;">
            ${zSign}${t.sectorChurnZScore}σ
            <div class="muted" style="font-size:9.5px;">${esc(t.churnSignal)}</div>
          </td>
          <td class="num mono">${t.top10Pct}%</td>
          <td class="num">
            <span class="grade-badge ${gradeClass(t.grade)}" title="Score ${t.compositeScore}/100">${esc(t.grade)}</span>
          </td>
          <td>
            <div class="row-actions">
              <button class="btn btn-ghost btn-sm js-mint-btn" data-mint="${esc(t.mint)}">Mint</button>
              <button class="btn btn-secondary btn-sm js-card-btn" data-symbol="${esc(t.symbol)}">Card</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll(".js-mint-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab("mint", { mint: btn.dataset.mint }));
  });
  tbody.querySelectorAll(".js-card-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab("card", { symbol: btn.dataset.symbol }));
  });
}

/* ---------------- Tab 2: Live SPL Mint Inspector ---------------- */

function populateMintChips(tokens) {
  const wrap = $("#mintQuickChips");
  const list = QUICK_SYMBOLS.map((sym) => tokens.find((t) => t.symbol === sym)).filter(Boolean);
  wrap.innerHTML =
    `<span style="font-size:11px;color:#64748b;margin-right:2px;">Quick SPL Mints:</span>` +
    list
      .map(
        (t) =>
          `<button type="button" class="quick-chip" data-mint="${esc(t.mint)}" data-symbol="${esc(t.symbol)}">${esc(t.symbol)}</button>`
      )
      .join("");

  wrap.querySelectorAll(".quick-chip").forEach((chip) => {
    chip.addEventListener("click", () => inspectMint(chip.dataset.mint));
  });
}

async function inspectMint(target) {
  const clean = String(target || "").trim();
  if (!clean) return;

  $("#mintInput").value = clean;
  $("#mintErrorBanner").classList.add("hidden");
  $("#mintSubmitBtn").textContent = "Querying RPC…";
  $("#mintSubmitBtn").disabled = true;

  try {
    const res = await fetch(`/api/mint/${encodeURIComponent(clean)}`);
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    state.mintData = data;
    renderMintInspection(data);
  } catch (err) {
    const banner = $("#mintErrorBanner");
    banner.textContent = `SPL Mint Inspector Error: ${err.message}`;
    banner.classList.remove("hidden");
  } finally {
    $("#mintSubmitBtn").textContent = "Inspect Live RPC";
    $("#mintSubmitBtn").disabled = false;
  }
}

function renderMintInspection(payload) {
  const m = payload.mint;
  const assess = payload.liveAssessment;
  const market = payload.market;

  $("#mintQuickChips")
    .querySelectorAll(".quick-chip")
    .forEach((c) => c.classList.toggle("active", c.dataset.mint === m.mint));

  $("#mintTokenTitle").textContent = `${m.name} ($${m.symbol})`;
  $("#mintSectorBadge").textContent = m.sector || "Long-Tail SPL";
  $("#mintSourceBadge").textContent =
    m.source === "live-rpc"
      ? `LIVE SOLANA RPC (${m.latencyMs}ms)`
      : "SOLANA BASELINE FALLBACK";
  $("#mintAddressLine").textContent = `SPL Mint: ${m.mint}`;

  const gradeEl = $("#mintGradeBadge");
  gradeEl.textContent = assess?.grade || "—";
  gradeEl.className = `grade-pill-lg ${gradeClass(assess?.grade)}`;

  $("#mintTop5").textContent = `${m.top5Pct}%`;
  $("#mintTop10").textContent = `${m.top10Pct}%`;
  $("#mintConcTier").textContent = m.concentrationTier;
  $("#mintHhi").textContent = Number(m.hhiIndex || 0).toLocaleString("en-US");
  $("#mintSupply").textContent = fmtNum(m.totalSupply);
  $("#mintCircPct").textContent = `Circulating: ${m.circulatingPct}% • Decimals: ${m.decimals}`;
  $("#mintSlotChip").textContent = `SLOT #${Number(m.slot || 0).toLocaleString("en-US")}`;

  const mintAuthChip = m.mintAuthorityActive
    ? `<span class="chip chip-amber">ACTIVE</span>`
    : `<span class="chip chip-emerald">RENOUNCED</span>`;
  const freezeAuthChip = m.freezeAuthorityActive
    ? `<span class="chip chip-rose">ACTIVE</span>`
    : `<span class="chip chip-emerald">RENOUNCED</span>`;

  $("#mintAuditGrid").innerHTML = `
    <div class="audit-item"><span>Mint Authority</span>${mintAuthChip}</div>
    <div class="audit-item"><span>Freeze Authority</span>${freezeAuthChip}</div>
    <div class="audit-item"><span>Token Program</span><span class="mono">${esc(m.tokenProgram)}</span></div>
    <div class="audit-item"><span>RPC Node</span><span class="mono">${esc(m.rpcUrl)}</span></div>
  `;

  if (market) {
    $("#mintMarketGrid").innerHTML = `
      <div class="audit-item"><span>CoinGecko Spot</span><strong class="mono">${fmtPrice(market.priceUsd)}</strong></div>
      <div class="audit-item"><span>Market Cap / FDV</span><strong class="mono">${fmtUsd(market.marketCapUsd)} / ${fmtUsd(market.fdvUsd)}</strong></div>
      <div class="audit-item"><span>Liquidity / FDV</span><strong class="mono" style="color:#22d3ee;">${assess.liquidityToFdvPct}% (${assess.fdvToMcap}x)</strong></div>
      <div class="audit-item"><span>Unlock Dilution</span><strong class="mono" style="color:#fbbf24;">${assess.unlockDilutionPct}% (${esc(assess.overhangRisk)})</strong></div>
    `;
  } else {
    $("#mintMarketGrid").innerHTML = `
      <div class="audit-item"><span>Universe Status</span><span class="chip chip-cyan">Custom Mainnet Mint</span></div>
      <div class="audit-item"><span>Top-20 Share</span><strong class="mono">${m.top20Pct}%</strong></div>
    `;
  }

  renderHoldersBarChart(m.largestAccounts || []);
  renderPillars(assess?.pillars || {});

  $("#mintToCardBtn").onclick = () => {
    if (market) {
      switchTab("card", { symbol: market.symbol });
    } else {
      switchTab("card", { symbol: "JUP" });
    }
  };
}

function renderHoldersBarChart(accounts) {
  const svg = $("#holdersBarSvg");
  const W = 600;
  const rowH = 23;
  const topPad = 8;
  const labelW = 148;
  const barMaxW = 320;
  const maxPct = Math.max(...accounts.map((a) => a.pct), 10);

  let cumulative = 0;
  const rows = accounts.slice(0, 10).map((a, idx) => {
    cumulative = Number((cumulative + a.pct).toFixed(1));
    const y = topPad + idx * rowH;
    const barW = Math.max(4, Math.round((a.pct / maxPct) * barMaxW));
    const shortAddr =
      a.address.length > 14
        ? `${a.address.slice(0, 6)}…${a.address.slice(-4)}`
        : a.address;
    const barColor = idx < 3 ? "#fbbf24" : idx < 5 ? "#22d3ee" : "#34d399";
    return `
      <text x="10" y="${y + 14}" fill="#64748b" font-size="10.5" class="mono">#${String(idx + 1).padStart(2, "0")}</text>
      <text x="36" y="${y + 14}" fill="#cbd5e1" font-size="11" class="mono">${esc(shortAddr)}</text>
      <rect x="${labelW}" y="${y + 4}" width="${barMaxW}" height="12" rx="4" fill="#0f172a"/>
      <rect x="${labelW}" y="${y + 4}" width="${barW}" height="12" rx="4" fill="${barColor}" opacity="0.88"/>
      <text x="${labelW + barMaxW + 12}" y="${y + 14}" fill="#f8fafc" font-size="11" font-weight="700" class="mono">${a.pct.toFixed(2)}%</text>
      <text x="${W - 8}" y="${y + 14}" fill="#64748b" font-size="10" text-anchor="end" class="mono">Σ ${cumulative}%</text>
    `;
  });

  svg.innerHTML = rows.join("");
}

function renderPillars(pillars) {
  const items = [
    { name: "Liquidity (30%)", val: pillars.liquidity ?? 0, color: "#22d3ee" },
    { name: "Holders (25%)", val: pillars.holders ?? 0, color: "#34d399" },
    { name: "FDV & Unlock (25%)", val: pillars.fdv ?? 0, color: "#a78bfa" },
    { name: "Momentum (20%)", val: pillars.momentum ?? 0, color: "#fbbf24" }
  ];
  $("#mintPillarsList").innerHTML = items
    .map(
      (p) => `
      <div class="pillar-row">
        <span>${esc(p.name)}</span>
        <div class="pillar-track">
          <div class="pillar-fill" style="width:${Math.max(0, Math.min(100, p.val))}%;background:${p.color};"></div>
        </div>
        <strong class="mono" style="text-align:right;">${p.val}/100</strong>
      </div>
    `
    )
    .join("");
}

/* ---------------- Tab 3: Media Card Studio ---------------- */

function populateCardControls(tokens) {
  const select = $("#cardSymbolSelect");
  select.innerHTML = tokens
    .map(
      (t) =>
        `<option value="${esc(t.symbol)}">${esc(t.symbol)} — ${esc(t.name)} (${esc(t.grade)})</option>`
    )
    .join("");

  const chipsWrap = $("#cardQuickChips");
  const quickList = QUICK_SYMBOLS.map((sym) => tokens.find((t) => t.symbol === sym)).filter(Boolean);
  chipsWrap.innerHTML =
    `<span style="font-size:11px;color:#64748b;margin-right:2px;">Featured Briefs:</span>` +
    quickList
      .map(
        (t) =>
          `<button type="button" class="quick-chip" data-symbol="${esc(t.symbol)}">${esc(t.symbol)} (${esc(t.grade)})</button>`
      )
      .join("");

  chipsWrap.querySelectorAll(".quick-chip").forEach((btn) => {
    btn.addEventListener("click", () => selectCardSymbol(btn.dataset.symbol));
  });

  selectCardSymbol(state.cardSymbol || tokens[0]?.symbol || "JUP");
}

function selectCardSymbol(symbol) {
  const token =
    state.atlas?.tokens?.find((t) => t.symbol.toLowerCase() === String(symbol).toLowerCase()) ||
    state.atlas?.tokens?.[0];
  if (!token) return;

  state.cardSymbol = token.symbol;
  $("#cardSymbolSelect").value = token.symbol;
  $("#cardQuickChips")
    .querySelectorAll(".quick-chip")
    .forEach((c) => c.classList.toggle("active", c.dataset.symbol === token.symbol));

  const cardUrl = `/api/card/${encodeURIComponent(token.symbol)}.svg`;
  $("#cardPreviewImg").src = `${cardUrl}?t=${Date.now()}`;
  $("#cardEndpointCode").textContent = `GET ${cardUrl}`;

  const zSign = token.sectorChurnZScore >= 0 ? "+" : "";
  $("#shareBlurbText").value =
    `SolPulse Atlas Research Brief — ${token.name} ($${token.symbol}) [${token.sector}]\n\n` +
    `• Composite Health Grade: ${token.grade} (${token.compositeScore}/100)\n` +
    `• Spot: ${fmtPrice(token.priceUsd)} (${fmtPct(token.change24h)} 24h | ${fmtPct(token.change7d)} 7d)\n` +
    `• Liquidity / FDV Depth: ${token.liquidityToFdvPct}% (FDV/MCap ${token.fdvToMcap}x, ${token.unlockDilutionPct}% locked)\n` +
    `• On-Chain SPL Concentration: Top-10 ${token.top10Pct}% | Top-5 ${token.top5Pct}%\n` +
    `• Vol/MCap Churn Velocity: ${zSign}${token.sectorChurnZScore}σ (${token.churnSignal})\n\n` +
    `Powered by CoinGecko API + Solana Mainnet RPC.`;
}

async function downloadCardPng() {
  const sym = state.cardSymbol || "JUP";
  const statusEl = $("#cardActionStatus");
  statusEl.textContent = "Rendering 1200×675 PNG…";
  try {
    const svgText = await (await fetch(`/api/card/${encodeURIComponent(sym)}.svg`)).text();
    const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = blobUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 675;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, 1200, 675);
    URL.revokeObjectURL(blobUrl);

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `solpulse-${sym.toLowerCase()}-card.png`;
    a.click();
    statusEl.textContent = `Downloaded solpulse-${sym.toLowerCase()}-card.png (1200×675)`;
  } catch (err) {
    statusEl.textContent = `PNG export failed: ${err.message}`;
  }
}

/* ---------------- CoinGecko API Key Drawer (RAM-only) ---------------- */

async function refreshKeyStatus() {
  const res = await fetch("/api/coingecko-status");
  const st = await res.json();
  $("#drawerKeyStatus").innerHTML = `
    <div><strong>Active Tier:</strong> <span class="mono">${esc(st.tier.toUpperCase())}</span></div>
    <div><strong>Key Status:</strong> <span class="mono">${st.configured ? `${esc(st.maskedKey)} (${esc(st.source)})` : "None (Public CoinGecko API)"}</span></div>
    <div><strong>Storage:</strong> <span class="mono">${esc(st.storage)}</span> • Cache TTL: ${Math.round(st.cacheTtlMs / 1000)}s</div>
  `;
}

function openKeyDrawer() {
  $("#drawerBackdrop").classList.remove("hidden");
  $("#keyDrawer").classList.remove("hidden");
  refreshKeyStatus();
}

function closeKeyDrawer() {
  $("#drawerBackdrop").classList.add("hidden");
  $("#keyDrawer").classList.add("hidden");
}

/* ---------------- Event Wiring & Boot ---------------- */

function wireEvents() {
  $$(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  $("#brandHome").addEventListener("click", () => switchTab("atlas"));

  $("#searchInput").addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    renderTable();
  });

  $$("#atlasTable thead th[data-sort]").forEach((th) => {
    th.addEventListener("click", () => {
      const key = th.dataset.sort;
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === "desc" ? "asc" : "desc";
      } else {
        state.sortKey = key;
        state.sortDir = key === "symbol" || key === "sector" ? "asc" : "desc";
      }
      renderTable();
    });
  });

  $("#mintForm").addEventListener("submit", (e) => {
    e.preventDefault();
    inspectMint($("#mintInput").value);
  });

  $("#cardSymbolSelect").addEventListener("change", (e) => selectCardSymbol(e.target.value));

  $("#downloadSvgBtn").addEventListener("click", () => {
    const sym = state.cardSymbol || "JUP";
    window.location.href = `/api/card/${encodeURIComponent(sym)}.svg?download=1`;
    $("#cardActionStatus").textContent = `Downloaded solpulse-${sym.toLowerCase()}-card.svg`;
  });

  $("#downloadPngBtn").addEventListener("click", downloadCardPng);

  $("#copyBlurbBtn").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("#shareBlurbText").value);
      $("#cardActionStatus").textContent = "Copied shareable data journalism post copy to clipboard.";
    } catch {
      $("#shareBlurbText").select();
      $("#cardActionStatus").textContent = "Selected post copy — press Cmd/Ctrl+C to copy.";
    }
  });

  $("#openKeyDrawerBtn").addEventListener("click", openKeyDrawer);
  $("#closeKeyDrawerBtn").addEventListener("click", closeKeyDrawer);
  $("#drawerBackdrop").addEventListener("click", closeKeyDrawer);

  $("#keyForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const apiKey = $("#cgApiKeyInput").value.trim();
    const tier = $("#cgTierSelect").value;
    const out = $("#keyTestResult");
    out.className = "key-result";
    out.textContent = "Testing CoinGecko /api/v3/ping…";
    out.classList.remove("hidden");

    try {
      const res = await fetch("/api/test-coingecko-key", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ apiKey, tier, activate: true })
      });
      const data = await res.json();
      out.className = `key-result ${data.ok ? "ok" : "err"}`;
      out.textContent = data.message || (data.ok ? "Key verified." : "Verification failed.");
      $("#cgApiKeyInput").value = "";
      await refreshKeyStatus();
      if (data.ok) await loadAtlas();
    } catch (err) {
      out.className = "key-result err";
      out.textContent = `Request failed: ${err.message}`;
    }
  });

  $("#clearKeyBtn").addEventListener("click", async () => {
    const out = $("#keyTestResult");
    const res = await fetch("/api/test-coingecko-key", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ clear: true })
    });
    const data = await res.json();
    out.className = "key-result ok";
    out.textContent = data.message;
    out.classList.remove("hidden");
    await refreshKeyStatus();
    await loadAtlas();
  });
}

async function boot() {
  wireEvents();
  const params = new URLSearchParams(window.location.search);
  const initialTab = params.get("tab") || "atlas";
  const initialMint = params.get("mint") || "JUP";
  const initialSym = params.get("symbol") || "JUP";

  state.cardSymbol = initialSym;
  await loadAtlas();

  if (initialTab === "mint") {
    switchTab("mint", { mint: initialMint });
  } else if (initialTab === "card") {
    switchTab("card", { symbol: initialSym });
  } else {
    switchTab("atlas");
  }
}

boot().catch((err) => {
  $("#telemetryText").textContent = `Load error: ${err.message}`;
});
