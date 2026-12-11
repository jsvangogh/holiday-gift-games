// Sleigh Catch: slide the sleigh to catch falling presents. Lumps of coal knock one present off.
// Presents and coal drop on separate timers; coal comes faster as your score climbs, so the sky gets
// busier near the end.
(window.GAMES ||= {}).catch = {
  title: "Sleigh Catch",
  icon: "🛷",
  howTo: "Slide your finger to steer the sleigh. Catch 30 presents, and dodge the coal!",
  start(container, done) {
    const GOAL = 30;
    const { stage, progress } = GameKit.frame(container, "🎁 0 / " + GOAL);
    const label = container.querySelector(".label");
    const canvas = document.createElement("canvas");
    stage.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, dpr = 1;
    function resize() {
      dpr = devicePixelRatio || 1;
      W = stage.clientWidth; H = stage.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    addEventListener("resize", resize);

    const sled = { x: W / 2, target: W / 2, size: 64 };
    const items = [];
    let caught = 0, giftIn = 0.3, coalIn = 1, elapsed = 0, last = performance.now(), running = true;

    const move = (e) => { const r = canvas.getBoundingClientRect(); sled.target = e.clientX - r.left; };
    canvas.addEventListener("pointerdown", move);
    canvas.addEventListener("pointermove", move);

    const giftEvery = () => Math.max(0.45, 1.0 - caught * 0.03) * (0.7 + Math.random() * 0.6);
    const coalEvery = () => (2.6 / (1 + caught / 4)) * (0.7 + Math.random() * 0.6); // ~1.7s at 2 caught, ~0.3s near 30

    function spawn(coal) {
      // keep coal from landing right on top of a present that just appeared, so every present stays catchable
      let x = 30 + Math.random() * (W - 60);
      for (let t = 0; coal && t < 6 && items.some((o) => !o.coal && o.y < 60 && Math.abs(o.x - x) < 55); t++)
        x = 30 + Math.random() * (W - 60);
      items.push({
        x, y: -30,
        vy: 1.5 * (170 + Math.min(caught, 20) * 12 + Math.random() * 50), // 50% faster than the original; stops speeding up after 20 catches
        coal, emoji: coal ? "🪨" : ["🎁", "🎁", "🎁", "🍬", "⭐"][(Math.random() * 5) | 0],
        spin: Math.random() * 6, size: 40,
      });
    }

    function tick(now) {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; elapsed += dt;
      giftIn -= dt;
      if (giftIn <= 0) { spawn(false); giftIn = giftEvery(); }
      if (caught >= 2) {
        coalIn -= dt;
        if (coalIn <= 0) { spawn(true); coalIn = coalEvery(); }
      }

      sled.x += (sled.target - sled.x) * Math.min(1, dt * 14);
      sled.x = Math.max(sled.size / 2, Math.min(W - sled.size / 2, sled.x));
      const sledY = H - sled.size * 0.9;

      ctx.clearRect(0, 0, W, H);
      // ground
      ctx.fillStyle = "rgba(255,255,255,.9)";
      ctx.beginPath(); ctx.ellipse(W / 2, H + 30, W * 0.8, 60, 0, 0, Math.PI * 2); ctx.fill();

      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.y += it.vy * dt;
        it.spin += dt;
        const hit = Math.abs(it.x - sled.x) < sled.size * 0.62 && Math.abs(it.y - sledY) < sled.size * 0.45;
        if (hit) {
          items.splice(i, 1);
          if (it.coal) { caught = Math.max(0, caught - 1); GameKit.toast(stage, "Oops, coal! −1"); navigator.vibrate?.(80); }
          else { caught++; if (caught === 7 || caught === 14) GameKit.toast(stage, caught === 7 ? "Nice catching!" : "Almost there!"); }
          label.textContent = "🎁 " + caught + " / " + GOAL;
          progress(caught / GOAL);
          if (caught >= GOAL) return finish();
          continue;
        }
        if (it.y > H + 40) { items.splice(i, 1); continue; }
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(Math.sin(it.spin * 2) * 0.25);
        ctx.fillStyle = "#000"; // solid fill so the emoji isn't drawn faded in some browsers
        ctx.font = it.size + "px serif"; ctx.fillText(it.emoji, 0, 0); ctx.restore();
      }
      ctx.save(); ctx.translate(sled.x, sledY); ctx.scale(-1, 1); ctx.fillStyle = "#000";
      ctx.font = sled.size + "px serif"; ctx.fillText("🛷", 0, 0); ctx.restore();
      if (elapsed < 3.5) {
        ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.font = "600 18px system-ui";
        ctx.fillText("👆 Slide to steer", W / 2, H * 0.45);
      }
      requestAnimationFrame(tick);
    }
    function finish() {
      running = false;
      removeEventListener("resize", resize);
      GameKit.toast(stage, "🎉 " + GOAL + " presents!");
      setTimeout(done, 900);
    }
    requestAnimationFrame((t) => { last = t; tick(t); });
  },
};
