// Candy Cane Lanes: a long bowling lane that scrolls as the ornament ball rolls up it. Swirl your finger to
// curl the ball: clockwise curls right, counter-clockwise curls left, and the curl fades when you stop.
// Dodge the trees, snowmen, presents and sliding sleds, then line up with the pins for a strike. 3 lanes.
// Hitting something knocks you hard toward the sides, and rolling off the edge drops you in the gutter.
// Like the other games it can't be lost: a gutter ball restarts you from the last checkpoint (the start,
// the ⭐ halfway line, or the final stretch), and missing the strike replays only the final stretch.
(window.GAMES ||= {}).bowl = {
  title: "Candy Cane Lanes",
  icon: "🎳",
  howTo: "Tap to roll the ornament up a long lane. Swirl your finger to curl it: clockwise curls right, counter-clockwise curls left. Dodge the obstacles (they knock you hard!), stay out of the gutters and line up with the pins for a strike on 3 lanes!",
  start(container, done) {
    const GOAL = 3;
    const { stage, progress } = GameKit.frame(container, "🎳 Lane 1 / " + GOAL);
    const label = container.querySelector(".label");
    const canvas = document.createElement("canvas");
    stage.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    // World units: the lane is 300 wide (x 30..330). Distance along the lane is `d`, drawn upward as y = -d.
    const VW = 360, VH = 600, CX = 180, LANE_L = 30, LANE_R = 330;
    const BALL_SCREEN_Y = 470;              // where the ball sits on screen while the lane scrolls
    const BR = 10, PR = 6, PIN_DX = 19.5, PIN_DY = 16.5, POCKET = 20;
    const SPEED = 220;                      // starting forward speed, units/s
    const BOOST_MAX = 2, BOOST_TIME = 7;    // speeds up to 2x over 7s without hitting anything (resets on a bonk)
    const VX_MAX = 210;                     // sideways speed at full curl
    const SPIN_GAIN = 0.13;                 // curl added per radian of swirl (~one circle ≈ 80% curl)
    const SPIN_DECAY = 0.9;                 // how quickly the curl fades, per second
    const FINAL = 520;                      // obstacle-free run-up before the pins (also the retry point)
    const GUTTER = 16;                      // gutter width on each side of the lane
    const KICK = 220, KICK_DECAY = 3.5;     // sideways shove from bonking an obstacle (fades quickly)
    const BONK_SPIN = 0.3;                  // ...plus curl toward the same side, which you swirl to undo
    const LANES = [
      { len: 2000, gap: 260, per: [1, 1], movers: 0 },
      { len: 2600, gap: 230, per: [1, 2], movers: 2 },
      { len: 3200, gap: 205, per: [2, 2], movers: 4 },
    ];
    const SCENERY = ["🎄", "⛄", "🎁", "🎄", "🎁"];
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

    // Small seeded random so each lane's layout is the same every time (players can learn it).
    function rng(seed) {
      return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    // Rows of obstacles. Every row leaves a clear gap, and neighbouring gaps are close enough to steer between.
    function buildLane(i) {
      const L = LANES[i], rand = rng(1234 + i * 77), obs = [];
      let gapX = CX;
      for (let d = 380, row = 0; d < L.len - FINAL; d += L.gap, row++) {
        gapX = clamp(gapX + (rand() * 2 - 1) * 100, 80, 280);
        const n = L.per[0] + Math.floor(rand() * (L.per[1] - L.per[0] + 1));
        for (let tries = 0, placed = 0; placed < n && tries < 40; tries++) {
          const r = 15 + rand() * 5, x = LANE_L + r + 4 + rand() * (LANE_R - LANE_L - 2 * r - 8);
          if (Math.abs(x - gapX) < 48 + r) continue;                                   // keep the gap clear
          if (obs.some((o) => o.d === d && Math.abs(o.x - x) < o.r + r + 2 * BR + 30)) continue; // plenty of room for the ball between
          obs.push({ d, x, r, e: SCENERY[Math.floor(rand() * SCENERY.length)] });
          placed++;
        }
        const sledD = d + L.gap / 2;                                                     // sliding sleds between rows
        if (row % 2 === 1 && sledD < L.len - FINAL - 60 && obs.filter((o) => o.move).length < L.movers) {
          obs.push({ d: sledD, x: CX, r: 16, e: "🛷", move: { amp: 95 + rand() * 25, sp: 1 + rand() * 0.8, ph: rand() * 6.3 } });
        }
      }
      return obs;
    }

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

    let level = 0, strikes = 0, rolls = 0, mode = "ready", wait = 0, clock = 0, running = true;
    let lane, obstacles, ball, pins, firstHit = false, swirl = null, lastBonk = null, half = 0;

    function resetPins() {
      pins = [];
      for (let k = 0; k < 4; k++)
        for (let i = 0; i <= k; i++)
          pins.push({ x: CX + (i - k / 2) * PIN_DX, y: -(lane.len + k * PIN_DY), vx: 0, vy: 0, down: false, t: 0, a: 0 });
      firstHit = false;
    }
    function placeBall(d) {
      ball = { x: CX, d, vx: 0, kick: 0, spin: 0, rot: 0, slow: 1, boost: 1, ghost: 0, gone: false, gutter: 0 };
      lastBonk = null; mode = "ready";
    }
    function setupLane(fromStart) {
      lane = LANES[level];
      obstacles = buildLane(level);
      // halfway checkpoint: midway between two rows with no sled, so the ball restarts in clear space
      const rowsToHalf = Math.max(0, Math.round((lane.len / 2 - 380) / lane.gap / 2)) * 2;
      half = 380 + rowsToHalf * lane.gap + lane.gap / 2;
      resetPins();
      placeBall(fromStart ? 0 : lane.len - FINAL);
      label.textContent = "🎳 Lane " + (level + 1) + " / " + GOAL;
    }
    const checkpoint = (d) => (d >= lane.len - FINAL ? lane.len - FINAL : d >= half ? half : 0);
    const obsX = (o) => (o.move ? CX + o.move.amp * Math.sin(clock * o.move.sp + o.move.ph) : o.x);

    function knock(p) {
      if (!p.down) { p.down = true; p.a = Math.atan2(p.vy, p.vx) + Math.PI / 2; navigator.vibrate?.(15); }
    }
    function strikeBurst() {
      for (const p of pins) {
        const dx = p.x - ball.x, dy = p.y + ball.d, d = Math.hypot(dx, dy) || 1;
        const sp = 200 + Math.random() * 200;
        p.vx = (dx / d) * sp + (Math.random() - 0.5) * 120;
        p.vy = (dy / d) * sp - 80 - Math.random() * 80;
        knock(p);
      }
    }

    function rollBall(dt) {
      ball.spin *= Math.exp(-SPIN_DECAY * dt);
      ball.slow = Math.min(1, ball.slow + dt * 0.9);                       // recover speed after a bonk
      ball.ghost = Math.max(0, ball.ghost - dt);
      ball.boost = Math.min(BOOST_MAX, ball.boost + ((BOOST_MAX - 1) / BOOST_TIME) * dt);
      ball.vx += (ball.spin * VX_MAX - ball.vx) * Math.min(1, dt * 5);
      ball.kick *= Math.exp(-KICK_DECAY * dt);
      const n = 4, fwd = (SPEED * ball.boost * ball.slow * dt) / n, side = ((ball.vx + ball.kick) * dt) / n;
      for (let i = 0; i < n && mode === "roll"; i++) {
        ball.d += fwd; ball.x += side;
        ball.rot += fwd / BR * 0.5 + ball.spin * 0.25;
        // roll more than halfway off the edge and the ball drops into the gutter
        if (!firstHit && (ball.x < LANE_L || ball.x > LANE_R)) { gutterBall(ball.x < LANE_L ? -1 : 1); return; }
        ball.x = clamp(ball.x, LANE_L - GUTTER, LANE_R + GUTTER);
        for (const o of obstacles) {
          if (ball.ghost > 0 || Math.abs(o.d - ball.d) > 40) continue; // blinking after a bonk: can't bonk again yet
          const x = obsX(o), dx = ball.x - x, dy = o.d - ball.d, dist = Math.hypot(dx, dy) || 1;
          if (dist >= o.r + BR) continue;
          // push the ball out, slow it down and knock it hard toward the side it hit on. It keeps curling
          // that way too, so you have to swirl the other way fast or it ends up in the gutter.
          const R = o.r + BR, side = Math.sign(dx) || (Math.random() < 0.5 ? -1 : 1);
          ball.x = x + (dx / dist) * R; ball.d = o.d - (dy / dist) * R;
          ball.kick = side * KICK; ball.vx = side * BONK_SPIN * VX_MAX; ball.spin = side * BONK_SPIN;
          ball.slow = 0.35; ball.ghost = 0.45; ball.boost = 1;
          if (lastBonk !== o) { GameKit.toast(stage, "Bonk!"); navigator.vibrate?.(70); }
          lastBonk = o;
        }
        // the pins
        for (const p of pins) {
          const dx = p.x - ball.x, dy = p.y + ball.d, dist = Math.hypot(dx, dy) || 1;
          if (dist >= BR + PR) continue;
          if (!firstHit) {
            firstHit = true;
            if (Math.abs(ball.x - CX) < POCKET) { strikeBurst(); break; } // hit the pocket: strike!
          }
          const nx = dx / dist, ny = dy / dist, bvx = ball.vx, bvy = -SPEED * ball.boost;
          p.x = ball.x + nx * (BR + PR); p.y = -ball.d + ny * (BR + PR);
          const push = Math.max(140, bvx * nx + bvy * ny) * 1.1;
          p.vx = nx * push + bvx * 0.15; p.vy = ny * push + bvy * 0.15;
          knock(p);
        }
        if (ball.d > lane.len + 4 * PIN_DY + 60) { ball.gone = true; mode = "settle"; wait = 1.2; }
      }
    }

    function gutterBall(side) {
      mode = "gutter"; ball.gutter = side; ball.x = side < 0 ? LANE_L - GUTTER / 2 : LANE_R + GUTTER / 2;
      ball.spin = ball.vx = ball.kick = 0; ball.ghost = 0; wait = 1.4; swirl = null;
      GameKit.toast(stage, "Gutter ball! 😬"); navigator.vibrate?.([60, 40, 60]);
    }
    function afterGutter() {
      const d = checkpoint(ball.d);
      resetPins(); placeBall(d);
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
      mode = "wait";
      if (n === pins.length) {
        strikes++;
        progress(strikes / GOAL);
        GameKit.toast(stage, strikes >= GOAL ? "🎉 Three strikes!" : "STRIKE! 🎳");
        if (strikes >= GOAL) return finish();
        setTimeout(() => { if (running) { level++; setupLane(true); } }, 1400);
      } else {
        GameKit.toast(stage, (n ? n + (n === 1 ? " pin" : " pins") : "Missed the pins") + ". Try the end again!");
        setTimeout(() => { if (running) { resetPins(); placeBall(lane.len - FINAL); } }, 1300);
      }
    }

    // ---------- controls: tap to roll, swirl to curl ----------
    function toWorld(e) {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale };
    }
    canvas.addEventListener("pointerdown", (e) => {
      if (mode === "ready") { mode = "roll"; rolls++; }
      if (mode !== "roll") return;
      canvas.setPointerCapture?.(e.pointerId);
      const p = toWorld(e);
      swirl = { id: e.pointerId, anchor: p, heading: null };
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!swirl || e.pointerId !== swirl.id || mode !== "roll") return;
      const p = toWorld(e), dx = p.x - swirl.anchor.x, dy = p.y - swirl.anchor.y;
      if (Math.hypot(dx, dy) < 5) return;
      const h = Math.atan2(dy, dx); // how much the finger's direction of travel turns (+ = clockwise)
      if (swirl.heading != null) {
        const d = wrap(h - swirl.heading);
        if (Math.abs(d) < 1.3) ball.spin = clamp(ball.spin + d * SPIN_GAIN, -1, 1);
      }
      swirl.heading = h; swirl.anchor = p;
    });
    const endSwirl = (e) => { if (swirl && e.pointerId === swirl.id) swirl = null; };
    canvas.addEventListener("pointerup", endSwirl);
    canvas.addEventListener("pointercancel", endSwirl);

    // ---------- drawing (world y = -d, scrolled so the ball stays at BALL_SCREEN_Y) ----------
    function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
    function drawLane(top, bottom) {
      ctx.fillStyle = "#f4fbff"; ctx.fillRect(LANE_L, top, LANE_R - LANE_L, bottom - top);
      ctx.strokeStyle = "rgba(110,165,205,.2)"; ctx.lineWidth = 1;
      for (let x = LANE_L + 20; x < LANE_R; x += 20) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke(); }
      // lane arrows every 300 units, alternating red and green, so you can feel the speed
      for (let d = Math.ceil(-bottom / 300) * 300; d < -top; d += 300) {
        if (d <= 0 || d > lane.len - 200) continue;
        for (let i = 0; i < 5; i++) {
          const x = 80 + i * 50, y = -d - Math.abs(i - 2) * 10;
          ctx.fillStyle = i % 2 ? "#2f9e5b" : "#d8203a";
          ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x - 4, y + 4); ctx.lineTo(x + 4, y + 4); ctx.closePath(); ctx.fill();
        }
      }
      // foul line at the start, and the dark pit behind the pins
      ctx.fillStyle = "#d8203a"; ctx.fillRect(LANE_L, 30, LANE_R - LANE_L, 3);
      const pitY = -(lane.len + 4 * PIN_DY + 30);
      if (pitY > top) { ctx.fillStyle = "#0c2b40"; ctx.fillRect(LANE_L - 18, top, LANE_R - LANE_L + 36, pitY - top); }
      // gutters: dark troughs along both edges, with a thin candy-cane rail on the outside
      for (const x of [LANE_L - GUTTER, LANE_R]) {
        const g = ctx.createLinearGradient(x, 0, x + GUTTER, 0);
        g.addColorStop(0, "#5d7f99"); g.addColorStop(0.5, "#8fb0c8"); g.addColorStop(1, "#5d7f99");
        ctx.fillStyle = g; ctx.fillRect(x, Math.max(top, pitY), GUTTER, bottom - Math.max(top, pitY));
      }
      for (const x of [LANE_L - GUTTER - 4, LANE_R + GUTTER]) {
        ctx.fillStyle = "#fff"; ctx.fillRect(x, top, 4, bottom - top);
        ctx.fillStyle = "#d8203a";
        for (let y = Math.floor(top / 16) * 16; y < bottom; y += 16) ctx.fillRect(x, y, 4, 7);
      }
      // the ⭐ halfway checkpoint line
      if (-half > top && -half < bottom) {
        ctx.strokeStyle = "#e0a800"; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(LANE_L, -half); ctx.lineTo(LANE_R, -half); ctx.stroke(); ctx.setLineDash([]);
        ctx.font = "14px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#000";
        ctx.fillText("⭐", CX, -half);
      }
      ctx.fillStyle = "rgba(110,165,205,.25)";
      for (let k = 0; k < 4; k++) for (let i = 0; i <= k; i++) { circle(CX + (i - k / 2) * PIN_DX, -(lane.len + k * PIN_DY), 2.2); ctx.fill(); }
    }
    function drawObstacles(top, bottom) {
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const o of obstacles) {
        const y = -o.d;
        if (y < top - 40 || y > bottom + 40) continue;
        const x = obsX(o);
        ctx.fillStyle = "rgba(20,60,90,.18)";
        ctx.beginPath(); ctx.ellipse(x + 2, y + o.r * 0.7, o.r * 0.95, o.r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
        ctx.font = o.r * 2.2 + "px serif";
        ctx.fillStyle = "#000"; // solid fill so the emoji isn't drawn faded in some browsers
        ctx.fillText(o.e, x, y);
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
      const y = -ball.d;
      ctx.globalAlpha = ball.ghost > 0 && Math.floor(clock * 16) % 2 ? 0.35 : 1; // blink after a bonk
      ctx.save(); ctx.translate(ball.x, y);
      if (ball.gutter) ctx.scale(0.75, 0.75); // sunk down into the gutter
      ctx.fillStyle = "rgba(20,60,90,.25)"; circle(1.5, 2, BR); ctx.fill();
      if (ball.boost > 1.15 && mode === "roll") {     // speed streaks that grow as the ball speeds up
        const k = (ball.boost - 1) / (BOOST_MAX - 1);
        ctx.strokeStyle = "rgba(244,197,66," + (0.25 + 0.5 * k) + ")"; ctx.lineWidth = 2; ctx.lineCap = "round";
        for (const sx of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(sx, BR + 3); ctx.lineTo(sx, BR + 3 + 30 * k - Math.abs(sx)); ctx.stroke(); }
      }
      const g = ctx.createRadialGradient(-3, -4, 1.5, 0, 0, BR);
      g.addColorStop(0, "#ff9a9a"); g.addColorStop(0.5, "#d8203a"); g.addColorStop(1, "#7d0e1e");
      ctx.fillStyle = g; circle(0, 0, BR); ctx.fill();
      ctx.rotate(ball.rot);
      ctx.strokeStyle = "#f4c542"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, BR - 1.2, BR * 0.38, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "rgba(255,255,255,.75)"; circle(ball.x - 3, y - 4, 2); ctx.fill();
      ctx.globalAlpha = 1;
      // curl meter: a ring around the ball that fills clockwise or counter-clockwise
      const s = ball.spin;
      if (Math.abs(s) > 0.03 && mode === "roll") {
        const R = BR + 7, a0 = -Math.PI / 2, a1 = a0 + s * Math.PI * 2;
        ctx.strokeStyle = "rgba(29,79,117,.15)"; ctx.lineWidth = 4; circle(ball.x, y, R); ctx.stroke();
        ctx.strokeStyle = "#e0a800"; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(ball.x, y, R, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
      }
    }
    function drawProgressMeter() {
      const x = VW - 5, top = 70, h = 380, k = clamp(ball.d / lane.len, 0, 1);
      ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(x - 2, top, 4, h);
      ctx.fillStyle = "#f4c542"; ctx.fillRect(x - 2, top + h * (1 - k), 4, h * k);
      ctx.font = "14px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#000";
      ctx.fillText("🎳", x, top - 12);
      ctx.fillStyle = "#d8203a"; circle(x, top + h * (1 - k), 5); ctx.fill();
    }
    function hint(text) {
      ctx.fillStyle = "#1d4f75"; ctx.font = "600 15px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(text, CX, 560, 290);
    }

    function tick(now) {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; clock += dt;
      if (mode === "roll") rollBall(dt);
      movePins(dt);
      if (mode === "settle") { wait -= dt; if (wait <= 0) score(); }
      if (mode === "gutter") {
        ball.d += SPEED * 1.3 * dt; ball.rot += dt * 8; wait -= dt;
        if (wait <= 0) afterGutter();
      }

      // camera: follow the ball, but stop scrolling once the pins are near the top of the screen
      const camD = Math.min(ball.d, lane.len + 4 * PIN_DY - BALL_SCREEN_Y + 70);
      const shift = BALL_SCREEN_Y + camD, top = -shift, bottom = VH - shift;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * (oy + shift * scale));
      drawLane(top, bottom);
      drawObstacles(top, bottom);
      for (const p of pins) if (p.down) drawPin(p);
      for (const p of pins) if (!p.down) drawPin(p);
      drawBall();
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy); // screen-fixed overlays
      drawProgressMeter();
      if (mode === "ready") hint(ball.d >= lane.len - FINAL ? "👆 Tap to roll the last stretch" : ball.d > 0 ? "👆 Tap to roll from the ⭐ checkpoint" : rolls ? "👆 Tap to roll" : "👆 Tap to roll, then swirl to curl");
      else if (mode === "roll" && level === 0 && ball.d < 500 && ball.d > 0) hint("↻ swirl curls right · ↺ swirl curls left");
      requestAnimationFrame(tick);
    }
    function finish() {
      running = false;
      removeEventListener("resize", resize);
      setTimeout(done, 1200);
    }

    setupLane(true);
    let last = performance.now();
    requestAnimationFrame((t) => { last = t; tick(t); });
  },
};
