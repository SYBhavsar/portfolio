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

  /* ---------- try it: talk over a voice bot ---------- */
  const tryIt = content.try;
  const wave = $("wave");
  const bars = Array.from({ length: 90 }, () => wave.appendChild(make("i")));
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  let run = 0;
  let speaking = false;

  const rest = () => bars.forEach((bar, i) => {
    const shape = Math.sin((i / bars.length) * Math.PI);
    bar.style.transform = `scaleY(${0.06 + 0.2 * shape * Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.19))})`;
  });

  const setSpeaking = (on) => {
    speaking = on;
    if (!on) rest();
  };
  rest();

  if (!reduced) {
    let tick = 0;
    setInterval(() => {
      if (document.hidden) return;
      tick += 1;
      bars.forEach((bar, i) => {
        const shape = Math.sin((i / bars.length) * Math.PI);
        if (speaking) {
          bar.style.transform = `scaleY(${0.1 + Math.random() * shape * 0.9})`;
        } else {
          const base = 0.06 + 0.2 * shape * Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.19));
          bar.style.transform = `scaleY(${base + 0.07 * shape * Math.sin(tick * 0.18 + i * 0.35)})`;
        }
      });
    }, 110);
  }

  const playScenario = async (id) => {
    const scenario = tryIt.scenarios.find((item) => item.id === id) ?? { event: "", stops: false, result: tryIt.idleResult };
    const mine = ++run;
    const words = tryIt.sentence.split(" ");
    const botLine = $("try-bot");
    const youLine = $("try-you");
    const result = $("try-result");
    const eventAt = 4;

    youLine.hidden = true;
    result.textContent = "";
    botLine.textContent = "";
    setSpeaking(true);

    for (let i = 0; i < words.length; i += 1) {
      if (i === eventAt && scenario.event) {
        youLine.textContent = `${tryIt.youLabel}: ${scenario.event}`;
        youLine.hidden = false;
        if (scenario.stops) {
          botLine.textContent += " —";
          break;
        }
      }
      botLine.textContent += `${i ? " " : ""}${words[i]}`;
      if (!reduced) await wait(170);
      if (mine !== run) return;
    }
    setSpeaking(false);
    result.textContent = scenario.result;
  };

  document.querySelectorAll("[data-try]").forEach((button) => {
    button.addEventListener("click", () => {
      playScenario(button.dataset.try);
    });
  });
  $("try-choices").hidden = false;
  playScenario(null);

  /* ---------- has the caller finished? ---------- */
  const { vad } = content;
  const total = vad.totalMs;
  const percent = (ms) => `${(ms / total) * 100}%`;
  const seconds = (ms) => (ms / 1000).toFixed(1);
  const spoken = (ms) => vad.words.find((word) => ms >= word.start && ms < word.end);

  for (let i = 0; i < 120; i += 1) {
    const ms = (i / 120) * total;
    const loud = spoken(ms) ? 25 + 70 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.37)) : 3;
    $("bars").appendChild(make("i")).style.height = `${loud}%`;
  }
  vad.words.forEach((word) => {
    const span = $("words").appendChild(make("span", "", word.text));
    span.style.left = percent(word.start);
    span.style.width = percent(word.end - word.start);
  });

  const guess = $("guess");
  const silence = $("silence");

  const moveGuess = () => {
    $("guess-pin").style.left = percent(Number(guess.value));
    guess.setAttribute("aria-valuetext", `${seconds(Number(guess.value))} seconds`);
  };

  /** When a fixed silence rule would declare the caller finished. */
  const ruleFiresAt = (needed) => {
    for (let i = 0; i < vad.words.length; i += 1) {
      const end = vad.words[i].end;
      const next = vad.words[i + 1]?.start ?? Infinity;
      if (next - end >= needed) return end + needed;
    }
    return total;
  };

  const applyRule = () => {
    const needed = Number(silence.value);
    const at = ruleFiresAt(needed);
    $("silence-out").textContent = `${needed} ms`;
    $("rule-pin").style.left = percent(at);
    $("rule-verdict").textContent = at < vad.endMs
      ? vad.cut.replace("{at}", seconds(at))
      : vad.waited.replace("{wait}", seconds(at - vad.endMs));
  };

  guess.addEventListener("input", moveGuess);
  silence.addEventListener("input", applyRule);
  $("check").addEventListener("click", () => {
    const off = Number(guess.value) - vad.endMs;
    $("verdict").textContent = Math.abs(off) <= 300 ? vad.right : off < 0 ? vad.early : vad.late;
    $("words").hidden = false;
    $("rule").hidden = false;
    $("rule-pin").hidden = false;
    applyRule();
  });

  $("clip").hidden = false;
  moveGuess();

  /* ---------- will it cope with a bad line? ---------- */
  const { sim } = content;
  const noise = (i) => {
    const x = Math.sin(i * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };
  const SLOTS = 100;
  const simBars = $("sim-bars");
  const otherBars = $("sim-other");
  const simSlots = Array.from({ length: SLOTS }, () => simBars.appendChild(make("i")));
  const otherSlots = Array.from({ length: SLOTS }, () => otherBars.appendChild(make("i")));

  const voiceAt = (ms) => sim.words.some((word) => ms >= word.start && ms < word.end);

  const drawLine = (id) => {
    simSlots.forEach((bar, i) => {
      const ms = (i / SLOTS) * sim.totalMs;
      let height = voiceAt(ms) ? 25 + 70 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.37)) : 3;
      if (id === "noise") height = Math.max(height, 10 + noise(i) * 22);
      if (id === "phone") height = voiceAt(ms) ? Math.min(Math.round(height / 12) * 12, 55) : 3;
      if (id === "choppy" && ((ms > 650 && ms < 900) || (ms > 1350 && ms < 1550))) height = 0;
      bar.style.height = `${height}%`;
    });
    otherSlots.forEach((bar, i) => {
      const ms = (i / SLOTS) * sim.totalMs;
      const there = id === "talker" && ms > 1100 && ms < 3300;
      bar.style.height = there ? `${18 + 40 * Math.abs(Math.sin(i * 0.9 + 2) * Math.cos(i * 0.23))}%` : "0%";
    });
    $("sim-text").textContent = sim.conditions.find((c) => c.id === id).text;
  };

  document.querySelectorAll('input[name="line"]').forEach((radio) => {
    radio.addEventListener("change", () => drawLine(radio.value));
  });
  drawLine("clean");
  $("sim-static").hidden = true;
  $("sim-live").hidden = false;

  /* ---------- the agent's path ---------- */
  const stages = $("stages");
  const lights = Array.from(stages.children);
  const play = $("play");
  const note = $("stage-note");
  let showing = 0;

  const select = (index) => {
    lights.forEach((item, i) => {
      item.classList.toggle("lit", i === index);
      item.classList.toggle("done", i < index);
    });
    note.textContent = index >= 0 ? content.agent.stages[index].text : content.agent.pick;
  };

  play.addEventListener("click", async () => {
    const mine = ++showing;
    for (let i = 0; i < lights.length; i += 1) {
      select(i);
      await wait(reduced ? 1500 : 1400);
      if (mine !== showing) return;
    }
    select(-1);
    play.textContent = content.agent.replay;
  });

  lights.forEach((item, i) => {
    item.querySelector(".node").addEventListener("click", () => {
      showing += 1;
      select(i);
    });
  });

  play.textContent = content.agent.play;
  play.hidden = false;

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
  document.querySelectorAll(".compare .dots").forEach((row) => {
    row.querySelectorAll("i").forEach((dot, n) => dot.style.setProperty("--n", n));
  });

  const revealSelector = [
    ".block > h2", ".block > .lead", ".project h3", ".project .summary", ".project h4",
    ".project .points li", ".compare", ".shot", ".clip", ".sim-live", ".stages", ".log > li",
    ".route > div", ".years li", ".demo", ".arch", ".about .points li", ".strip > *",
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

  if (!reduced) {
    const autoplay = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      autoplay.disconnect();
      play.click();
    }, { threshold: 0.5 });
    autoplay.observe(stages);
  }
})();
