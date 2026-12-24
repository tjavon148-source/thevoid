/* Homepage: the highlights, the showcase film and the small sample pictures. Without this file the highlights are four still pictures and the film opens on its own. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const money = n => (n < 0 ? "−$" : "+$") + Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 0 }), sum = a => a.reduce((x, y) => x + y, 0);

  /* ---------- highlights: a silent clip plays on top of each still while it is on screen ---------- */
  const reel = $("#reel"), track = $("#track"), scenes = $$(".scene", track), dots = $$("#dots button"), toggle = $("#toggle"), last = scenes.length - 1;
  const small = matchMedia("(max-width: 800px)"), safari = "GestureEvent" in window;   // Safari needs the short-file (HLS) version, because the host only sends whole files
  const calm = still || !!(navigator.connection && navigator.connection.saveData);     // then nothing starts by itself and the finished pictures show
  let now = 0, aim = null, seen = false, wanted = !calm, finished = false, wait = 0, busy = false;
  const film = i => $("video", scenes[i]);

  /* the picture under a clip: its first frame while the clip loads, its last frame when there is no clip */
  const picture = (i, end) => $$("source,img", scenes[i]).forEach(e => { const k = e.srcset ? "srcset" : "src", v = e.getAttribute(k).replace(/-(start|end)\.webp/, end ? "-end.webp" : "-start.webp"); if (e.getAttribute(k) !== v) e.setAttribute(k, v); });
  const drop = i => { const v = film(i); if (!v) return; v.pause(); if (v.src.startsWith("blob:")) URL.revokeObjectURL(v.src); v.remove(); };
  const fetchClip = i => {
    if (i > last || film(i)) return film(i);
    const v = document.createElement("video"), base = "/film/" + scenes[i].dataset.clip + "-" + (small.matches ? "phone" : "desk");
    v.muted = v.defaultMuted = v.playsInline = v.disableRemotePlayback = true; v.preload = "auto"; v.tabIndex = -1; v.setAttribute("aria-hidden", "true");
    v.addEventListener("playing", () => { v.classList.add("on"); paint(); });
    v.addEventListener("pause", paint);
    v.addEventListener("timeupdate", () => { if (v.currentTime > .4) fetchClip(i + 1); });
    v.addEventListener("ended", () => { if (i === now) next(900); });
    v.addEventListener("error", () => broken(i));
    $(".clip", scenes[i]).append(v);
    if (safari) v.src = base + ".m3u8";
    else fetch(base + ".mp4").then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => { if (v.isConnected) { v.src = URL.createObjectURL(b); if (i === now) run(); } }).catch(() => broken(i));
    return v;
  };
  /* a clip that cannot load leaves its finished picture, and the tour moves on */
  const broken = i => { const v = film(i); if (!v || v.dataset.bad) return; v.dataset.bad = "1"; v.classList.remove("on"); picture(i, true); if (i === now) run(); };
  const next = ms => { if (now < last) wait = setTimeout(() => go(now + 1), ms); else { finished = true; wanted = false; } paint(); };
  const run = () => {
    if (!wanted || !seen || cinema.open) return;
    clearTimeout(wait); const v = fetchClip(now);
    if (v.dataset.bad) return next(3500);
    if (!v.src) return paint();
    if (v.ended) v.currentTime = 0;
    v.play().then(tick, e => { if (e.name === "NotAllowedError") { wanted = false; scenes.forEach((s, i) => { const c = film(i); if (!c || !c.classList.contains("on")) picture(i, true); }); paint(); } });   // an iPhone in Low Power Mode: finished pictures and a play button
  };
  const rest = () => { clearTimeout(wait); const v = film(now); if (v) v.pause(); };
  const tick = () => { if (busy) return; busy = true; const step = () => { const v = film(now); if (v && v.duration) dots[now].style.setProperty("--p", v.currentTime / v.duration); if (v && !v.paused) requestAnimationFrame(step); else busy = false; }; step(); };
  const paint = () => {
    const is = finished ? "again" : wanted ? "pause" : "play";
    toggle.dataset.is = is; toggle.setAttribute("aria-label", is === "again" ? "Replay the highlights" : is === "pause" ? "Pause the highlights" : "Play the highlights");
  };
  const show = i => {
    if (i !== now) { rest(); const old = film(now), v = film(i); if (old) dots[now].style.removeProperty("--p"); if (v && v.src && !v.dataset.bad) v.currentTime = 0; now = i; }
    scenes.forEach((s, k) => s.classList.toggle("now", k === i));
    dots.forEach((d, k) => k === i ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current"));
    dots[i].style.setProperty("--p", 0); paint(); run();
  };
  const go = i => {
    clearTimeout(wait); finished = false;
    if (i === now) { const v = film(i); if (v && v.src && !v.dataset.bad) v.currentTime = 0; return show(i); }
    aim = i; track.scrollTo({ left: i * track.clientWidth, behavior: still ? "auto" : "smooth" });
  };
  const nearest = () => Math.min(last, Math.max(0, Math.round(track.scrollLeft / track.clientWidth)));
  track.addEventListener("scroll", () => { const i = nearest(); if (aim !== null ? i === aim : i !== now) { aim = null; if (i !== now) { finished = false; show(i); } } }, { passive: true });
  track.addEventListener("scrollend", () => { aim = null; if (nearest() !== now) { finished = false; show(nearest()); } });
  ["pointerdown", "wheel", "touchstart", "keydown"].forEach(t => track.addEventListener(t, () => { aim = null; }, { passive: true }));
  dots.forEach((d, i) => d.addEventListener("click", () => { if (!calm) wanted = true; go(i); }));
  toggle.addEventListener("click", () => {
    if (finished) { wanted = true; return now === 0 ? go(0) : (aim = 0, finished = false, track.scrollTo({ left: 0, behavior: still ? "auto" : "smooth" })); }
    wanted = !wanted; if (wanted) run(); else rest(); paint();
  });
  let width = track.clientWidth;
  addEventListener("resize", () => { if (track.clientWidth === width) return; width = track.clientWidth; track.scrollTo({ left: now * width, behavior: "instant" }); });
  small.addEventListener("change", () => { scenes.forEach((s, i) => drop(i)); run(); });

  /* ---------- the film, in a window of its own: nothing is downloaded until someone asks for it ---------- */
  const cinema = $("#cinema"), movie = $("#movie"), fail = $("#film-fail"), broke = () => { fail.hidden = false; };
  const watch = () => { rest(); movie.poster = "/film/poster.webp"; cinema.showModal(); movie.focus({ preventScroll: true }); movie.play().catch(() => {}); setTimeout(() => { if (cinema.open) document.documentElement.classList.add("lock"); }, 450); };
  $("#shut").addEventListener("click", () => cinema.close());
  cinema.addEventListener("click", e => { if (e.target === cinema) cinema.close(); });
  cinema.addEventListener("close", () => { movie.pause(); document.documentElement.classList.remove("lock"); run(); });
  movie.addEventListener("error", broke);
  $("source:last-of-type", movie).addEventListener("error", broke);
  movie.addEventListener("playing", () => { fail.hidden = true; });
  $$(".js-watch").forEach(a => a.addEventListener("click", e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); watch(); }));

  $("#ctl").hidden = false; reel.classList.add("live");
  if (!calm) scenes.forEach((s, i) => picture(i, false));
  show(0);
  new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); if (!calm) fetchClip(0); } }, { rootMargin: "400px 0px" }).observe(reel);
  new IntersectionObserver(es => { seen = es[es.length - 1].intersectionRatio >= .5; if (seen) run(); else rest(); }, { threshold: [0, .5] }).observe(track);

  /* ---------- the top bar slides away on the way down, once the cards would pass under it, and comes back on the way up. Over the highlights it stays away both ways. ---------- */
  const nav = $(".nav"), menu = $("#menu"), cards = $(".duo"), scenery = $("#film");
  let from = scrollY;
  const bar = () => {
    const y = scrollY, edge = nav.offsetTop + nav.offsetHeight + 12, r = scenery.getBoundingClientRect(), over = r.top < edge && r.bottom > edge;
    if (cards.getBoundingClientRect().top > edge) nav.classList.remove("away");
    else if (menu.getAttribute("aria-expanded") === "true") return;
    else if (over) nav.classList.add("away");
    else if (Math.abs(y - from) > 6) nav.classList.toggle("away", y > from);
    else return;
    from = y;
  };
  addEventListener("scroll", bar, { passive: true });
  nav.addEventListener("focusin", () => nav.classList.remove("away"));   // reaching it with the keyboard brings it back
  bar();

  /* ---------- sample weeks: the same made-up month as the live demo's style ---------- */
  const DAYS = { 2: [84, -26], 3: [-72, -64, -48], 4: [112], 5: [56], 6: [112, -28], 9: [144], 10: [152, 72], 11: [80, -24], 12: [312, 198, 58], 13: [108], 16: [96, -24, -32], 17: [200], 18: [-36], 19: [188, 120], 20: [-80, 90] };
  const WEEKS = [[16, 17, 18, 19, 20], [9, 10, 11, 12, 13], [2, 3, 4, 5, 6]], total = d => sum(DAYS[d]);
  $("#weeks").innerHTML = WEEKS.map(w => { const top = Math.max(...w.map(d => Math.abs(total(d)))); return `<div><svg viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M0 38H100" stroke="var(--line)" vector-effect="non-scaling-stroke"/>${w.map((d, i) => { const v = total(d), h = Math.max(2, Math.abs(v) / top * (v > 0 ? 34 : 18)); return `<rect x="${4 + i * 19}" y="${v > 0 ? 38 - h : 38}" width="15" height="${h}" rx="1.5" fill="var(--${v > 0 ? "win" : "loss"})"/>`; }).join("")}</svg><b class="pos">${money(sum(w.map(total)))}</b><span class="lbl">Nov ${w[0]} to ${w[4]}</span></div>`; }).join("");

  /* ---------- small things ---------- */
  new IntersectionObserver((es, o) => es.forEach(e => { if (!e.isIntersecting) return; o.disconnect(); $$("#checks li").slice(0, 4).forEach((l, i) => setTimeout(() => l.classList.add("on"), still ? 0 : 260 + i * 300)); }), { threshold: .6 }).observe($("#checks"));
  if (fine) $$(".cell").forEach(c => c.addEventListener("pointermove", e => { const r = c.getBoundingClientRect(); c.style.setProperty("--mx", e.clientX - r.left + "px"); c.style.setProperty("--my", e.clientY - r.top + "px"); }));
})();
