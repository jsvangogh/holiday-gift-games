// Candy Cane Lanes: swirl your finger to wind up spin on an ornament ball, then flick it toward the pins.
// Clockwise swirls curve it right, counter-clockwise left; more circles mean more curve. Curve around the
// holiday obstacles and get a strike on 3 lanes. Like the other games it can't be lost: a miss resets the lane.
(window.GAMES ||= {}).bowl = {
  title: "Candy Cane Lanes",
  icon: "🎳",
  howTo: "Swirl your finger in circles to spin the ornament (clockwise curves right, counter-clockwise curves left), then flick toward the pins to let it go. Curve around the obstacles and get a strike on 3 lanes!",
  start(container, done) {
    // Obstacles per lane, in a 360 × 600 world. Each lane has a center blocker, so a straight roll never works.
    const LANES = [
      [{ x: 180, y: 345, r: 22.5, e: "🎄" }],
      [{ x: 180, y: 340, r: 22.5, e: "🎄" }, { x: 108, y: 330, r: 18, e: "⛄" }],
      [{ x: 180, y: 300, r: 21, e: "🎄" }, { x: 256, y: 385, r: 13.5, e: "🎁" }, { x: 104, y: 230, r: 13, e: "🎁" }],
    ];
    const GOAL = LANES.length;
    const { stage, progress } = GameKit.frame(container, "🎳 Lane 1 / " + GOAL);
    const label = container.querySelector(".label");
    const canvas = document.createElement("canvas");
    stage.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    const VW = 360, VH = 600, CX = 180, LANE_L = 30, LANE_R = 330, HALF = (LANE_R - LANE_L) / 2;
    const START_Y = 540, HEAD_Y = 150;
    const BR = 10, PR = 6, PIN_DX = 19.5, PIN_DY = 16.5, POCKET = 18, SPEED = 440;
    const SPIN_PER_CIRCLE = 0.34; // ~3 circles for full spin
    const K_MAX = 0.0048;         // how sharply full spin curves the ball (radians per unit rolled)
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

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
    let ball, pins, swirl = null;

    function setupLane() {
      pins = [];
      for (let k = 0; k < 4; k++)
        for (let i = 0; i <= k; i++)
          pins.push({ x: CX + (i - k / 2) * PIN_DX, y: HEAD_Y - k * PIN_DY, vx: 0, vy: 0, down: false, t: 0, a: 0 });
      ball = { x: CX, y: START_Y, phi: 0, k: 0, rot: 0, spin: 0, gutter: false, stopped: false, gone: false };
      mode = "aim"; firstHit = false; swirl = null;
      label.textContent = "🎳 Lane " + (level + 1) + " / " + GOAL;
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
        ball.rot += (ds / BR) * 0.4 + ball.spin * ds * 0.08;
        if (firstHit && Math.abs(ball.x - CX) > HALF + BR) { ball.gone = true; mode = "settle"; wait = 1.3; return; } // rolled off after hitting pins
        if (!ball.gutter && !firstHit && Math.abs(ball.x - CX) > HALF - BR * 0.4) {
          ball.gutter = true; ball.k = 0; ball.phi = 0;
          ball.x = ball.x < CX ? LANE_L - 7 : LANE_R + 7;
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
              if (Math.abs(ball.x - CX) < POCKET) { strikeBurst(); break; } // hit the pocket: strike!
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

    // ---------- controls: swirl to wind up spin, flick to release ----------
    function toWorld(e) {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale, t: performance.now() };
    }
    canvas.addEventListener("pointerdown", (e) => {
      if (mode !== "aim") return;
      canvas.setPointerCapture?.(e.pointerId);
      const p = toWorld(e);
      swirl = { id: e.pointerId, pts: [p], anchor: p, heading: null, turn: 0 };
      ball.spin = 0;
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!swirl || e.pointerId !== swirl.id) return;
      const p = toWorld(e);
      swirl.pts.push(p);
      if (swirl.pts.length > 60) swirl.pts.shift();
      // Add up how much the finger's direction of travel turns: one full circle = 2π.
      const dx = p.x - swirl.anchor.x, dy = p.y - swirl.anchor.y;
      if (Math.hypot(dx, dy) < 5) return;
      const h = Math.atan2(dy, dx);
      if (swirl.heading != null) {
        const d = wrap(h - swirl.heading);
        if (Math.abs(d) < 1.3) { swirl.turn += d; ball.rot += d; } // skip sharp zig-zags
      }
      swirl.heading = h; swirl.anchor = p;
      ball.spin = clamp((swirl.turn / (2 * Math.PI)) * SPIN_PER_CIRCLE, -1, 1); // + = clockwise
    });
    canvas.addEventListener("pointerup", (e) => {
      if (!swirl || e.pointerId !== swirl.id) return;
      const pts = swirl.pts, end = toWorld(e);
      swirl = null;
      // The flick: where the finger was heading in its last ~90ms.
      let from = pts[0];
      for (let i = pts.length - 1; i >= 0; i--) { from = pts[i]; if (end.t - pts[i].t > 90) break; }
      const fx = end.x - from.x, fy = end.y - from.y;
      if (Math.hypot(fx, fy) < 12 || fy > -Math.hypot(fx, fy) * 0.34) {
        ball.spin = 0;
        return GameKit.toast(stage, "Flick up toward the pins to let go");
      }
      throws++;
      ball.phi = clamp(Math.atan2(fx, -fy) * 0.55, -0.75, 0.75); // softened so a rough flick still aims well
      ball.k = -ball.spin * K_MAX;
      mode = "roll";
    });
    canvas.addEventListener("pointercancel", () => { swirl = null; ball.spin = 0; });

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
        ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x - 4, y + 4); ctx.lineTo(x + 4, y + 4); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "rgba(110,165,205,.25)";
      for (let k = 0; k < 4; k++) for (let i = 0; i <= k; i++) { circle(CX + (i - k / 2) * PIN_DX, HEAD_Y - k * PIN_DY, 2.2); ctx.fill(); }
    }
    function drawObstacles() {
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const o of LANES[level]) {
        ctx.fillStyle = "rgba(20,60,90,.18)";
        ctx.beginPath(); ctx.ellipse(o.x + 2, o.y + o.r * 0.7, o.r * 0.95, o.r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
        ctx.font = o.r * 2.2 + "px serif";
        ctx.fillStyle = "#000"; // solid fill so the emoji isn't drawn faded in some browsers
        ctx.fillText(o.e, o.x, o.y);
      }
    }
    function drawPin(p) {
      if (p.down) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.35, 1 - p.t * 0.5);
        ctx.translate(p.x, p.y); ctx.rotate(p.a);
        ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,.15)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(0, 0, PR * 0.65, PR + 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#d8203a"; ctx.lineWidth = 2;
        for (const y of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(-PR * 0.55, y - 1.5); ctx.lineTo(PR * 0.55, y + 1.5); ctx.stroke(); }
        ctx.restore();
        return;
      }
      ctx.fillStyle = "rgba(20,60,90,.22)"; circle(p.x + 1.5, p.y + 2, PR); ctx.fill();
      ctx.fillStyle = "#fff"; circle(p.x, p.y, PR); ctx.fill();
      ctx.strokeStyle = "#d8203a"; ctx.lineWidth = 2; circle(p.x, p.y, PR - 2.2); ctx.stroke();
      ctx.fillStyle = "#d8203a"; circle(p.x, p.y, 1.4); ctx.fill();
    }
    function drawBall() {
      if (ball.gone) return;
      ctx.save(); ctx.translate(ball.x, ball.y);
      ctx.fillStyle = "rgba(20,60,90,.25)"; circle(1.5, 2, BR); ctx.fill();
      const g = ctx.createRadialGradient(-3, -4, 1.5, 0, 0, BR);
      g.addColorStop(0, "#ff9a9a"); g.addColorStop(0.5, "#d8203a"); g.addColorStop(1, "#7d0e1e");
      ctx.fillStyle = g; circle(0, 0, BR); ctx.fill();
      ctx.rotate(ball.rot); // the gold band turns with your swirl and spins as it rolls
      ctx.strokeStyle = "#f4c542"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, BR - 1.2, BR * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "rgba(255,255,255,.75)"; circle(ball.x - 3, ball.y - 4, 2); ctx.fill();
    }
    // Spin meter: a gold ring around the ball that fills as you swirl, with an arrowhead showing the direction.
    function drawSpinMeter() {
      const s = ball.spin;
      if (mode !== "aim" || !s) return;
      const R = BR + 8, a0 = -Math.PI / 2, a1 = a0 + s * Math.PI * 2;
      ctx.strokeStyle = "rgba(29,79,117,.18)"; ctx.lineWidth = 5;
      circle(ball.x, ball.y, R); ctx.stroke();
      ctx.strokeStyle = Math.abs(s) >= 1 ? "#e0a800" : "#f4c542"; ctx.lineWidth = 5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(ball.x, ball.y, R, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
      const tx = ball.x + Math.cos(a1) * R, ty = ball.y + Math.sin(a1) * R, dir = Math.sign(s);
      const ux = -Math.sin(a1) * dir, uy = Math.cos(a1) * dir; // direction of travel around the ring
      ctx.fillStyle = "#e0a800";
      ctx.beginPath();
      ctx.moveTo(tx + ux * 7, ty + uy * 7);
      ctx.lineTo(tx - uy * 6, ty + ux * 6);
      ctx.lineTo(tx + uy * 6, ty - ux * 6);
      ctx.closePath(); ctx.fill();
    }
    function hint(text) {
      ctx.fillStyle = "#1d4f75"; ctx.font = "600 15px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(text, CX, 578, 340);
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
      drawBall();
      drawSpinMeter();
      if (mode === "aim") {
        if (swirl) {
          const pct = Math.round(Math.abs(ball.spin) * 100);
          hint(pct ? `Spin ${pct}% ${ball.spin > 0 ? "↻ curves right" : "↺ curves left"} · flick to let go` : "🌀 Swirl in circles to add spin");
        } else if (throws === 0) hint("🌀 Swirl your finger to spin, then flick toward the pins");
        else if (throws < 3) hint("↻ swirl curves right · ↺ swirl curves left");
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
