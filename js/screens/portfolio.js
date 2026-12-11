/**
 * screens/portfolio.js  (Analytics tab)
 *
 * Holdings-based analytics: Buffett checklist triage (holdings only),
 * sector and cap concentration (value-weighted by holdings),
 * and valuation snapshot of held stocks.
 */

function sectorBreakdown(stocksWithValues) {
  // Value-weighted: each stock's sector weighted by current holding value
  const totals = {};
  let grand = 0;
  stocksWithValues.forEach(({ stock, value }) => {
    const s = normalizeSector(stock.sector);
    totals[s] = (totals[s] || 0) + value;
    grand += value;
  });
  if (grand === 0) return [];
  return Object.entries(totals)
    .map(([sector, v]) => ({ sector, pct: (v / grand) * 100 }))
    .sort((a, b) => b.pct - a.pct);
}

function capBreakdown(stocksWithValues) {
  const totals = {};
  let grand = 0;
  stocksWithValues.forEach(({ stock, value }) => {
    const c = capCategory(stock);
    totals[c] = (totals[c] || 0) + value;
    grand += value;
  });
  if (grand === 0) return [];
  const ORDER = ["Large cap","Mid cap","Small cap","SME","Microcap","Unknown"];
  return ORDER.filter(c => totals[c])
    .map(c => ({ cat: c, pct: (totals[c] / grand) * 100 }));
}

const SECTOR_PALETTE = ["#534AB7","#378ADD","#1D9E75","#D85A30","#BA7517","#D4537E","#5DCAA5","#8B7EC8","#6BA3D6"];
const CAP_PALETTE = { "Large cap":"#534AB7","Mid cap":"#378ADD","Small cap":"#1D9E75","SME":"#D85A30","Microcap":"#BA7517","Unknown":"#B4B2A9" };

const portfolioScreen = {
  async render() {
    return `
      <div class="screen-padding">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
          <div class="screen-title" style="margin:0;">Analytics</div>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-small" onclick="window.location.hash='#compare'">⇄ Compare</button>
            <button class="btn btn-small" onclick="window.location.hash='#calendar'">📅 Calendar</button>
          </div>
        </div>
        <div class="toggle-row" style="margin-bottom:12px;">
          <button class="af-chip ${window.uiState.analyticsFilters.has('mainboard') ? 'af-chip-active' : ''}" data-filter="mainboard">Mainboard</button>
          <button class="af-chip ${window.uiState.analyticsFilters.has('sme') ? 'af-chip-active' : ''}" data-filter="sme">SME</button>
          <button class="af-chip ${window.uiState.analyticsFilters.has('reit') ? 'af-chip-active' : ''}" data-filter="reit">REIT / InvIT</button>
        </div>
        <div class="section-label">Buffett checklist — held stocks</div>
        <div id="portfolio-summary" class="metric-grid-3"></div>
        <div id="needs-attention" class="card" style="margin-bottom:14px;"></div>
        <div class="section-label">Portfolio growth</div>
        <div id="portfolio-growth" class="card"></div>
        <div class="section-label">Sector concentration <span class="muted" style="font-size:11px;">value-weighted</span></div>
        <div id="sector-chart" class="card"></div>
        <div class="section-label">Market cap mix <span class="muted" style="font-size:11px;">value-weighted</span></div>
        <div id="cap-chart" class="card"></div>
        <div class="section-label collapsible-header" id="nifty-header" style="cursor:pointer; display:flex; justify-content:space-between;">
          Nifty 50 — annual returns <span class="muted" style="font-size:11px;" id="nifty-chevron">▶ expand</span>
        </div>
        <div id="nifty-wrap" style="display:none;">
          <div class="card">
            <div id="nifty-zoom" style="display:flex; gap:6px; margin-bottom:8px;">
              <button class="af-chip" data-n="5">5Y</button>
              <button class="af-chip af-chip-active" data-n="10">10Y</button>
            </div>
            <div style="position:relative; height:220px;"><canvas id="nifty-chart"></canvas></div>
            <div id="nifty-note" class="muted" style="font-size:11px; margin-top:6px;"></div>
          </div>
        </div>
        <div class="section-label collapsible-header" id="vs-header" style="cursor:pointer; display:flex; justify-content:space-between;">
          Portfolio vs Nifty Smallcap <span class="muted" style="font-size:11px;" id="vs-chevron">▶ expand</span>
        </div>
        <div id="vs-wrap" style="display:none;">
          <div class="card">
            <div id="vs-summary"></div>
            <div id="vs-zoom" style="display:flex; gap:6px; margin-bottom:8px;">
              <button class="af-chip" data-d="90">3M</button>
              <button class="af-chip" data-d="180">6M</button>
              <button class="af-chip" data-d="365">1Y</button>
              <button class="af-chip af-chip-active" data-d="0">All</button>
            </div>
            <div style="position:relative; height:220px;"><canvas id="vs-chart"></canvas></div>
            <div id="vs-note" class="muted" style="font-size:11px; margin-top:6px;"></div>
          </div>
        </div>
        <div class="section-label collapsible-header" id="valuation-header" style="cursor:pointer; display:flex; justify-content:space-between;">
          Valuation snapshot <span class="muted" style="font-size:11px;" id="valuation-chevron">▶ expand</span>
        </div>
        <div id="valuation-wrap" style="display:none;">
          <div id="valuation-snapshot" class="card"></div>
        </div>
        <div class="section-label collapsible-header" id="mcap-header" style="cursor:pointer; display:flex; justify-content:space-between;">
          Market cap by holding <span class="muted" style="font-size:11px;" id="mcap-chevron">▶ expand</span>
        </div>
        <div id="mcap-wrap" style="display:none;">
          <div id="mcap-list" class="card"></div>
        </div>
        <div class="section-label collapsible-header" id="sizing-header" style="cursor:pointer; display:flex; justify-content:space-between;">
          Position sizing <span class="muted" style="font-size:11px;" id="sizing-chevron">▶ expand</span>
        </div>
        <div id="position-sizing-wrap" style="display:none;">
          <div id="position-sizing" class="card"></div>
        </div>

      </div>`;
  },

  async afterRender() {
    const holdings  = await HoldingStore.getAll();
    const allStocks = await StockStore.getAll();
    const stockMap  = {};
    allStocks.forEach(s => { stockMap[s.ticker] = s; });

    const allHeldWithValues = holdings
      .map(h => {
        const stock = stockMap[h.ticker];
        if (!stock) return null;
        const qty   = totalQuantity(h);
        const price = stock.fundamentals?.currentPrice ?? 0;
        return { stock, holding: h, qty, value: qty * price };
      })
      .filter(Boolean);

    const activeFilters = window.uiState.analyticsFilters;

    function applyFilter(items) {
      return items.filter(h => {
        const board = h.stock?.board || "mainboard";
        if (board === "reit")      return activeFilters.has("reit");
        if (board === "sme" || board === "microcap") return activeFilters.has("sme");
        return activeFilters.has("mainboard");
      });
    }

    // ── Chip toggle wiring ────────────────────────────────────────────
    document.querySelectorAll(".af-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        const f = chip.dataset.filter;
        if (activeFilters.has(f)) { if (activeFilters.size > 1) activeFilters.delete(f); }
        else activeFilters.add(f);
        chip.classList.toggle("af-chip-active", activeFilters.has(f));
        uiStateSave();
        buildAnalytics();
      });
    });

    // Chart instances stored for destruction on re-render
    let chartInstances = [];
    function destroyCharts() {
      chartInstances.forEach(c => { try { c.destroy(); } catch {} });
      chartInstances = [];
    }

    async function buildAnalytics() {
      destroyCharts();
      const heldStocksWithValues = applyFilter(allHeldWithValues);
      const heldStocks = heldStocksWithValues.map(h => h.stock);
      const holdingsFiltered = heldStocksWithValues.map(h => h.holding);

    // ── Portfolio growth section ──────────────────────────────────
    const growthEl = document.getElementById("portfolio-growth");
    const totalCurrentValue = heldStocksWithValues.reduce((s, h) => s + h.value, 0);

    // XIRR across filtered holdings (replaces simple P&L)
    const xirrVal = portfolioXIRR(holdingsFiltered, (() => {
      const m = {}; heldStocksWithValues.forEach(({stock}) => { m[stock.ticker] = stock.fundamentals?.currentPrice ?? 0; }); return m;
    })());

    // Revenue QoQ/YoY aggregate
    let totalRevQ = 0, totalRevPrevQ = 0, totalRevYoY = 0, revenueCount = 0;
    for (const { stock } of heldStocksWithValues) {
      const q = stock.fundamentals?.quarterly;
      if (!q?.revenue?.length || q.revenue.length < 2) continue;
      const latest = q.revenue[q.revenue.length - 1];
      const prevQ  = q.revenue[q.revenue.length - 2];
      const sameQLastYear = q.revenue.length >= 5 ? q.revenue[q.revenue.length - 5] : null;
      if (latest != null && prevQ != null) { totalRevQ += latest; totalRevPrevQ += prevQ; revenueCount++; }
      if (latest != null && sameQLastYear != null) totalRevYoY += sameQLastYear;
    }
    const qoq = revenueCount > 0 && totalRevPrevQ > 0 ? ((totalRevQ - totalRevPrevQ) / totalRevPrevQ * 100) : null;
    const yoy  = revenueCount > 0 && totalRevYoY  > 0 ? ((totalRevQ - totalRevYoY)  / totalRevYoY  * 100) : null;

    // Load all snapshots for the current filter
    const allSnapshots = (await MetaStore.getSnapshots()) || {};

    // Determine which snapshot buckets to combine based on active chip selection.
    // Each board filter has its own snapshot bucket. When multiple chips are selected
    // we sum the per-date values from each bucket rather than using the "all" bucket
    // (which always includes every board regardless of filter selection).
    const snapKey = activeFilters.size === 1 && activeFilters.has("mainboard") ? "mainboard"
      : activeFilters.size === 1 && activeFilters.has("sme")  ? "sme"
      : activeFilters.size === 1 && activeFilters.has("reit") ? "reit"
      : "combined"; // multi-chip: sum individual buckets

    let allSnaps;
    if (snapKey !== "combined") {
      allSnaps = (allSnapshots[snapKey] || []).sort((a,b) => a.date.localeCompare(b.date));
    } else {
      // Sum values from each selected bucket by date
      const buckets = [];
      if (activeFilters.has("mainboard")) buckets.push(allSnapshots.mainboard || []);
      if (activeFilters.has("sme"))       buckets.push(allSnapshots.sme       || []);
      if (activeFilters.has("reit"))      buckets.push(allSnapshots.reit      || []);
      // Only use "all" if no individual buckets match (legacy / fallback)
      if (!buckets.length) buckets.push(allSnapshots.all || []);

      const byDate = {};
      buckets.forEach(bucket => {
        bucket.forEach(s => {
          byDate[s.date] = (byDate[s.date] || 0) + s.value;
        });
      });
      allSnaps = Object.entries(byDate)
        .map(([date, value]) => ({ date, value }))
        .sort((a,b) => a.date.localeCompare(b.date));
    }

    growthEl.innerHTML = `
      <div style="display:flex; gap:12px; flex-wrap:wrap; margin-bottom:${allSnaps.length > 1 ? "14px" : "0"};">
        <div style="flex:1; min-width:100px;">
          <div class="muted" style="font-size:11px;">XIRR
            <span class="tooltip-wrap" style="position:relative; display:inline-block; margin-left:3px; cursor:help;">
              <span style="font-size:9px; border:0.5px solid var(--color-border); border-radius:50%; padding:0 3px; color:var(--color-text-tertiary);">?</span>
              <span class="tooltip-box" style="display:none; position:absolute; bottom:120%; left:50%; transform:translateX(-50%); width:200px; background:var(--color-text); color:var(--color-surface); font-size:10px; padding:7px 9px; border-radius:6px; z-index:99; line-height:1.4;">
                Annualised return accounting for when each lot was purchased. 20% XIRR means each rupee invested compounds at 20% per year, adjusted for timing. More meaningful than simple P&amp;L. Lots under 2 months excluded.
              </span>
            </span>
          </div>
          <div style="font-size:16px; font-weight:600; color:var(${(xirrVal??0)>=0?"--color-green":"--color-red"});">${xirrVal!==null?(xirrVal>=0?"+":"")+xirrVal.toFixed(1)+"%":"—"}</div>
          <div class="muted" style="font-size:10px;">annualised, time-adjusted</div>
        </div>
        <div style="flex:1; min-width:100px;">
          <div class="muted" style="font-size:11px;">Revenue QoQ
            <span class="tooltip-wrap" style="position:relative; display:inline-block; margin-left:3px; cursor:help;">
              <span style="font-size:9px; border:0.5px solid var(--color-border); border-radius:50%; padding:0 3px; color:var(--color-text-tertiary);">?</span>
              <span class="tooltip-box" style="display:none; position:absolute; bottom:120%; left:50%; transform:translateX(-50%); width:210px; background:var(--color-text); color:var(--color-surface); font-size:10px; padding:7px 9px; border-radius:6px; z-index:99; line-height:1.4;">
                Sum of latest quarter revenue across all held stocks vs the previous quarter. Weighted by company revenue size. Shows short-term momentum but can be noisy due to seasonality.
              </span>
            </span>
          </div>
          <div style="font-size:16px; font-weight:600; color:var(${(qoq??0)>=0?"--color-green":"--color-red"});">${qoq!==null?(qoq>=0?"+":"")+qoq.toFixed(1)+"%":"—"}</div>
          <div class="muted" style="font-size:10px;">aggregate held stocks</div>
        </div>
        <div style="flex:1; min-width:100px;">
          <div class="muted" style="font-size:11px;">Revenue YoY
            <span class="tooltip-wrap" style="position:relative; display:inline-block; margin-left:3px; cursor:help;">
              <span style="font-size:9px; border:0.5px solid var(--color-border); border-radius:50%; padding:0 3px; color:var(--color-text-tertiary);">?</span>
              <span class="tooltip-box" style="display:none; position:absolute; bottom:120%; left:50%; transform:translateX(-50%); width:210px; background:var(--color-text); color:var(--color-surface); font-size:10px; padding:7px 9px; border-radius:6px; z-index:99; line-height:1.4;">
                Latest quarter revenue vs the same quarter one year ago. Removes seasonal effects. The most meaningful growth signal for quarterly review.
              </span>
            </span>
          </div>
          <div style="font-size:16px; font-weight:600; color:var(${(yoy??0)>=0?"--color-green":"--color-red"});">${yoy!==null?(yoy>=0?"+":"")+yoy.toFixed(1)+"%":"—"}</div>
          <div class="muted" style="font-size:10px;">aggregate held stocks</div>
        </div>
      </div>
      ${allSnaps.length > 1 ? `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <span class="muted" style="font-size:11px;">Portfolio value</span>
          <div id="snap-period-toggle" style="display:flex; gap:4px;"></div>
        </div>
        <div style="position:relative; height:110px;"><canvas id="portfolio-value-chart"></canvas></div>`
                : `<div class="muted" style="font-size:11px; padding-top:8px; border-top:0.5px solid var(--color-border);">${snapKey === "reit" ? "REIT/InvIT chart builds day by day — select only the REIT/InvIT chip and open the app daily." : "Portfolio value chart will appear after a few days of price refreshes."}</div>`
      }`;

    // Wire tooltips — touch-safe: tap to toggle, tap elsewhere to dismiss
    // Uses bubbling (not capture) for dismiss so stopPropagation works correctly.
    document.querySelectorAll(".tooltip-wrap").forEach(wrap => {
      const box = wrap.querySelector(".tooltip-box");
      if (!box) return;
      // Reposition tooltip to stay on screen
      function showTooltip() {
        box.style.display = "block";
        const rect = box.getBoundingClientRect();
        const vw = window.innerWidth;
        if (rect.left < 8) box.style.left = "0"; // too far left
        if (rect.right > vw - 8) { // too far right
          const overflow = rect.right - (vw - 8);
          box.style.left = `calc(50% - ${overflow}px)`;
        }
      }
      wrap.addEventListener("mouseenter", showTooltip);
      wrap.addEventListener("mouseleave", () => { box.style.display = "none"; box.style.left = ""; });
      wrap.addEventListener("click", (e) => {
        e.stopPropagation();
        const isVisible = box.style.display === "block";
        document.querySelectorAll(".tooltip-box").forEach(b => { b.style.display = "none"; b.style.left = ""; });
        if (!isVisible) showTooltip();
      });
    });

    // ── Position sizing ───────────────────────────────────────────────
    const sizingEl = document.getElementById("position-sizing");
    const sizingRows = heldStocksWithValues
      .map(({ stock, value }) => {
        const pct    = totalCurrentValue > 0 ? (value / totalCurrentValue * 100) : 0;
        const target = stock.targetAllocation ?? null;
        const diff   = target !== null ? pct - target : null;
        return { name: stock.name || stock.ticker, ticker: stock.ticker, pct, target, diff };
      })
      .sort((a, b) => b.pct - a.pct);

    if (sizingRows.length === 0) {
      sizingEl.innerHTML = `<span class="muted">No holdings yet.</span>`;
    } else {
      const hasTargets = sizingRows.some(r => r.target !== null);
      sizingEl.innerHTML = `
        <table style="width:100%; border-collapse:collapse; font-size:12px;">
          <thead><tr style="border-bottom:0.5px solid var(--color-border);">
            <td class="muted" style="padding:5px 0; font-size:10px;">Stock</td>
            <td class="muted" style="text-align:right; font-size:10px;">Actual</td>
            ${hasTargets ? `<td class="muted" style="text-align:right; font-size:10px;">Target</td><td class="muted" style="text-align:right; font-size:10px;">Diff</td>` : ""}
          </tr></thead>
          <tbody>${sizingRows.map(r => `
            <tr style="border-bottom:0.5px solid var(--color-border); cursor:pointer;" onclick="window.location.hash='#stock/${encodeURIComponent(r.ticker)}'">
              <td style="padding:5px 0;">${r.name}</td>
              <td style="text-align:right;">${r.pct.toFixed(1)}%</td>
              ${hasTargets ? `
                <td style="text-align:right; color:var(--color-text-tertiary);">${r.target !== null ? r.target+"%" : "—"}</td>
                <td style="text-align:right; color:var(${r.diff===null?"--color-text-tertiary":r.diff>0?"--color-green":"--color-red"});">${r.diff!==null?(r.diff>=0?"+":"")+r.diff.toFixed(1)+"%":"—"}</td>` : ""}
            </tr>`).join("")}
          </tbody>
          ${hasTargets ? (() => {
            const totalActual = sizingRows.reduce((s, r) => s + r.pct, 0);
            const totalTarget = sizingRows.reduce((s, r) => s + (r.target ?? 0), 0);
            const totalDiff   = totalActual - totalTarget;
            return `<tfoot><tr style="border-top:1px solid var(--color-border); font-weight:600;">
              <td style="padding:5px 0;">Total</td>
              <td style="text-align:right;">${totalActual.toFixed(1)}%</td>
              <td style="text-align:right; color:var(--color-text-tertiary);">${totalTarget.toFixed(0)}%</td>
              <td style="text-align:right; color:var(${totalDiff===0?"--color-text-tertiary":totalDiff>0?"--color-green":"--color-red"});">${totalDiff>=0?"+":""}${totalDiff.toFixed(1)}%</td>
            </tr></tfoot>`;
          })() : ""}
        </table>
        ${!hasTargets ? `<div class="muted" style="font-size:11px; margin-top:8px;">Set target allocations in each stock's edit screen to see over/underweight analysis.</div>` : ""}`;
    }



    let passCount = 0;
    const triageItems = [];
    heldStocks.filter(s => s.board !== "reit").forEach(s => {
      const verdict = deriveVerdict(s);
      if (verdict.verdict === "Yes") passCount++;
      if (verdict.verdict === "No") {
        const parts = [];
        if (verdict.hardFlags.length > 0) parts.push(`${verdict.hardFlags.length} hard flag${verdict.hardFlags.length === 1 ? "" : "s"}`);
        if (verdict.softFlags.length > 0) parts.push(`${verdict.softFlags.length} soft flag${verdict.softFlags.length === 1 ? "" : "s"}`);
        triageItems.push({ ticker: s.ticker, name: s.name || s.ticker, text: parts.join(" · ") + " · verdict: No" });
      }
    });

    document.getElementById("portfolio-summary").innerHTML = `
      <div class="metric-card-box"><div class="metric-card-label">Pass Buffett</div><div class="metric-card-value text-good">${passCount} <span class="muted">of ${heldStocks.length}</span></div></div>
      <div class="metric-card-box"><div class="metric-card-label">Flagged</div><div class="metric-card-value text-warning">${triageItems.length} <span class="muted">of ${heldStocks.length}</span></div></div>
      <div class="metric-card-box"><div class="metric-card-label">Held</div><div class="metric-card-value">${heldStocks.length}</div></div>
    `;

    const needsEl = document.getElementById("needs-attention");
    if (triageItems.length === 0) {
      needsEl.innerHTML = `<span class="muted" style="font-size:12px;">All held stocks pass the Buffett checklist.</span>`;
    } else {
      needsEl.innerHTML = triageItems.map(item => `
        <div class="triage-row" onclick="window.location.hash='#stock/${encodeURIComponent(item.ticker)}'">
          <span style="color:var(--color-red); font-size:9px; flex-shrink:0; margin-top:2px;">●</span>
          <div style="flex:1; min-width:0;">
            <span class="stock-name" style="font-size:13px;">${item.name}</span>
            <span class="muted" style="font-size:11px;"> · ${item.text}</span>
          </div>
          <span class="muted" style="font-size:11px; flex-shrink:0;">→</span>
        </div>`).join("");
    }

    // Tooltips already wired above — no re-wiring needed here

    // Portfolio value chart with dynamic period toggle + benchmark
    if (allSnaps.length > 1) {
      const baseFont = { family: "-apple-system,'Segoe UI',Roboto,sans-serif", size: 10 };
      let pvChart = null;

      const firstDate = new Date(allSnaps[0].date);
      const lastDate  = new Date(allSnaps[allSnaps.length-1].date);
      const totalDays = Math.round((lastDate-firstDate)/86400000);

      const PERIODS = [
        { key:"1W",  label:"1W",  days:7   },
        { key:"1M",  label:"1M",  days:30  },
        { key:"3M",  label:"3M",  days:90  },
        { key:"6M",  label:"6M",  days:180 },
        { key:"1Y",  label:"1Y",  days:365 },
        { key:"All", label:"All", days:9999},
      ].filter(p => p.days===9999 || totalDays>=p.days*0.7);
      if (!PERIODS.length) PERIODS.push({key:"All",label:"All",days:9999});

      const savedPeriod = window.uiState.analyticsPeriod;
      let activePeriod = (savedPeriod && PERIODS.find(p => p.key === savedPeriod)) ? savedPeriod : (PERIODS.find(p=>p.days<=30)||PERIODS[0]).key;
      let benchmark = window.uiState.analyticsBenchmark ?? "none"; // "none" | "sensex" | "nifty"

      const toggleDiv = document.getElementById("snap-period-toggle");
      if (toggleDiv) {
        toggleDiv.innerHTML = PERIODS.map(p =>
          `<button class="snap-period-btn btn btn-small" data-period="${p.key}" style="font-size:10px;padding:1px 7px;${p.key===activePeriod?"background:var(--color-text);color:var(--color-surface);":" "}">${p.label}</button>`
        ).join("") +
        ``;
      }

      const idxSnaps = (allSnapshots.index || []);

      function getFilteredSnaps(periodKey) {
        if ((PERIODS.find(p=>p.key===periodKey)?.days??9999)===9999) return allSnaps;
        const days = PERIODS.find(p=>p.key===periodKey)?.days??9999;
        const cutoff = new Date(); cutoff.setDate(cutoff.getDate()-days);
        return allSnaps.filter(s=>s.date>=cutoff.toISOString().slice(0,10));
      }

      function aggregateSnaps(snaps, periodKey) {
        const days = PERIODS.find(p=>p.key===periodKey)?.days??9999;
        if (days<=90||snaps.length<=60) return snaps;
        const byKey={};
        const useMonth=days>180;
        for (const s of snaps) { const k=useMonth?s.date.slice(0,7):getWeekKey(s.date); byKey[k]=s; }
        return Object.entries(byKey).sort(([a],[b])=>a.localeCompare(b)).map(([,s])=>s);
      }

      function getWeekKey(dateStr) {
        const d=new Date(dateStr); const day=d.getDay();
        const mon=new Date(d); mon.setDate(d.getDate()-(day===0?6:day-1));
        return mon.toISOString().slice(0,10);
      }

      function formatLabel(dateStr, periodKey) {
        const days=PERIODS.find(p=>p.key===periodKey)?.days??9999;
        return days<=90?dateStr.slice(5):days<=180?"W"+dateStr.slice(5,10):dateStr.slice(0,7);
      }

      // Rebase index to match portfolio start value for visual comparison
      function rebaseIndex(snaps, idxSnaps, field) {
        if (!snaps.length||!idxSnaps.length) return [];
        const firstPortDate = snaps[0].date;
        const firstIdx = idxSnaps.find(s=>s.date>=firstPortDate&&s[field]);
        if (!firstIdx) return [];
        const firstPortVal = snaps[0].value;
        const scale = firstPortVal / firstIdx[field];
        return snaps.map(s=>{
          const idxSnap = idxSnaps.filter(i=>i.date<=s.date&&i[field]).slice(-1)[0];
          return idxSnap ? { date:s.date, value:Math.round(idxSnap[field]*scale) } : null;
        }).filter(Boolean);
      }

      function drawChart(periodKey) {
        if (pvChart) { try{pvChart.destroy();}catch{} }
        const snaps   = aggregateSnaps(getFilteredSnaps(periodKey), periodKey);
        const labels  = snaps.map(s=>formatLabel(s.date, periodKey));
        const datasets = [{
          label:"Portfolio", data:snaps.map(s=>s.value),
          borderColor:"#1D9E75", backgroundColor:"rgba(29,158,117,0.08)",
          fill:true, tension:0.3, pointRadius:snaps.length<=40?2:0, borderWidth:2,
        }];

        if (benchmark!=="none") {
          const field  = benchmark==="sensex"?"sensex":"nifty";
          const rebased = rebaseIndex(snaps, idxSnaps, field);
          if (rebased.length) {
            datasets.push({
              label: benchmark==="sensex"?"SENSEX":"NIFTY",
              data: rebased.map(s=>s.value),
              borderColor:"#BA7517", backgroundColor:"transparent",
              fill:false, tension:0.3, pointRadius:0, borderWidth:1.5, borderDash:[4,3],
            });
          }
        }

        pvChart = new Chart(document.getElementById("portfolio-value-chart"), {
          type:"line",
          data:{ labels, datasets },
          options:{
            responsive:true, maintainAspectRatio:false,
            plugins:{
              legend:{ display:datasets.length>1, position:"bottom", labels:{font:baseFont,boxWidth:10,boxHeight:10,usePointStyle:true,pointStyle:"circle"} },
              tooltip:{ backgroundColor:"#2c2c2a", titleFont:baseFont, bodyFont:baseFont,
                callbacks:{ label:(ctx)=>` ${ctx.dataset.label}: ₹${Math.round(ctx.parsed.y).toLocaleString("en-IN")}` }},
            },
            scales:{
              x:{ grid:{display:false}, ticks:{font:baseFont,color:"#888780",maxTicksLimit:6} },
              y:{ grid:{color:"rgba(0,0,0,0.06)"}, ticks:{font:baseFont,color:"#888780",callback:v=>formatCurrencyShort(v)} },
            },
          },
        });
        chartInstances.push(pvChart);
      }

      drawChart(activePeriod);

      document.querySelectorAll(".snap-period-btn").forEach(btn => {
        btn.addEventListener("click", ()=>{
          activePeriod=btn.dataset.period;
          window.uiState.analyticsPeriod = activePeriod; uiStateSave();
          document.querySelectorAll(".snap-period-btn").forEach(b=>{b.style.background="";b.style.color="";});
          btn.style.background="var(--color-text)"; btn.style.color="var(--color-surface)";
          chartInstances=chartInstances.filter(c=>c!==pvChart); drawChart(activePeriod);
        });
      });


    }


    // ── Nifty 50 annual returns (market-wide, not portfolio-specific) ──
    (function setupNifty() {
      const WORKER = "https://portfolio-tracker-nse-proxy.josephv-mec.workers.dev";
      const CACHE_KEY = "niftyHistoryV1";
      let niftyChart = null, loaded = false, annual = [], span = 10;

      async function loadHistory() {
        try {
          const c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
          if (c && Date.now() - c.at < 24 * 3600 * 1000) return c.points;
        } catch {}
        const r = await fetch(`${WORKER}/yf-history?symbol=%5ENSEI`);
        const d = await r.json();
        if (!r.ok || !d.points) throw new Error(d.error || "No data");
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), points: d.points })); } catch {}
        return d.points;
      }

      // Year return = last close of year / last close of previous year.
      function computeAnnual(points) {
        const lastByYear = {};
        points.forEach(p => { lastByYear[p.t.slice(0, 4)] = p.close; });
        const years = Object.keys(lastByYear).sort();
        const out = [];
        for (let i = 1; i < years.length; i++) {
          out.push({ year: years[i], pct: (lastByYear[years[i]] / lastByYear[years[i - 1]] - 1) * 100 });
        }
        return out;
      }

      function draw() {
        const thisYear = String(new Date().getFullYear());
        const rows = annual.slice(-span);
        const el = document.getElementById("nifty-chart");
        if (!el) return;
        if (niftyChart) { try { niftyChart.destroy(); } catch {} }
        niftyChart = new Chart(el, {
          type: "bar",
          data: {
            labels: rows.map(r => r.year === thisYear ? `${r.year} YTD` : r.year),
            datasets: [{ data: rows.map(r => +r.pct.toFixed(1)), backgroundColor: rows.map(r => r.pct >= 0 ? "#2f8a3c" : "#d63c2a"), borderRadius: 2 }],
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${c.parsed.y >= 0 ? "+" : ""}${c.parsed.y}%` } } },
            scales: { y: { ticks: { callback: v => v + "%" } }, x: { grid: { display: false } } },
          },
        });
        const neg = rows.filter(r => r.pct < 0);
        document.getElementById("nifty-note").textContent =
          `${neg.length} down year${neg.length === 1 ? "" : "s"} in the last ${rows.length}` +
          (neg.length ? ` (worst: ${neg.reduce((a, b) => a.pct < b.pct ? a : b).year}, ${neg.reduce((a, b) => a.pct < b.pct ? a : b).pct.toFixed(1)}%)` : "") +
          ". Calendar-year price returns, excluding dividends.";
      }

      document.getElementById("nifty-header").addEventListener("click", async () => {
        // This handler runs before the toggle wiring, so "none" here means the panel is about to open.
        if (loaded || document.getElementById("nifty-wrap").style.display === "block") return;
        const note = document.getElementById("nifty-note");
        note.textContent = "Loading…";
        try {
          annual = computeAnnual(await loadHistory());
          loaded = true;
          draw();
        } catch (err) {
          note.textContent = "Couldn't load Nifty history (" + err.message + "). The Worker may need redeploying.";
        }
      });
      document.querySelectorAll("#nifty-zoom button").forEach(b => b.addEventListener("click", () => {
        span = parseInt(b.dataset.n, 10);
        document.querySelectorAll("#nifty-zoom button").forEach(x => x.classList.toggle("af-chip-active", x === b));
        if (loaded) draw();
      }));
    })();

    // ── Portfolio vs Nifty Smallcap 100, based on your actual buy/sell dates ──
    // Same cash flows, two outcomes: what you actually hold vs what the same
    // rupees would be worth if each buy/sell had been done in the index instead.
    (function setupVsSmallcap() {
      const WORKER = "https://portfolio-tracker-nse-proxy.josephv-mec.workers.dev";
      const CACHE_KEY = "smallcapDaily10yV1";
      let chart = null, loaded = false, days = 0, model = null;

      async function loadIdx() {
        try {
          const c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
          if (c && Date.now() - c.at < 6 * 3600 * 1000) return c.points;
        } catch {}
        const r = await fetch(`${WORKER}/yf-history?symbol=%5ECNXSC&range=10y&interval=1d`);
        const d = await r.json();
        if (!r.ok || !d.points) throw new Error(d.error || "No data");
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), points: d.points })); } catch {}
        return d.points;
      }

      function buildModel(idxPts, snaps) {
        const idxAt = date => { let v = idxPts[0].close; for (const p of idxPts) { if (p.t <= date) v = p.close; else break; } return v; };
        const flows = []; // { date: "YYYY-MM-DD", amount } negative = money in
        let undated = 0, portValue = 0;
        for (const h of holdings) {
          const price = stockMap[h.ticker]?.fundamentals?.currentPrice ?? 0;
          for (const lot of h.lots || []) {
            portValue += (lot.quantity || 0) * price;
            if (!lot.purchaseDate) { undated++; continue; }
            flows.push({ date: lot.purchaseDate, amount: -(lot.quantity * lot.buyPrice) });
          }
          for (const sale of h.sells || []) {
            for (const lc of sale.lotsConsumed || []) {
              if (!lc.buyDate) { undated++; continue; }
              flows.push({ date: lc.buyDate, amount: -(lc.quantity * lc.buyPrice) });
              flows.push({ date: sale.date,  amount:  (lc.quantity * (lc.sellPrice || sale.sellPrice)) });
            }
          }
        }
        flows.sort((x, y) => x.date.localeCompare(y.date));
        if (!flows.length) return null;
        const lastIdx = idxPts[idxPts.length - 1].close;
        const today = new Date();
        // units of the index you'd own (buys add, sells remove)
        const units = flows.map(f => ({ date: f.date, u: -f.amount / idxAt(f.date) }));
        const idxValue = units.reduce((s, x) => s + x.u, 0) * lastIdx;
        const mk = terminal => [...flows.map(f => ({ amount: f.amount, date: new Date(f.date) })), { amount: terminal, date: today }];
        const pX = xirr(mk(portValue)), iX = xirr(mk(idxValue));
        const unitsAt = date => units.reduce((s, x) => x.date <= date ? s + x.u : s, 0);
        const series = (snaps || []).filter(sn => sn.date >= flows[0].date)
          .map(sn => ({ date: sn.date, port: sn.value, idx: Math.round(unitsAt(sn.date) * idxAt(sn.date)) }));
        const net = -flows.reduce((s, f) => s + f.amount, 0);
        return { portValue, idxValue, pX, iX, series, undated, net, firstDate: flows[0].date,
                 beforeIdx: flows[0].date < idxPts[0].t };
      }

      function draw() {
        const note = document.getElementById("vs-note");
        const fmt = v => "₹" + Math.round(v).toLocaleString("en-IN");
        const pct = r => r == null || !isFinite(r) ? "—" : (r * 100 >= 0 ? "+" : "") + (r * 100).toFixed(1) + "%";
        document.getElementById("vs-summary").innerHTML = `
          <div style="display:flex; gap:10px; margin-bottom:10px;">
            <div style="flex:1; padding:8px 10px; background:var(--color-bg); border-radius:var(--radius-md);">
              <div class="muted" style="font-size:11px;">My portfolio</div>
              <div style="font-size:15px; font-weight:600;">${fmt(model.portValue)}</div>
              <div class="muted" style="font-size:11px;">XIRR ${pct(model.pX)}</div>
            </div>
            <div style="flex:1; padding:8px 10px; background:var(--color-bg); border-radius:var(--radius-md);">
              <div class="muted" style="font-size:11px;">Same flows in smallcap</div>
              <div style="font-size:15px; font-weight:600;">${fmt(model.idxValue)}</div>
              <div class="muted" style="font-size:11px;">XIRR ${pct(model.iX)}</div>
            </div>
          </div>`;
        let rows = model.series;
        if (days > 0) { const c = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10); rows = rows.filter(r => r.date >= c); }
        if (chart) { try { chart.destroy(); } catch {} chart = null; }
        if (rows.length >= 2) {
          chart = new Chart(document.getElementById("vs-chart"), {
            type: "line",
            data: { labels: rows.map(r => r.date), datasets: [
              { label: "My portfolio", data: rows.map(r => r.port), borderColor: "#534AB7", borderWidth: 2, pointRadius: 0, tension: 0.2 },
              { label: "Same flows in smallcap", data: rows.map(r => r.idx), borderColor: "#BA7517", borderWidth: 2, pointRadius: 0, tension: 0.2 },
            ] },
            options: { responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
              plugins: { legend: { labels: { boxWidth: 10, font: { size: 11 } } }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${fmt(c.parsed.y)}` } } },
              scales: { x: { ticks: { maxTicksLimit: 5, font: { size: 10 } }, grid: { display: false } } } },
          });
        }
        const lead = model.pX != null && model.iX != null ? (model.pX - model.iX) * 100 : null;
        note.textContent =
          (lead != null ? `You are ${lead >= 0 ? "ahead of" : "behind"} the smallcap index by ${Math.abs(lead).toFixed(1)} pts a year (XIRR), since ${model.firstDate}. ` : "") +
          "Index units are bought and sold on the same dates and amounts as your trades; dividends are ignored on both sides. " +
          (rows.length < 2 ? "The line chart fills in as the app saves daily portfolio snapshots. " : "") +
          (model.undated ? `${model.undated} lot(s) without a purchase date were skipped. ` : "") +
          (model.beforeIdx ? "Some trades pre-date the index data (10y), so the earliest close was used for them. " : "");
      }

      document.getElementById("vs-header").addEventListener("click", async () => {
        // Runs before the toggle wiring: "none" means the panel is about to open.
        if (loaded || document.getElementById("vs-wrap").style.display === "block") return;
        const note = document.getElementById("vs-note");
        note.textContent = "Loading…";
        try {
          const idxPts = await loadIdx();
          const snaps = ((await MetaStore.getSnapshots()) || {}).all || [];
          model = buildModel(idxPts, snaps);
          if (!model) { note.textContent = "No dated purchases found. Add purchase dates to your lots to enable this comparison."; return; }
          loaded = true;
          draw();
        } catch (err) {
          note.textContent = "Couldn't load smallcap history (" + err.message + "). The Worker may need redeploying.";
        }
      });
      document.querySelectorAll("#vs-zoom button").forEach(b => b.addEventListener("click", () => {
        days = parseInt(b.dataset.d, 10);
        document.querySelectorAll("#vs-zoom button").forEach(x => x.classList.toggle("af-chip-active", x === b));
        if (loaded) draw();
      }));
    })();

    // ── Collapsible toggle wiring ─────────────────────────────────────
    [["sizing-header","sizing-chevron","position-sizing-wrap"],
     ["valuation-header","valuation-chevron","valuation-wrap"],
     ["mcap-header","mcap-chevron","mcap-wrap"],
     ["nifty-header","nifty-chevron","nifty-wrap"],
     ["vs-header","vs-chevron","vs-wrap"]].forEach(([hId, cId, pId]) => {
      document.getElementById(hId).addEventListener("click", () => {
        const panel = document.getElementById(pId);
        const chev  = document.getElementById(cId);
        const open  = panel.style.display !== "none";
        panel.style.display = open ? "none" : "block";
        chev.textContent    = open ? "▶ expand" : "▼ collapse";
      });
    });

    // ── Sector concentration (value-weighted) ─────────────────────
    const breakdown = sectorBreakdown(heldStocksWithValues);
    const sectorEl  = document.getElementById("sector-chart");
    if (breakdown.length === 0) {
      sectorEl.innerHTML = `<span class="muted">No holdings with price data yet.</span>`;
    } else {
      sectorEl.innerHTML = `
        <div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap;">
          <div style="width:150px; height:150px; flex-shrink:0;"><canvas id="sector-pie"></canvas></div>
          <div style="flex:1; min-width:140px;">
            ${breakdown.map((b, i) => `
              <div style="display:flex; align-items:center; gap:6px; margin-bottom:5px; font-size:12px;">
                <span style="width:10px;height:10px;border-radius:50%;background:${SECTOR_PALETTE[i%SECTOR_PALETTE.length]};flex-shrink:0;display:inline-block;"></span>
                <span style="flex:1;">${b.sector}</span>
                <span class="muted">${b.pct.toFixed(0)}%</span>
              </div>`).join("")}
          </div>
        </div>`;
      chartInstances.push(new Chart(document.getElementById("sector-pie"), {
        type: "pie",
        data: { labels: breakdown.map(b=>b.sector), datasets: [{ data: breakdown.map(b=>b.pct), backgroundColor: breakdown.map((_,i)=>SECTOR_PALETTE[i%SECTOR_PALETTE.length]), borderWidth: 2, borderColor: "var(--color-surface)" }] },
        options: { responsive:true, maintainAspectRatio:true, plugins:{ legend:{display:false}, tooltip:{callbacks:{label:(ctx)=>` ${ctx.label}: ${ctx.parsed.toFixed(0)}%`}} } },
      }));
    }

    // ── Cap mix (value-weighted) ──────────────────────────────────
    const caps  = capBreakdown(heldStocksWithValues);
    const capEl = document.getElementById("cap-chart");
    if (caps.length === 0) {
      capEl.innerHTML = `<span class="muted">No holdings with price data yet.</span>`;
    } else {
      capEl.innerHTML = `
        <div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap;">
          <div style="width:130px; height:130px; flex-shrink:0;"><canvas id="cap-pie"></canvas></div>
          <div style="flex:1; min-width:120px;">
            ${caps.map(c => `
              <div style="display:flex; align-items:center; gap:6px; margin-bottom:6px; font-size:13px;">
                <span style="width:10px;height:10px;border-radius:50%;background:${CAP_PALETTE[c.cat]};flex-shrink:0;display:inline-block;"></span>
                <span style="flex:1;">${c.cat}</span>
                <span class="muted">${c.pct.toFixed(0)}%</span>
              </div>`).join("")}
          </div>
        </div>`;
      chartInstances.push(new Chart(document.getElementById("cap-pie"), {
        type: "pie",
        data: { labels: caps.map(c=>c.cat), datasets: [{ data: caps.map(c=>c.pct), backgroundColor: caps.map(c=>CAP_PALETTE[c.cat]), borderWidth: 2, borderColor: "var(--color-surface)" }] },
        options: { responsive:true, maintainAspectRatio:true, plugins:{ legend:{display:false}, tooltip:{callbacks:{label:(ctx)=>` ${ctx.label}: ${ctx.parsed.toFixed(0)}%`}} } },
      }));
    }

    // ── Market cap by holding (descending) ────────────────────────
    const mcapRows = heldStocksWithValues
      .map(h => ({ name: h.stock.name || h.stock.ticker, mc: h.stock.fundamentals?.marketCap ?? null }))
      .filter(r => r.mc)
      .sort((a, b) => b.mc - a.mc);
    const mcapEl = document.getElementById("mcap-list");
    if (mcapRows.length === 0) {
      mcapEl.innerHTML = `<span class="muted">No market cap data yet — refresh your holdings.</span>`;
    } else {
      const maxMc = mcapRows[0].mc;
      const fmtMc = v => `₹${Math.round(v).toLocaleString("en-IN")} Cr`;
      mcapEl.innerHTML = mcapRows.map(r => `
        <div style="margin-bottom:8px; font-size:12px;">
          <div style="display:flex; justify-content:space-between; margin-bottom:2px;">
            <span>${r.name}</span><span class="muted">${fmtMc(r.mc)}</span>
          </div>
          <div style="height:5px; background:var(--color-bg); border-radius:3px;">
            <div style="height:5px; width:${Math.max(2, r.mc / maxMc * 100).toFixed(1)}%; background:var(--color-text-secondary); border-radius:3px;"></div>
          </div>
        </div>`).join("");
    }

    // ── Valuation snapshot ────────────────────────────────────────
    const valuations = heldStocks
      .map(s => ({ ticker: s.ticker, name: s.name || s.ticker, pe: s.priceContext?.peTTM ?? null, sectorPE: s.priceContext?.sectorPE ?? null }))
      .filter(v => v.pe !== null)
      .sort((a, b) => a.pe - b.pe);

    document.getElementById("valuation-snapshot").innerHTML = valuations.length === 0
      ? `<span class="muted">No P/E data yet — will appear after indianapi fetch for each held stock.</span>`
      : `<table style="width:100%; border-collapse:collapse;">
          <thead><tr>
            <td class="muted" style="font-size:11px; padding-bottom:6px;">Stock</td>
            <td class="muted" style="font-size:11px; text-align:right;">P/E (TTM)</td>
            <td class="muted" style="font-size:11px; text-align:right;">Sector P/E</td>
            <td class="muted" style="font-size:11px; text-align:right;">vs Sector</td>
          </tr></thead>
          <tbody>
            ${valuations.map(v => {
              const peCls = v.pe < 15 ? "text-good" : v.pe < 30 ? "" : "text-warning";
              const diff  = v.pe != null && v.sectorPE != null ? ((v.pe - v.sectorPE) / v.sectorPE * 100) : null;
              const diffStr = diff !== null
                ? `<span style="color:${diff>20?"var(--color-red)":diff<-10?"var(--color-green)":"var(--color-text-secondary)"}">${diff>=0?"+":""}${diff.toFixed(0)}%</span>`
                : `<span class="muted">—</span>`;
              return `<tr style="border-bottom:0.5px solid var(--color-border);">
                <td style="padding:5px 0; font-size:13px;">${v.name}</td>
                <td class="${peCls}" style="text-align:right; font-size:13px;">${v.pe.toFixed(1)}x</td>
                <td class="muted" style="text-align:right; font-size:13px;">${v.sectorPE ? v.sectorPE.toFixed(1)+"x" : "—"}</td>
                <td style="text-align:right; font-size:13px;">${diffStr}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>`;

    } // end buildAnalytics

    // Tooltip dismiss — bubbling phase so stopPropagation from tooltip-wrap click works.
    // Guard against duplicate registration across re-renders.
    if (!window._portfolioTooltipDismissRegistered) {
      window._portfolioTooltipDismissRegistered = true;
      document.addEventListener("click", () => {
        document.querySelectorAll(".tooltip-box").forEach(b => { b.style.display = "none"; b.style.left = ""; });
      });
    }

    buildAnalytics();
  },
};

registerScreen("portfolio", portfolioScreen);