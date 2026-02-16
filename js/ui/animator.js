// ===== Canvas 2D Mass-Spring-Damper Animator =====

/**
 * Create and manage a mass-spring-damper animation.
 * @param {HTMLCanvasElement} canvas
 * @param {object} opts
 * @param {boolean} [opts.showDamper=false]
 * @returns {object} controller { setSolution, play, pause, reset, destroy }
 */
export function createAnimator(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  const showDamper = opts.showDamper ?? false;

  let solution = null; // { t[], x[] }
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

  function getDisplacement(elapsed) {
    if (!solution || !solution.t.length) return 0;
    const tMax = solution.t[solution.t.length - 1];
    const t = (elapsed * speed) % tMax;
    // Linear interpolation
    for (let i = 0; i < solution.t.length - 1; i++) {
      if (t >= solution.t[i] && t <= solution.t[i + 1]) {
        const frac = (t - solution.t[i]) / (solution.t[i + 1] - solution.t[i]);
        return solution.x[i] + frac * (solution.x[i + 1] - solution.x[i]);
      }
    }
    return solution.x[solution.x.length - 1];
  }

  function drawSpring(x1, y, x2, coils = 12) {
    const len = x2 - x1;
    const segLen = len / (coils * 2 + 2);
    const amplitude = 8;

    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x1 + segLen, y);

    for (let i = 0; i < coils * 2; i++) {
      const px = x1 + segLen + (i + 1) * segLen;
      const py = y + (i % 2 === 0 ? -amplitude : amplitude);
      ctx.lineTo(px, py);
    }

    ctx.lineTo(x2, y);
    ctx.strokeStyle = '#00d4ff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawDamper(x1, yCenter, x2) {
    const midX = (x1 + x2) / 2;
    const boxW = 16;
    const boxH = 20;

    ctx.strokeStyle = '#ff6b35';
    ctx.lineWidth = 2;

    // Line in
    ctx.beginPath();
    ctx.moveTo(x1, yCenter);
    ctx.lineTo(midX - boxW / 2, yCenter);
    ctx.stroke();

    // Piston rod
    ctx.beginPath();
    ctx.moveTo(midX + boxW / 2, yCenter);
    ctx.lineTo(x2, yCenter);
    ctx.stroke();

    // Cylinder
    ctx.strokeRect(midX - boxW / 2, yCenter - boxH / 2, boxW, boxH);

    // Piston line inside
    const pistonX = midX - boxW / 4 + ((x2 - x1) / 200) * 5;
    ctx.beginPath();
    ctx.moveTo(pistonX, yCenter - boxH / 2 + 3);
    ctx.lineTo(pistonX, yCenter + boxH / 2 - 3);
    ctx.stroke();
  }

  function drawWall(x, y, h) {
    ctx.fillStyle = '#2a2a4a';
    ctx.fillRect(x - 6, y - h / 2, 6, h);

    // Hatch lines
    ctx.strokeStyle = '#444';
    ctx.lineWidth = 1;
    for (let i = 0; i < h; i += 8) {
      ctx.beginPath();
      ctx.moveTo(x - 6, y - h / 2 + i);
      ctx.lineTo(x - 12, y - h / 2 + i + 6);
      ctx.stroke();
    }
  }

  function drawMass(cx, cy, size) {
    ctx.fillStyle = '#1e3a5f';
    ctx.strokeStyle = '#00d4ff';
    ctx.lineWidth = 2;
    ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
    ctx.strokeRect(cx - size / 2, cy - size / 2, size, size);

    ctx.fillStyle = '#00d4ff';
    ctx.font = '11px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('m', cx, cy);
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
    const disp = getDisplacement(elapsed);

    // Scale displacement to pixels (max ~60px movement)
    const maxDisp = solution ? Math.max(...solution.x.map(Math.abs), 0.01) : 1;
    const scale = 60 / maxDisp;
    const dispPx = disp * scale;

    // Layout
    const wallX = 40;
    const restMassX = w / 2;
    const massX = restMassX + dispPx;
    const massSize = 40;
    const springY = showDamper ? h / 2 - 15 : h / 2;
    const damperY = h / 2 + 15;

    // Draw wall
    drawWall(wallX, h / 2, 80);

    // Draw spring
    drawSpring(wallX, springY, massX - massSize / 2);

    // Draw damper
    if (showDamper) {
      drawDamper(wallX, damperY, massX - massSize / 2);
    }

    // Draw mass
    drawMass(massX, h / 2, massSize);

    // Draw ground line
    drawGround(wallX - 12, w - 20, h / 2 + massSize / 2 + 10);

    // Equilibrium line
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(restMassX, h / 2 - 50);
    ctx.lineTo(restMassX, h / 2 + 50);
    ctx.stroke();
    ctx.setLineDash([]);

    // Displacement label
    ctx.fillStyle = '#888';
    ctx.font = '10px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`x = ${disp.toFixed(4)} m`, massX, h / 2 + massSize / 2 + 30);

    animFrame = requestAnimationFrame(draw);
  }

  return {
    setSolution(t, x) {
      solution = { t, x };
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
