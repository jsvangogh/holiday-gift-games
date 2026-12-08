// Candy Cane Lanes: swipe a curved line to spin an ornament ball around holiday obstacles.
// The ball follows the shape of your swipe (scaled up to the lane). Get a strike on 3 lanes.
// Like the other games it can't be lost: a miss just resets the lane.
(window.GAMES ||= {}).bowl = {
  title: "Candy Cane Lanes",
  icon: "🎳",
  howTo: "Swipe a curved line up the screen to spin the ornament around the obstacles. Knock down all 10 pins for a strike on 3 lanes!",
  start(container, done) {
    // Obstacles per lane, in a 360 × 600 world. Each lane has a center blocker, so a straight roll never works.
    const LANES = [
      [{ x: 180, y: 345, r: 30, e: "🎄" }],
      [{ x: 180, y: 340, r: 30, e: "🎄" }, { x: 108, y: 330, r: 24, e: "⛄" }],
      [{ x: 180, y: 300, r: 28, e: "🎄" }, { x: 256, y: 385, r: 18, e: "🎁" }, { x: 104, y: 230, r: 17, e: "🎁" }],
    ];
    const GOAL = LANES.length;
    const { stage, progress } = GameKit.frame(container, "🎳 Lane 1 / " + GOAL);
    const label = container.querySelector(".label");
    const canvas = document.createElement("canvas");
    stage.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    const VW = 360, VH = 600, CX = 180, LANE_L = 30, LANE_R = 330, HALF = (LANE_R - LANE_L) / 2;
    const START_Y = 540, HEAD_Y = 150, D = START_Y - HEAD_Y;
    const BR = 13, PR = 8, SPEED = 440;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    let W = 0, H = 0, dpr = 1, scale = 1, ox = 0, oy = 0;
    function resize() {
      dpr = devicePixelRatio || 1;
      W = stage.clientWidth; H = stage.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      scale = Math.min(W / VW, H / VH);
      ox = (W - VW * scale) / 2; oy = (H - VH * scale) / 2;
    }
    resize();
    addEventListener("resize", resize);

    let level = 0, strikes = 0, throws = 0, mode = "aim", wait = 0, firstHit = false, running = true;
    let ball, pins, pts = null, pid = null;

    function setupLane() {
      pins = [];
      for (let k = 0; k < 4; k++)
        for (let i = 0; i <= k; i++)
          pins.push({ x: CX + (i - k / 2) * 26, y: HEAD_Y - k * 22, vx: 0, vy: 0, down: false, t: 0, a: 0 });
      ball = { x: CX, y: START_Y, phi: 0, k: 0, rot: 0, gutter: false, stopped: false, gone: false };
      mode = "aim"; firstHit = false;
      label.textContent = "🎳 Lane " + (level + 1) + " / " + GOAL;
    }

    // Turn a swipe into a curved shot: its overall direction aims, its bend sets the spin.
    function shotFrom(p) {
      if (!p || p.length < 2) return null;
      const s = p[0], e = p[p.length - 1];
      const cx = e.x - s.x, cy = e.y - s.y, L = Math.hypot(cx, cy);
      if (L < 25 || cy > -L * 0.5) return null; // must point mostly up the lane
      let d = 0; // signed bulge of the swipe away from its chord (+ = right)
      for (const q of p) {
        const c = (cx * (q.y - s.y) - cy * (q.x - s.x)) / L;
        if (Math.abs(c) > Math.abs(d)) d = c;
      }
      const alpha = Math.atan2(cx, -cy) * 0.6; // gentle aim assist toward the pins
      const theta = clamp(2 * Math.atan((2 * d) / L), -1.25, 1.25);
      const len = Math.abs(theta) > 1e-3 ? (D * theta) / Math.sin(theta) : D;
      return { phi: alpha + theta, k: (2 * theta) / len };
    }
    function step(b, ds) {
      b.x += Math.sin(b.phi) * ds;
      b.y -= Math.cos(b.phi) * ds;
      b.phi -= b.k * ds;
    }
    const hitsObstacle = (b) => LANES[level].some((o) => Math.hypot(b.x - o.x, b.y - o.y) < o.r + BR);

    function knock(p) {
      if (!p.down) { p.down = true; p.a = Math.atan2(p.vy, p.vx) + Math.PI / 2; navigator.vibrate?.(15); }
    }
    function strikeBurst() {
      for (const p of pins) {
        const dx = p.x - ball.x, dy = p.y - ball.y, d = Math.hypot(dx, dy) || 1;
        const sp = 200 + Math.random() * 200;
        p.vx = (dx / d) * sp + (Math.random() - 0.5) * 120;
        p.vy = (dy / d) * sp - 80 - Math.random() * 80;
        knock(p);
      }
    }

    function rollBall(dt) {
      const n = 5, ds = (SPEED * dt) / n;
      for (let i = 0; i < n && mode === "roll"; i++) {
        step(ball, ds);
        ball.rot += (ds / BR) * (ball.k < 0 ? -1 : 1);
        if (!ball.gutter && Math.abs(ball.x - CX) > HALF - BR * 0.4) {
          ball.gutter = true; ball.k = 0; ball.phi = 0;
          ball.x = ball.x < CX ? LANE_L - 9 : LANE_R + 9;
          GameKit.toast(stage, "Gutter ball!");
        }
        if (!ball.gutter && hitsObstacle(ball)) {
          ball.stopped = true; mode = "settle"; wait = 1.0;
          GameKit.toast(stage, "Bonk! Curve around it");
          navigator.vibrate?.(80);
          return;
        }
        if (!ball.gutter) {
          for (const p of pins) {
            const dx = p.x - ball.x, dy = p.y - ball.y, dist = Math.hypot(dx, dy) || 1;
            if (dist >= BR + PR) continue;
            if (!firstHit) {
              firstHit = true;
              if (Math.abs(ball.x - CX) < 24) { strikeBurst(); break; } // hit the pocket: strike!
            }
            const nx = dx / dist, ny = dy / dist;
            p.x = ball.x + nx * (BR + PR); p.y = ball.y + ny * (BR + PR);
            const bvx = Math.sin(ball.phi) * SPEED, bvy = -Math.cos(ball.phi) * SPEED;
            const push = Math.max(140, bvx * nx + bvy * ny) * 1.1;
            p.vx = nx * push + bvx * 0.15; p.vy = ny * push + bvy * 0.15;
            knock(p);
          }
        }
        if (ball.y < 16) { ball.gone = true; mode = "settle"; wait = 1.3; }
      }
    }

    function movePins(dt) {
      const f = Math.exp(-2.2 * dt);
      for (const p of pins) {
        if (p.vx || p.vy) {
          p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= f; p.vy *= f;
          if (Math.hypot(p.vx, p.vy) < 6) p.vx = p.vy = 0;
        }
        if (p.down) p.t += dt;
      }
      for (let i = 0; i < pins.length; i++)
        for (let j = i + 1; j < pins.length; j++) {
          const a = pins[i], b = pins[j];
          const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 1;
          if (dist >= PR * 2) continue;
          const nx = dx / dist, ny = dy / dist;
          const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (rel > 30) {
            const imp = rel * 0.9;
            b.vx += nx * imp; b.vy += ny * imp; a.vx -= nx * imp * 0.4; a.vy -= ny * imp * 0.4;
            knock(a); knock(b);
          }
          const push = (PR * 2 - dist) / 2;
          a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        }
    }

    function score() {
      const n = pins.filter((p) => p.down).length;
      if (n === pins.length) {
        strikes++;
        progress(strikes / GOAL);
        GameKit.toast(stage, strikes >= GOAL ? "🎉 Three strikes!" : "STRIKE! 🎳");
        mode = "wait";
        if (strikes >= GOAL) return finish();
        setTimeout(() => { if (running) { level++; setupLane(); } }, 1300);
      } else {
        if (!ball.stopped) GameKit.toast(stage, n ? n + (n === 1 ? " pin" : " pins") + ". Try again!" : "Missed! Try again");
        mode = "wait";
        setTimeout(() => { if (running) setupLane(); }, ball.stopped ? 200 : 1000);
      }
    }

    function toWorld(e) {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale };
    }
    canvas.addEventListener("pointerdown", (e) => {
      if (mode !== "aim") return;
      pid = e.pointerId;
      canvas.setPointerCapture?.(pid);
      pts = [toWorld(e)];
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!pts || e.pointerId !== pid) return;
      const p = toWorld(e), l = pts[pts.length - 1];
      if (Math.hypot(p.x - l.x, p.y - l.y) > 2) pts.push(p);
    });
    canvas.addEventListener("pointerup", (e) => {
      if (!pts || e.pointerId !== pid) return;
      const s = shotFrom(pts);
      pts = null;
      if (!s) return GameKit.toast(stage, "Swipe up toward the pins");
      throws++;
      ball.phi = s.phi; ball.k = s.k;
      mode = "roll";
    });
    canvas.addEventListener("pointercancel", () => (pts = null));

    // ---------- drawing ----------
    function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function drawLane() {
      ctx.fillStyle = "#163d5c"; roundRect(LANE_L - 18, 6, LANE_R - LANE_L + 36, VH - 10, 16); ctx.fill();
      const g = ctx.createLinearGradient(0, 0, 0, VH);
      g.addColorStop(0, "#f4fbff"); g.addColorStop(1, "#cbe8f8");
      ctx.fillStyle = g; ctx.fillRect(LANE_L, 10, LANE_R - LANE_L, VH - 18);
      ctx.strokeStyle = "rgba(110,165,205,.18)"; ctx.lineWidth = 1;
      for (let x = LANE_L + 20; x < LANE_R; x += 20) { ctx.beginPath(); ctx.moveTo(x, 10); ctx.lineTo(x, VH - 8); ctx.stroke(); }
      ctx.strokeStyle = "#d8203a"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(LANE_L, 508); ctx.lineTo(LANE_R, 508); ctx.stroke();
      for (let i = 0; i < 7; i++) { // lane arrows in red and green
        const x = LANE_L + 30 + i * 40, y = 455 - Math.abs(i - 3) * 10;
        ctx.fillStyle = i % 2 ? "#2f9e5b" : "#d8203a";
        ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x - 5, y + 5); ctx.lineTo(x + 5, y + 5); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "rgba(110,165,205,.25)";
      for (let k = 0; k < 4; k++) for (let i = 0; i <= k; i++) { circle(CX + (i - k / 2) * 26, HEAD_Y - k * 22, 3); ctx.fill(); }
    }
    function drawObstacles() {
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const o of LANES[level]) {
        ctx.fillStyle = "rgba(20,60,90,.18)";
        ctx.beginPath(); ctx.ellipse(o.x + 3, o.y + o.r * 0.7, o.r * 0.95, o.r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
        ctx.font = o.r * 2.2 + "px serif";
        ctx.fillText(o.e, o.x, o.y);
      }
    }
    function drawPin(p) {
      if (p.down) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.35, 1 - p.t * 0.5);
        ctx.translate(p.x, p.y); ctx.rotate(p.a);
        ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,.15)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(0, 0, PR * 0.65, PR + 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#d8203a"; ctx.lineWidth = 2.5;
        for (const y of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(-PR * 0.55, y - 2); ctx.lineTo(PR * 0.55, y + 2); ctx.stroke(); }
        ctx.restore();
        return;
      }
      ctx.fillStyle = "rgba(20,60,90,.22)"; circle(p.x + 2, p.y + 3, PR); ctx.fill();
      ctx.fillStyle = "#fff"; circle(p.x, p.y, PR); ctx.fill();
      ctx.strokeStyle = "#d8203a"; ctx.lineWidth = 2.5; circle(p.x, p.y, PR - 3); ctx.stroke();
      ctx.fillStyle = "#d8203a"; circle(p.x, p.y, 1.8); ctx.fill();
    }
    function drawBall() {
      if (ball.gone) return;
      ctx.save(); ctx.translate(ball.x, ball.y);
      ctx.fillStyle = "rgba(20,60,90,.25)"; circle(2, 3, BR); ctx.fill();
      const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, BR);
      g.addColorStop(0, "#ff9a9a"); g.addColorStop(0.5, "#d8203a"); g.addColorStop(1, "#7d0e1e");
      ctx.fillStyle = g; circle(0, 0, BR); ctx.fill();
      ctx.rotate(ball.rot); // the gold band spins so you can see the spin
      ctx.strokeStyle = "#f4c542"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0, 0, BR - 1.5, BR * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "rgba(255,255,255,.75)"; circle(ball.x - 4, ball.y - 5, 2.6); ctx.fill();
    }
    function drawAim() {
      if (!pts) return;
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
      ctx.strokeStyle = "rgba(29,79,117,.5)"; ctx.lineWidth = 2; ctx.stroke();
      const s = shotFrom(pts);
      if (!s) return;
      const b = { x: ball.x, y: ball.y, phi: s.phi, k: s.k };
      ctx.fillStyle = "#e0a800";
      for (let i = 1; b.y > START_Y - D * 0.42; i++) { // preview the first part of the path only
        step(b, 4);
        if (hitsObstacle(b) || Math.abs(b.x - CX) > HALF) break;
        if (i % 4 === 0) { circle(b.x, b.y, 2.6); ctx.fill(); }
      }
    }

    function tick(now) {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (mode === "roll") rollBall(dt);
      movePins(dt);
      if (mode === "settle") { wait -= dt; if (wait <= 0) score(); }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
      drawLane();
      drawObstacles();
      for (const p of pins) if (p.down) drawPin(p);
      for (const p of pins) if (!p.down) drawPin(p);
      drawAim();
      drawBall();
      if (mode === "aim" && !pts && throws < 2) {
        ctx.fillStyle = "#1d4f75"; ctx.font = "600 15px system-ui, sans-serif"; ctx.textAlign = "center";
        ctx.fillText(throws ? "Tip: a bigger bend makes a wider curve" :"👆 Swipe a curve up the lane to spin the ball", CX, 578);
      }
      requestAnimationFrame(tick);
    }
    function finish() {
      running = false;
      removeEventListener("resize", resize);
      setTimeout(done, 1200);
    }

    setupLane();
    let last = performance.now();
    requestAnimationFrame((t) => { last = t; tick(t); });
  },
};
