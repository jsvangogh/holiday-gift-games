// Frosty Pairs: flip cards to find matching holiday pairs.
(window.GAMES ||= {}).pairs = {
  title: "Frosty Pairs",
  icon: "🧦",
  howTo: "Tap two cards to flip them. Find all 10 matching pairs!",
  start(container, done) {
    const SYMBOLS = ["🎄", "⛄", "🎁", "🔔", "❄️", "🧦", "🍪", "⭐", "🦌", "🕯️"];
    const N = SYMBOLS.length;
    const { stage, progress } = GameKit.frame(container, "Pairs 0 / " + SYMBOLS.length);
    const label = container.querySelector(".label");
    const deck = [...SYMBOLS, ...SYMBOLS]
      .map((s) => ({ s, r: Math.random() }))
      .sort((a, b) => a.r - b.r)
      .map((x) => x.s);

    const grid = document.createElement("div");
    grid.className = "grid";
    grid.innerHTML = deck.map((s, i) =>
      `<div class="card" data-i="${i}"><button aria-label="card"><span class="face back"></span><span class="face front">${s}</span></button></div>`
    ).join("");
    stage.style.display = "flex";
    stage.appendChild(grid);

    let open = [], matched = 0, busy = false;
    grid.addEventListener("click", (e) => {
      const card = e.target.closest(".card");
      if (!card || busy || card.classList.contains("up") || card.classList.contains("done")) return;
      card.classList.add("up");
      open.push(card);
      if (open.length < 2) return;
      const [a, b] = open;
      open = [];
      if (deck[a.dataset.i] === deck[b.dataset.i]) {
        setTimeout(() => {
          a.classList.add("done"); b.classList.add("done");
          matched++;
          label.textContent = "Pairs " + matched + " / " + N;
          progress(matched / N);
          if (matched === N) { GameKit.toast(stage, "🎉 All matched!"); setTimeout(done, 1100); }
        }, 250);
      } else {
        busy = true;
        setTimeout(() => { a.classList.remove("up"); b.classList.remove("up"); busy = false; }, 650);
      }
    });
  },
};
