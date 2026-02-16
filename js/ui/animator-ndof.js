// ===== Canvas 2D Animator for N-DOF Building (Multi-floor) =====
// Layout: vertical building with N floors, each displacing horizontally

const FLOOR_COLORS = ['#00d4ff', '#ff6b35', '#00e676', '#b388ff', '#ffd740', '#ff5252',
                       '#00bcd4', '#ff9800', '#4caf50', '#9c27b0'];

/**
 * Create and manage an N-DOF building animation.
 * @param {HTMLCanvasElement} canvas
 * @param {object} opts
 * @param {number} opts.N - number of floors/masses
 * @returns {object} controller { setSolution, play, pause, reset, destroy }
 */
export function createAnimatorNDOF(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  const N = opts.N || 3;

  let solution = null; // { t: number[], x: number[][] } x[floor][timeStep]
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
   * Get displacement of each floor at elapsed time via interpolation.
   */
  function getDisplacements(elapsed) {
    if (!solution || !solution.t.length) return new Array(N).fill(0);
    const tMax = solution.t[solution.t.length - 1];
    const t = (elapsed * speed) % tMax;
    const nSteps = solution.t.length;

    // Binary search for interval
    let lo = 0, hi = nSteps - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (solution.t[mid] <= t) lo = mid; else hi = mid;
    }

    const frac = (solution.t[hi] - solution.t[lo]) > 0
      ? (t - solution.t[lo]) / (solution.t[hi] - solution.t[lo])
      : 0;

    const disps = new Array(N);
    for (let i = 0; i < N; i++) {
      disps[i] = solution.x[i][lo] + frac * (solution.x[i][hi] - solution.x[i][lo]);
    }
    return disps;
  }

  /**
   * Draw a zigzag column (spring) between two points.
   */
  function drawColumn(x1, y1, x2, y2, color = '#444', coils = 6) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    const segLen = len / (coils * 2 + 2);
    const amplitude = 5;

    // Direction perpendicular
    const nx = -dy / len;
    const ny = dx / len;

    ctx.beginPath();
    ctx.moveTo(x1, y1);

    // First straight segment
    const sx1 = x1 + (dx / len) * segLen;
    const sy1 = y1 + (dy / len) * segLen;
    ctx.lineTo(sx1, sy1);

    for (let i = 0; i < coils * 2; i++) {
      const progress = (i + 1) / (coils * 2 + 2);
      const px = x1 + dx * (segLen + (i + 1) * segLen) / len;
      const py = y1 + dy * (segLen + (i + 1) * segLen) / len;
      const offset = (i % 2 === 0 ? -amplitude : amplitude);
      ctx.lineTo(px + nx * offset, py + ny * offset);
    }

    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  /**
   * Draw a floor slab (rectangle).
   */
  function drawFloor(cx, cy, width, height, color, label) {
    const bg = hexToRgba(color, 0.2);
    ctx.fillStyle = bg;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;

    const x = cx - width / 2;
    const y = cy - height / 2;
    ctx.fillRect(x, y, width, height);
    ctx.strokeRect(x, y, width, height);

    ctx.fillStyle = color;
    ctx.font = '10px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy);
  }

  /**
   * Draw ground / foundation.
   */
  function drawGround(x, y, width) {
    ctx.fillStyle = '#2a2a4a';
    ctx.fillRect(x - width / 2, y, width, 8);

    // Hatch lines
    ctx.strokeStyle = '#444';
    ctx.lineWidth = 1;
    const left = x - width / 2;
    for (let i = 0; i < width; i += 8) {
      ctx.beginPath();
      ctx.moveTo(left + i, y + 8);
      ctx.lineTo(left + i - 5, y + 14);
      ctx.stroke();
    }
  }

  function hexToRgba(hex, alpha) {
    // Handle named color fallback
    if (hex.startsWith('#')) {
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return `rgba(${r},${g},${b},${alpha})`;
    }
    return hex;
  }

  function draw(timestamp) {
    if (!playing) return;

    const w = canvas.getBoundingClientRect().width;
    const h = canvas.getBoundingClientRect().height;
    ctx.clearRect(0, 0, w, h);

    const disps = getDisplacements((timestamp - startTime) / 1000);

    // Find max displacement for scaling
    let maxDisp = 0.01;
    if (solution) {
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < solution.x[i].length; j++) {
          const abs = Math.abs(solution.x[i][j]);
          if (abs > maxDisp) maxDisp = abs;
        }
      }
    }
    const scale = Math.min(60, w * 0.15) / maxDisp;

    // Layout
    const groundY = h - 30;
    const topMargin = 20;
    const floorH = 16;
    const floorW = Math.min(80, w * 0.3);
    const centerX = w / 2;
    const buildingH = groundY - topMargin - 20;
    const storyH = buildingH / N;

    // Draw ground
    drawGround(centerX, groundY, floorW + 40);

    // Draw floors from bottom to top
    for (let i = 0; i < N; i++) {
      const floorY = groundY - (i + 1) * storyH;
      const belowY = i === 0 ? groundY : groundY - i * storyH;
      const dispPx = disps[i] * scale;
      const belowDispPx = i === 0 ? 0 : disps[i - 1] * scale;

      const floorCx = centerX + dispPx;
      const belowCx = centerX + belowDispPx;

      const color = FLOOR_COLORS[i % FLOOR_COLORS.length];

      // Draw left column (spring)
      drawColumn(
        belowCx - floorW / 2 + 5, belowY,
        floorCx - floorW / 2 + 5, floorY + floorH / 2,
        color, 4
      );

      // Draw right column (spring)
      drawColumn(
        belowCx + floorW / 2 - 5, belowY,
        floorCx + floorW / 2 - 5, floorY + floorH / 2,
        color, 4
      );

      // Draw floor slab
      const label = `m${i + 1}`;
      drawFloor(floorCx, floorY, floorW, floorH, color, label);
    }

    // Equilibrium line
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(centerX, topMargin);
    ctx.lineTo(centerX, groundY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Displacement labels at bottom
    ctx.fillStyle = '#888';
    ctx.font = '9px Consolas, monospace';
    ctx.textAlign = 'center';
    const labelY = groundY + 20;
    const labelSpacing = Math.min(70, (w - 20) / N);
    const labelStart = centerX - ((N - 1) * labelSpacing) / 2;
    for (let i = 0; i < N; i++) {
      const lx = labelStart + i * labelSpacing;
      ctx.fillStyle = FLOOR_COLORS[i % FLOOR_COLORS.length];
      ctx.fillText(`x${i + 1}=${disps[i].toFixed(3)}`, lx, labelY);
    }

    animFrame = requestAnimationFrame(draw);
  }

  return {
    /**
     * Set solution data.
     * @param {number[]} t - time array
     * @param {number[][]} xMatrix - xMatrix[floorIndex] = array of displacements at each time step
     */
    setSolution(t, xMatrix) {
      solution = { t, x: xMatrix };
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

    setSpeed(s) {
      speed = s;
    },

    destroy() {
      this.pause();
      resizeObserver.disconnect();
    },
  };
}
