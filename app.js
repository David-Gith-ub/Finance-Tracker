// PulseATH Main Application Controller — Hero Interactive Chart (Zoom + Pan) + Lower Watchlist & Alerts
(function () {
  window.PulseData.init();
  window.PulseAlerts.init();

  const SEC_DAY = 86400;
  const SEC_YEAR = 365.25 * SEC_DAY;

  const state = {
    activeSymbol: 'NVDA',
    filterType: 'ALL',
    years: 3,
    viewStartT: null,
    viewEndT: null,
    isLog: false,
    showCompare: false,
    theme: localStorage.getItem('pulseath_theme') || 'dark',
    dailyFetchPending: {}
  };

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.getElementById('themeToggleBtn').textContent = state.theme === 'dark' ? '☀️' : '🌙';
    try { localStorage.setItem('pulseath_theme', state.theme); } catch (_) {}
  }

  function getActiveAsset() {
    return window.PulseData.assets.find(a => a.symbol === state.activeSymbol) || window.PulseData.assets[0];
  }

  function formatShortDate(unixSec) {
    const d = new Date(unixSec * 1000);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  }

  function setViewportFromYears(years) {
    const a = getActiveAsset();
    const bounds = window.PulseData.getFullTimeBounds(a);
    state.years = years;
    if (!bounds) {
      state.viewStartT = null;
      state.viewEndT = null;
      return;
    }
    state.viewEndT = bounds.maxT;
    state.viewStartT = Math.max(bounds.minT, bounds.maxT - years * SEC_YEAR);
  }

  function updateTimelineReadout() {
    const a = getActiveAsset();
    const slider = document.getElementById('customTimelineSlider');
    slider.max = Math.max(2, a.maxYears);

    const readoutEl = document.getElementById('customTimelineReadout');
    const rangeBadge = document.getElementById('visibleRangeBadge');

    if (state.viewStartT && state.viewEndT) {
      const spanSec = state.viewEndT - state.viewStartT;
      const spanDays = Math.max(1, Math.round(spanSec / SEC_DAY));
      const spanYears = spanSec / SEC_YEAR;
      rangeBadge.textContent = `${formatShortDate(state.viewStartT)} – ${formatShortDate(state.viewEndT)}`;

      if (spanDays < 60) {
        readoutEl.textContent = `${spanDays} Days`;
        slider.value = 1;
      } else if (spanYears < 1) {
        readoutEl.textContent = `${Math.round(spanDays / 30.4)} Mo`;
        slider.value = 1;
      } else if (spanYears >= a.maxYears - 0.3) {
        readoutEl.textContent = `ALL (${a.maxYears}y)`;
        slider.value = a.maxYears;
      } else {
        readoutEl.textContent = `${spanYears.toFixed(spanYears < 3 ? 1 : 0)} Yrs`;
        slider.value = Math.min(a.maxYears, Math.max(1, Math.round(spanYears)));
      }
    } else {
      rangeBadge.textContent = 'Loading range...';
      readoutEl.textContent = state.years < 1 ? `${Math.round(state.years * 12)} Mo` : `${state.years} Yrs`;
    }
  }

  function clearActiveTfButtons() {
    document.querySelectorAll('.tf-btn').forEach(b => b.classList.remove('active'));
  }

  function ensureDailyIfZoomedIn(asset) {
    if (!state.viewStartT || !state.viewEndT) return;
    const spanYears = (state.viewEndT - state.viewStartT) / SEC_YEAR;
    const hasDaily = !!window.PulseData.historyCache[`${asset.symbol}_daily`];
    if (spanYears <= 1.6 && !hasDaily && !state.dailyFetchPending[asset.symbol]) {
      state.dailyFetchPending[asset.symbol] = true;
      window.PulseData.fetchHistory(asset, 'daily').then(() => {
        state.dailyFetchPending[asset.symbol] = false;
        renderMain();
      });
    }
  }

  // Seamless Zoom (anchored around cursor fraction 0..1)
  function handleZoom(factor, anchorFrac = 0.5) {
    const a = getActiveAsset();
    const bounds = window.PulseData.getFullTimeBounds(a);
    if (!bounds) return;
    if (!state.viewStartT || !state.viewEndT) setViewportFromYears(state.years);

    const curSpan = state.viewEndT - state.viewStartT;
    const maxSpan = Math.max(14 * SEC_DAY, bounds.maxT - bounds.minT);
    const minSpan = 14 * SEC_DAY; // Zoom down to ~2 weeks of daily candles

    const nextSpan = Math.min(maxSpan, Math.max(minSpan, curSpan * factor));
    const anchorT = state.viewStartT + anchorFrac * curSpan;

    let newStart = anchorT - anchorFrac * nextSpan;
    let newEnd = newStart + nextSpan;

    if (newEnd > bounds.maxT) {
      newEnd = bounds.maxT;
      newStart = Math.max(bounds.minT, newEnd - nextSpan);
    }
    if (newStart < bounds.minT) {
      newStart = bounds.minT;
      newEnd = Math.min(bounds.maxT, newStart + nextSpan);
    }

    state.viewStartT = newStart;
    state.viewEndT = newEnd;
    state.years = (newEnd - newStart) / SEC_YEAR;
    clearActiveTfButtons();
    updateTimelineReadout();
    ensureDailyIfZoomedIn(a);
    renderMain();
  }

  // Seamless Pan Left / Right (fracDelta > 0 drags right -> moves backward in time)
  function handlePan(fracDelta) {
    const a = getActiveAsset();
    const bounds = window.PulseData.getFullTimeBounds(a);
    if (!bounds) return;
    if (!state.viewStartT || !state.viewEndT) setViewportFromYears(state.years);

    const curSpan = state.viewEndT - state.viewStartT;
    const shiftSec = -fracDelta * curSpan;

    let newStart = state.viewStartT + shiftSec;
    let newEnd = state.viewEndT + shiftSec;

    if (newStart < bounds.minT) {
      newStart = bounds.minT;
      newEnd = Math.min(bounds.maxT, newStart + curSpan);
    }
    if (newEnd > bounds.maxT) {
      newEnd = bounds.maxT;
      newStart = Math.max(bounds.minT, newEnd - curSpan);
    }

    state.viewStartT = newStart;
    state.viewEndT = newEnd;
    clearActiveTfButtons();
    updateTimelineReadout();
    renderMain();
  }

  function renderQuickStrip() {
    const strip = document.getElementById('quickTickerStrip');
    strip.innerHTML = '';
    window.PulseData.assets.forEach(a => {
      const btn = document.createElement('button');
      btn.className = `quick-chip ${a.symbol === state.activeSymbol ? 'active' : ''}`;
      btn.innerHTML = `
        <strong class="mono">${a.symbol}</strong>
        <span class="mono">$${a.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
        <span class="mono ${a.change >= 0 ? 'up' : 'down'}">${a.change >= 0 ? '+' : ''}${a.change}%</span>
      `;
      btn.onclick = () => selectAsset(a.symbol);
      strip.appendChild(btn);
    });
  }

  function renderWatchlist() {
    const q = document.getElementById('searchInput').value.trim().toLowerCase();
    const container = document.getElementById('watchlistRows');
    container.innerHTML = '';

    window.PulseData.assets
      .filter(a => (state.filterType === 'ALL' || a.type === state.filterType) &&
        (!q || a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q)))
      .forEach(a => {
        const pctAth = a.ath ? (((a.price - a.ath) / a.ath) * 100).toFixed(1) : '0.0';
        const isSel = a.symbol === state.activeSymbol;
        const row = document.createElement('div');
        row.className = `wl-row ${isSel ? 'selected' : ''}`;
        row.innerHTML = `
          <div>
            <div><span class="wl-sym mono">${a.symbol}</span><span class="wl-type">${a.type}</span></div>
            <div class="wl-name">${a.name}</div>
          </div>
          <div class="wl-right mono">
            <div><strong>$${a.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong></div>
            <div class="${a.change >= 0 ? 'up' : 'down'}">${a.change >= 0 ? '+' : ''}${a.change}% <span class="muted">(${pctAth}% ATH)</span></div>
          </div>
        `;
        row.onclick = () => {
          selectAsset(a.symbol);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        };
        container.appendChild(row);
      });
  }

  function renderMain() {
    const a = getActiveAsset();
    const pctAth = a.ath ? (((a.price - a.ath) / a.ath) * 100).toFixed(1) : '0.0';
    const recov = (a.price && a.ath > a.price) ? (((a.ath - a.price) / a.price) * 100).toFixed(1) : '0.0';

    document.getElementById('dataModeBadge').textContent = window.PulseData.liveMode;
    document.getElementById('mainSymbol').textContent = a.symbol;
    document.getElementById('mainName').textContent = a.name;
    document.getElementById('mainType').textContent = a.type;
    document.getElementById('mainPrice').textContent = '$' + a.price.toLocaleString(undefined, { maximumFractionDigits: 2 });

    const chgEl = document.getElementById('mainChange');
    chgEl.textContent = `${a.change >= 0 ? '+' : ''}${a.change}%`;
    chgEl.className = `price-change ${a.change >= 0 ? 'up' : 'down'}`;
    document.getElementById('mainAthDist').textContent = `${pctAth}% ATH`;

    // Lower Right Stats Panel
    document.getElementById('statAth').textContent = '$' + a.ath.toLocaleString(undefined, { maximumFractionDigits: 2 });
    document.getElementById('statPctAth').textContent = `${pctAth}%`;
    document.getElementById('statTimeAth').textContent = a.timeAth;
    document.getElementById('statRecov').textContent = `+${recov}%`;
    document.getElementById('statRvol').textContent = `${a.rvol}x`;
    document.getElementById('statInception').textContent = `${a.inceptionYear} (${a.maxYears}y)`;
    document.getElementById('specificTitle').textContent = a.specificTitle;
    document.getElementById('specificRows').innerHTML = a.specific.map(([k, v, cls]) =>
      `<div class="stat-row"><span>${k}</span><strong class="mono ${cls}">${v}</strong></div>`
    ).join('');

    // Draw Real Interactive Chart for [viewStartT, viewEndT]
    const svg = document.getElementById('unifiedChartSvg');
    const bounds = window.PulseData.getFullTimeBounds(a);
    if (bounds && (!state.viewStartT || !state.viewEndT)) {
      setViewportFromYears(state.years);
      updateTimelineReadout();
    }

    const visibleCandles = (state.viewStartT && state.viewEndT)
      ? window.PulseData.getVisibleWindow(a, state.viewStartT, state.viewEndT)
      : null;

    const spyAsset = window.PulseData.assets.find(x => x.symbol === 'SPY');
    const compareCandles = (state.showCompare && spyAsset && state.viewStartT && state.viewEndT)
      ? window.PulseData.getVisibleWindow(spyAsset, state.viewStartT, state.viewEndT)
      : null;

    window.PulseChart.render(
      svg,
      document.getElementById('chartTooltip'),
      a,
      visibleCandles,
      {
        style: document.getElementById('chartStyle').value,
        isLog: state.isLog,
        showCompare: state.showCompare,
        compareCandles,
        showAth: document.getElementById('chkAthLine').checked,
        showDrawdown: document.getElementById('chkDrawdownLine').checked,
        showSma50: document.getElementById('chkSma50').checked,
        showSma200: document.getElementById('chkSma200').checked,
        showRsi: document.getElementById('chkRsiIntegrated').checked
      }
    );
  }

  function renderAll() {
    renderQuickStrip();
    renderWatchlist();
    renderMain();
  }

  async function loadAssetHistory(asset, resetViewport = false) {
    await window.PulseData.fetchHistory(asset, 'weekly');
    if (state.years <= 1.6) {
      await window.PulseData.fetchHistory(asset, 'daily');
    }
    if (state.showCompare) {
      const spy = window.PulseData.assets.find(x => x.symbol === 'SPY');
      if (spy) {
        await window.PulseData.fetchHistory(spy, 'weekly');
        if (state.years <= 1.6) await window.PulseData.fetchHistory(spy, 'daily');
      }
    }
    if (resetViewport || !state.viewStartT || !state.viewEndT) {
      setViewportFromYears(Math.min(asset.maxYears, state.years));
    }
    updateTimelineReadout();
    window.PulseAlerts.evaluateRules(window.PulseData.assets);
    renderAll();
  }

  async function selectAsset(symbol) {
    state.activeSymbol = symbol;
    state.viewStartT = null;
    state.viewEndT = null;
    const a = getActiveAsset();
    if (state.years > a.maxYears) state.years = a.maxYears;
    window.PulseAlerts.renderBuilderFields(state.activeSymbol);
    renderAll();
    await loadAssetHistory(a, true);
  }

  // Bind Interactive Zoom & Pan on the Chart SVG
  window.PulseChart.bindInteractions(document.getElementById('unifiedChartSvg'), {
    onZoom: handleZoom,
    onPan: handlePan
  });

  // Zoom +/-/Reset buttons
  document.getElementById('zoomInBtn').onclick = () => handleZoom(0.70, 0.5);
  document.getElementById('zoomOutBtn').onclick = () => handleZoom(1.40, 0.5);
  document.getElementById('resetZoomBtn').onclick = () => {
    setViewportFromYears(3);
    document.querySelectorAll('.tf-btn').forEach(b => b.classList.toggle('active', b.dataset.years === '3'));
    updateTimelineReadout();
    renderMain();
  };

  // Theme Toggle
  document.getElementById('themeToggleBtn').onclick = () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    renderMain();
  };

  // Asset Class Filter Tabs
  document.querySelectorAll('#assetTabs .tab').forEach(btn => {
    btn.onclick = () => {
      state.filterType = btn.dataset.type;
      document.querySelectorAll('#assetTabs .tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderWatchlist();
    };
  });

  // Inspector Tabs (Stats vs Alerts) + Smooth Scroll on Bell Click
  function switchInspector(panel, scrollToIt = false) {
    document.getElementById('panelStats').classList.toggle('hidden', panel !== 'stats');
    document.getElementById('panelAlerts').classList.toggle('hidden', panel !== 'alerts');
    document.querySelectorAll('.insp-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.panel === panel);
    });
    if (panel === 'alerts') window.PulseAlerts.renderBuilderFields(state.activeSymbol);
    if (scrollToIt) {
      document.getElementById('inspectorSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  document.querySelectorAll('.insp-tab').forEach(btn => {
    btn.onclick = () => switchInspector(btn.dataset.panel);
  });
  document.getElementById('quickAlertBtn').onclick = () => switchInspector('alerts');
  document.getElementById('alertsBellBtn').onclick = () => switchInspector('alerts', true);

  // Categorized Alert Tabs & Actions
  document.querySelectorAll('.acat-btn').forEach(btn => {
    btn.onclick = () => {
      window.PulseAlerts.category = btn.dataset.acat;
      document.querySelectorAll('.acat-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      window.PulseAlerts.renderBuilderFields(state.activeSymbol);
    };
  });
  document.getElementById('addRuleBtn').onclick = () => window.PulseAlerts.addRule(state.activeSymbol);
  document.getElementById('activeAlertsList').addEventListener('click', (e) => {
    if (e.target.classList.contains('del-alert')) {
      window.PulseAlerts.deleteRule(e.target.dataset.id);
    }
  });

  // Timeline Segment Buttons (Bottom Right)
  document.querySelectorAll('.tf-btn').forEach(btn => {
    btn.onclick = async () => {
      const a = getActiveAsset();
      const val = btn.dataset.years === 'ALL' ? a.maxYears : parseFloat(btn.dataset.years);
      state.years = Math.min(a.maxYears, val);
      clearActiveTfButtons();
      btn.classList.add('active');
      setViewportFromYears(state.years);
      updateTimelineReadout();
      await loadAssetHistory(a, true);
    };
  });

  // Custom Timeline Slider
  document.getElementById('customTimelineSlider').oninput = async (e) => {
    const a = getActiveAsset();
    state.years = parseInt(e.target.value, 10);
    clearActiveTfButtons();
    setViewportFromYears(state.years);
    updateTimelineReadout();
    ensureDailyIfZoomedIn(a);
    renderMain();
  };

  // Chart Overlays & Controls
  ['chartStyle', 'chkAthLine', 'chkDrawdownLine', 'chkSma50', 'chkSma200', 'chkRsiIntegrated'].forEach(id => {
    document.getElementById(id).onchange = renderMain;
  });
  document.getElementById('toggleLog').onclick = (e) => {
    state.isLog = !state.isLog;
    e.currentTarget.classList.toggle('active', state.isLog);
    renderMain();
  };
  document.getElementById('toggleCompare').onclick = async (e) => {
    state.showCompare = !state.showCompare;
    e.currentTarget.classList.toggle('active', state.showCompare);
    if (state.showCompare) await loadAssetHistory(getActiveAsset(), false);
    else renderMain();
  };
  document.getElementById('searchInput').oninput = () => {
    renderWatchlist();
  };

  // Add Asset Modal
  const modal = document.getElementById('addAssetModal');
  document.getElementById('openAddModalBtn').onclick = () => modal.classList.remove('hidden');
  document.getElementById('closeAddModalBtn').onclick = () => modal.classList.add('hidden');
  document.getElementById('saveNewAssetBtn').onclick = async () => {
    const added = window.PulseData.addAsset({
      symbol: document.getElementById('newSymbol').value,
      name: document.getElementById('newName').value,
      type: document.getElementById('newType').value,
      price: parseFloat(document.getElementById('newPrice').value),
      ath: parseFloat(document.getElementById('newAth').value)
    });
    if (added) {
      modal.classList.add('hidden');
      document.getElementById('newSymbol').value = '';
      document.getElementById('newName').value = '';
      document.getElementById('newPrice').value = '';
      document.getElementById('newAth').value = '';
      window.PulseAlerts.showToast(`Added ${added.symbol} — fetching real market data...`);
      await selectAsset(added.symbol);
    }
  };

  // Initial Load
  applyTheme();
  window.PulseAlerts.renderBuilderFields(state.activeSymbol);
  window.PulseAlerts.renderList();
  renderAll();

  window.PulseData.fetchLiveQuotes().then(() => {
    renderQuickStrip();
    renderWatchlist();
  });
  loadAssetHistory(getActiveAsset(), true);

  // Refresh live quotes every 25s without resetting the user's current zoom/pan window
  setInterval(async () => {
    await window.PulseData.fetchLiveQuotes();
    window.PulseAlerts.evaluateRules(window.PulseData.assets);
    renderAll();
  }, 25000);
})();
