// PulseATH Main Application Controller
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
        const pctAth = (((a.price - a.ath) / a.ath) * 100).toFixed(1);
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
              <div><strong>$${a.price.toLocaleString()}</strong></div>
              <div class="${a.change >= 0 ? 'up' : 'down'}">${a.change >= 0 ? '+' : ''}${a.change}% <span class="muted">(${pctAth}%)</span></div>
            </div>
          </div>
          <div class="wl-compact compact-only mono">
            <div><strong>${a.symbol}</strong></div>
            <div class="${a.change >= 0 ? 'up' : 'down'}">${a.change >= 0 ? '+' : ''}${a.change}%</div>
          </div>
        `;
        row.onclick = () => {
          state.activeSymbol = a.symbol;
          const slider = document.getElementById('customTimelineSlider');
          slider.max = a.maxYears;
          if (state.years > a.maxYears) {
            state.years = a.maxYears;
            slider.value = state.years;
          }
          updateTimelineReadout();
          window.PulseAlerts.renderBuilderFields(state.activeSymbol);
          renderAll();
        };
        container.appendChild(row);
      });
  }

  function renderMain() {
    const a = getActiveAsset();
    const pctAth = (((a.price - a.ath) / a.ath) * 100).toFixed(1);
    const recov = (((a.ath - a.price) / a.price) * 100).toFixed(1);

    document.getElementById('dataModeBadge').textContent = window.PulseData.liveMode;
    document.getElementById('mainSymbol').textContent = a.symbol;
    document.getElementById('mainName').textContent = a.name;
    document.getElementById('mainType').textContent = a.type;
    document.getElementById('mainPrice').textContent = '$' + a.price.toLocaleString();

    const chgEl = document.getElementById('mainChange');
    chgEl.textContent = `${a.change >= 0 ? '+' : ''}${a.change}%`;
    chgEl.className = `price-change ${a.change >= 0 ? 'up' : 'down'}`;
    document.getElementById('mainAthDist').textContent = `${pctAth}% ATH`;

    // Full Stats Panel
    document.getElementById('statAth').textContent = '$' + a.ath.toLocaleString();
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
    document.getElementById('cStatPct').textContent = `${Math.round(pctAth)}%`;
    document.getElementById('cStatTime').textContent = a.timeAth;
    document.getElementById('cStatRecov').textContent = `+${Math.round(recov)}%`;
    document.getElementById('cKeyLabel').textContent = a.compactKey[0];
    document.getElementById('cKeyVal').textContent = a.compactKey[1];

    // Draw Unified Chart
    window.PulseChart.render(
      document.getElementById('unifiedChartSvg'),
      document.getElementById('chartTooltip'),
      a,
      {
        years: state.years,
        style: document.getElementById('chartStyle').value,
        isLog: state.isLog,
        showCompare: state.showCompare,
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
    btn.onclick = () => {
      const a = getActiveAsset();
      const val = btn.dataset.years === 'ALL' ? a.maxYears : parseFloat(btn.dataset.years);
      state.years = Math.min(a.maxYears, val);
      document.getElementById('customTimelineSlider').value = Math.max(1, Math.round(state.years));
      document.querySelectorAll('.tf-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      updateTimelineReadout();
      renderMain();
    };
  });

  // Custom Timeline Slider
  document.getElementById('customTimelineSlider').oninput = (e) => {
    state.years = parseInt(e.target.value, 10);
    document.querySelectorAll('.tf-btn').forEach(b => b.classList.remove('active'));
    updateTimelineReadout();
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
  document.getElementById('toggleCompare').onclick = (e) => {
    state.showCompare = !state.showCompare;
    e.currentTarget.classList.toggle('active', state.showCompare);
    renderMain();
  };
  document.getElementById('searchInput').oninput = renderWatchlist;

  // Add Asset Modal
  const modal = document.getElementById('addAssetModal');
  document.getElementById('openAddModalBtn').onclick = () => modal.classList.remove('hidden');
  document.getElementById('closeAddModalBtn').onclick = () => modal.classList.add('hidden');
  document.getElementById('saveNewAssetBtn').onclick = () => {
    const added = window.PulseData.addAsset({
      symbol: document.getElementById('newSymbol').value,
      name: document.getElementById('newName').value,
      type: document.getElementById('newType').value,
      price: parseFloat(document.getElementById('newPrice').value),
      ath: parseFloat(document.getElementById('newAth').value)
    });
    if (added) {
      state.activeSymbol = added.symbol;
      modal.classList.add('hidden');
      document.getElementById('newSymbol').value = '';
      document.getElementById('newName').value = '';
      document.getElementById('newPrice').value = '';
      document.getElementById('newAth').value = '';
      window.PulseAlerts.showToast(`Added ${added.symbol} to watchlist`);
      renderAll();
    }
  };

  // Initial Render + Live Refresh Loop
  applyTheme();
  updateTimelineReadout();
  window.PulseAlerts.renderBuilderFields(state.activeSymbol);
  window.PulseAlerts.renderList();
  renderAll();

  // Try fetching real live prices immediately and every 20s; simulate ticks every 3.5s when offline
  window.PulseData.fetchLivePrices().then(() => {
    window.PulseAlerts.evaluateRules(window.PulseData.assets);
    renderAll();
  });

  setInterval(async () => {
    if (window.PulseData.liveMode === 'LIVE API') {
      await window.PulseData.fetchLivePrices();
    } else {
      window.PulseData.simulateTick();
    }
    window.PulseAlerts.evaluateRules(window.PulseData.assets);
    renderAll();
  }, 4000);
})();
