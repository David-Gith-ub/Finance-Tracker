// PulseATH Main Application Controller — 1:1 Crisp MyStocks-Style Chart, Custom Button Popover, Dynamic Candle Duration, Zoom & Pan
(function () {
  window.PulseData.init();
  window.PulseAlerts.init();

  const SEC_DAY = 86400;
  const SEC_YEAR = 365.25 * SEC_DAY;

  const savedActiveSym = localStorage.getItem('pulseath_active_symbol_v1');
  const initialSymbol = (savedActiveSym && window.PulseData.assets.some(a => a.symbol === savedActiveSym))
    ? savedActiveSym
    : (window.PulseData.assets[0]?.symbol || 'MSFT');

  const state = {
    activeSymbol: initialSymbol,
    filterType: 'ALL',
    years: 5,
    candleDuration: 'auto', // 'auto' | '1d' | '1wk' | '1mo'
    viewStartT: null,
    viewEndT: null,
    isLog: false,
    compareSymbol: null, // Any symbol selected via Compare modal
    compareAssetObj: null,
    recentSymbols: JSON.parse(localStorage.getItem('pulseath_recent_v1') || '["MSFT","NVDA","SPY","BTC"]'),
    theme: localStorage.getItem('pulseath_theme') || 'dark',
    fetchPending: {}
  };

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    const btn = document.getElementById('themeToggleBtn');
    if (btn) btn.textContent = state.theme === 'dark' ? '☀️ Light' : '🌙 Dark';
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

  function setViewportFromYears(years, preserveCenter = false) {
    const a = getActiveAsset();
    const prefInt = window.PulseData.resolveInterval(years, state.candleDuration);
    const bounds = window.PulseData.getFullTimeBounds(a, prefInt);
    state.years = years;
    if (!bounds) {
      state.viewStartT = null;
      state.viewEndT = null;
      return;
    }

    const newSpan = Math.min(bounds.maxT - bounds.minT, years * SEC_YEAR);

    // If scrolled back in time and preserveCenter is true, zoom around the center of the currently visible window!
    if (preserveCenter && state.viewStartT && state.viewEndT && (bounds.maxT - state.viewEndT) > 14 * SEC_DAY) {
      const centerT = (state.viewStartT + state.viewEndT) / 2;
      let newStart = centerT - newSpan / 2;
      let newEnd = centerT + newSpan / 2;
      if (newEnd > bounds.maxT) {
        newEnd = bounds.maxT;
        newStart = Math.max(bounds.minT, newEnd - newSpan);
      }
      if (newStart < bounds.minT) {
        newStart = bounds.minT;
        newEnd = Math.min(bounds.maxT, newStart + newSpan);
      }
      state.viewStartT = newStart;
      state.viewEndT = newEnd;
    } else {
      state.viewEndT = bounds.maxT;
      state.viewStartT = Math.max(bounds.minT, bounds.maxT - newSpan);
    }
  }

  function updateTimelineReadout() {
    const a = getActiveAsset();
    const slider = document.getElementById('customTimelineSlider');
    slider.max = Math.max(2, a.maxYears);

    const readoutEl = document.getElementById('customTimelineReadout');
    if (state.viewStartT && state.viewEndT) {
      const spanSec = state.viewEndT - state.viewStartT;
      const spanDays = Math.max(1, Math.round(spanSec / SEC_DAY));
      const spanYears = spanSec / SEC_YEAR;
      if (spanDays < 60) {
        readoutEl.textContent = `${spanDays} Days`;
      } else if (spanYears < 1) {
        readoutEl.textContent = `${Math.round(spanDays / 30.4)} Mo`;
      } else if (spanYears >= a.maxYears - 0.3) {
        readoutEl.textContent = `Max (${a.maxYears}y)`;
      } else {
        readoutEl.textContent = `${spanYears.toFixed(spanYears < 3 ? 1 : 0)} Yrs`;
      }
    }
  }

  function clearActiveTfButtons() {
    document.querySelectorAll('#timeframes .tf-btn[data-years], #customSpanBtn').forEach(b => b.classList.remove('active'));
  }

  // Seamless Pan Left / Right (keeps exact same candle interval & width across full history)
  function handlePan(fracDelta) {
    const a = getActiveAsset();
    const prefInt = window.PulseData.resolveInterval(state.years, state.candleDuration);
    const bounds = window.PulseData.getFullTimeBounds(a, prefInt);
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
    updateTimelineReadout();
    renderMain();
  }

  function renderQuickStrip() {
    const q = document.getElementById('searchInput').value.trim().toLowerCase();
    const strip = document.getElementById('quickTickerStrip');
    strip.innerHTML = '';
    window.PulseData.assets
      .filter(a => !q || a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q))
      .forEach(a => {
        const btn = document.createElement('button');
        btn.className = `quick-chip ${a.symbol === state.activeSymbol ? 'active' : ''}`;
        btn.dataset.symbol = a.symbol;
        btn.innerHTML = `<strong class="mono">${a.symbol}</strong>`;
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
        row.dataset.symbol = a.symbol;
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
          const wlModal = document.getElementById('watchlistModal');
          if (wlModal) wlModal.classList.add('hidden');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        };
        container.appendChild(row);
      });
  }

  function renderMain() {
    const a = getActiveAsset();
    const pctAth = a.ath ? (((a.price - a.ath) / a.ath) * 100).toFixed(1) : '0.0';
    const recov = (a.price && a.ath > a.price) ? (((a.ath - a.price) / a.price) * 100).toFixed(1) : '0.0';

    document.getElementById('mainSymbol').textContent = a.symbol;
    document.getElementById('mainName').textContent = a.name;
    document.getElementById('mainType').textContent = a.type;
    document.getElementById('mainPrice').textContent = '$' + a.price.toLocaleString(undefined, { maximumFractionDigits: 2 });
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

    // Draw 1:1 Native Crisp Chart & Update Live Visible-Window % Change
    const svg = document.getElementById('unifiedChartSvg');
    const bounds = window.PulseData.getFullTimeBounds(a);
    if (bounds && (!state.viewStartT || !state.viewEndT)) {
      setViewportFromYears(state.years);
      updateTimelineReadout();
    }

    const win = (state.viewStartT && state.viewEndT)
      ? window.PulseData.getVisibleWindow(a, state.viewStartT, state.viewEndT, state.candleDuration)
      : null;

    // Update the purple-highlighted % figure LIVE to match the currently visible chart range!
    const chgEl = document.getElementById('mainChange');
    let displayPct = a.change;
    if (win && win.candles && win.candles.length >= 2) {
      const firstC = win.candles[0].close;
      const lastC = win.candles[win.candles.length - 1].close;
      if (firstC > 0) displayPct = ((lastC - firstC) / firstC) * 100;
    }
    chgEl.textContent = `${displayPct >= 0 ? '+' : ''}${displayPct.toFixed(2)}%`;
    chgEl.className = `price-change ${displayPct >= 0 ? 'up' : 'down'}`;

    const cmpWin = (state.compareAssetObj && state.viewStartT && state.viewEndT)
      ? window.PulseData.getVisibleWindow(state.compareAssetObj, state.viewStartT, state.viewEndT, state.candleDuration)
      : null;

    const showRsi = document.getElementById('chkRsiIntegrated').checked;
    const stageEl = document.getElementById('chartStage');
    if (stageEl) stageEl.classList.toggle('no-rsi', !showRsi);

    window.PulseChart.render(
      svg,
      document.getElementById('chartTooltip'),
      a,
      win ? win.candles : null,
      {
        style: document.getElementById('chartStyle').value,
        isLog: state.isLog,
        compareSymbol: state.compareSymbol,
        compareCandles: cmpWin ? cmpWin.candles : null,
        showAth: document.getElementById('chkAthLine').checked,
        showDrawdown: document.getElementById('chkDrawdownLine').checked,
        showSma50: document.getElementById('chkSma50').checked,
        showSma200: document.getElementById('chkSma200').checked,
        showVolume: document.getElementById('chkVolume').checked,
        showRsi
      }
    );
  }

  function renderAll() {
    renderQuickStrip();
    renderWatchlist();
    renderMain();
  }

  async function loadAssetHistory(asset, resetViewport = false) {
    const neededInt = window.PulseData.resolveInterval(state.years, state.candleDuration);
    // Load the active resolution AND full '1mo' max history in parallel so true ATH + inception are always accurate!
    const jobs = [window.PulseData.fetchHistory(asset, neededInt)];
    if (neededInt !== '1mo') jobs.push(window.PulseData.fetchHistory(asset, '1mo'));
    if (state.compareAssetObj) {
      jobs.push(window.PulseData.fetchHistory(state.compareAssetObj, neededInt));
    }
    await Promise.all(jobs);

    if (resetViewport || !state.viewStartT || !state.viewEndT) {
      setViewportFromYears(Math.min(asset.maxYears, state.years));
    }
    updateTimelineReadout();
    window.PulseAlerts.evaluateRules(window.PulseData.assets);
    renderAll();
  }

  async function selectAsset(symbol) {
    state.activeSymbol = symbol;
    try { localStorage.setItem('pulseath_active_symbol_v1', symbol); } catch (_) {}
    state.recentSymbols = [symbol, ...state.recentSymbols.filter(s => s !== symbol)].slice(0, 6);
    try { localStorage.setItem('pulseath_recent_v1', JSON.stringify(state.recentSymbols)); } catch (_) {}
    state.viewStartT = null;
    state.viewEndT = null;
    const a = getActiveAsset();
    if (state.years > a.maxYears) state.years = a.maxYears;
    window.PulseAlerts.renderBuilderFields(state.activeSymbol);
    renderAll();
    await loadAssetHistory(a, true);
  }

  // Bind Interactive Left/Right Pan & 1:1 Resize Re-render
  window.PulseChart.bindInteractions(document.getElementById('unifiedChartSvg'), {
    onPan: handlePan,
    onResize: () => renderMain()
  });

  // Jump Back to Present Button in Options Strip
  document.getElementById('resetPanBtn').onclick = () => {
    setViewportFromYears(state.years, false);
    updateTimelineReadout();
    renderMain();
  };

  // Candle Duration Selector (Auto / 1 Day / 1 Week / 1 Month)
  document.getElementById('candleDuration').onchange = async (e) => {
    state.candleDuration = e.target.value;
    await loadAssetHistory(getActiveAsset(), false);
  };

  // Custom Timescale Button Popover (Type a number OR slide!)
  const customDrawer = document.getElementById('customSpanDrawer');
  const customBtn = document.getElementById('customSpanBtn');
  const customNum = document.getElementById('customNumInput');
  const customUnit = document.getElementById('customUnitSelect');
  const customSlider = document.getElementById('customTimelineSlider');

  customBtn.onclick = () => {
    const a = getActiveAsset();
    customSlider.max = Math.max(2, a.maxYears);
    customDrawer.classList.toggle('hidden');
  };

  async function applyCustomSpan(yearsVal, labelText) {
    const a = getActiveAsset();
    state.years = Math.min(a.maxYears, Math.max(0.05, yearsVal));
    clearActiveTfButtons();
    customBtn.classList.add('active');
    customBtn.textContent = labelText;
    setViewportFromYears(state.years, true);
    updateTimelineReadout();
    await loadAssetHistory(a, false);
  }

  customSlider.oninput = async (e) => {
    const yrs = parseInt(e.target.value, 10);
    customUnit.value = 'years';
    customNum.value = yrs;
    document.getElementById('customTimelineReadout').textContent = `${yrs} ${yrs === 1 ? 'Year' : 'Years'}`;
    await applyCustomSpan(yrs, `${yrs}Y`);
  };

  document.getElementById('applyCustomSpanBtn').onclick = async () => {
    const rawVal = Math.max(1, parseFloat(customNum.value) || 1);
    const unit = customUnit.value;
    const yrs = unit === 'months' ? rawVal / 12 : rawVal;
    const lbl = unit === 'months' ? `${Math.round(rawVal)}M` : `${rawVal}Y`;
    if (unit === 'years') customSlider.value = Math.min(parseInt(customSlider.max, 10), Math.round(rawVal));
    await applyCustomSpan(yrs, lbl);
    customDrawer.classList.add('hidden');
  };

  // Timeline Segment Buttons (center-anchored when scrolled back in time!)
  document.querySelectorAll('#timeframes .tf-btn[data-years]').forEach(btn => {
    btn.onclick = async () => {
      const a = getActiveAsset();
      const val = btn.dataset.years === 'ALL' ? a.maxYears : parseFloat(btn.dataset.years);
      state.years = Math.min(a.maxYears, val);
      clearActiveTfButtons();
      btn.classList.add('active');
      customBtn.textContent = 'Custom';
      customDrawer.classList.add('hidden');
      const keepCenter = btn.dataset.years !== 'ALL';
      setViewportFromYears(state.years, keepCenter);
      updateTimelineReadout();
      await loadAssetHistory(a, false);
    };
  });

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

  // Inspector Tabs (Stats vs Alerts)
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

  // Chart Overlays & Controls
  ['chartStyle', 'chkAthLine', 'chkDrawdownLine', 'chkSma50', 'chkSma200', 'chkVolume', 'chkRsiIntegrated'].forEach(id => {
    document.getElementById(id).onchange = renderMain;
  });
  document.getElementById('toggleLog').onclick = (e) => {
    state.isLog = !state.isLog;
    e.currentTarget.classList.toggle('active', state.isLog);
    renderMain();
  };
  // Compare Asset Search Popup (compare against any watchlist, recent, or typed ticker)
  const compareModal = document.getElementById('compareModal');
  const compareSearchInput = document.getElementById('compareSearchInput');
  const compareBtn = document.getElementById('toggleCompare');
  const clearCompareBtn = document.getElementById('clearCompareBtn');

  function syncCompareButton() {
    if (state.compareSymbol) {
      compareBtn.textContent = `Cmp: ${state.compareSymbol}`;
      compareBtn.classList.add('active');
      clearCompareBtn.classList.remove('hidden');
    } else {
      compareBtn.textContent = '+ Compare';
      compareBtn.classList.remove('active');
      clearCompareBtn.classList.add('hidden');
    }
  }

  async function applyCompareSymbol(symRaw) {
    const sym = (symRaw || '').trim().toUpperCase();
    if (!sym || sym === state.activeSymbol) {
      compareModal.classList.add('hidden');
      return;
    }
    let targetObj = window.PulseData.assets.find(a => a.symbol === sym);
    if (!targetObj) {
      targetObj = {
        symbol: sym,
        yahooSymbol: sym,
        name: sym,
        type: 'Stock',
        price: 0, change: 0, ath: 0, maxYears: 20, specific: []
      };
    }
    state.compareSymbol = targetObj.symbol;
    state.compareAssetObj = targetObj;
    syncCompareButton();
    compareModal.classList.add('hidden');
    await loadAssetHistory(getActiveAsset(), false);
  }

  function renderCompareModalList() {
    const q = compareSearchInput.value.trim().toLowerCase();

    // Recently Viewed chips
    const recentWrap = document.getElementById('compareRecentSection');
    const recentChips = document.getElementById('compareRecentChips');
    const recents = state.recentSymbols.filter(s => s !== state.activeSymbol && (!q || s.toLowerCase().includes(q)));
    if (recents.length) {
      recentWrap.classList.remove('hidden');
      recentChips.innerHTML = '';
      recents.forEach(sym => {
        const b = document.createElement('button');
        b.className = `quick-chip ${state.compareSymbol === sym ? 'active' : ''}`;
        b.innerHTML = `<strong class="mono">${sym}</strong>`;
        b.onclick = () => applyCompareSymbol(sym);
        recentChips.appendChild(b);
      });
    } else {
      recentWrap.classList.add('hidden');
    }

    // Watchlist rows
    const listEl = document.getElementById('compareAssetRows');
    listEl.innerHTML = '';
    window.PulseData.assets
      .filter(a => a.symbol !== state.activeSymbol && (!q || a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q)))
      .forEach(a => {
        const row = document.createElement('div');
        row.className = `wl-row ${state.compareSymbol === a.symbol ? 'selected' : ''}`;
        row.innerHTML = `
          <div>
            <div><span class="wl-sym mono">${a.symbol}</span><span class="wl-type">${a.type}</span></div>
            <div class="wl-name">${a.name}</div>
          </div>
          <div class="wl-right mono">
            <div><strong>$${a.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong></div>
          </div>
        `;
        row.onclick = () => applyCompareSymbol(a.symbol);
        listEl.appendChild(row);
      });
  }

  compareBtn.onclick = () => {
    compareSearchInput.value = '';
    renderCompareModalList();
    compareModal.classList.remove('hidden');
    setTimeout(() => compareSearchInput.focus(), 50);
  };
  document.getElementById('closeCompareBtn').onclick = () => compareModal.classList.add('hidden');
  compareModal.addEventListener('click', (e) => {
    if (e.target === compareModal) compareModal.classList.add('hidden');
  });
  clearCompareBtn.onclick = () => {
    state.compareSymbol = null;
    state.compareAssetObj = null;
    syncCompareButton();
    compareModal.classList.add('hidden');
    renderMain();
  };
  compareSearchInput.oninput = renderCompareModalList;
  document.getElementById('compareCustomBtn').onclick = () => applyCompareSymbol(compareSearchInput.value);
  compareSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyCompareSymbol(compareSearchInput.value);
  });
  const searchInputEl = document.getElementById('searchInput');
  searchInputEl.oninput = () => {
    renderQuickStrip();
    renderWatchlist();
  };
  searchInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const q = searchInputEl.value.trim().toLowerCase();
      if (!q) return;
      const match = window.PulseData.assets.find(a => a.symbol.toLowerCase() === q)
        || window.PulseData.assets.find(a => a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q));
      if (match) {
        selectAsset(match.symbol);
        searchInputEl.blur();
      }
    }
  });

  // Watchlist Modal (opened from ☰ List button on left of top ticker strip)
  const watchlistModal = document.getElementById('watchlistModal');
  document.getElementById('openWatchlistBtn').onclick = () => {
    renderWatchlist();
    watchlistModal.classList.remove('hidden');
  };
  document.getElementById('closeWatchlistBtn').onclick = () => watchlistModal.classList.add('hidden');
  watchlistModal.addEventListener('click', (e) => {
    if (e.target === watchlistModal) watchlistModal.classList.add('hidden');
  });

  // Add Asset Modal
  const modal = document.getElementById('addAssetModal');
  document.getElementById('openAddModalBtn').onclick = () => {
    watchlistModal.classList.add('hidden');
    modal.classList.remove('hidden');
  };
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

  // Reusable Long-Press (~650ms) Drag-to-Reorder for Horizontal ('x') or Vertical ('y') Lists
  function enableStripReorder(strip, itemSelector, idAttr, onOrderSaved, axis = 'x') {
    if (!strip) return;
    let holdTimer = null;
    let dragItem = null;
    let startX = 0;
    let startY = 0;
    let suppressNextClick = false;

    const getDirectItem = (target) => target.closest(itemSelector);

    const startHold = (e, clientX, clientY) => {
      const item = getDirectItem(e.target);
      if (!item || item.parentElement !== strip) return;
      startX = clientX;
      startY = clientY;
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        dragItem = item;
        dragItem.classList.add('reordering');
        strip.classList.add('reorder-active');
        suppressNextClick = true;
        if (navigator.vibrate) { try { navigator.vibrate(25); } catch (_) {} }
      }, 650);
    };

    const moveDrag = (e, clientX, clientY) => {
      if (!dragItem) {
        if (holdTimer && (Math.abs(clientX - startX) > 10 || Math.abs(clientY - startY) > 10)) {
          clearTimeout(holdTimer);
          holdTimer = null;
        }
        return;
      }
      e.preventDefault();

      const sRect = strip.getBoundingClientRect();
      if (axis === 'x') {
        if (clientX < sRect.left + 36) strip.scrollLeft -= 10;
        else if (clientX > sRect.right - 36) strip.scrollLeft += 10;
      } else {
        if (clientY < sRect.top + 36) strip.scrollTop -= 10;
        else if (clientY > sRect.bottom - 36) strip.scrollTop += 10;
      }

      const siblings = Array.from(strip.children).filter(el => el !== dragItem);
      for (const sib of siblings) {
        const r = sib.getBoundingClientRect();
        const pos = axis === 'x' ? clientX : clientY;
        const mid = axis === 'x' ? (r.left + r.width / 2) : (r.top + r.height / 2);
        if (pos < mid && dragItem.compareDocumentPosition(sib) & Node.DOCUMENT_POSITION_PRECEDING) {
          strip.insertBefore(dragItem, sib);
          break;
        } else if (pos > mid && dragItem.compareDocumentPosition(sib) & Node.DOCUMENT_POSITION_FOLLOWING) {
          strip.insertBefore(dragItem, sib.nextSibling);
          break;
        }
      }
    };

    const endDrag = () => {
      clearTimeout(holdTimer);
      holdTimer = null;
      if (dragItem) {
        dragItem.classList.remove('reordering');
        strip.classList.remove('reorder-active');
        dragItem = null;
        const order = Array.from(strip.children).map(el => el.getAttribute(idAttr)).filter(Boolean);
        onOrderSaved(order);
        setTimeout(() => { suppressNextClick = false; }, 120);
      }
    };

    strip.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) startHold(e, e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    strip.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1) moveDrag(e, e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: false });
    strip.addEventListener('touchend', endDrag);
    strip.addEventListener('touchcancel', endDrag);

    strip.addEventListener('mousedown', (e) => {
      if (e.button === 0) startHold(e, e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', (e) => moveDrag(e, e.clientX, e.clientY));
    window.addEventListener('mouseup', endDrag);

    strip.addEventListener('click', (e) => {
      if (suppressNextClick) {
        e.preventDefault();
        e.stopPropagation();
        suppressNextClick = false;
      }
    }, true);
  }

  // 1. Options Strip Reorder (Horizontal)
  (function initOptionsStripReorder() {
    const ORDER_KEY = 'pulseath_opts_order_v1';
    const strip = document.getElementById('chartOptionsStrip');
    if (!strip) return;
    try {
      const saved = JSON.parse(localStorage.getItem(ORDER_KEY) || 'null');
      if (Array.isArray(saved) && saved.length) {
        saved.forEach(id => {
          const el = strip.querySelector(`[data-opt-id="${id}"]`);
          if (el) strip.appendChild(el);
        });
      }
    } catch (_) {}
    enableStripReorder(strip, '#chartOptionsStrip > [data-opt-id]', 'data-opt-id', (order) => {
      try { localStorage.setItem(ORDER_KEY, JSON.stringify(order)); } catch (_) {}
    }, 'x');
  })();

  // 2. Top Horizontal Ticker Strip Reorder (Horizontal -> syncs Watchlist)
  enableStripReorder(
    document.getElementById('quickTickerStrip'),
    '#quickTickerStrip > .quick-chip',
    'data-symbol',
    (symbolOrder) => {
      window.PulseData.reorderAssets(symbolOrder);
      renderWatchlist();
    },
    'x'
  );

  // 3. Watchlist Modal Reorder (Vertical -> syncs Top Ticker Strip)
  enableStripReorder(
    document.getElementById('watchlistRows'),
    '#watchlistRows > .wl-row',
    'data-symbol',
    (symbolOrder) => {
      window.PulseData.reorderAssets(symbolOrder);
      renderQuickStrip();
    },
    'y'
  );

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

  setInterval(async () => {
    await window.PulseData.fetchLiveQuotes();
    window.PulseAlerts.evaluateRules(window.PulseData.assets);
    renderAll();
  }, 25000);
})();
