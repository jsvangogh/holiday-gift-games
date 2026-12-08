// Snowball Slugger: a snowman pitches snowballs; tap to swing your candy cane bat as the ball reaches the plate.
// Timing decides the result: right on time is a home run. Can't be lost: misses just bring the next pitch,
// and after a couple of misses in a row the snowman throws an easy one.
(window.GAMES ||= {}).bat = {
  title: "Snowball Slugger",
  icon: "⚾",
  howTo: "The snowman pitches snowballs. Tap anywhere to swing your candy cane bat just as the ball reaches the gold ring at home plate. Hit 5 home runs!",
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
    const PERFECT = 0.08, GOOD = 0.18; // timing windows, as a fraction of the pitch's travel time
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

    let homers = 0, misses = 0, pitches = 0, mode = "windup", t = 0, clock = 0, running = true;
    let pitch = null, swingT = -1, flight = null;

    function newPitch() {
      const easy = misses >= 2;
      const T = easy ? 1.7 : Math.max(0.85, 1.3 - homers * 0.08) * (0.9 + Math.random() * 0.2);
      pitch = { T, u: 0, curve: easy ? 0 : (Math.random() - 0.5) * 50, swung: false };
      if (easy) GameKit.toast(stage, "Here comes an easy one!");
      mode = "windup"; t = 0; swingT = -1; flight = null;
    }
    function ballAt(u) {
      return {
        x: START.x + pitch.curve * Math.sin(Math.PI * Math.min(u, 1)),
        y: lerp(START.y, PLATE.y, u),
        r: 4 + 9 * Math.min(u, 1.2),
      };
    }

    function swing() {
      if (mode !== "pitch" || pitch.swung) return;
      pitch.swung = true; swingT = 0; pitches++;
      const diff = pitch.u - 1; // < 0 means early, > 0 late
      const b = ballAt(pitch.u);
      if (Math.abs(diff) <= PERFECT) {
        homers++; misses = 0;
        label.textContent = "⚾ " + homers + " / " + GOAL + " homers";
        progress(homers / GOAL);
        flight = { kind: "hr", t: 0, x0: b.x, y0: b.y, r0: b.r, x1: 180 + (Math.random() - 0.5) * 170, y1: -40 };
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
      ctx.fillStyle = "rgba(0,0,0,.18)"; circle(x + r * 0.25, y + r * 0.35, r); ctx.fill();
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#bcdcf0");
      ctx.fillStyle = g; circle(x, y, r); ctx.fill();
    }
    function batAngle() {
      // rests pointing up behind the batter, sweeps across the plate in ~0.2s, then eases back
      if (swingT < 0) return -1.75;
      if (swingT < 0.2) { const k = swingT / 0.2; return -1.75 - (1 - (1 - k) ** 2) * 2.6; }
      if (swingT < 0.6) return -4.35;
      return lerp(-4.35, -1.75, Math.min(1, (swingT - 0.6) / 0.35));
    }
    function drawBatter() {
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = "56px serif"; ctx.fillText("🧝", 244, 506);
      const a = batAngle();
      const tx = PIVOT.x + Math.cos(a) * BAT_LEN, ty = PIVOT.y + Math.sin(a) * BAT_LEN;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(PIVOT.x, PIVOT.y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.strokeStyle = "#d8203a"; ctx.setLineDash([7, 7]); ctx.lineCap = "butt";
      ctx.beginPath(); ctx.moveTo(PIVOT.x, PIVOT.y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.setLineDash([]);
      // candy cane hook on the handle
      ctx.strokeStyle = "#d8203a"; ctx.lineWidth = 6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(PIVOT.x - Math.cos(a) * 6 + 6, PIVOT.y - Math.sin(a) * 6, 6, Math.PI, 0); ctx.stroke();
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
          if (!pitch.swung) { misses++; pitches++; GameKit.toast(stage, "Strike! Tap when it hits the ring"); }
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
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const hop = mode === "windup" ? Math.sin((t / 0.7) * Math.PI) * 12 : 0;
      ctx.font = "60px serif"; ctx.fillText("⛄", 180, 180 - hop);

      if (mode === "pitch" || mode === "pause") {
        if (!(mode === "pause" && pitch.u > 1.3 && t > 0.3)) {
          const b = ballAt(Math.min(pitch.u, 1.3));
          drawSnowball(b.x, b.y, b.r);
        }
      }
      if (mode === "flight") {
        const k = Math.min(1, t / 1.15), f = flight;
        const x = lerp(f.x0, f.x1, k);
        if (f.kind === "hr") {
          const y = lerp(f.y0, f.y1, 1 - (1 - k) ** 2), r = lerp(f.r0, 2.5, k);
          ctx.font = "14px serif";
          for (let i = 1; i <= 4; i++) {
            const kk = Math.max(0, k - i * 0.05);
            ctx.globalAlpha = 0.8 - i * 0.18;
            ctx.fillText("✨", lerp(f.x0, f.x1, kk), lerp(f.y0, f.y1, 1 - (1 - kk) ** 2));
          }
          ctx.globalAlpha = 1;
          drawSnowball(x, y, r);
        } else {
          drawSnowball(x, lerp(f.y0, f.y1, k) - Math.sin(k * Math.PI) * 40, lerp(f.r0, 7, k));
        }
      }
      drawBatter();
      if (pitches < 2 && mode !== "flight") {
        ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.font = "600 15px system-ui, sans-serif";
        ctx.fillText("👆 Tap to swing when the snowball hits the gold ring", 180, 582);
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
