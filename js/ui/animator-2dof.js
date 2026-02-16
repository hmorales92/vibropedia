// ===== Canvas 2D Animator for 2-DOF Mass-Spring Chain =====
// Layout: [Wall]--spring--[m1]--spring--[m2](--spring--[Wall])

/**
 * Create and manage a 2-DOF mass-spring animation.
 * @param {HTMLCanvasElement} canvas
 * @param {object} opts
 * @param {boolean} [opts.showDampers=false]
 * @param {boolean} [opts.showK3=false] - show third spring to right wall
 * @returns {object} controller { setSolution, play, pause, reset, destroy }
 */
export function createAnimator2DOF(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  const showDampers = opts.showDampers ?? false;
  const showK3 = opts.showK3 ?? false;

  let solution = null; // { t[], x1[], x2[] }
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

  function getDisplacements(elapsed) {
    if (!solution || !solution.t.length) return [0, 0];
    const tMax = solution.t[solution.t.length - 1];
    const t = (elapsed * speed) % tMax;
    for (let i = 0; i < solution.t.length - 1; i++) {
      if (t >= solution.t[i] && t <= solution.t[i + 1]) {
        const frac = (t - solution.t[i]) / (solution.t[i + 1] - solution.t[i]);
        const d1 = solution.x1[i] + frac * (solution.x1[i + 1] - solution.x1[i]);
        const d2 = solution.x2[i] + frac * (solution.x2[i + 1] - solution.x2[i]);
        return [d1, d2];
      }
    }
    return [solution.x1[solution.x1.length - 1], solution.x2[solution.x2.length - 1]];
  }

  // ===== Drawing Primitives =====

  function drawSpring(x1, y, x2, color = '#00d4ff', coils = 10) {
    const len = x2 - x1;
    const segLen = len / (coils * 2 + 2);
    const amplitude = 7;

    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x1 + segLen, y);
    for (let i = 0; i < coils * 2; i++) {
      const px = x1 + segLen + (i + 1) * segLen;
      const py = y + (i % 2 === 0 ? -amplitude : amplitude);
      ctx.lineTo(px, py);
    }
    ctx.lineTo(x2, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawDamper(x1, yCenter, x2, color = '#ff6b35') {
    const midX = (x1 + x2) / 2;
    const boxW = 14;
    const boxH = 18;

    ctx.strokeStyle = color;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(x1, yCenter);
    ctx.lineTo(midX - boxW / 2, yCenter);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(midX + boxW / 2, yCenter);
    ctx.lineTo(x2, yCenter);
    ctx.stroke();

    ctx.strokeRect(midX - boxW / 2, yCenter - boxH / 2, boxW, boxH);

    const pistonX = midX - boxW / 4 + ((x2 - x1) / 200) * 5;
    ctx.beginPath();
    ctx.moveTo(pistonX, yCenter - boxH / 2 + 3);
    ctx.lineTo(pistonX, yCenter + boxH / 2 - 3);
    ctx.stroke();
  }

  function drawWall(x, y, h) {
    ctx.fillStyle = '#2a2a4a';
    ctx.fillRect(x - 6, y - h / 2, 6, h);

    ctx.strokeStyle = '#444';
    ctx.lineWidth = 1;
    for (let i = 0; i < h; i += 8) {
      ctx.beginPath();
      ctx.moveTo(x - 6, y - h / 2 + i);
      ctx.lineTo(x - 12, y - h / 2 + i + 6);
      ctx.stroke();
    }
  }

  function drawWallRight(x, y, h) {
    ctx.fillStyle = '#2a2a4a';
    ctx.fillRect(x, y - h / 2, 6, h);

    ctx.strokeStyle = '#444';
    ctx.lineWidth = 1;
    for (let i = 0; i < h; i += 8) {
      ctx.beginPath();
      ctx.moveTo(x + 6, y - h / 2 + i);
      ctx.lineTo(x + 12, y - h / 2 + i + 6);
      ctx.stroke();
    }
  }

  function drawMass(cx, cy, size, color, label) {
    const bg = color === 'cyan' ? '#1e3a5f' : '#3a2a1e';
    const stroke = color === 'cyan' ? '#00d4ff' : '#ff6b35';
    const textColor = stroke;

    ctx.fillStyle = bg;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
    ctx.strokeRect(cx - size / 2, cy - size / 2, size, size);

    ctx.fillStyle = textColor;
    ctx.font = '11px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy);
  }

  function drawGround(x1, x2, y) {
    ctx.strokeStyle = '#2a2a4a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
  }

  function draw(timestamp) {
    if (!playing) return;

    const w = canvas.getBoundingClientRect().width;
    const h = canvas.getBoundingClientRect().height;
    ctx.clearRect(0, 0, w, h);

    const elapsed = (timestamp - startTime) / 1000;
    const [d1, d2] = getDisplacements(elapsed);

    // Scale displacement to pixels
    const allDisp = solution
      ? [...solution.x1.map(Math.abs), ...solution.x2.map(Math.abs), 0.01]
      : [1];
    const maxDisp = Math.max(...allDisp);
    const scale = 50 / maxDisp;
    const d1Px = d1 * scale;
    const d2Px = d2 * scale;

    // Layout
    const wallL = 30;
    const wallR = w - 30;
    const massSize = 36;
    const centerY = h / 2;
    const usableW = w - 60;

    let restM1, restM2;
    if (showK3) {
      restM1 = wallL + usableW * 0.33;
      restM2 = wallL + usableW * 0.67;
    } else {
      restM1 = wallL + usableW * 0.35;
      restM2 = wallL + usableW * 0.7;
    }

    const m1X = restM1 + d1Px;
    const m2X = restM2 + d2Px;

    const springY = showDampers ? centerY - 13 : centerY;
    const damperY = centerY + 13;
    const wallH = 70;

    // Left wall
    drawWall(wallL, centerY, wallH);

    // Spring 1: wall -> m1
    drawSpring(wallL, springY, m1X - massSize / 2, '#00d4ff', 8);
    if (showDampers) {
      drawDamper(wallL, damperY, m1X - massSize / 2, '#ff6b35');
    }

    // Mass 1
    drawMass(m1X, centerY, massSize, 'cyan', 'm\u2081');

    // Spring 2: m1 -> m2
    drawSpring(m1X + massSize / 2, springY, m2X - massSize / 2, '#b388ff', 8);
    if (showDampers) {
      drawDamper(m1X + massSize / 2, damperY, m2X - massSize / 2, '#ff9800');
    }

    // Mass 2
    drawMass(m2X, centerY, massSize, 'orange', 'm\u2082');

    // Spring 3: m2 -> right wall (optional)
    if (showK3) {
      drawSpring(m2X + massSize / 2, centerY, wallR, '#00e676', 8);
      drawWallRight(wallR, centerY, wallH);
    }

    // Ground
    const groundY = centerY + massSize / 2 + 8;
    drawGround(wallL - 12, showK3 ? wallR + 12 : m2X + massSize / 2 + 30, groundY);

    // Displacement labels
    ctx.fillStyle = '#888';
    ctx.font = '10px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`x\u2081 = ${d1.toFixed(4)} m`, m1X, groundY + 16);
    ctx.fillText(`x\u2082 = ${d2.toFixed(4)} m`, m2X, groundY + 16);

    animFrame = requestAnimationFrame(draw);
  }

  return {
    setSolution(t, x1, x2) {
      solution = { t, x1, x2 };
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
