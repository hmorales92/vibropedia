// ===== Canvas 2D Animator for 1D Continuous Systems =====
// Draws deformed shape u(x) evolving in time for strings, beams, bars

const COLORS = ['#00d4ff', '#ff6b35', '#00e676', '#b388ff', '#ffd740', '#ff5252'];

/**
 * Create animator for a 1D continuous system.
 * @param {HTMLCanvasElement} canvas
 * @param {object} opts
 * @param {string} [opts.type='string'] - 'string' | 'beam' | 'bar'
 * @param {string} [opts.bcLeft='fixed'] - 'fixed' | 'pinned' | 'free' | 'clamped'
 * @param {string} [opts.bcRight='fixed'] - 'fixed' | 'pinned' | 'free' | 'clamped'
 * @param {string} [opts.label='u(x,t)']
 * @returns {object} controller
 */
export function createAnimatorContinuous(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  const type = opts.type || 'string';
  const bcLeft = opts.bcLeft || 'fixed';
  const bcRight = opts.bcRight || 'fixed';
  const label = opts.label || 'u(x,t)';

  let solution = null; // { x[], t[], u[][] } u[xi][ti]
  let animFrame = null;
  let playing = false;
  let startTime = 0;
  let pausedAt = 0;
  let speed = 1;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  }

  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  /**
   * Get the shape at a given elapsed time via interpolation.
   * Returns array of u values at each x point.
   */
  function getShape(elapsed) {
    if (!solution || !solution.t.length) return null;
    const tMax = solution.t[solution.t.length - 1];
    const t = (elapsed * speed) % tMax;
    const nX = solution.x.length;
    const nT = solution.t.length;

    // Binary search for time index
    let lo = 0, hi = nT - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (solution.t[mid] <= t) lo = mid; else hi = mid;
    }

    const dt = solution.t[hi] - solution.t[lo];
    const frac = dt > 0 ? (t - solution.t[lo]) / dt : 0;

    const shape = new Array(nX);
    for (let i = 0; i < nX; i++) {
      shape[i] = solution.u[i][lo] + frac * (solution.u[i][hi] - solution.u[i][lo]);
    }
    return shape;
  }

  function drawSupport(x, y, type, side) {
    ctx.strokeStyle = '#888';
    ctx.fillStyle = '#2a2a4a';
    ctx.lineWidth = 2;

    switch (type) {
      case 'fixed':
      case 'clamped': {
        // Wall with hatch
        const wallW = 6;
        const wallH = 40;
        if (side === 'left') {
          ctx.fillRect(x - wallW, y - wallH / 2, wallW, wallH);
          ctx.strokeStyle = '#555';
          ctx.lineWidth = 1;
          for (let i = 0; i < wallH; i += 7) {
            ctx.beginPath();
            ctx.moveTo(x - wallW, y - wallH / 2 + i);
            ctx.lineTo(x - wallW - 5, y - wallH / 2 + i + 5);
            ctx.stroke();
          }
        } else {
          ctx.fillRect(x, y - wallH / 2, wallW, wallH);
          ctx.strokeStyle = '#555';
          ctx.lineWidth = 1;
          for (let i = 0; i < wallH; i += 7) {
            ctx.beginPath();
            ctx.moveTo(x + wallW, y - wallH / 2 + i);
            ctx.lineTo(x + wallW + 5, y - wallH / 2 + i + 5);
            ctx.stroke();
          }
        }
        break;
      }
      case 'pinned': {
        // Triangle support
        ctx.strokeStyle = '#888';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 10, y + 16);
        ctx.lineTo(x + 10, y + 16);
        ctx.closePath();
        ctx.stroke();
        // Ground line under triangle
        ctx.beginPath();
        ctx.moveTo(x - 14, y + 16);
        ctx.lineTo(x + 14, y + 16);
        ctx.stroke();
        break;
      }
      case 'free':
        // No support drawn
        break;
    }
  }

  function draw(timestamp) {
    if (!playing) return;

    const w = canvas.getBoundingClientRect().width;
    const h = canvas.getBoundingClientRect().height;
    ctx.clearRect(0, 0, w, h);

    const shape = getShape((timestamp - startTime) / 1000);
    if (!shape) {
      animFrame = requestAnimationFrame(draw);
      return;
    }

    const nX = shape.length;

    // Find max displacement for scaling
    let maxDisp = 0.001;
    if (solution) {
      for (let i = 0; i < solution.x.length; i++) {
        for (let j = 0; j < solution.t.length; j++) {
          const a = Math.abs(solution.u[i][j]);
          if (a > maxDisp) maxDisp = a;
        }
      }
    }

    // Layout
    const margin = { left: 50, right: 50, top: 30, bottom: 40 };
    const plotW = w - margin.left - margin.right;
    const plotH = h - margin.top - margin.bottom;
    const centerY = margin.top + plotH / 2;
    const scale = (plotH * 0.4) / maxDisp;

    // Draw equilibrium line
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#2a2a4a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(margin.left, centerY);
    ctx.lineTo(margin.left + plotW, centerY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw deformed shape
    ctx.beginPath();
    for (let i = 0; i < nX; i++) {
      const px = margin.left + (i / (nX - 1)) * plotW;
      const py = centerY - shape[i] * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#00d4ff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Fill under curve for visual effect
    ctx.lineTo(margin.left + plotW, centerY);
    ctx.lineTo(margin.left, centerY);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 212, 255, 0.08)';
    ctx.fill();

    // For bar type, draw the bar outline
    if (type === 'bar') {
      const barH = 20;
      ctx.strokeStyle = '#444';
      ctx.lineWidth = 1;
      ctx.strokeRect(margin.left, centerY - barH / 2, plotW, barH);
    }

    // Draw supports
    drawSupport(margin.left, centerY, bcLeft, 'left');
    drawSupport(margin.left + plotW, centerY, bcRight, 'right');

    // Labels
    ctx.fillStyle = '#666';
    ctx.font = '10px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('x = 0', margin.left, h - 10);
    ctx.fillText('x = L', margin.left + plotW, h - 10);
    ctx.fillText(label, w / 2, margin.top - 10);

    // Max displacement indicator
    const maxCurrent = Math.max(...shape.map(Math.abs));
    ctx.fillStyle = '#888';
    ctx.textAlign = 'right';
    ctx.fillText(`max|u| = ${maxCurrent.toFixed(5)}`, w - 10, margin.top + 12);

    animFrame = requestAnimationFrame(draw);
  }

  return {
    /**
     * Set solution data.
     * @param {number[]} x - spatial coordinate array
     * @param {number[]} t - time array
     * @param {number[][]} u - u[spatialIndex][timeIndex] displacement matrix
     */
    setSolution(x, t, u) {
      solution = { x, t, u };
    },

    play() {
      if (playing) return;
      playing = true;
      startTime = performance.now() - pausedAt * 1000;
      animFrame = requestAnimationFrame(draw);
    },

    pause() {
      playing = false;
      if (animFrame) cancelAnimationFrame(animFrame);
      pausedAt = (performance.now() - startTime) / 1000;
    },

    reset() {
      this.pause();
      pausedAt = 0;
      const w = canvas.getBoundingClientRect().width;
      const h = canvas.getBoundingClientRect().height;
      ctx.clearRect(0, 0, w, h);
    },

    setSpeed(s) { speed = s; },

    destroy() {
      this.pause();
      resizeObserver.disconnect();
    },
  };
}
