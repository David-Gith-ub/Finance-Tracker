// PulseATH Categorized Alert Builder & Real-Time Evaluation Engine
const STORAGE_ALERTS_KEY = 'pulseath_alerts_v1';

const DEFAULT_ALERTS = [
  { id: 'a1', symbol: 'AAPL', category: 'MA', desc: 'Price crosses above SMA 200', status: 'HIT', type: 'MA', dir: 'above', period: 200 },
  { id: 'a2', symbol: 'BTC', category: 'ATH', desc: 'Price ATH within 2%', status: 'ON', type: 'ATH', cond: 'within', value: 2 }
];

window.PulseAlerts = {
  rules: [],
  category: 'MA',

  init() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_ALERTS_KEY) || 'null');
      this.rules = Array.isArray(saved) && saved.length ? saved : [...DEFAULT_ALERTS];
    } catch (_) {
      this.rules = [...DEFAULT_ALERTS];
    }
  },

  save() {
    try { localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(this.rules)); } catch (_) {}
  },

  renderBuilderFields(activeSymbol) {
    const box = document.getElementById('alertDynamicFields');
    document.getElementById('alertTargetSymbol').textContent = activeSymbol;

    if (this.category === 'MA') {
      box.innerHTML = `
        <div class="grid-2">
          <div>
            <label>Type</label>
            <select id="fMaType"><option value="SMA">SMA</option><option value="EMA">EMA</option></select>
          </div>
          <div>
            <label>Period</label>
            <select id="fMaPeriod">
              <option value="20">20</option>
              <option value="50" selected>50</option>
              <option value="100">100</option>
              <option value="200">200</option>
              <option value="custom">Custom...</option>
            </select>
          </div>
        </div>
        <div id="fMaCustomWrap" class="hidden">
          <label>Custom Period</label>
          <input id="fMaCustom" type="number" min="2" max="500" value="150" />
        </div>
        <div>
          <label>Condition</label>
          <select id="fMaDir">
            <option value="goes below">Price goes below</option>
            <option value="goes above">Price goes above</option>
            <option value="crosses below">Price crosses below</option>
            <option value="crosses above">Price crosses above</option>
          </select>
        </div>
      `;
    } else if (this.category === 'ATH') {
      box.innerHTML = `
        <div>
          <label>ATH Metric</label>
          <select id="fAthMetric">
            <option value="Price ATH">Price ATH</option>
            <option value="% From ATH">% Distance from ATH</option>
            <option value="Days Since ATH">Time Since ATH (Days)</option>
          </select>
        </div>
        <div class="grid-2">
          <div>
            <label>Condition</label>
            <select id="fAthCond">
              <option value="hits new ATH">Hits New ATH</option>
              <option value="within">Within % of ATH</option>
              <option value="drops below">Drops &gt; % off ATH</option>
              <option value="exceeds">Exceeds (days)</option>
            </select>
          </div>
          <div>
            <label>Value</label>
            <input id="fAthVal" type="number" value="5" />
          </div>
        </div>
      `;
    } else if (this.category === 'FUND') {
      box.innerHTML = `
        <div>
          <label>Fundamental Stat</label>
          <select id="fFundStat">
            <option value="EPS (TTM)">EPS (TTM)</option>
            <option value="Trailing P/E">Trailing P/E</option>
            <option value="Forward P/E">Forward P/E</option>
            <option value="Revenue (TTM)">Revenue (TTM)</option>
            <option value="Free Cash Flow">Free Cash Flow</option>
          </select>
        </div>
        <div class="grid-2">
          <div>
            <label>Condition</label>
            <select id="fFundCond">
              <option value="hits new ATH">Hits New ATH</option>
              <option value="goes above">Goes Above</option>
              <option value="goes below">Goes Below</option>
              <option value="above percentile">Above 5Y Pct (%)</option>
            </select>
          </div>
          <div>
            <label>Value</label>
            <input id="fFundVal" type="text" value="90" />
          </div>
        </div>
      `;
    } else if (this.category === 'RSI') {
      box.innerHTML = `
        <div class="grid-2">
          <div>
            <label>RSI Period</label>
            <select id="fRsiPeriod">
              <option value="7">RSI (7)</option>
              <option value="14" selected>RSI (14)</option>
              <option value="21">RSI (21)</option>
            </select>
          </div>
          <div>
            <label>Level</label>
            <input id="fRsiVal" type="number" min="1" max="99" value="30" />
          </div>
        </div>
        <div>
          <label>Condition</label>
          <select id="fRsiCond">
            <option value="drops below">Drops Below (Oversold)</option>
            <option value="rises above">Rises Above (Overbought)</option>
            <option value="crosses below">Crosses Below</option>
            <option value="crosses above">Crosses Above</option>
          </select>
        </div>
      `;
    } else if (this.category === 'VOL') {
      box.innerHTML = `
        <div>
          <label>Metric</label>
          <select id="fVolMetric">
            <option value="RVOL (20d)">Relative Volume (RVOL)</option>
            <option value="30d Volatility">30d Volatility (%)</option>
          </select>
        </div>
        <div class="grid-2">
          <div>
            <label>Condition</label>
            <select id="fVolCond">
              <option value="spikes above">Spikes Above</option>
              <option value="drops below">Drops Below</option>
            </select>
          </div>
          <div>
            <label>Threshold</label>
            <input id="fVolVal" type="text" value="2.0x" />
          </div>
        </div>
      `;
    }

    box.querySelectorAll('select, input').forEach(el => {
      el.oninput = () => this.updatePreview(activeSymbol);
      el.onchange = () => this.updatePreview(activeSymbol);
    });
    this.updatePreview(activeSymbol);
  },

  buildDraft() {
    if (this.category === 'MA') {
      const t = document.getElementById('fMaType').value;
      const pSel = document.getElementById('fMaPeriod').value;
      const wrap = document.getElementById('fMaCustomWrap');
      if (wrap) wrap.classList.toggle('hidden', pSel !== 'custom');
      const p = pSel === 'custom' ? (document.getElementById('fMaCustom').value || 150) : pSel;
      const d = document.getElementById('fMaDir').value;
      return { desc: `Price ${d} ${t} ${p}`, cond: d, period: Number(p) };
    }
    if (this.category === 'ATH') {
      const m = document.getElementById('fAthMetric').value;
      const c = document.getElementById('fAthCond').value;
      const v = Number(document.getElementById('fAthVal').value || 0);
      if (c === 'hits new ATH') return { desc: `${m} hits new ATH`, cond: c, value: v };
      if (c === 'exceeds') return { desc: `Time since ATH exceeds ${v} days`, cond: c, value: v };
      return { desc: `${m} ${c} ${v}%`, cond: c, value: v };
    }
    if (this.category === 'FUND') {
      const s = document.getElementById('fFundStat').value;
      const c = document.getElementById('fFundCond').value;
      const v = document.getElementById('fFundVal').value;
      if (c === 'hits new ATH') return { desc: `${s} hits new ATH`, cond: c, value: v };
      if (c === 'above percentile') return { desc: `${s} above ${v}th 5Y percentile`, cond: c, value: v };
      return { desc: `${s} ${c} ${v}`, cond: c, value: v };
    }
    if (this.category === 'RSI') {
      const p = document.getElementById('fRsiPeriod').value;
      const c = document.getElementById('fRsiCond').value;
      const v = Number(document.getElementById('fRsiVal').value || 30);
      return { desc: `RSI(${p}) ${c} ${v}`, cond: c, value: v };
    }
    const m = document.getElementById('fVolMetric').value;
    const c = document.getElementById('fVolCond').value;
    const v = document.getElementById('fVolVal').value;
    return { desc: `${m} ${c} ${v}`, cond: c, value: v };
  },

  updatePreview(activeSymbol) {
    const draft = this.buildDraft();
    document.getElementById('alertPreviewText').textContent = `${activeSymbol}: ${draft.desc}`;
  },

  addRule(activeSymbol) {
    const draft = this.buildDraft();
    const rule = {
      id: 'r_' + Date.now(),
      symbol: activeSymbol,
      category: this.category,
      desc: draft.desc,
      cond: draft.cond,
      value: draft.value,
      status: 'ON'
    };
    this.rules.unshift(rule);
    this.save();
    this.renderList();
    this.showToast(`Alert created: ${activeSymbol} — ${draft.desc}`);
  },

  deleteRule(id) {
    this.rules = this.rules.filter(r => r.id !== id);
    this.save();
    this.renderList();
  },

  renderList() {
    const list = document.getElementById('activeAlertsList');
    list.innerHTML = '';
    this.rules.forEach(r => {
      const el = document.createElement('div');
      el.className = `alert-item ${r.status === 'HIT' ? 'triggered' : ''}`;
      el.innerHTML = `
        <div class="row-between">
          <div>
            <strong>${r.symbol}</strong>
            <span class="alert-cat-pill mono">${r.category}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="mono ${r.status === 'HIT' ? 'up' : 'warn'}">${r.status}</span>
            <button class="del-alert" data-id="${r.id}" title="Delete rule">×</button>
          </div>
        </div>
        <div class="muted" style="margin-top:3px;">${r.desc}</div>
      `;
      list.appendChild(el);
    });

    const count = this.rules.length;
    document.getElementById('alertBadge').textContent = count;
    document.getElementById('activeRulesCount').textContent = `${count} active`;
    const tabBtn = document.querySelector('.insp-tab[data-panel="alerts"]');
    if (tabBtn) tabBtn.textContent = `Alerts (${count})`;
  },

  evaluateRules(assets) {
    let changed = false;
    this.rules.forEach(r => {
      if (r.status === 'HIT') return;
      const a = assets.find(x => x.symbol === r.symbol);
      if (!a) return;
      if (r.category === 'ATH' && r.cond === 'hits new ATH' && a.price >= a.ath) {
        r.status = 'HIT';
        changed = true;
        this.showToast(`🚨 ${a.symbol} hit a new ATH ($${a.price.toLocaleString()})!`);
      } else if (r.category === 'ATH' && r.cond === 'within') {
        const pctOff = Math.abs(((a.price - a.ath) / a.ath) * 100);
        if (pctOff <= Number(r.value || 2)) {
          r.status = 'HIT';
          changed = true;
          this.showToast(`🔔 ${a.symbol} is within ${r.value}% of ATH!`);
        }
      }
    });
    if (changed) {
      this.save();
      this.renderList();
    }
  },

  showToast(message) {
    const container = document.getElementById('toastContainer');
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = message;
    container.appendChild(t);
    setTimeout(() => t.remove(), 4000);
  }
};
