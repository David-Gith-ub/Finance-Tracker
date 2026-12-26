// PulseATH Interactive Chart Engine (Real OHLCV, Wheel/Pinch Zoom, Drag Pan Left/Right, Peak-Anchored ATH Drawdown, Integrated Bottom RSI)
window.PulseChart = {
  _interactionsBound: false,
  _dragState: null,
  _pinchDist: null,
  _callbacks: null,

  computeHeikinAshi(candles) {
    const ha = [];
    candles.forEach((c, i) => {
      const haClose = (c.open + c.high + c.low + c.close) / 4;
      const haOpen = i === 0 ? (c.open + c.close) / 2 : (ha[i - 1].open + ha[i - 1].close) / 2;
      const haHigh = Math.max(c.high, haOpen, haClose);
      const haLow = Math.min(c.low, haOpen, haClose);
      ha.push({ ...c, open: haOpen, high: haHigh, low: haLow, close: haClose });
    });
    return ha;
  },

  renderLoading(svg, symbol) {
    svg.innerHTML = `
      <text x="480" y="235" text-anchor="middle" fill="var(--muted)" font-size="14" font-family="monospace">
        Loading real market history for ${symbol}...
      </text>
    `;
  },

  bindInteractions(svg, callbacks) {
    this._callbacks = callbacks;
    if (this._interactionsBound) return;
    this._interactionsBound = true;

    const leftPad = 18;
    const rightAxisX = 884;
    const plotW = rightAxisX - leftPad;

    // 1. Mouse Wheel Zoom (anchored around cursor X position)
    svg.addEventListener('wheel', (e) => {
      if (!this._callbacks || !this._callbacks.onZoom) return;
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const relX = ((e.clientX - rect.left) / rect.width) * 960;
      const anchorFrac = Math.min(1, Math.max(0, (relX - leftPad) / plotW));
      const factor = e.deltaY < 0 ? 0.80 : 1.25;
      this._callbacks.onZoom(factor, anchorFrac);
    }, { passive: false });

    // 2. Mouse Drag Pan (left/right through time)
    svg.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this._dragState = { startClientX: e.clientX, lastClientX: e.clientX, moved: false };
      svg.classList.add('dragging');
    });

    window.addEventListener('mousemove', (e) => {
      if (!this._dragState || !this._callbacks || !this._callbacks.onPan) return;
      const dx = e.clientX - this._dragState.lastClientX;
      if (Math.abs(e.clientX - this._dragState.startClientX) > 3) {
        this._dragState.moved = true;
      }
      if (dx !== 0) {
        const rect = svg.getBoundingClientRect();
        const plotPx = rect.width * (plotW / 960);
        const fracDelta = dx / Math.max(1, plotPx);
        this._callbacks.onPan(fracDelta);
        this._dragState.lastClientX = e.clientX;
      }
    });

    window.addEventListener('mouseup', () => {
      if (this._dragState) {
        this._dragState = null;
        svg.classList.remove('dragging');
      }
    });

    // 3. Touch Pan (1 finger) & Pinch Zoom (2 fingers)
    svg.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        this._dragState = { startClientX: e.touches[0].clientX, lastClientX: e.touches[0].clientX, moved: false };
        this._pinchDist = null;
      } else if (e.touches.length === 2) {
        this._dragState = null;
        this._pinchDist = Math.abs(e.touches[0].clientX - e.touches[1].clientX);
      }
    }, { passive: true });

    svg.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1 && this._dragState && this._callbacks?.onPan) {
        const dx = e.touches[0].clientX - this._dragState.lastClientX;
        if (Math.abs(dx) > 1) {
          const rect = svg.getBoundingClientRect();
          const plotPx = rect.width * (plotW / 960);
          this._callbacks.onPan(dx / Math.max(1, plotPx));
          this._dragState.lastClientX = e.touches[0].clientX;
        }
      } else if (e.touches.length === 2 && this._pinchDist && this._callbacks?.onZoom) {
        e.preventDefault();
        const newDist = Math.abs(e.touches[0].clientX - e.touches[1].clientX);
        if (newDist > 10) {
          const factor = this._pinchDist / newDist;
          this._callbacks.onZoom(Math.min(1.3, Math.max(0.75, factor)), 0.5);
          this._pinchDist = newDist;
        }
      }
    }, { passive: false });

    svg.addEventListener('touchend', () => {
      this._dragState = null;
      this._pinchDist = null;
    });
  },

  render(svg, tooltipEl, asset, rawCandles, options) {
    if (!rawCandles || rawCandles.length < 2) {
      this.renderLoading(svg, asset.symbol);
      return;
    }

    const candles = options.style === 'heikin' ? this.computeHeikinAshi(rawCandles) : rawCandles;
    const W = 960;
    const H = 480;
    const leftPad = 18;
    const rightAxisX = 884;
    const priceTop = 26;
    const priceBottom = options.showRsi ? 336 : 444;
    const rsiTop = 362;
    const rsiBottom = 452;

    const allHighs = candles.map(c => c.high);
    const allLows = candles.map(c => c.low);
    const visibleMax = Math.max(...allHighs);
    const visibleMin = Math.min(...allLows);
    const minVal = visibleMin * 0.96;
    const maxVal = visibleMax * 1.04;

    const mapY = (v) => {
      if (options.isLog) {
        const lMin = Math.log(Math.max(0.0001, minVal));
        const lMax = Math.log(Math.max(0.0002, maxVal));
        return priceBottom - ((Math.log(Math.max(0.0001, v)) - lMin) / (lMax - lMin)) * (priceBottom - priceTop);
      }
      return priceBottom - ((v - minVal) / (maxVal - minVal)) * (priceBottom - priceTop);
    };

    const stepX = (rightAxisX - leftPad * 2) / Math.max(1, candles.length - 1);
    const getX = i => leftPad + i * stepX;
    const candleW = Math.max(2.5, Math.min(14, stepX * 0.66));

    // Exact upper-wick peak Y for every real candle
    const peakYs = candles.map(c => Math.max(priceTop + 4, mapY(c.high)));

    // Running visible ATH across consecutive candles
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

    // Horizontal Gridlines + Right Price Y-Axis
    for (let g = 0; g <= 5; g++) {
      const y = priceTop + (g / 5) * (priceBottom - priceTop);
      let val;
      if (options.isLog) {
        const lMin = Math.log(Math.max(0.0001, minVal));
        const lMax = Math.log(Math.max(0.0002, maxVal));
        val = Math.exp(lMax - (g / 5) * (lMax - lMin));
      } else {
        val = maxVal - (g / 5) * (maxVal - minVal);
      }
      const txt = val >= 10000 ? (val / 1000).toFixed(1) + 'k' : val.toFixed(val < 10 ? 2 : 0);
      out += `<line x1="10" y1="${y}" x2="${rightAxisX}" y2="${y}" stroke="var(--border)" stroke-width="0.7" opacity="0.55"/>`;
      out += `<text x="${rightAxisX + 8}" y="${y + 4}" fill="var(--muted)" font-size="11" font-family="monospace">${txt}</text>`;
    }

    // X-Axis Time Labels
    const labelCount = 8;
    const labelStep = Math.max(1, Math.floor((candles.length - 1) / labelCount));
    for (let i = 0; i < candles.length; i += labelStep) {
      out += `<text x="${getX(i)}" y="${H - 5}" text-anchor="middle" fill="var(--muted)" font-size="11" font-family="monospace">${candles[i].label}</text>`;
    }

    // Right Axis Vertical Divider
    out += `<line x1="${rightAxisX}" y1="0" x2="${rightAxisX}" y2="${H}" stroke="var(--border)" stroke-width="1"/>`;

    // Running ATH Step Line
    if (options.showAth) {
      const athPts = runningAthY.map((py, i) => `${getX(i)},${py}`).join(' ');
      out += `<polyline points="${athPts}" fill="none" stroke="var(--warn)" stroke-dasharray="5 3" stroke-width="1.5" opacity="0.9"/>`;
      out += `<circle cx="${getX(athIdx)}" cy="${peakYs[athIdx]}" r="4.2" fill="var(--warn)" stroke="var(--bg)" stroke-width="1.5"/>`;
      const lblX = Math.max(14, Math.min(rightAxisX - 130, getX(athIdx) - 58));
      const lblY = Math.max(3, peakYs[athIdx] - 20);
      const peakPrice = candles[athIdx].high;
      out += `<rect x="${lblX}" y="${lblY}" width="124" height="17" rx="3" fill="var(--surface-2)" opacity="0.94"/>`;
      out += `<text x="${lblX + 6}" y="${lblY + 12}" fill="var(--warn)" font-size="11" font-family="monospace">HIGH $${peakPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}</text>`;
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
        const bh = Math.max(1.8, bodyBot - bodyTop);
        const yHigh = peakYs[i];
        const yLow = Math.min(priceBottom - 1, mapY(c.low));
        out += `<line x1="${x}" y1="${yHigh}" x2="${x}" y2="${yLow}" stroke="${color}" stroke-width="1.3"/>`;
        out += `<rect x="${x - candleW / 2}" y="${bodyTop}" width="${candleW}" height="${bh}" rx="1" fill="${color}"/>`;
      });
    } else {
      const pts = candles.map((c, i) => `${getX(i)},${mapY(c.close)}`).join(' ');
      if (options.style === 'area') {
        out += `<polygon points="${getX(0)},${priceBottom} ${pts} ${getX(candles.length - 1)},${priceBottom}" fill="var(--primary)" opacity="0.16"/>`;
      }
      out += `<polyline points="${pts}" fill="none" stroke="var(--primary)" stroke-width="2.2"/>`;
    }

    // Real SMA 50 & SMA 200
    if (options.showSma50) {
      const pts = candles
        .map((c, i) => (c.sma50 != null && c.sma50 >= minVal && c.sma50 <= maxVal) ? `${getX(i)},${mapY(c.sma50)}` : null)
        .filter(Boolean).join(' ');
      if (pts) out += `<polyline points="${pts}" fill="none" stroke="var(--sma50)" stroke-width="1.9"/>`;
    }
    if (options.showSma200) {
      const pts = candles
        .map((c, i) => (c.sma200 != null && c.sma200 >= minVal && c.sma200 <= maxVal) ? `${getX(i)},${mapY(c.sma200)}` : null)
        .filter(Boolean).join(' ');
      if (pts) out += `<polyline points="${pts}" fill="none" stroke="var(--sma200)" stroke-width="1.8" stroke-dasharray="4 3"/>`;
    }

    // Real SPY Compare Overlay
    if (options.showCompare && options.compareCandles && options.compareCandles.length > 2) {
      const cmp = options.compareCandles;
      const baseAsset = candles[0].close;
      const baseCmp = cmp[0].close;
      const cmpPts = candles.map((_, i) => {
        const cIdx = Math.min(cmp.length - 1, Math.round((i / (candles.length - 1)) * (cmp.length - 1)));
        const equivPrice = baseAsset * (cmp[cIdx].close / baseCmp);
        const clampedY = Math.min(priceBottom - 2, Math.max(priceTop + 2, mapY(equivPrice)));
        return `${getX(i)},${clampedY}`;
      }).join(' ');
      out += `<polyline points="${cmpPts}" fill="none" stroke="var(--compare)" stroke-dasharray="3 3" stroke-width="1.8"/>`;
      out += `<text x="16" y="${priceTop + 14}" fill="var(--compare)" font-size="11" font-family="monospace">Compare: SPY (Real %)</text>`;
    }

    // RED ATH DRAWDOWN LINE: begins on peak ATH candle and sits strictly on top of each individual candle's peak post-ATH
    if (options.showDrawdown && athIdx < candles.length - 1) {
      const ddIndices = [];
      for (let i = athIdx; i < candles.length; i++) ddIndices.push(i);
      const ddPts = ddIndices.map(i => `${getX(i)},${peakYs[i] - 3}`).join(' ');
      const athCeilPts = ddIndices.slice().reverse().map(i => `${getX(i)},${runningAthY[i] - 3}`).join(' ');

      out += `<polygon points="${ddPts} ${athCeilPts}" fill="var(--down)" opacity="0.16"/>`;
      out += `<polyline points="${ddPts}" fill="none" stroke="var(--down)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;

      const lastIdx = candles.length - 1;
      const pctDd = (((candles[lastIdx].close - candles[athIdx].high) / candles[athIdx].high) * 100).toFixed(1);
      const endX = getX(lastIdx);
      const endY = peakYs[lastIdx] - 3;
      const badgeY = Math.max(4, endY - 22);
      out += `<circle cx="${endX}" cy="${endY}" r="3.5" fill="var(--down)"/>`;
      out += `<rect x="${Math.max(12, endX - 96)}" y="${badgeY}" width="92" height="18" rx="4" fill="var(--down)"/>`;
      out += `<text x="${Math.max(58, endX - 50)}" y="${badgeY + 13}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="bold" font-family="monospace">${pctDd}% DD</text>`;
    }

    // INTEGRATED BOTTOM REAL WILDER RSI(14) WITH OWN SMALLER Y-AXIS (70 / 50 / 30)
    if (options.showRsi) {
      out += `<line x1="0" y1="${rsiTop - 12}" x2="${W}" y2="${rsiTop - 12}" stroke="var(--border)" stroke-width="1.2"/>`;
      const mapRsiY = r => rsiBottom - (r / 100) * (rsiBottom - rsiTop);
      const y70 = mapRsiY(70);
      const y50 = mapRsiY(50);
      const y30 = mapRsiY(30);

      out += `<rect x="10" y="${y70}" width="${rightAxisX - 10}" height="${y30 - y70}" fill="var(--primary)" opacity="0.08"/>`;
      out += `<line x1="10" y1="${y70}" x2="${rightAxisX}" y2="${y70}" stroke="var(--muted)" stroke-dasharray="3 3" stroke-width="0.8" opacity="0.6"/>`;
      out += `<line x1="10" y1="${y30}" x2="${rightAxisX}" y2="${y30}" stroke="var(--muted)" stroke-dasharray="3 3" stroke-width="0.8" opacity="0.6"/>`;

      out += `<text x="16" y="${rsiTop + 4}" fill="var(--primary)" font-size="11" font-family="monospace" font-weight="bold">RSI(14)</text>`;
      out += `<text x="${rightAxisX + 8}" y="${y70 + 3}" fill="var(--muted)" font-size="10" font-family="monospace">70</text>`;
      out += `<text x="${rightAxisX + 8}" y="${y50 + 3}" fill="var(--muted)" font-size="10" font-family="monospace">50</text>`;
      out += `<text x="${rightAxisX + 8}" y="${y30 + 3}" fill="var(--muted)" font-size="10" font-family="monospace">30</text>`;

      const rsiPts = candles
        .map((c, i) => (c.rsi != null) ? `${getX(i)},${mapRsiY(c.rsi)}` : null)
        .filter(Boolean).join(' ');
      if (rsiPts) {
        out += `<polyline points="${rsiPts}" fill="none" stroke="var(--primary)" stroke-width="1.9"/>`;
        const lastC = candles[candles.length - 1];
        if (lastC.rsi != null) {
          out += `<circle cx="${getX(candles.length - 1)}" cy="${mapRsiY(lastC.rsi)}" r="3.2" fill="var(--primary)"/>`;
        }
      }
    }

    out += `<g id="crosshairGroup"></g>`;
    svg.innerHTML = out;

    // Crosshair & Real OHLCV Tooltip (paused while dragging)
    svg.onmousemove = (e) => {
      if (this._dragState && this._dragState.moved) {
        tooltipEl.classList.add('hidden');
        return;
      }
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
        ch.innerHTML = `<line x1="${cx}" y1="${priceTop}" x2="${cx}" y2="${H - 18}" stroke="var(--muted)" stroke-dasharray="3 3" stroke-width="1"/>`;
      }
      const ddPct = (((c.close - asset.ath) / asset.ath) * 100).toFixed(1);
      tooltipEl.classList.remove('hidden');
      tooltipEl.innerHTML = `
        <span class="mono"><strong>${c.fullDate}</strong></span>
        <span class="mono">O:${c.open.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
        <span class="mono">H:${c.high.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
        <span class="mono">L:${c.low.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
        <span class="mono">C:${c.close.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
        <span class="mono down">ATH:${ddPct}%</span>
        <span class="mono accent">RSI:${c.rsi != null ? c.rsi.toFixed(0) : '—'}</span>
      `;
    };
    svg.onmouseleave = () => {
      const ch = svg.querySelector('#crosshairGroup');
      if (ch) ch.innerHTML = '';
      tooltipEl.classList.add('hidden');
    };
  }
};
