// Hero Parallax, after Aceternity UI's component: the stage's scroll progress runs from its top at the top of the
// window (0) to its bottom there (1). Rows 1 and 3 slide right, row 2 left, by up to 1000 px; in the first fifth the
// block tips up from 15° to flat, turns from 20° to straight, fades from 20 % to full and drops from −700 px to
// 500 px. Every value follows its target on a spring (stiffness 300, damping 30), as in the original.
(() => {
  const stage = document.querySelector("[data-parallax]");
  if (!stage || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const block = stage.querySelector(".parallax-rows");
  const rows = [...stage.querySelectorAll(".prow")];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const map = (p, [p0, p1], [v0, v1]) => v0 + (v1 - v0) * clamp((p - p0) / (p1 - p0), 0, 1);

  // A spring per value (mass 1): pulled to its target, damped, stepped in small slices for stability.
  const spring = (value) => ({ value, velocity: 0, target: value });
  const s = { x: spring(0), xr: spring(0), rx: spring(15), rz: spring(20), ty: spring(-700), op: spring(0.2) };
  const step = (sp, dt) => {
    const force = 300 * (sp.target - sp.value) - 30 * sp.velocity;
    sp.velocity += force * dt;
    sp.value += sp.velocity * dt;
  };

  // Narrow windows travel less, so the rows stay in view on a phone.
  let scale = 1;
  const targets = () => {
    const r = stage.getBoundingClientRect();
    const p = clamp(-r.top / r.height, 0, 1);
    s.x.target = map(p, [0, 1], [0, 1000]) * scale;
    s.xr.target = map(p, [0, 1], [0, -1000]) * scale;
    s.rx.target = map(p, [0, 0.2], [15, 0]);
    s.rz.target = map(p, [0, 0.2], [20, 0]);
    s.ty.target = map(p, [0, 0.2], [-700, 500]) * scale;
    s.op.target = map(p, [0, 0.2], [0.2, 1]);
  };
  // Transforms go straight onto the elements (no custom properties), so a frame touches no other style.
  const paint = () => {
    block.style.transform = `translateY(${s.ty.value.toFixed(1)}px) rotateX(${s.rx.value.toFixed(3)}deg) rotateZ(${s.rz.value.toFixed(3)}deg)`;
    block.style.opacity = clamp(s.op.value, 0, 1).toFixed(3);
    rows.forEach((row) => { row.style.transform = `translate3d(${(row.dataset.dir === "-1" ? s.xr : s.x).value.toFixed(1)}px, 0, 0)`; });
  };
  const settled = () => Object.values(s).every((sp) => Math.abs(sp.target - sp.value) < 0.01 && Math.abs(sp.velocity) < 0.01);

  let running = false, last = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 1 / 60);
    last = now;
    const slices = Math.ceil(dt / (1 / 240));
    for (let i = 0; i < slices; i++) for (const sp of Object.values(s)) step(sp, dt / slices);
    paint();
    if (settled()) { running = false; return; }
    requestAnimationFrame(frame);
  };
  const wake = () => {
    targets();
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  };
  // The stage keeps room below the rows for the distance they drop, and no more.
  const resize = () => { scale = clamp(innerWidth / 1280, 0.45, 1.2); stage.style.setProperty("--drop", `${Math.round(500 * scale)}px`); wake(); };

  // Start where the page opens, without springing in from the defaults.
  resize();
  for (const sp of Object.values(s)) sp.value = sp.target;
  paint();
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", resize);
})();

// The privacy sentence: the words fill in reading order as you scroll. The section is pinned and the fill runs while
// it holds; on a very short screen (no pin) it runs while the text crosses the middle of the screen. Each word takes its
// own share of the progress, so the fill moves smoothly through a word instead of switching it on.
(() => {
  const section = document.querySelector("[data-words]");
  if (!section || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const text = section.querySelector(".words-text");
  const words = [...section.querySelectorAll(".w")];
  // The lines' height, for the phone rhythm (style.css): it changes with the width, not with the browser's bars.
  new ResizeObserver(() => section.style.setProperty("--wt-h", `${Math.round(text.offsetHeight)}px`)).observe(text);
  // Pinned wherever the screen is tall enough for the three lines, phones included (style.css).
  const pinned = { get matches() { return innerHeight >= 480; } };
  const clamp = (v) => Math.min(1, Math.max(0, v));
  let queued = false, last = -1;
  const update = () => {
    queued = false;
    let p;
    if (pinned.matches) {
      // From the section's top at 35 % of the window to 85 % of the pinned stretch.
      const r = section.getBoundingClientRect();
      const start = innerHeight * 0.35, span = r.height - innerHeight + start;
      p = clamp((start - r.top) / (span * 0.85));
    } else {
      const r = text.getBoundingClientRect();
      p = clamp((innerHeight * 0.8 - r.top) / (innerHeight * 0.8 - innerHeight * 0.3 + r.height * 0.5));
    }
    if (Math.abs(p - last) < 0.001) return;
    last = p;
    const n = words.length;
    words.forEach((w, i) => w.style.setProperty("--lit", clamp(p * n - i).toFixed(3)));
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  update();
})();

// Funktionen, while the section holds: the screen comes in tilted and lies flat, and the open chapter's line fills
// with the scroll. The titles become buttons that scroll to their chapter. Progress is the same as the moment's:
// 0 at the section's top, 1 at its end.
(() => {
  const root = document.querySelector("#funktionen");
  if (!root) return;
  const steps = [...root.querySelectorAll(".mo-pc__step")];
  const frame = root.querySelector(".mo-pc__visuals");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const n = steps.length;
  const target = (i) => scrollY + root.getBoundingClientRect().top + (root.offsetHeight - innerHeight) * (i + 0.45) / n;

  steps.forEach((s, i) => {
    // The number is written out, since a hidden chapter (the phone shows only the open one) does not count.
    s.style.setProperty("--n", `"${String(i + 1).padStart(2, "0")}"`);
    s.style.setProperty("--i", String(i));   // the phone's card stack: each card sticks a little lower
    const h = s.querySelector("h3");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mo-jump";
    while (h.firstChild) b.append(h.firstChild);
    h.append(b);
    b.addEventListener("click", () => {
      if (!root.classList.contains("is-live")) { s.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" }); return; }
      scrollTo({ top: target(i), behavior: still ? "auto" : "smooth" });
    });
  });
  // Phone card stack: every card gets the height of the tallest, so a card always covers the one under it whole and
  // no earlier card shows below a shorter one.
  const cards = () => {
    steps.forEach((s) => { s.style.minHeight = ""; });
    if (root.classList.contains("is-live") || innerWidth >= 1024) return;
    const tallest = Math.max(...steps.map((s) => s.offsetHeight));
    steps.forEach((s) => { s.style.minHeight = `${tallest}px`; });
  };
  // Desktop stage: every open chapter gets the room of the longest text, so the list ends on the same line for every
  // chapter and the screen's bottom edge can sit on it (style.css).
  const room = () => {
    const texts = [...root.querySelectorAll(".mo-pc__p-in")];
    root.style.setProperty("--p-max", `${Math.max(0, ...texts.map((t) => t.scrollHeight))}px`);
    // The screen spans at most from the heading to the end of the list, and its bottom edge sits on that end.
    const col = root.querySelector(".mo-pc__text"), list = root.querySelector(".mo-pc__steps");
    if (!col || !list) return;
    const c = col.getBoundingClientRect(), l = list.getBoundingClientRect();
    root.style.setProperty("--list-h", `${Math.round(l.bottom - c.top)}px`);
    root.style.setProperty("--list-tail", `${Math.max(0, Math.round(c.bottom - l.bottom))}px`);
  };
  new MutationObserver(() => requestAnimationFrame(room)).observe(root, { attributes: true, attributeFilter: ["class"] });

  room();
  document.fonts?.ready.then(room);
  root.querySelectorAll("img").forEach((img) => img.complete || img.addEventListener("load", cards, { once: true }));
  // Safari on a phone reports a resize whenever its bars slide in or out while you scroll; only a new width changes the
  // cards and the stage, so only that measures again (measuring mid-scroll could nudge a stuck card).
  let width = innerWidth;
  addEventListener("resize", () => {
    if (innerWidth === width && !root.classList.contains("is-live")) return;
    width = innerWidth; cards(); room();
  });
  new MutationObserver(cards).observe(root, { attributes: true, attributeFilter: ["class"] });
  cards();
  document.fonts?.ready.then(cards);

  if (still) return;

  let queued = false, wasLive = false;
  const update = () => {
    queued = false;
    const live = root.classList.contains("is-live");
    if (!live) {
      if (wasLive) { frame.style.transform = ""; steps.forEach((s) => s.style.removeProperty("--fill")); }
      wasLive = false;
      return;
    }
    wasLive = true;
    const r = root.getBoundingClientRect(), vh = innerHeight;
    // Coming in: tilted back while the section rises into the window, flat once it holds.
    const t = ease(clamp(r.top / vh));
    const tilt = innerWidth < 1024 ? 0.5 : 1;
    frame.style.transform = t > 0.001
      ? `perspective(1800px) translate3d(0, ${(t * 90 * tilt).toFixed(1)}px, 0) rotateX(${(t * 10 * tilt).toFixed(2)}deg) rotateY(${(-t * 18 * tilt).toFixed(2)}deg)`
      : "";
    const p = clamp(-r.top / Math.max(1, r.height - vh));
    const k = Math.min(n - 1, Math.floor(p * n));
    const local = p >= 1 ? 1 : clamp(p * n - k);
    steps[k].style.setProperty("--fill", local.toFixed(3));
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  new MutationObserver(queue).observe(root, { attributes: true, attributeFilter: ["class"] });
  queue();
})();

// viebBook laden: while the section rises into the window its parts come in one after another, finished by the time
// the stage pins (a jump to #laden lands on everything in place). While it holds, the marquee eases slowly back.
(() => {
  const root = document.querySelector("[data-finale]");
  if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const parts = [...root.querySelectorAll("[data-rise]")];
  const marquee = root.querySelector(".marquee");
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  let queued = false;
  const update = () => {
    queued = false;
    const r = root.getBoundingClientRect(), vh = innerHeight;
    if (vh < 640) { parts.forEach((p) => p.style.removeProperty("--rise")); marquee.style.transform = ""; return; }
    // 0 when the section's top is at 85 % of the window, 1 when it reaches the top: the stage pins there.
    const enter = clamp((vh * 0.85 - r.top) / (vh * 0.85));
    parts.forEach((p, i) => {
      const start = i * 0.07, span = 0.45;
      p.style.setProperty("--rise", ease(clamp((enter - start) / span)).toFixed(3));
    });
    const hold = clamp(-r.top / Math.max(1, r.height - vh));
    marquee.style.transform = `scale(${(1.12 - 0.12 * ease(hold)).toFixed(4)})`;
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  update();
})();

// The marquee drifts only while it is on screen, and «Bewegung anhalten» stops it.
(() => {
  const finale = document.querySelector(".finale");
  const button = finale?.querySelector(".mq-pause");
  if (!finale || !button) return;
  let paused = false, visible = false;
  const apply = () => finale.classList.toggle("paused", paused || !visible);
  button.addEventListener("click", () => {
    paused = !paused;
    button.setAttribute("aria-pressed", String(paused));
    const label = paused ? "Bewegung fortsetzen" : "Bewegung anhalten";
    button.setAttribute("aria-label", label);
    button.title = label;
    apply();
  });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; apply(); }).observe(finale);
})();
