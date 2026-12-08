// Twinkle Tree: watch the lights blink, then tap them back in the same order.
// Mistakes just replay the same pattern, so nobody gets stuck.
(window.GAMES ||= {}).lights = {
  title: "Twinkle Tree",
  icon: "💡",
  howTo: "Watch the lights twinkle, then tap them in the same order. Get through 6 rounds!",
  start(container, done) {
    const ROUNDS = 6, START_LEN = 3;
    const { stage, progress } = GameKit.frame(container, "Round 1 / " + ROUNDS);
    const label = container.querySelector(".label");
    stage.style.display = "flex";
    stage.style.flexDirection = "column";
    stage.style.justifyContent = "center";
    stage.innerHTML = `<div class="status">Get ready…</div><div class="tree locked">${[0, 1, 2, 3].map((c) => `<button class="bulb" data-c="${c}" aria-label="light ${c + 1}"></button>`).join("")}</div>`;
    const status = stage.querySelector(".status");
    const tree = stage.querySelector(".tree");
    const bulbs = [...tree.children];

    let audio;
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch {}
    const NOTES = [523.25, 659.25, 783.99, 1046.5];
    function beep(c, ms) {
      if (!audio) return;
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = "triangle"; o.frequency.value = NOTES[c];
      g.gain.setValueAtTime(0.0001, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.25, audio.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + ms / 1000);
      o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + ms / 1000 + 0.05);
    }
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    async function flash(c, ms) { bulbs[c].classList.add("lit"); beep(c, ms); await wait(ms); bulbs[c].classList.remove("lit"); }

    const seq = [];
    let round = 0, pos = 0;
    while (seq.length < START_LEN) seq.push((Math.random() * 4) | 0);

    async function playRound() {
      tree.classList.add("locked");
      status.textContent = "Watch…";
      await wait(700);
      const speed = Math.max(300, 520 - round * 45);
      for (const c of seq) { await flash(c, speed); await wait(160); }
      status.textContent = "Your turn!";
      pos = 0;
      tree.classList.remove("locked");
    }

    tree.addEventListener("pointerdown", async (e) => {
      const b = e.target.closest(".bulb");
      if (!b || tree.classList.contains("locked")) return;
      const c = +b.dataset.c;
      flash(c, 220);
      if (c !== seq[pos]) {
        tree.classList.add("locked");
        navigator.vibrate?.(80);
        status.textContent = "Oops! Watch again 👀";
        await wait(900);
        return playRound();
      }
      pos++;
      if (pos < seq.length) return;
      round++;
      progress(round / ROUNDS);
      tree.classList.add("locked");
      if (round >= ROUNDS) {
        status.textContent = "The tree is glowing! ✨";
        for (let i = 0; i < 8; i++) { await flash(i % 4, 120); }
        bulbs.forEach((x) => x.classList.add("lit"));
        return setTimeout(done, 900);
      }
      status.textContent = ["Nice!", "Great job!", "Getting harder…", "You've got this!", "Last one!"][round - 1] || "Nice!";
      label.textContent = "Round " + (round + 1) + " / " + ROUNDS;
      seq.push((Math.random() * 4) | 0);
      await wait(700);
      playRound();
    });

    playRound();
  },
};
