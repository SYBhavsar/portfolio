(() => {
  "use strict";

  const content = JSON.parse(document.getElementById("content").textContent);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (id) => document.getElementById(id);
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  /* ---------- the sound wave under the hero ---------- */
  const wave = $("wave");
  const bars = Array.from({ length: 90 }, () => wave.appendChild(make("i")));
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  const shape = (i) => Math.sin((i / bars.length) * Math.PI);
  const base = (i) => 0.06 + 0.2 * shape(i) * Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.19));
  const draw = (tick) => bars.forEach((bar, i) => {
    bar.style.transform = `scaleY(${base(i) + 0.07 * shape(i) * Math.sin(tick * 0.18 + i * 0.35)})`;
  });
  draw(0);

  if (!reduced) {
    let tick = 0;
    setInterval(() => {
      if (!document.hidden) draw(++tick);
    }, 110);
  }

  /* ---------- you are the bot ---------- */
  const { vad } = content;
  const { game } = vad;
  const choices = $("game-choices");
  const next = $("game-next");
  let moment = 0;
  let score = 0;
  const playButton = $("game-play");
  let playing = [];
  let timers = [];

  const hush = () => {
    timers.forEach(clearTimeout);
    playing.forEach((audio) => audio.pause());
    timers = [];
    playing = [];
  };

  const playSounds = (sounds) => {
    hush();
    sounds.forEach((sound) => {
      const audio = new Audio(`${content.assetBase}audio/${sound.file}`);
      playing.push(audio);
      const start = () => audio.play().catch(() => {});
      if (sound.at === 0) start();
      else timers.push(setTimeout(start, sound.at));
    });
  };
  playButton.addEventListener("click", () => playSounds(game.moments[moment].sounds));

  const fill = (step, bot, heard, ask) => {
    hush();
    playButton.hidden = step === "";
    $("game-step").textContent = step;
    $("game-bot").textContent = bot;
    $("game-heard").textContent = heard;
    $("game-ask").textContent = ask;
    $("game-note").textContent = "";
    choices.textContent = "";
    next.hidden = true;
  };

  const showMoment = () => {
    const item = game.moments[moment];
    fill(`Moment ${moment + 1} of ${game.moments.length}`, `${game.botLabel}: ${item.bot}`, item.heard, item.ask);
    item.choices.forEach((text, i) => {
      const button = choices.appendChild(make("button", "", text));
      button.type = "button";
      button.addEventListener("click", () => {
        const right = i === item.answer;
        score += right ? 1 : 0;
        if (i === item.stops) hush();
        if (item.after) playSounds(item.after);
        Array.from(choices.children).forEach((other) => { other.disabled = true; });
        button.classList.add("picked");
        $("game-note").textContent = `${right ? game.right : game.wrong} ${item.why}`;
        $("game-note").dataset.result = right ? "right" : "wrong";
        next.textContent = moment === game.moments.length - 1 ? game.finish : game.next;
        next.hidden = false;
        next.focus({ preventScroll: true }); // the clicked choice is now disabled
      });
    });
  };

  next.addEventListener("click", () => {
    if (moment === game.moments.length) {
      moment = 0;
      score = 0;
      showMoment();
      playButton.focus({ preventScroll: true });
      return;
    }
    moment += 1;
    if (moment < game.moments.length) {
      showMoment();
      playButton.focus({ preventScroll: true });
      return;
    }
    fill("", game.score.replace("{score}", score).replace("{total}", game.moments.length), game.outro, "");
    next.textContent = game.again;
    next.hidden = false;
    next.focus({ preventScroll: true });
  });

  $("game").hidden = false;
  showMoment();

  /* ---------- the system behind it ---------- */
  const layerItems = Array.from($("arch-layers").querySelectorAll(".lyr"));
  const archNote = $("arch-note");
  const archPlay = $("arch-play");
  const archLayers = content.work.arch.layers;
  let archRun = 0;

  const showLayers = (lit) => {
    layerItems.forEach((item, i) => item.classList.toggle("lit", lit.includes(i)));
    const last = lit[lit.length - 1];
    archNote.textContent = last === undefined ? content.work.arch.pick : archLayers[last].text;
  };

  archPlay.addEventListener("click", async () => {
    const mine = ++archRun;
    const down = layerItems.map((_, i) => i);
    const path = [...down, ...down.slice(0, -1).reverse()];
    const lit = [];
    for (const index of path) {
      lit.length = 0;
      lit.push(index);
      showLayers(lit);
      await wait(reduced ? 1500 : 900);
      if (mine !== archRun) return;
    }
    showLayers([]);
    archPlay.textContent = content.work.arch.replay;
  });

  layerItems.forEach((item, i) => {
    item.querySelector(".layer").addEventListener("click", () => {
      archRun += 1;
      showLayers([i]);
    });
  });
  archPlay.hidden = false;

  /* ---------- gentle motion ---------- */
  const revealSelector = [
    ".block > h2", ".block > .lead", ".project h3", ".project .summary", ".project h4",
    ".project .points li", ".panel", ".how > li", ".features li", ".shot", ".game", ".stages", ".log > li",
    ".skill-grid > li", ".demo", ".arch", ".about .points li", ".strip > *",
  ].join(",");
  const targets = Array.from(document.querySelectorAll(revealSelector));
  targets.forEach((node) => {
    node.classList.add("reveal");
    const siblings = Array.from(node.parentElement.children).filter((el) => el.matches(revealSelector));
    node.style.setProperty("--d", `${Math.min(siblings.indexOf(node), 6) * 90}ms`);
  });

  const seen = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("in");
      seen.unobserve(entry.target);
    });
  }, { threshold: 0.15 });
  targets.forEach((node) => seen.observe(node));

})();
