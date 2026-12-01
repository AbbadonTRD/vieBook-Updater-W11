// The light and dark switch in the bar. The page follows the system until someone switches; a choice that matches
// the system again is forgotten, so the page goes back to following it. The choice is kept in localStorage (the
// head of each page applies it before the first paint). Screens that come in a light and a dark version, and the
// browser's bar colour, follow the switch too. The new theme spreads from the switch as a circle where the browser
// can draw view transitions; otherwise, and with reduced motion, it changes at once.
(() => {
  const KEY = "viebbook-theme";
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const toggles = [...document.querySelectorAll("[data-theme-toggle]")];
  const sources = [...document.querySelectorAll('source[media*="prefers-color-scheme: dark"]')];
  const metas = [...document.querySelectorAll('meta[name="theme-color"][media]')];
  sources.forEach((s) => { s.dataset.media = s.media; });
  metas.forEach((m) => { m.dataset.media = m.media; });

  const resolved = () => root.dataset.theme || (system.matches ? "dark" : "light");
  const paint = () => {
    const forced = root.dataset.theme;
    // Only the colour-scheme part of a source's media is forced, so a width condition beside it still counts.
    const scheme = forced === "dark" ? "(min-width: 0px)" : "(min-width: 100000px)";
    sources.forEach((s) => { s.media = forced ? s.dataset.media.replace(/\(prefers-color-scheme:\s*dark\)/, scheme) : s.dataset.media; });
    metas.forEach((m) => {
      const dark = m.dataset.media.includes("dark");
      m.media = forced ? ((forced === "dark") === dark ? "all" : "not all") : m.dataset.media;
    });
    const dark = resolved() === "dark";
    toggles.forEach((t) => t.setAttribute("aria-checked", String(dark)));
  };
  const apply = (theme) => {
    if (theme === (system.matches ? "dark" : "light")) {
      delete root.dataset.theme;
      try { localStorage.removeItem(KEY); } catch {}
    } else {
      root.dataset.theme = theme;
      try { localStorage.setItem(KEY, theme); } catch {}
    }
    paint();
  };

  toggles.forEach((t) => t.addEventListener("click", () => {
    const next = resolved() === "dark" ? "light" : "dark";
    if (!document.startViewTransition || still.matches) { apply(next); return; }
    const r = t.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add("theme-switching");
    const run = document.startViewTransition(() => apply(next));
    run.ready.then(() => {
      root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
        { duration: 560, easing: "cubic-bezier(.2, .7, .2, 1)", pseudoElement: "::view-transition-new(root)" });
    }).catch(() => {});
    run.finished.finally(() => root.classList.remove("theme-switching"));
  }));
  system.addEventListener("change", paint);
  paint();
})();

// The menu on a phone (style.css, shared.css): the button opens and closes it; a link, Escape or a wider window closes it.
(() => {
  const bar = document.querySelector(".bar, .site-bar");
  const button = bar?.querySelector(".menu-toggle");
  const menu = bar?.querySelector("nav");
  if (!button || !menu) return;
  const set = (open) => {
    bar.classList.toggle("menu-open", open);
    document.documentElement.classList.toggle("menu-open", open);
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "Menü schliessen" : "Menü");
  };
  button.addEventListener("click", () => set(!bar.classList.contains("menu-open")));
  menu.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && bar.classList.contains("menu-open")) { set(false); button.focus(); } });
  matchMedia("(max-width: 720px)").addEventListener("change", () => set(false));
})();
