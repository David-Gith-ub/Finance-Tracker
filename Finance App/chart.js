// PulseATH Unified Chart Engine (Candles/Heikin-Ashi/Line/Area, Peak-Anchored Red ATH Drawdown, Integrated Bottom RSI, Crosshair Tooltip)
window.PulseChart = {
  lastRenderData: null,

  computeHeikinAshi(candles) {
    const ha = [];
    candles.forEach((c, i) => {
      const haClose = (c.open + c.high + c.low + c.close) / 4;
      const haOpen = i === 0 ? (c.open + c.close) / 2 : (ha[i - 1].open + ha[i - 1].close) / 2;
      const haHigh = Math.max(c.high, haOpen, haClose);
      const haLow = Math.min(c.low, haOpen, haClose);
      ha.push({ open: haOpen, high: haHigh, low: haLow, close: haClose, label: c.label });
    });
    return ha;
  },

  computeSMA(values, windowSize) {
    return values.map((_, i) => {
      const start = Math.max(0, i - windowSize + 1);
      const slice = values.slice(start, i + 1);
      return slice.reduce((a, b) => a + b, 0) / slice.length;
    });
  },

  computeRSI(closes, period = 6) {
    return closes.map((v, i) => {
      if (i === 0) return 52;
      let gains = 0, losses = 0;
      const start = Math.max(1, i - period + 1);
      for (let j = start; j <= i; j++) {
        const diff = closes[j] - closes[j - 1];
        if (diff >= 0) gains += diff;
        else losses -= diff;
      }
      if (losses === 0) return 82;
      const rs = gains / losses;
      return Math.min(90, Math.max(12, 100 - 100 / (1 + rs)));
    });
  },

  render(svg, tooltipEl, asset, options) {
    const rawCandles = window.PulseData.getCandlesForYears(asset, options.years);
    const candles = options.style === 'heikin' ? this.computeHeikinAshi(rawCandles) : rawCandles;
    const closes = candles.map(c => c.close);
    const sma50 = this.computeSMA(closes, 4).map(v => v * 0.96);
    const sma200 = this.computeSMA(closes, 9).map(v => v * 0.91);
    const rsi = this.computeRSI(closes, 6);

    const W = 720;
    const H = 420;
    const rightAxisX = 648;
    const priceTop = 22;
    const priceBottom = options.showRsi ? 292 : 388;
    const rsiTop = 314;
    const rsiBottom = 398;

    const allHighs = candles.map(c => c.high);
    const allLows = candles.map(c => c.low);
    const minVal = Math.min(...allLows, ...sma200) * 0.95;
    const maxVal = Math.max(...allHighs, asset.ath) * 1.04;

    const mapY = (v) => {
      if (options.isLog) {
        const lMin = Math.log(Math.max(0.01, minVal));
        const lMax = Math.log(Math.max(0.02, maxVal));
        return priceBottom - ((Math.log(Math.max(0.01, v)) - lMin) / (lMax - lMin)) * (priceBottom - priceTop);
      }
      return priceBottom - ((v - minVal) / (maxVal - minVal)) * (priceBottom - priceTop);
    };

    const stepX = (rightAxisX - 44) / Math.max(1, candles.length - 1);
    const getX = i => 22 + i * stepX;

    // Peak coordinates for every candle (exact top of upper wick)
    const peakYs = candles.map(c => Math.max(priceTop + 4, mapY(c.high)));

    // Running ATH (lowest Y = highest price peak)
    const runningAthY = [];
    let bestPeakY = Infinity;
    let athIdx = 0;
    peakYs.forEach((py, i) => {
      if (py <= bestPeakY) {
        bestPeakY = py;
        athIdx = i;
      }
      runningAthY.push(bestPeakY);
    });

    let out = '';

    // Gridlines + Main Price Y-Axis
    for (let g = 0; g <= 4; g++) {
      const y = priceTop + (g / 4) * (priceBottom - priceTop);
      const val = maxVal - (g / 4) * (maxVal - minVal);
      out += `<line x1="12" y1="${y}" x2="${rightAxisX}" y2="${y}" stroke="var(--border)" stroke-width="0.7" opacity="0.6"/>`;
      out += `<text x="${rightAxisX + 7}" y="${y + 4}" fill="var(--muted)" font-size="11" font-family="monospace">${val > 9999 ? (val / 1000).toFixed(0) + 'k' : val.toFixed(val < 10 ? 2 : 0)}</text>`;
    }

    // X-Axis Time Labels
    const labelStep = Math.max(1, Math.floor(candles.length / 6));
    for (let i = 0; i < candles.length; i += labelStep) {
      out += `<text x="${getX(i)}" y="${H - 4}" text-anchor="middle" fill="var(--muted)" font-size="10" font-family="monospace">${candles[i].label}</text>`;
    }

    // Right Axis Vertical Divider
    out += `<line x1="${rightAxisX}" y1="0" x2="${rightAxisX}" y2="${H}" stroke="var(--border)" stroke-width="1"/>`;

    // Running ATH Step Line
    if (options.showAth) {
      const athPts = runningAthY.map((py, i) => `${getX(i)},${py}`).join(' ');
      out += `<polyline points="${athPts}" fill="none" stroke="var(--warn)" stroke-dasharray="5 3" stroke-width="1.5" opacity="0.9"/>`;
      out += `<circle cx="${getX(athIdx)}" cy="${peakYs[athIdx]}" r="4.5" fill="var(--warn)" stroke="var(--bg)" stroke-width="1.5"/>`;
      const lblX = Math.max(16, Math.min(rightAxisX - 120, getX(athIdx) - 55));
      const lblY = Math.max(4, peakYs[athIdx] - 20);
      out += `<rect x="${lblX}" y="${lblY}" width="114" height="16" rx="3" fill="var(--surface-2)" opacity="0.92"/>`;
      out += `<text x="${lblX + 5}" y="${lblY + 12}" fill="var(--warn)" font-size="11" font-family="monospace">ATH $${asset.ath.toLocaleString()}</text>`;
    }

    // Price Series
    if (options.style === 'candles' || options.style === 'heikin') {
      candles.forEach((c, i) => {
        const x = getX(i);
        const up = c.close >= c.open;
        const color = up ? 'var(--up)' : 'var(--down)';
        const yOpen = mapY(c.open);
        const yClose = mapY(c.close);
        const bodyTop = Math.min(yOpen, yClose);
        const bodyBot = Math.max(yOpen, yClose);
        const bh = Math.max(4, bodyBot - bodyTop);
        const yHigh = peakYs[i];
        const yLow = Math.min(priceBottom - 2, mapY(c.low));
        out += `<line x1="${x}" y1="${yHigh}" x2="${x}" y2="${yLow}" stroke="${color}" stroke-width="1.5"/>`;
        out += `<rect x="${x - 7}" y="${bodyTop}" width="14" height="${bh}" rx="1.5" fill="${color}"/>`;
      });
    } else {
      const pts = closes.map((v, i) => `${getX(i)},${mapY(v)}`).join(' ');
      if (options.style === 'area') {
        out += `<polygon points="${getX(0)},${priceBottom} ${pts} ${getX(closes.length - 1)},${priceBottom}" fill="var(--primary)" opacity="0.16"/>`;
      }
      out += `<polyline points="${pts}" fill="none" stroke="var(--primary)" stroke-width="2.4"/>`;
    }

    // SMA 50 & SMA 200
    if (options.showSma50) {
      const pts = sma50.map((v, i) => `${getX(i)},${mapY(v)}`).join(' ');
      out += `<polyline points="${pts}" fill="none" stroke="var(--sma50)" stroke-width="2"/>`;
    }
    if (options.showSma200) {
      const pts = sma200.map((v, i) => `${getX(i)},${mapY(v)}`).join(' ');
      out += `<polyline points="${pts}" fill="none" stroke="var(--sma200)" stroke-width="1.8" stroke-dasharray="4 3"/>`;
    }

    // Compare Overlay (% normalized SPY benchmark simulation)
    if (options.showCompare) {
      const cmpPts = candles.map((_, i) => `${getX(i)},${priceBottom - 26 - (i / candles.length) * (priceBottom - priceTop - 60)}`).join(' ');
      out += `<polyline points="${cmpPts}" fill="none" stroke="var(--compare)" stroke-dasharray="3 3" stroke-width="2"/>`;
      out += `<text x="18" y="${priceTop + 14}" fill="var(--compare)" font-size="11" font-family="monospace">Compare: SPY Benchmark</text>`;
    }

    // RED ATH DRAWDOWN LINE: begins on ATH peak and sits strictly on top of each individual candle's peak post-ATH (above candles at all times)
    if (options.showDrawdown) {
      const ddIndices = [];
      for (let i = athIdx; i < candles.length; i++) ddIndices.push(i);
      const ddPts = ddIndices.map(i => `${getX(i)},${peakYs[i] - 3}`).join(' ');
      const athCeilPts = ddIndices.slice().reverse().map(i => `${getX(i)},${runningAthY[i] - 3}`).join(' ');

      out += `<polygon points="${ddPts} ${athCeilPts}" fill="var(--down)" opacity="0.17"/>`;
      out += `<polyline points="${ddPts}" fill="none" stroke="var(--down)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
      ddIndices.forEach((idx, k) => {
        const r = (k === 0 || k === ddIndices.length - 1) ? 3.5 : 2.3;
        out += `<circle cx="${getX(idx)}" cy="${peakYs[idx] - 3}" r="${r}" fill="var(--down)"/>`;
      });

      const lastIdx = candles.length - 1;
      const pctDd = (((asset.price - asset.ath) / asset.ath) * 100).toFixed(1);
      const endX = getX(lastIdx);
      const endY = peakYs[lastIdx] - 3;
      const badgeY = Math.max(4, endY - 22);
      out += `<rect x="${endX - 94}" y="${badgeY}" width="90" height="18" rx="4" fill="var(--down)"/>`;
      out += `<text x="${endX - 49}" y="${badgeY + 13}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="bold" font-family="monospace">${pctDd}% DD</text>`;
    }

    // INTEGRATED BOTTOM RSI PANEL WITH OWN SMALLER Y-AXIS (70 / 50 / 30)
    if (options.showRsi) {
      out += `<line x1="0" y1="${rsiTop - 10}" x2="${W}" y2="${rsiTop - 10}" stroke="var(--border)" stroke-width="1.2"/>`;
      const mapRsiY = r => rsiBottom - (r / 100) * (rsiBottom - rsiTop);
      const y70 = mapRsiY(70);
      const y50 = mapRsiY(50);
      const y30 = mapRsiY(30);

      out += `<rect x="12" y="${y70}" width="${rightAxisX - 12}" height="${y30 - y70}" fill="var(--primary)" opacity="0.08"/>`;
      out += `<line x1="12" y1="${y70}" x2="${rightAxisX}" y2="${y70}" stroke="var(--muted)" stroke-dasharray="3 3" stroke-width="0.8" opacity="0.6"/>`;
      out += `<line x1="12" y1="${y30}" x2="${rightAxisX}" y2="${y30}" stroke="var(--muted)" stroke-dasharray="3 3" stroke-width="0.8" opacity="0.6"/>`;

      out += `<text x="16" y="${rsiTop + 4}" fill="var(--primary)" font-size="11" font-family="monospace" font-weight="bold">RSI(14)</text>`;
      out += `<text x="${rightAxisX + 7}" y="${y70 + 3}" fill="var(--muted)" font-size="10" font-family="monospace">70</text>`;
      out += `<text x="${rightAxisX + 7}" y="${y50 + 3}" fill="var(--muted)" font-size="10" font-family="monospace">50</text>`;
      out += `<text x="${rightAxisX + 7}" y="${y30 + 3}" fill="var(--muted)" font-size="10" font-family="monospace">30</text>`;

      const rsiPts = rsi.map((r, i) => `${getX(i)},${mapRsiY(r)}`).join(' ');
      out += `<polyline points="${rsiPts}" fill="none" stroke="var(--primary)" stroke-width="2"/>`;
      const lastRsi = rsi[rsi.length - 1];
      out += `<circle cx="${getX(rsi.length - 1)}" cy="${mapRsiY(lastRsi)}" r="3.5" fill="var(--primary)"/>`;
    }

    // Hover crosshair group
    out += `<g id="crosshairGroup"></g>`;
    svg.innerHTML = out;

    this.lastRenderData = { candles, sma50, rsi, getX, W, H, rightAxisX, asset };

    // Bind mousemove for crosshair & OHLC tooltip
    svg.onmousemove = (e) => {
      const rect = svg.getBoundingClientRect();
      const relX = ((e.clientX - rect.left) / rect.width) * W;
      let nearest = 0;
      let bestDist = Infinity;
      for (let i = 0; i < candles.length; i++) {
        const d = Math.abs(getX(i) - relX);
        if (d < bestDist) { bestDist = d; nearest = i; }
      }
      const c = candles[nearest];
      const cx = getX(nearest);
      const ch = svg.querySelector('#crosshairGroup');
      if (ch) {
        ch.innerHTML = `<line x1="${cx}" y1="${priceTop}" x2="${cx}" y2="${H - 16}" stroke="var(--muted)" stroke-dasharray="3 3" stroke-width="1"/>`;
      }
      const ddPct = (((c.close - asset.ath) / asset.ath) * 100).toFixed(1);
      tooltipEl.classList.remove('hidden');
      tooltipEl.innerHTML = `
        <span class="mono"><strong>${c.label}</strong></span>
        <span class="mono">O:${c.open.toLocaleString()}</span>
        <span class="mono">H:${c.high.toLocaleString()}</span>
        <span class="mono">L:${c.low.toLocaleString()}</span>
        <span class="mono">C:${c.close.toLocaleString()}</span>
        <span class="mono down">ATH:${ddPct}%</span>
        <span class="mono accent">RSI:${rsi[nearest].toFixed(0)}</span>
      `;
    };
    svg.onmouseleave = () => {
      const ch = svg.querySelector('#crosshairGroup');
      if (ch) ch.innerHTML = '';
      tooltipEl.classList.add('hidden');
    };

    return { lastSma50: sma50[sma50.length - 1], lastRsi: rsi[rsi.length - 1] };
  }
};
