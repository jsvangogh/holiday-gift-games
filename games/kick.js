// Frosty Field Goal: an aiming arrow sweeps back and forth; tap to kick. Wind (shown by the blowing snow)
// pushes the ball sideways, so aim into it. Snowman blockers slide back and forth in front of the ball
// from kick 3 on. Make 8 field goals; the posts get narrower and the wind stronger each time.
// Can't be lost: a miss retries the same kick, and after a few misses the arrow slows down.
(window.GAMES ||= {}).kick = {
  title: "Frosty Field Goal",
  icon: "🏈",
  howTo: "Tap to kick when the arrow points the right way. The wind pushes the ball, so aim into it, and time your kick past the sliding snowman blockers. Make 8 field goals!",
  start(container, done) {
    const GOAL = 8;
    const HALF_W = [70, 61, 54, 48, 43, 38, 34, 30]; // half the gap between the uprights, per kick
    const WIND = [0, 5, 8, 10, 12, 14, 16, 18];      // mph
    const YARDS = [20, 25, 30, 35, 40, 45, 50, 55];
    const BLOCKERS = [0, 0, 1, 1, 2, 2, 2, 3];        // sliding snowmen per kick
    const BLOCK_Y = [482, 462, 444];                  // their rows on the field (nearest first)
    const BLOCK_HALF = 17;                            // half a snowman's width, for hits
    const { stage, progress } = GameKit.frame(container, "🏈 0 / " + GOAL);
    const label = container.querySelector(".label");
    const canvas = document.createElement("canvas");
    stage.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    const VW = 360, VH = 600, CX = 180, TEE_Y = 524, GOAL_Y = 70, RISE = TEE_Y - GOAL_Y;
    const BAR_Y = 112, POST_TOP = 26, FIELD_TOP = 150;
    const AMP = (25 * Math.PI) / 180;
    const lerp = (a, b, k) => a + (b - a) * k;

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

    let made = 0, misses = 0, kicks = 0, mode = "aim", aimT = 0, clock = 0, wait = 0, running = true;
    let wind = 0, hw = HALF_W[0], ball = null, angle = 0, blockers = [], bClock = 0;
    const flakes = Array.from({ length: 45 }, () => ({ x: Math.random() * VW, y: Math.random() * VH, s: 1 + Math.random() * 2.2, v: 25 + Math.random() * 30 }));
    const speckles = Array.from({ length: 70 }, () => ({ u: Math.random(), v: Math.random() }));

    function setup(newWind) {
      hw = HALF_W[made];
      if (newWind) {
        wind = made ? (Math.random() < 0.5 ? -1 : 1) * WIND[made] : 0;
        blockers = Array.from({ length: BLOCKERS[made] }, (_, i) => ({
          y: BLOCK_Y[i],
          amp: 55 + Math.random() * 40,
          sp: (1.1 + made * 0.15 + Math.random() * 0.5) * (i % 2 ? -1 : 1),
          ph: Math.random() * Math.PI * 2,
          x: CX,
        }));
      }
      ball = null; mode = "aim"; aimT = Math.random() * 2;
      label.textContent = "🏈 " + made + " / " + GOAL;
    }

    function kick() {
      if (mode !== "aim") return;
      kicks++;
      ball = { u: 0, aimOff: RISE * Math.tan(angle), windOff: wind * 6, spin: 0, judged: false };
      mode = "fly";
      navigator.vibrate?.(20);
    }
    canvas.addEventListener("pointerdown", kick);

    function ballPos(u) {
      return {
        x: CX + ball.aimOff * u + ball.windOff * u * u,
        y: TEE_Y - RISE * u - 70 * Math.sin(Math.PI * Math.min(u, 1)),
        ground: lerp(TEE_Y, FIELD_TOP, Math.min(u, 1)),
        size: Math.max(10, 34 - 22 * u),
      };
    }
    function judge() {
      ball.judged = true;
      const dx = ballPos(1).x - CX;
      if (Math.abs(dx) < hw - 5) {
        made++;
        progress(made / GOAL);
        label.textContent = "🏈 " + made + " / " + GOAL;
        GameKit.toast(stage, made >= GOAL ? "🎉 " + GOAL + " field goals!" : "It's good! 🎉");
        misses = 0; mode = "wait"; wait = 1.4;
        navigator.vibrate?.([30, 40, 60]);
      } else {
        misses++;
        const doink = Math.abs(dx) < hw + 7;
        ball.stop = doink;
        GameKit.toast(stage, doink ? "Doink! Off the post" : dx < 0 ? "Wide left" : "Wide right");
        mode = "wait"; wait = 1.2;
      }
    }

    // ---------- drawing ----------
    function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
    const edgeL = (y) => lerp(100, -30, (y - FIELD_TOP) / (VH - FIELD_TOP));
    const edgeR = (y) => VW - edgeL(y);
    function drawField() {
      const g = ctx.createLinearGradient(0, FIELD_TOP, 0, VH);
      g.addColorStop(0, "#1f5e3a"); g.addColorStop(1, "#2f8a52");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(edgeL(FIELD_TOP), FIELD_TOP); ctx.lineTo(edgeR(FIELD_TOP), FIELD_TOP);
      ctx.lineTo(edgeR(VH), VH); ctx.lineTo(edgeL(VH), VH); ctx.closePath(); ctx.fill();
      // end zone
      ctx.fillStyle = "#b8202f";
      ctx.beginPath(); ctx.moveTo(edgeL(FIELD_TOP), FIELD_TOP); ctx.lineTo(edgeR(FIELD_TOP), FIELD_TOP);
      ctx.lineTo(edgeR(178), 178); ctx.lineTo(edgeL(178), 178); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.font = "700 13px system-ui, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("H O   H O   H O", CX, 164);
      // yard lines, closer together toward the far end
      ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 2;
      for (let i = 1; i <= 8; i++) {
        const y = 178 + (VH - 178) * (i / 8) ** 1.5;
        ctx.beginPath(); ctx.moveTo(edgeL(y), y); ctx.lineTo(edgeR(y), y); ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,255,255,.35)";
      for (const s of speckles) {
        const y = lerp(180, VH, s.v);
        circle(lerp(edgeL(y), edgeR(y), s.u), y, 1.4); ctx.fill();
      }
    }
    function drawPosts() {
      const cols = ["#e8344e", "#36c26a", "#3d8bf2", "#ffffff"];
      ctx.strokeStyle = "#f4c542"; ctx.lineCap = "round";
      ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(CX, FIELD_TOP + 4); ctx.lineTo(CX, BAR_Y); ctx.stroke();
      ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(CX - hw, BAR_Y); ctx.lineTo(CX + hw, BAR_Y); ctx.stroke();
      ctx.lineWidth = 4;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(CX + s * hw, BAR_Y); ctx.lineTo(CX + s * hw, POST_TOP); ctx.stroke(); }
      // string lights wrapped on the posts
      let i = 0;
      const bulb = (x, y) => { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(clock * 4 + i * 1.3); ctx.fillStyle = cols[i++ % 4]; circle(x, y, 2.4); ctx.fill(); };
      for (let x = CX - hw + 8; x < CX + hw - 4; x += 12) bulb(x, BAR_Y + 4);
      for (const s of [-1, 1]) for (let y = BAR_Y - 10; y > POST_TOP; y -= 12) bulb(CX + s * hw + s * 3, y);
      ctx.globalAlpha = 1;
      ctx.font = "20px serif"; ctx.fillText("🎀", CX, BAR_Y - 2);
    }
    function drawHud() {
      ctx.fillStyle = "rgba(0,0,0,.3)";
      ctx.beginPath(); ctx.roundRect?.(8, 8, 112, 30, 15); ctx.fill();
      ctx.beginPath(); ctx.roundRect?.(VW - 104, 8, 96, 30, 15); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "700 14px system-ui, sans-serif"; ctx.textBaseline = "middle";
      const arrow = wind < 0 ? "←" : "→";
      ctx.textAlign = "center";
      ctx.fillText(wind ? "💨 " + arrow + " " + Math.abs(wind) + " mph" : "💨 calm", 64, 23);
      ctx.fillText(YARDS[Math.min(made, GOAL - 1)] + " yards", VW - 56, 23);
    }
    function drawAim() {
      const dx = Math.sin(angle), dy = -Math.cos(angle);
      ctx.setLineDash([4, 8]); ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(CX, TEE_Y); ctx.lineTo(CX + RISE * Math.tan(angle), GOAL_Y); ctx.stroke();
      ctx.setLineDash([]);
      const L = 100, ex = CX + dx * L, ey = TEE_Y + dy * L;
      ctx.strokeStyle = "#f4c542"; ctx.lineWidth = 7; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(CX + dx * 26, TEE_Y + dy * 26); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = "#f4c542";
      ctx.beginPath();
      ctx.moveTo(ex + dx * 14, ey + dy * 14);
      ctx.lineTo(ex - dy * 10, ey + dx * 10);
      ctx.lineTo(ex + dy * 10, ey - dx * 10);
      ctx.closePath(); ctx.fill();
    }
    function drawBall() {
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.globalAlpha = 1; ctx.fillStyle = "#000"; // solid fill so emoji aren't drawn faded in some browsers
      if (!ball) {
        ctx.font = "34px serif"; ctx.fillText("🏈", CX, TEE_Y);
        return;
      }
      const p = ballPos(ball.u);
      if (ball.u < 1) {
        ctx.fillStyle = "rgba(0,0,0,.25)";
        ctx.beginPath(); ctx.ellipse(p.x, p.ground, p.size * 0.45, p.size * 0.15, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "#000";
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ball.spin);
      ctx.font = p.size + "px serif"; ctx.fillText("🏈", 0, 0);
      ctx.restore();
    }

    function tick(now) {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; clock += dt;
      const period = misses >= 3 ? 3.2 : 2.2;
      if (mode === "aim") { aimT += dt; angle = AMP * Math.sin((aimT * 2 * Math.PI) / period); }
      if (!(ball && ball.blocked)) bClock += dt; // the snowman that blocks a kick stays put to show it
      for (const b of blockers) b.x = CX + b.amp * Math.sin(bClock * b.sp + b.ph);
      if (ball && !ball.stop && ball.u < 1.25) {
        const before = ballPos(ball.u).ground;
        ball.u += dt / 1.3; ball.spin += dt * 9;
        const p = ballPos(ball.u);
        for (const b of blockers) {
          if (!ball.judged && before > b.y && p.ground <= b.y && Math.abs(p.x - b.x) < BLOCK_HALF + 6) {
            ball.judged = true; ball.stop = true; ball.blocked = true;
            misses++;
            GameKit.toast(stage, "Blocked! ⛄");
            navigator.vibrate?.(80);
            mode = "wait"; wait = 1.2;
          }
        }
        if (ball.u >= 1 && !ball.judged) judge();
      }
      if (mode === "wait") {
        wait -= dt;
        if (wait <= 0) {
          if (made >= GOAL) return finish();
          setup(ball && ball.judged && misses === 0); // new wind after a good kick; same kick after a miss
        }
      }
      for (const f of flakes) {
        f.x += (wind * 9 + Math.sin(clock + f.v) * 6) * dt; f.y += f.v * dt;
        if (f.y > VH) { f.y = -5; f.x = Math.random() * VW; }
        if (f.x < -10) f.x += VW + 20; else if (f.x > VW + 10) f.x -= VW + 20;
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
      drawField();
      drawPosts();
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const b of [...blockers].sort((a, c) => a.y - c.y)) { // farther snowmen first
        ctx.fillStyle = "rgba(0,0,0,.25)";
        ctx.beginPath(); ctx.ellipse(b.x, b.y, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#000"; ctx.font = "44px serif";
        ctx.fillText("⛄", b.x, b.y - 20);
      }
      ctx.font = "40px serif"; ctx.fillStyle = "#000";
      ctx.fillText("🦌", CX - 44, TEE_Y + 4);
      if (mode === "aim") drawAim();
      drawBall();
      ctx.fillStyle = "rgba(255,255,255,.85)";
      for (const f of flakes) { circle(f.x, f.y, f.s); ctx.fill(); }
      drawHud();
      if (mode === "aim") {
        const tip = kicks === 0 ? "👆 Tap to kick when the arrow points at the posts"
          : wind && made === 1 ? "The wind pushes the ball, so aim into it!"
          : made === 2 && misses < 2 ? "Kick when the snowman is out of the way!"
          : misses >= 3 ? "The arrow is slower now. You've got this!" : "";
        if (tip) {
          ctx.fillStyle = "rgba(255,255,255,.95)"; ctx.font = "600 15px system-ui, sans-serif"; ctx.textAlign = "center";
          ctx.fillText(tip, CX, 584, 340);
        }
      }
      requestAnimationFrame(tick);
    }
    function finish() {
      running = false;
      removeEventListener("resize", resize);
      setTimeout(done, 200);
    }

    setup(true);
    let last = performance.now();
    requestAnimationFrame((ts) => { last = ts; tick(ts); });
  },
};
