// Main flow: read the link's token -> find & unlock the gift -> intro -> game -> reveal.
(() => {
  const app = document.getElementById("app");
  let ALL = Object.assign({}, window.DEMO_GIFTS || {}, window.GIFTS || {});

  // Browsers may keep an old gifts.js/demos.js for a few minutes after an update. If a link
  // doesn't match, fetch fresh copies (bypassing the cache) and look again before giving up.
  function loadFresh(src) {
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = src + "?fresh=" + Date.now();
      s.onload = s.onerror = resolve;
      document.head.appendChild(s);
    });
  }
  async function refreshGifts() {
    await Promise.all([loadFresh("gifts.js"), loadFresh("demos.js")]);
    ALL = Object.assign({}, window.DEMO_GIFTS || {}, window.GIFTS || {});
  }
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function show(html) {
    app.innerHTML = `<section class="screen">${html}</section>`;
    return app.firstElementChild;
  }

  // Gentle background snow
  (function snow() {
    const box = document.getElementById("snow");
    for (let i = 0; i < 26; i++) {
      const f = document.createElement("span");
      f.className = "flake";
      f.textContent = "❄";
      f.style.left = Math.random() * 100 + "vw";
      f.style.fontSize = 8 + Math.random() * 14 + "px";
      f.style.animationDuration = 7 + Math.random() * 10 + "s";
      f.style.animationDelay = -Math.random() * 15 + "s";
      f.style.setProperty("--drift", (Math.random() * 60 - 30) + "px");
      box.appendChild(f);
    }
  })();

  async function main() {
    const token = decodeURIComponent(location.hash.slice(1)).trim();
    if (!token) {
      show(`<p class="big">🎁</p><h1>Happy Holidays!</h1><p>Scan the QR code on your card to open your surprise.</p>`);
      return;
    }
    if (!window.crypto?.subtle) {
      show(`<p class="big">🔒</p><h1>Almost!</h1><p>This page needs a secure (https) link to unlock your gift. Try opening it in Safari or Chrome.</p>`);
      return;
    }
    const id = await GiftCrypto.idFor(token);
    if (!ALL[id]) await refreshGifts();
    const box = ALL[id];
    let gift;
    try { gift = box && (await GiftCrypto.open(token, box)); } catch { gift = null; }
    if (!gift) {
      show(`<p class="big">🤔</p><h1>Hmm…</h1><p>This link doesn't match a gift. Try scanning the QR code on your card again.</p>`);
      return;
    }
    const gameKey = window.GAMES[box.game] ? box.game : Object.keys(window.GAMES)[0];
    const doneKey = "won:" + id;
    if (localStorage.getItem(doneKey)) {
      const s = show(`<p class="big">⭐</p><h1>Welcome back, ${esc(gift.name)}!</h1><p>You already won this one.</p>
        <div class="row"><button class="btn gold" data-a="code">Show my gift</button><button class="btn ghost" data-a="play">Play again</button></div>`);
      s.querySelector('[data-a="code"]').onclick = () => reveal(gift, false);
      s.querySelector('[data-a="play"]').onclick = () => intro(gift, gameKey, doneKey);
      return;
    }
    intro(gift, gameKey, doneKey);
  }

  function intro(gift, gameKey, doneKey) {
    const game = window.GAMES[gameKey];
    const s = show(`<p class="big">${game.icon}</p><h1>Hi ${esc(gift.name)}!</h1>
      <p>Your gift is hidden inside a little game.</p>
      <p><b>${esc(game.title)}</b><br>${esc(game.howTo)}</p>
      <button class="btn">Let's play!</button>`);
    s.querySelector("button").onclick = () => {
      app.innerHTML = "";
      game.start(app, () => {
        try { localStorage.setItem(doneKey, "1"); } catch {}
        reveal(gift, true);
      });
    };
  }

  function reveal(gift, celebrate) {
    const s = show(`<p class="big">🎉</p><h1>You did it, ${esc(gift.name)}!</h1>
      ${gift.message ? `<p class="note">${esc(gift.message)}</p>` : ""}
      <p>Here's your Amazon gift card code:</p>
      <div class="code" id="code">${esc(gift.code)}</div>
      <div class="row">
        <button class="btn gold" data-a="copy">Copy code</button>
        <a class="btn" href="https://www.amazon.com/gc/redeem" target="_blank" rel="noopener noreferrer">Redeem on Amazon</a>
      </div>
      <p class="muted">Tip: tap "Redeem on Amazon", sign in, then paste the code.</p>`);
    s.querySelector('[data-a="copy"]').onclick = async (e) => {
      try { await navigator.clipboard.writeText(gift.code); e.target.textContent = "Copied! ✓"; }
      catch { e.target.textContent = "Press & hold the code to copy"; }
    };
    if (celebrate) confetti();
  }

  function confetti() {
    const c = document.createElement("canvas");
    c.id = "confetti";
    document.body.appendChild(c);
    const dpr = devicePixelRatio || 1;
    c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    c.style.width = "100%"; c.style.height = "100%";
    const ctx = c.getContext("2d");
    ctx.scale(dpr, dpr);
    const colors = ["#e8344e", "#36c26a", "#f4c542", "#3d8bf2", "#ffffff"];
    const bits = Array.from({ length: 140 }, () => ({
      x: innerWidth / 2, y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4,
      r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      w: 6 + Math.random() * 6, h: 4 + Math.random() * 4, c: colors[(Math.random() * colors.length) | 0],
    }));
    const t0 = performance.now();
    (function tick(t) {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const b of bits) {
        b.vy += 0.35; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.r += b.vr;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.c; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore();
      }
      if (t - t0 < 4000) requestAnimationFrame(tick); else c.remove();
    })(t0);
  }

  // Shared helpers for the games
  window.GameKit = {
    frame(container, label) {
      container.innerHTML = `<div class="game"><div class="hud"><span class="label">${label}</span><div class="bar"><i></i></div></div><div class="stage"></div></div>`;
      const fill = container.querySelector(".bar > i");
      return {
        stage: container.querySelector(".stage"),
        hud: container.querySelector(".hud"),
        progress: (p) => (fill.style.width = Math.max(0, Math.min(1, p)) * 100 + "%"),
      };
    },
    toast(stage, text) {
      const t = document.createElement("div");
      t.className = "toast"; t.textContent = text;
      stage.appendChild(t);
      setTimeout(() => t.remove(), 950);
    },
  };

  window.addEventListener("hashchange", () => location.reload());
  main().catch((e) => { console.error(e); show(`<p class="big">⛄</p><h1>Oops</h1><p>Something went wrong. Try reloading the page.</p>`); });
})();
