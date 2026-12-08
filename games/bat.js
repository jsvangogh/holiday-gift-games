// Snowball Slugger: a snowman pitches snowballs; tap to swing your candy cane bat as the ball reaches the plate.
// Pitches: fastballs, changeups (same windup, much slower), curveballs, and screwballs that break late,
// sometimes right out of the strike zone (don't swing at those). Timing decides the result: right on time
// is a home run. Can't be lost: misses just bring the next pitch, and after 3 misses in a row the
// snowman throws an easy one.
(window.GAMES ||= {}).bat = {
  title: "Snowball Slugger",
  icon: "⚾",
  howTo: "The snowman pitches fastballs, changeups, curves and tricky screwballs. Tap to swing your candy cane bat just as the ball reaches the gold ring, but let the wild ones go by. Hit 5 home runs!",
  start(container, done) {
    const GOAL = 5;
    const { stage, progress } = GameKit.frame(container, "⚾ 0 / " + GOAL + " homers");
    const label = container.querySelector(".label");
    const canvas = document.createElement("canvas");
    stage.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    const VW = 360, VH = 600;
    const START = { x: 180, y: 195 }, PLATE = { x: 180, y: 520 };
    const PIVOT = { x: 216, y: 498 }, BAT_LEN = 76;
    const PERFECT = 0.07, GOOD = 0.15; // timing windows in seconds, the same for every pitch speed
    const ZONE = 30;                   // how far off-center a pitch can cross the plate and still be hittable
    const lerp = (a, b, k) => a + (b - a) * k;
    const rand = (a, b) => a + Math.random() * (b - a);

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

    let homers = 0, misses = 0, pitches = 0, mode = "windup", t = 0, clock = 0, running = true;
    let pitch = null, swingT = -1, flight = null;

    function pickType() {
      if (pitches === 0) return "first";
      if (misses >= 3) return "easy";
      const r = Math.random();
      const screwChance = 0.15 + homers * 0.05; // more screwballs as you get better
      if (r < screwChance) return "screw";
      if (r < screwChance + 0.3) return "fast";
      if (r < screwChance + 0.55) return "change";
      return "curve";
    }
    function newPitch() {
      const type = pickType();
      const speedUp = 1 - homers * 0.05;
      const p = { type, u: 0, curve: 0, brk: 0, swung: false };
      if (type === "first") p.T = 1.25;
      else if (type === "easy") { p.T = 1.6; GameKit.toast(stage, "Here comes an easy one!"); }
      else if (type === "fast") { p.T = rand(0.62, 0.82) * speedUp; p.curve = rand(-8, 8); }
      else if (type === "change") p.T = rand(1.35, 1.75) * speedUp;
      else if (type === "curve") { p.T = rand(0.95, 1.2) * speedUp; p.curve = (Math.random() < 0.5 ? -1 : 1) * rand(30, 55); }
      else { // screwball: straight, then a late hard break; about 40% break clean out of the zone
        p.T = rand(0.85, 1.1) * speedUp;
        p.brk = (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.4 ? rand(48, 75) : rand(12, 26));
      }
      p.outside = Math.abs(p.brk) > ZONE;
      pitch = p;
      mode = "windup"; t = 0; swingT = -1; flight = null;
    }
    function ballAt(u) {
      const late = Math.max(0, (u - 0.6) / 0.4);
      return {
        x: START.x + pitch.curve * Math.sin(Math.PI * Math.min(u, 1)) + pitch.brk * late * late,
        y: lerp(START.y, PLATE.y, u),
        r: 4 + 9 * Math.min(u, 1.2),
      };
    }

    function swing() {
      if (mode !== "pitch" || pitch.swung) return;
      pitch.swung = true; swingT = 0; pitches++;
      const diff = (pitch.u - 1) * pitch.T; // seconds: < 0 early, > 0 late
      const b = ballAt(pitch.u);
      if (pitch.outside && Math.abs(diff) <= GOOD) {
        misses++;
        GameKit.toast(stage, "Swing and a miss! Let the wild ones go");
      } else if (Math.abs(diff) <= PERFECT) {
        homers++; misses = 0;
        label.textContent = "⚾ " + homers + " / " + GOAL + " homers";
        progress(homers / GOAL);
        flight = { kind: "hr", t: 0, x0: b.x, y0: b.y, r0: b.r, x1: 180 + rand(-85, 85), y1: -40 };
        mode = "flight"; t = 0;
        GameKit.toast(stage, homers >= GOAL ? "🎉 5 home runs!" : "HOME RUN! 🎉");
        navigator.vibrate?.([30, 40, 60]);
      } else if (Math.abs(diff) <= GOOD) {
        misses = 0;
        flight = { kind: "hit", t: 0, x0: b.x, y0: b.y, r0: b.r, x1: diff < 0 ? 30 : 330, y1: 330 };
        mode = "flight"; t = 0;
        GameKit.toast(stage, diff < 0 ? "Base hit! Swing a tiny bit later" : "Base hit! Swing a tiny bit sooner");
        navigator.vibrate?.(30);
      } else {
        misses++;
        GameKit.toast(stage, diff < 0 ? "Too early!" : "Too late!");
      }
    }
    canvas.addEventListener("pointerdown", swing);

    // ---------- drawing ----------
    function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
    // Color emoji pick up the current fill style in some browsers, so always draw them with a plain, solid one.
    function emoji(e, x, y, size) {
      ctx.globalAlpha = 1; ctx.fillStyle = "#000";
      ctx.font = size + "px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(e, x, y);
    }
    function drawField() {
      ctx.fillStyle = "rgba(255,255,255,.10)";
      ctx.beginPath(); ctx.ellipse(180, 300, 250, 230, 0, Math.PI, 0); ctx.lineTo(430, 600); ctx.lineTo(-70, 600); ctx.closePath(); ctx.fill();
      // outfield fence with twinkling lights
      const cols = ["#e8344e", "#36c26a", "#f4c542", "#3d8bf2"];
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= 360; x += 6) { const y = 74 + ((x - 180) / 180) ** 2 * 46; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
      for (let i = 0, x = 6; x < 360; x += 18, i++) {
        const y = 74 + ((x - 180) / 180) ** 2 * 46;
        ctx.globalAlpha = 0.55 + 0.45 * Math.sin(clock * 3 + i * 1.7);
        ctx.fillStyle = cols[i % 4]; circle(x, y + 3, 3.2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // infield diamond and bases
      const home = [180, 524], first = [292, 398], second = [180, 292], third = [68, 398];
      ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(...home); ctx.lineTo(...first); ctx.lineTo(...second); ctx.lineTo(...third); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = "#fff";
      for (const [x, y] of [first, second, third]) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillRect(-6, -6, 12, 12); ctx.restore(); }
      ctx.fillStyle = "rgba(255,255,255,.3)";
      ctx.beginPath(); ctx.ellipse(180, 212, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
      // home plate and the gold timing ring
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.moveTo(167, 520); ctx.lineTo(193, 520); ctx.lineTo(193, 528); ctx.lineTo(180, 536); ctx.lineTo(167, 528); ctx.closePath(); ctx.fill();
      const near = mode === "pitch" && pitch.u > 0.7 && pitch.u < 1.1;
      ctx.strokeStyle = near ? "#ffd75e" : "rgba(244,197,66,.6)"; ctx.lineWidth = near ? 4 : 3;
      circle(PLATE.x, PLATE.y, 17); ctx.stroke();
    }
    function drawSnowball(x, y, r) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(0,0,0,.18)"; circle(x + r * 0.25, y + r * 0.35, r); ctx.fill();
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#bcdcf0");
      ctx.fillStyle = g; circle(x, y, r); ctx.fill();
    }
    // The bat rests 45° below flat, pointing back away from the plate, sweeps across the plate (pointing
    // left at contact) and follows through up toward the pitcher. Angles are canvas radians:
    // 0 = right, increasing = clockwise.
    const REST = Math.PI / 4, FOLLOW = 4.45;
    function batAngle() {
      if (swingT < 0) return REST;
      if (swingT < 0.16) { const k = swingT / 0.16; return lerp(REST, FOLLOW, 1 - (1 - k) ** 2); }
      if (swingT < 0.55) return FOLLOW;
      return lerp(FOLLOW, REST + Math.PI * 2, Math.min(1, (swingT - 0.55) / 0.35));
    }
    function drawBatter() {
      emoji("🧝", 244, 506, 56);
      const a = batAngle();
      const tx = PIVOT.x + Math.cos(a) * BAT_LEN, ty = PIVOT.y + Math.sin(a) * BAT_LEN;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(PIVOT.x, PIVOT.y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.strokeStyle = "#d8203a"; ctx.setLineDash([7, 7]); ctx.lineCap = "butt";
      ctx.beginPath(); ctx.moveTo(PIVOT.x, PIVOT.y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.setLineDash([]);
      // candy cane hook at the far end of the bat
      const nx = -Math.sin(a), ny = Math.cos(a);
      ctx.strokeStyle = "#d8203a"; ctx.lineWidth = 6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(tx + nx * 7, ty + ny * 7, 7, a + Math.PI * 1.5, a + Math.PI * 0.5, true); ctx.stroke();
    }

    function tick(now) {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; clock += dt; t += dt;
      if (swingT >= 0) swingT += dt;

      if (mode === "windup" && t > 0.7) { mode = "pitch"; t = 0; }
      if (mode === "pitch") {
        pitch.u += dt / pitch.T;
        if (pitch.u > 1.3) {
          if (!pitch.swung) {
            pitches++;
            if (pitch.outside) GameKit.toast(stage, "Ball! Good eye 👀");
            else { misses++; GameKit.toast(stage, "Strike! Tap when it hits the ring"); }
          }
          mode = "pause"; t = 0;
        }
      }
      if (mode === "pause" && t > 0.7) newPitch();
      if (mode === "flight" && t > 1.3) {
        if (homers >= GOAL) return finish();
        newPitch();
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
      drawField();
      const hop = mode === "windup" ? Math.sin((t / 0.7) * Math.PI) * 12 : 0;
      emoji("⛄", 180, 180 - hop, 60);

      if (mode === "pitch" || (mode === "pause" && t < 0.3)) {
        const b = ballAt(Math.min(pitch.u, 1.3));
        drawSnowball(b.x, b.y, b.r);
      }
      if (mode === "flight") {
        const k = Math.min(1, t / 1.15), f = flight;
        const x = lerp(f.x0, f.x1, k);
        if (f.kind === "hr") {
          const y = lerp(f.y0, f.y1, 1 - (1 - k) ** 2), r = lerp(f.r0, 2.5, k);
          for (let i = 1; i <= 4; i++) {
            const kk = Math.max(0, k - i * 0.05);
            emoji("✨", lerp(f.x0, f.x1, kk), lerp(f.y0, f.y1, 1 - (1 - kk) ** 2), 14);
          }
          drawSnowball(x, y, r);
        } else {
          drawSnowball(x, lerp(f.y0, f.y1, k) - Math.sin(k * Math.PI) * 40, lerp(f.r0, 7, k));
        }
      }
      drawBatter();
      if (pitches < 2 && mode !== "flight") {
        ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.font = "600 15px system-ui, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("👆 Tap when the snowball hits the gold ring", 180, 582, 340);
      }
      requestAnimationFrame(tick);
    }
    function finish() {
      running = false;
      removeEventListener("resize", resize);
      setTimeout(done, 300);
    }

    newPitch();
    let last = performance.now();
    requestAnimationFrame((ts) => { last = ts; tick(ts); });
  },
};
