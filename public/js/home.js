/* Homepage: the highlights. Without this file they are four still pictures. show.js goes first. */
(function () {
  "use strict";
  const { $, $$, still, calm, picture, clip } = window.Show;

  /* ---------- highlights: a silent clip plays on top of each still while it is on screen ---------- */
  const reel = $("#reel"), track = $("#track"), scenes = $$(".scene", track), dots = $$("#dots button"), toggle = $("#toggle"), last = scenes.length - 1;
  const small = matchMedia("(max-width: 800px)"), cinema = $("#cinema");
  let now = 0, aim = null, seen = false, wanted = !calm, finished = false, wait = 0, busy = false;
  const film = i => $("video", scenes[i]);

  const drop = i => { const v = film(i); if (!v) return; v.pause(); if (v.src.startsWith("blob:")) URL.revokeObjectURL(v.src); v.remove(); };
  const fetchClip = i => {
    if (i > last || film(i)) return film(i);
    const v = clip(scenes[i], () => { if (i === now) run(); }, () => broken(i));
    v.addEventListener("playing", paint);
    v.addEventListener("pause", paint);
    v.addEventListener("timeupdate", () => { if (v.currentTime > .4) fetchClip(i + 1); });
    v.addEventListener("ended", () => { if (i === now) next(900); });
    return v;
  };
  /* a clip that cannot load leaves its finished picture, and the tour moves on */
  const broken = i => { const v = film(i); if (!v || v.dataset.bad) return; v.dataset.bad = "1"; v.classList.remove("on"); picture(scenes[i], true); if (i === now) run(); };
  const next = ms => { if (now < last) wait = setTimeout(() => go(now + 1), ms); else { finished = true; wanted = false; } paint(); };
  const run = () => {
    if (!wanted || !seen || cinema.open) return;
    clearTimeout(wait); const v = fetchClip(now);
    if (v.dataset.bad) return next(3500);
    if (!v.src) return paint();
    if (v.ended) v.currentTime = 0;
    v.play().then(tick, e => { if (e.name === "NotAllowedError") { wanted = false; scenes.forEach((s, i) => { const c = film(i); if (!c || !c.classList.contains("on")) picture(scenes[i], true); }); paint(); } });   // an iPhone in Low Power Mode: finished pictures and a play button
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

  document.addEventListener("film:open", rest);   // the clips wait while the film is open
  cinema.addEventListener("close", run);

  $("#ctl").hidden = false; reel.classList.add("live");
  if (!calm) scenes.forEach(s => picture(s, false));
  show(0);
  new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); if (!calm) fetchClip(0); } }, { rootMargin: "400px 0px" }).observe(reel);
  new IntersectionObserver(es => { seen = es[es.length - 1].intersectionRatio >= .5; if (seen) run(); else rest(); }, { threshold: [0, .5] }).observe(track);
})();
