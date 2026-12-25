// PulseATH Main Application Controller (Real Historical Charts + Live Quotes)
(function () {
  window.PulseData.init();
  window.PulseAlerts.init();

  const state = {
    activeSymbol: 'NVDA',
    filterType: 'ALL',
    years: 3,
    isLog: false,
    showCompare: false,
    phonePreview: false,
    theme: localStorage.getItem('pulseath_theme') || 'dark'
  };

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    document.getElementById('themeToggleBtn').textContent = state.theme === 'dark' ? '☀️' : '🌙';
    try { localStorage.setItem('pulseath_theme', state.theme); } catch (_) {}
  }

  function getActiveAsset() {
    return window.PulseData.assets.find(a => a.symbol === state.activeSymbol) || window.PulseData.assets[0];
  }

  function updateTimelineReadout() {
    const a = getActiveAsset();
    const slider = document.getElementById('customTimelineSlider');
    slider.max = a.maxYears;
    const el = document.getElementById('customTimelineReadout');
    if (state.years < 1) {
      el.textContent = `${Math.max(1, Math.round(state.years * 12))} Mo`;
    } else if (state.years >= a.maxYears) {
      el.textContent = `ALL (${a.maxYears}y)`;
    } else {
      el.textContent = `${state.years} ${state.years === 1 ? 'Year' : 'Years'}`;
    }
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
          <div class="wl-full full-only-flex">
            <div>
              <div><span class="wl-sym mono">${a.symbol}</span><span class="wl-type">${a.type}</span></div>
              <div class="wl-name">${a.name}</div>
            </div>
            <div class="wl-right mono">
              <div><strong>$${a.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong></div>
              <div class="${a.change >= 0 ? 'up' : 'down'}">${a.change >= 0 ? '+' : ''}${a.change}% <span class="muted">(${pctAth}%)</span></div>
            </div>
          </div>
          <div class="wl-compact compact-only mono">
            <div><strong>${a.symbol}</strong></div>
            <div class="${a.change >= 0 ? 'up' : 'down'}">${a.change >= 0 ? '+' : ''}${a.change}%</div>
          </div>
        `;
        row.onclick = () => selectAsset(a.symbol);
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

    // Full Stats Panel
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

    // Compact Squeezed Stats Rail
    document.getElementById('cStatAth').textContent = '$' + (a.ath > 9999 ? Math.round(a.ath / 1000) + 'k' : Math.round(a.ath));
    document.getElementById('cStatPct').textContent = `${Math.round(Number(pctAth))}%`;
    document.getElementById('cStatTime').textContent = a.timeAth;
    document.getElementById('cStatRecov').textContent = `+${Math.round(Number(recov))}%`;
    document.getElementById('cKeyLabel').textContent = a.compactKey[0];
    document.getElementById('cKeyVal').textContent = a.compactKey[1];

    // Draw Real Unified Chart
    const visibleCandles = window.PulseData.getVisibleSeries(a, state.years);
    const spyAsset = window.PulseData.assets.find(x => x.symbol === 'SPY');
    const compareCandles = (state.showCompare && spyAsset) ? window.PulseData.getVisibleSeries(spyAsset, state.years) : null;

    window.PulseChart.render(
      document.getElementById('unifiedChartSvg'),
      document.getElementById('chartTooltip'),
      a,
      visibleCandles,
      {
        years: state.years,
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
    renderWatchlist();
    renderMain();
  }

  async function loadAssetHistory(asset) {
    // Always load full weekly max history (for real ATH & inception) + daily if <= 1Y
    await window.PulseData.fetchHistory(asset, 'weekly');
    if (state.years <= 1) {
      await window.PulseData.fetchHistory(asset, 'daily');
    }
    if (state.showCompare) {
      const spy = window.PulseData.assets.find(x => x.symbol === 'SPY');
      if (spy) await window.PulseData.fetchHistory(spy, state.years <= 1 ? 'daily' : 'weekly');
    }
    updateTimelineReadout();
    window.PulseAlerts.evaluateRules(window.PulseData.assets);
    renderAll();
  }

  async function selectAsset(symbol) {
    state.activeSymbol = symbol;
    const a = getActiveAsset();
    if (state.years > a.maxYears) {
      state.years = a.maxYears;
      document.getElementById('customTimelineSlider').value = state.years;
    }
    updateTimelineReadout();
    window.PulseAlerts.renderBuilderFields(state.activeSymbol);
    renderAll();
    await loadAssetHistory(a);
  }

  // Wire Theme Toggle
  document.getElementById('themeToggleBtn').onclick = () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    renderMain();
  };

  // Wire Phone Squeeze Preview Toggle
  document.getElementById('phoneModeBtn').onclick = (e) => {
    state.phonePreview = !state.phonePreview;
    document.getElementById('appFrame').classList.toggle('phone-preview', state.phonePreview);
    e.currentTarget.classList.toggle('active', state.phonePreview);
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
  function switchInspector(panel) {
    document.getElementById('panelStats').classList.toggle('hidden', panel !== 'stats');
    document.getElementById('panelAlerts').classList.toggle('hidden', panel !== 'alerts');
    document.querySelectorAll('.insp-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.panel === panel);
    });
    if (panel === 'alerts') window.PulseAlerts.renderBuilderFields(state.activeSymbol);
  }
  document.querySelectorAll('.insp-tab').forEach(btn => {
    btn.onclick = () => switchInspector(btn.dataset.panel);
  });
  document.getElementById('quickAlertBtn').onclick = () => switchInspector('alerts');
  document.getElementById('alertsBellBtn').onclick = () => switchInspector('alerts');
  document.getElementById('compactAlertBtn').onclick = () => {
    if (state.phonePreview) document.getElementById('phoneModeBtn').click();
    switchInspector('alerts');
  };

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
      document.getElementById('customTimelineSlider').value = Math.max(1, Math.round(state.years));
      document.querySelectorAll('.tf-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      updateTimelineReadout();
      await loadAssetHistory(a);
    };
  });

  // Custom Timeline Slider
  document.getElementById('customTimelineSlider').oninput = async (e) => {
    state.years = parseInt(e.target.value, 10);
    document.querySelectorAll('.tf-btn').forEach(b => b.classList.remove('active'));
    updateTimelineReadout();
    await loadAssetHistory(getActiveAsset());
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
    if (state.showCompare) await loadAssetHistory(getActiveAsset());
    else renderMain();
  };
  document.getElementById('searchInput').oninput = renderWatchlist;

  // Add Asset Modal (automatically fetches real history for any valid ticker!)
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

  // Initial Load: Fetch real quotes for watchlist + real full history for active asset
  applyTheme();
  updateTimelineReadout();
  window.PulseAlerts.renderBuilderFields(state.activeSymbol);
  window.PulseAlerts.renderList();
  renderAll();

  window.PulseData.fetchLiveQuotes().then(() => renderWatchlist());
  loadAssetHistory(getActiveAsset());

  // Refresh live quotes every 25s
  setInterval(async () => {
    await window.PulseData.fetchLiveQuotes();
    window.PulseAlerts.evaluateRules(window.PulseData.assets);
    renderAll();
  }, 25000);
})();
