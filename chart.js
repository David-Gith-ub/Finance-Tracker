// PulseATH Native 1:1 Crisp Chart Engine (MyStocks-style clarity, zero text distortion, Volume bars, Zoom/Pan, Peak-Anchored ATH Drawdown, Integrated RSI)
window.PulseChart = {
  _interactionsBound: false,
  _dragState: null,
  _pinchDist: null,
  _callbacks: null,
  _lastDims: { W: 800, H: 440, leftPad: 10, rightAxisX: 740 },
  _resizeObserver: null,
  _selectedDdKey: null,
  _lastRenderArgs: null,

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

  // Compute clean "nice" round Y-axis tick steps (e.g. 200, 300, 400, 500)
  niceTicks(min, max, targetCount = 5) {
    const span = max - min;
    if (span <= 0) return [min];
    const rough = span / targetCount;
    const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
    const frac = rough / pow10;
    let step;
    if (frac <= 1.2) step = 1 * pow10;
    else if (frac <= 2.5) step = 2 * pow10;
    else if (frac <= 5.5) step = 5 * pow10;
    else step = 10 * pow10;

    const first = Math.ceil(min / step) * step;
    const ticks = [];
    for (let v = first; v <= max + step * 0.001; v += step) {
      ticks.push(Number(v.toFixed(6)));
    }
    return ticks;
  },

  formatPriceTick(val) {
    if (val >= 100000) return (val / 1000).toFixed(0) + 'k';
    if (val >= 10000) return (val / 1000).toFixed(1) + 'k';
    if (val >= 100) return val.toFixed(0);
    if (val >= 1) return val.toFixed(1).replace(/\.0$/, '');
    return val.toFixed(3);
  },

  getSvgDims(svg) {
    const rect = svg.getBoundingClientRect();
    const W = Math.max(300, Math.round(rect.width || 800));
    const H = Math.max(280, Math.round(rect.height || 440));
    return { W, H };
  },

  renderLoading(svg, symbol) {
    const { W, H } = this.getSvgDims(svg);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `
      <text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="var(--muted)" font-size="13" font-family="system-ui, sans-serif">
        Loading real market history for ${symbol}...
      </text>
    `;
  },

  bindInteractions(svg, callbacks) {
    this._callbacks = callbacks;
    if (this._interactionsBound) return;
    this._interactionsBound = true;

    // Re-render at 1:1 native pixels whenever the window or container resizes
    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => {
        if (this._callbacks && this._callbacks.onResize) this._callbacks.onResize();
      });
      this._resizeObserver.observe(svg);
    }

    // 1. Mouse Wheel Zoom (anchored around cursor X position)
    svg.addEventListener('wheel', (e) => {
      if (!this._callbacks || !this._callbacks.onZoom) return;
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const { leftPad, rightAxisX } = this._lastDims;
      const plotW = Math.max(1, rightAxisX - leftPad);
      const relX = e.clientX - rect.left;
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
        const { leftPad, rightAxisX } = this._lastDims;
        const plotW = Math.max(1, rightAxisX - leftPad);
        this._callbacks.onPan(dx / plotW);
        this._dragState.lastClientX = e.clientX;
      }
    });

    window.addEventListener('mouseup', () => {
      if (this._dragState) {
        this._dragState = null;
        svg.classList.remove('dragging');
      }
    });

    // 3. Touch Pan (1 finger with strict directional axis lock so vertical page scrolling NEVER accidentally pans the chart) & Pinch Zoom (2 fingers)
    svg.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        const t = e.touches[0];
        this._dragState = {
          startClientX: t.clientX,
          startClientY: t.clientY,
          lastClientX: t.clientX,
          moved: false,
          axisLock: null // 'h' = horizontal chart pan, 'v' = vertical page scroll
        };
        this._pinchDist = null;
      } else if (e.touches.length === 2) {
        this._dragState = null;
        this._pinchDist = Math.abs(e.touches[0].clientX - e.touches[1].clientX);
      }
    }, { passive: true });

    svg.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1 && this._dragState && this._callbacks?.onPan) {
        const t = e.touches[0];
        const totalDx = Math.abs(t.clientX - this._dragState.startClientX);
        const totalDy = Math.abs(t.clientY - this._dragState.startClientY);

        // Decide gesture intent only after 14px deadzone; strongly favor vertical page scroll unless clearly horizontal
        if (!this._dragState.axisLock) {
          if (totalDx < 14 && totalDy < 14) return;
          if (totalDx > totalDy * 1.75) {
            this._dragState.axisLock = 'h';
            this._dragState.lastClientX = t.clientX;
          } else {
            this._dragState.axisLock = 'v';
            return;
          }
        }

        if (this._dragState.axisLock === 'v') return; // Let browser scroll the page smoothly

        e.preventDefault();
        const dx = t.clientX - this._dragState.lastClientX;
        if (Math.abs(dx) > 0.5) {
          const { leftPad, rightAxisX } = this._lastDims;
          const plotW = Math.max(1, rightAxisX - leftPad);
          this._callbacks.onPan(dx / plotW);
          this._dragState.lastClientX = t.clientX;
          this._dragState.moved = true;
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

  render(svg, tooltipEl, periodGainEl, asset, rawCandles, options) {
    this._lastRenderArgs = { svg, tooltipEl, periodGainEl, asset, rawCandles, options };
    if (!rawCandles || rawCandles.length < 2) {
      this.renderLoading(svg, asset.symbol);
      if (periodGainEl) periodGainEl.textContent = '';
      return;
    }

    // 1:1 Native pixel viewBox — eliminates all vertical/horizontal text squishing!
    const { W, H } = this.getSvgDims(svg);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    const candles = options.style === 'heikin' ? this.computeHeikinAshi(rawCandles) : rawCandles;
    const leftPad = 8;
    const axisWidth = W < 440 ? 48 : 58;
    const rightAxisX = W - axisWidth;
    const priceTop = 24;
    const xAxisH = 22;
    const rsiHeight = options.showRsi ? Math.min(92, Math.max(66, Math.round(H * 0.21))) : 0;
    const rsiGap = options.showRsi ? 12 : 0;
    const priceBottom = H - xAxisH - rsiHeight - rsiGap;
    const rsiTop = priceBottom + rsiGap;
    const rsiBottom = H - xAxisH;

    this._lastDims = { W, H, leftPad, rightAxisX };

    // Period Gain/Loss header (just like My Stocks Portfolio!)
    if (periodGainEl) {
      const firstClose = candles[0].close;
      const lastClose = candles[candles.length - 1].close;
      const diff = lastClose - firstClose;
      const pct = firstClose ? (diff / firstClose) * 100 : 0;
      const sign = diff >= 0 ? '+' : '';
      periodGainEl.textContent = `${sign}${diff.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${sign}${pct.toFixed(2)}%)`;
      periodGainEl.className = `period-gain mono ${diff >= 0 ? 'up' : 'down'}`;
    }

    const allHighs = candles.map(c => c.high);
    const allLows = candles.map(c => c.low);
    const visibleMax = Math.max(...allHighs);
    const visibleMin = Math.min(...allLows);
    const padSpan = (visibleMax - visibleMin) * 0.06 || visibleMax * 0.05;
    const minVal = Math.max(0.0001, visibleMin - padSpan);
    const maxVal = visibleMax + padSpan;

    const mapY = (v) => {
      if (options.isLog) {
        const lMin = Math.log(Math.max(0.0001, minVal));
        const lMax = Math.log(Math.max(0.0002, maxVal));
        return priceBottom - ((Math.log(Math.max(0.0001, v)) - lMin) / (lMax - lMin)) * (priceBottom - priceTop);
      }
      return priceBottom - ((v - minVal) / (maxVal - minVal)) * (priceBottom - priceTop);
    };

    const plotW = rightAxisX - leftPad - 6;
    const stepX = plotW / Math.max(1, candles.length - 1);
    const getX = i => leftPad + 3 + i * stepX;
    const candleW = Math.max(1.4, Math.min(11, stepX * 0.68));
    const wickW = stepX < 3 ? 0.9 : 1.2;

    const peakYs = candles.map(c => Math.max(priceTop + 2, mapY(c.high)));

    // Partition visible candles into ATH drawdown regimes to find:
    // (a) Significant ATHs with deep drawdowns (for horizontal orange dotted ATH lines)
    // (b) The single deepest drawdown trough in the currently visible portion of the graph
    const regimes = [];
    let curPeakIdx = 0;
    let curPeakHigh = candles[0].high;
    let curTroughIdx = 0;
    let curMaxDd = 0;

    for (let i = 1; i < candles.length; i++) {
      if (candles[i].high > curPeakHigh) {
        if (i > curPeakIdx + 1 && curMaxDd < 0) {
          regimes.push({
            peakIdx: curPeakIdx,
            peakHigh: curPeakHigh,
            endIdx: i,
            troughIdx: curTroughIdx,
            maxDdPct: curMaxDd
          });
        }
        curPeakIdx = i;
        curPeakHigh = candles[i].high;
        curTroughIdx = i;
        curMaxDd = 0;
      } else {
        const dd = ((candles[i].low - curPeakHigh) / curPeakHigh) * 100;
        if (dd < curMaxDd) {
          curMaxDd = dd;
          curTroughIdx = i;
        }
      }
    }
    if (candles.length - 1 > curPeakIdx && curMaxDd < 0) {
      regimes.push({
        peakIdx: curPeakIdx,
        peakHigh: curPeakHigh,
        endIdx: candles.length - 1,
        troughIdx: curTroughIdx,
        maxDdPct: curMaxDd
      });
    }

    // Significant ATHs: only drawmaps with deep drawdowns (>= 10%), or fallback to single deepest if >= 4%
    let sigRegimes = regimes.filter(r => r.maxDdPct <= -10);
    if (!sigRegimes.length && regimes.length) {
      const best = regimes.reduce((a, b) => (b.maxDdPct < a.maxDdPct ? b : a), regimes[0]);
      if (best.maxDdPct <= -4) sigRegimes = [best];
    }

    // Single deepest drawdown regime in the currently shown window
    const deepestRegime = regimes.length
      ? regimes.reduce((a, b) => (b.maxDdPct < a.maxDdPct ? b : a), regimes[0])
      : null;

    let out = '';

    // 1. Clean Round Price Gridlines & Right Y-Axis
    const yTicks = this.niceTicks(minVal, maxVal, H < 360 ? 4 : 5);
    yTicks.forEach(val => {
      const y = mapY(val);
      if (y < priceTop - 4 || y > priceBottom + 2) return;
      out += `<line x1="0" y1="${y}" x2="${rightAxisX}" y2="${y}" stroke="var(--border)" stroke-width="0.7" opacity="0.45"/>`;
      out += `<text x="${rightAxisX + 6}" y="${y + 4}" fill="var(--muted)" font-size="12" font-family="system-ui, -apple-system, sans-serif">${this.formatPriceTick(val)}</text>`;
    });

    // 2. Subtle Volume Histogram at bottom of price pane (MyStocks style)
    if (options.showVolume !== false) {
      const maxVol = Math.max(...candles.map(c => c.volume || 0), 1);
      const volMaxH = (priceBottom - priceTop) * 0.24;
      const volW = Math.max(1, Math.min(candleW, stepX * 0.72));
      candles.forEach((c, i) => {
        if (!c.volume) return;
        const vh = (c.volume / maxVol) * volMaxH;
        const x = getX(i);
        out += `<rect x="${x - volW / 2}" y="${priceBottom - vh}" width="${volW}" height="${vh}" fill="var(--muted)" opacity="0.22"/>`;
      });
    }

    // 3. Clean Non-Overlapping X-Axis Date Labels
    const maxLabels = Math.max(3, Math.floor(plotW / 84));
    const labelStep = Math.max(1, Math.ceil((candles.length - 1) / maxLabels));
    for (let i = 0; i < candles.length; i += labelStep) {
      const x = getX(i);
      if (x < 28 || x > rightAxisX - 28) continue;
      out += `<text x="${x}" y="${H - 5}" text-anchor="middle" fill="var(--muted)" font-size="11" font-family="system-ui, -apple-system, sans-serif">${candles[i].label}</text>`;
    }

    // Subtle right axis divider
    out += `<line x1="${rightAxisX}" y1="0" x2="${rightAxisX}" y2="${H - xAxisH}" stroke="var(--border)" stroke-width="0.8" opacity="0.6"/>`;

    // 4. Significant ATH Dotted Orange Lines (all deep-drawdown ATHs get a dotted line; ONLY the highest ATH in the visible area gets the price label)
    if (options.showAth && sigRegimes.length) {
      const highestSig = sigRegimes.reduce((a, b) => (b.peakHigh > a.peakHigh ? b : a), sigRegimes[0]);
      sigRegimes.forEach(r => {
        const x1 = getX(r.peakIdx);
        const x2 = getX(r.endIdx);
        const y = peakYs[r.peakIdx];
        out += `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="var(--warn)" stroke-dasharray="4 3" stroke-width="1.35" opacity="0.88"/>`;
        out += `<circle cx="${x1}" cy="${y}" r="3.2" fill="var(--warn)" stroke="var(--bg)" stroke-width="1.1"/>`;

        if (r === highestSig) {
          const peakStr = `ATH $${r.peakHigh.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
          const badgeW = peakStr.length * 6.8 + 10;
          const lblX = Math.max(4, Math.min(rightAxisX - badgeW - 4, x1 - badgeW / 2));
          const lblY = Math.max(2, y - 20);
          out += `<rect x="${lblX}" y="${lblY}" width="${badgeW}" height="17" rx="3" fill="var(--surface-2)" opacity="0.92"/>`;
          out += `<text x="${lblX + 5}" y="${lblY + 12}" fill="var(--warn)" font-size="11" font-weight="600" font-family="system-ui, sans-serif">${peakStr}</text>`;
        }
      });
    }

    // 5. Crisp High-Resolution Price Series
    if (options.style === 'candles' || options.style === 'heikin') {
      candles.forEach((c, i) => {
        const x = getX(i);
        const up = c.close >= c.open;
        const color = up ? 'var(--up)' : 'var(--down)';
        const yOpen = mapY(c.open);
        const yClose = mapY(c.close);
        const bodyTop = Math.min(yOpen, yClose);
        const bodyBot = Math.max(yOpen, yClose);
        const bh = Math.max(1.2, bodyBot - bodyTop);
        const yHigh = peakYs[i];
        const yLow = Math.min(priceBottom - 1, mapY(c.low));
        out += `<line x1="${x}" y1="${yHigh}" x2="${x}" y2="${yLow}" stroke="${color}" stroke-width="${wickW}"/>`;
        out += `<rect x="${x - candleW / 2}" y="${bodyTop}" width="${candleW}" height="${bh}" fill="${color}"/>`;
      });
    } else {
      const pts = candles.map((c, i) => `${getX(i)},${mapY(c.close)}`).join(' ');
      if (options.style === 'area') {
        out += `<polygon points="${getX(0)},${priceBottom} ${pts} ${getX(candles.length - 1)},${priceBottom}" fill="var(--primary)" opacity="0.16"/>`;
      }
      out += `<polyline points="${pts}" fill="none" stroke="var(--primary)" stroke-width="2"/>`;
    }

    // 6. Real SMA 50 & SMA 200 (transparent solid lines — only ATH line is dotted)
    if (options.showSma50) {
      const pts = candles
        .map((c, i) => (c.sma50 != null && c.sma50 >= minVal && c.sma50 <= maxVal) ? `${getX(i)},${mapY(c.sma50)}` : null)
        .filter(Boolean).join(' ');
      if (pts) out += `<polyline points="${pts}" fill="none" stroke="var(--sma50)" stroke-width="1.6" opacity="0.72"/>`;
    }
    if (options.showSma200) {
      const pts = candles
        .map((c, i) => (c.sma200 != null && c.sma200 >= minVal && c.sma200 <= maxVal) ? `${getX(i)},${mapY(c.sma200)}` : null)
        .filter(Boolean).join(' ');
      if (pts) out += `<polyline points="${pts}" fill="none" stroke="var(--sma200)" stroke-width="1.6" opacity="0.58"/>`;
    }

    // 7. Real SPY Compare Overlay (transparent solid line)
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
      out += `<polyline points="${cmpPts}" fill="none" stroke="var(--compare)" stroke-width="1.6" opacity="0.65"/>`;
      out += `<text x="12" y="${priceTop + 14}" fill="var(--compare)" font-size="11" font-family="system-ui, sans-serif" opacity="0.85">Compare: SPY</text>`;
    }

    // 8. Show ALL Significant Drawdowns in the Visible Area:
    //    - Top 2 largest drawdowns ALWAYS show their red % badge
    //    - All other drawdowns show as an interactive red dot that reveals its % badge when selected
    if (options.showDrawdown && sigRegimes.length) {
      const placedBoxes = [];
      const ordered = [...sigRegimes].sort((a, b) => a.maxDdPct - b.maxDdPct);
      ordered.forEach((r, rankIdx) => {
        if (r.troughIdx <= r.peakIdx) return;
        const ddKey = `${asset.symbol}_${candles[r.troughIdx].t}`;
        const isTopTwo = rankIdx < 2;
        const isSelected = this._selectedDdKey === ddKey;

        const ddIndices = [];
        for (let i = r.peakIdx; i <= r.endIdx; i++) ddIndices.push(i);
        const peakCeilY = peakYs[r.peakIdx] - 2;
        const ddPts = ddIndices.map(i => `${getX(i)},${peakYs[i] - 2}`).join(' ');
        const athCeilPts = ddIndices.slice().reverse().map(i => `${getX(i)},${peakCeilY}`).join(' ');

        out += `<polygon points="${ddPts} ${athCeilPts}" fill="var(--down)" opacity="0.11"/>`;
        out += `<polyline points="${ddPts}" fill="none" stroke="var(--down)" stroke-width="1.7" opacity="0.78" stroke-linejoin="round" stroke-linecap="round"/>`;

        const lowX = getX(r.troughIdx);
        const lowY = Math.min(priceBottom - 2, mapY(candles[r.troughIdx].low));
        const ddTxt = `${r.maxDdPct.toFixed(1)}%`;
        const bw = ddTxt.length * 6.8 + 10;
        const bx = Math.max(4, Math.min(rightAxisX - bw - 4, lowX - bw / 2));
        const by = Math.min(priceBottom - 20, lowY + 7);

        // Interactive red trough dot (larger ring + generous invisible hit area for mobile taps)
        out += `<g class="dd-dot-hit" data-ddkey="${ddKey}" style="cursor:pointer;">`;
        out += `<circle cx="${lowX}" cy="${lowY}" r="14" fill="transparent"/>`;
        if (!isTopTwo) {
          out += `<circle cx="${lowX}" cy="${lowY}" r="${isSelected ? 5.5 : 4.5}" fill="var(--down)" opacity="0.28"/>`;
        }
        out += `<circle cx="${lowX}" cy="${lowY}" r="${isSelected ? 4.2 : 3.5}" fill="var(--down)" stroke="var(--bg)" stroke-width="1.2"/>`;
        out += `</g>`;

        if (isTopTwo || isSelected) {
          const overlaps = !isSelected && placedBoxes.some(b => !(bx + bw + 4 < b.x || bx > b.x + b.w + 4 || by + 18 < b.y || by > b.y + 18));
          if (!overlaps) {
            out += `<rect x="${bx}" y="${by}" width="${bw}" height="17" rx="4" fill="var(--down)" opacity="0.92"/>`;
            out += `<text x="${bx + bw / 2}" y="${by + 12}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="600" font-family="system-ui, sans-serif">${ddTxt}</text>`;
            placedBoxes.push({ x: bx, y: by, w: bw });
          }
        }
      });
    }

    // 9. Integrated Bottom Real Wilder's RSI(14) with 1:1 Crisp Mini Y-Axis (transparent solid reference lines)
    if (options.showRsi) {
      out += `<line x1="0" y1="${rsiTop - 5}" x2="${W}" y2="${rsiTop - 5}" stroke="var(--border)" stroke-width="1"/>`;
      const mapRsiY = r => rsiBottom - (r / 100) * (rsiBottom - rsiTop);
      const y70 = mapRsiY(70);
      const y50 = mapRsiY(50);
      const y30 = mapRsiY(30);

      out += `<rect x="0" y="${y70}" width="${rightAxisX}" height="${y30 - y70}" fill="var(--primary)" opacity="0.07"/>`;
      out += `<line x1="0" y1="${y70}" x2="${rightAxisX}" y2="${y70}" stroke="var(--muted)" stroke-width="0.8" opacity="0.28"/>`;
      out += `<line x1="0" y1="${y30}" x2="${rightAxisX}" y2="${y30}" stroke="var(--muted)" stroke-width="0.8" opacity="0.28"/>`;

      out += `<text x="8" y="${rsiTop + 10}" fill="var(--primary)" font-size="11" font-weight="600" font-family="system-ui, sans-serif">RSI(14)</text>`;
      out += `<text x="${rightAxisX + 6}" y="${y70 + 4}" fill="var(--muted)" font-size="10" font-family="system-ui, sans-serif">70</text>`;
      out += `<text x="${rightAxisX + 6}" y="${y50 + 4}" fill="var(--muted)" font-size="10" font-family="system-ui, sans-serif">50</text>`;
      out += `<text x="${rightAxisX + 6}" y="${y30 + 4}" fill="var(--muted)" font-size="10" font-family="system-ui, sans-serif">30</text>`;

      const rsiPts = candles
        .map((c, i) => (c.rsi != null) ? `${getX(i)},${mapRsiY(c.rsi)}` : null)
        .filter(Boolean).join(' ');
      if (rsiPts) {
        out += `<polyline points="${rsiPts}" fill="none" stroke="var(--primary)" stroke-width="1.6" opacity="0.82"/>`;
        const lastC = candles[candles.length - 1];
        if (lastC.rsi != null) {
          out += `<circle cx="${getX(candles.length - 1)}" cy="${mapRsiY(lastC.rsi)}" r="2.8" fill="var(--primary)"/>`;
        }
      }
    }

    out += `<g id="crosshairGroup"></g>`;
    svg.innerHTML = out;

    // Interactive red drawdown dot click/tap handler
    svg.querySelectorAll('.dd-dot-hit').forEach(dot => {
      dot.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = dot.getAttribute('data-ddkey');
        this._selectedDdKey = (this._selectedDdKey === key) ? null : key;
        if (this._lastRenderArgs) {
          const a = this._lastRenderArgs;
          this.render(a.svg, a.tooltipEl, a.periodGainEl, a.asset, a.rawCandles, a.options);
        }
      });
    });

    // Crosshair & Compact Top-Left Corner HUD inside the open top-left area of the chart
    const showCandleReadout = (clientX) => {
      const rect = svg.getBoundingClientRect();
      const relX = clientX - rect.left;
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
        ch.innerHTML = `<line x1="${cx}" y1="${priceTop}" x2="${cx}" y2="${H - xAxisH}" stroke="var(--muted)" stroke-width="1" opacity="0.45"/>`;
      }
      const ddPct = (((c.close - asset.ath) / asset.ath) * 100).toFixed(1);
      tooltipEl.classList.remove('hidden');
      tooltipEl.innerHTML = `
        <div class="hud-row mono" style="color:var(--text)"><strong>${c.fullDate}</strong></div>
        <div class="hud-row mono">
          <span>O:${c.open.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
          <span>H:${c.high.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
        </div>
        <div class="hud-row mono">
          <span>L:${c.low.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
          <span>C:${c.close.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
        </div>
        <div class="hud-row mono">
          <span class="down">ATH:${ddPct}%</span>
          <span class="accent">RSI:${c.rsi != null ? c.rsi.toFixed(0) : '—'}</span>
        </div>
      `;
    };

    svg.onmousemove = (e) => {
      if (this._dragState && this._dragState.moved) return;
      showCandleReadout(e.clientX);
    };
    svg.onclick = (e) => {
      if (this._dragState && this._dragState.moved) return;
      showCandleReadout(e.clientX);
    };
    svg.onmouseleave = () => {
      const ch = svg.querySelector('#crosshairGroup');
      if (ch) ch.innerHTML = '';
      tooltipEl.classList.add('hidden');
    };
  }
};
