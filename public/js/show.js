/* The homepage, /journal/ and /terminal/: silent clips, the showcase film and the top bar. Without this file every clip is a still picture and the film opens on its own. */
window.Show = (function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, safari = "GestureEvent" in window;   // Safari needs the short-file (HLS) version, because the host only sends whole files
  const calm = still || !!(navigator.connection && navigator.connection.saveData);     // then nothing starts by itself and the finished pictures show

  /* the picture under a clip: its first frame while the clip loads, its last frame when there is no clip */
  const picture = (box, end) => $$("source,img", box).forEach(e => { const k = e.srcset ? "srcset" : "src", v = e.getAttribute(k).replace(/-(start|end)\.webp/, end ? "-end.webp" : "-start.webp"); if (e.getAttribute(k) !== v) e.setAttribute(k, v); });
  const narrow = box => matchMedia("(max-width: " + (box.dataset.at || 800) + "px)");
  /* puts a silent clip on top of a picture. ready: it can be played. broken: it cannot be loaded. */
  const clip = (box, ready, broken) => {
    const v = document.createElement("video"), base = "/film/" + box.dataset.clip + "-" + (narrow(box).matches ? "phone" : "desk");
    v.muted = v.defaultMuted = v.playsInline = v.disableRemotePlayback = true; v.preload = "auto"; v.tabIndex = -1; v.setAttribute("aria-hidden", "true");
    v.addEventListener("playing", () => v.classList.add("on"));
    v.addEventListener("error", broken);
    ($(".clip", box) || box).append(v);
    if (safari) { v.src = base + ".m3u8"; setTimeout(ready); }
    else fetch(base + ".mp4").then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => { if (v.isConnected) { v.src = URL.createObjectURL(b); ready(); } }).catch(broken);
    return v;
  };

  /* ---------- a clip on its own (product pages): plays once when it comes into view, then rests on its last frame ---------- */
  $$(".clip[data-clip]").forEach(box => {
    const short = !!box.closest(".tile"), late = box.closest(".tile:nth-child(even)") ? 700 : 0;   // two cards side by side do not start together
    let v = null, near = false, seen = false, held = false, bad = false, wait = 0, again = null;
    if (calm) picture(box, true); else picture(box, false);
    const paint = () => { if (!again) return; const is = v && v.ended ? "again" : v && !v.paused ? "pause" : "play"; again.dataset.is = is; again.setAttribute("aria-label", (is === "again" ? "Replay" : is === "pause" ? "Pause" : "Play") + " this clip"); };
    const start = () => { if (!v || !v.src || bad) return; v.play().catch(e => { if (e.name === "NotAllowedError") { held = true; if (!v.classList.contains("on")) picture(box, true); paint(); } }); };   // an iPhone in Low Power Mode
    const run = () => { if (seen && !held && !document.documentElement.classList.contains("film") && !(v && v.ended)) start(); };
    const get = () => { if (v || bad) return; v = clip(box, run, () => { if (bad) return; bad = true; v.remove(); if (again) again.hidden = true; picture(box, true); }); ["playing", "pause", "ended"].forEach(t => v.addEventListener(t, paint)); };
    if (!short) {   // anything longer than five seconds gets a pause button
      again = document.createElement("button"); again.type = "button"; again.className = "toggle again";
      again.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8.2 5.4l10.6 6.6-10.6 6.6z"/><path class="i-pause" d="M7.6 5.6h3v12.8h-3zM13.4 5.6h3v12.8h-3z"/><path class="i-again" d="M12 5.2V1.9l5 4.1-5 4.1V7a5.2 5.2 0 1 0 5.2 5.2h1.9A7.1 7.1 0 1 1 12 5.2z"/></svg>';
      again.addEventListener("click", () => { if (v && !v.paused && !v.ended) { held = true; v.pause(); } else { held = false; seen = true; get(); start(); } });
      box.append(again); paint();
    }
    if (!calm) new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); near = true; get(); } }, { rootMargin: "400px 0px" }).observe(box);
    new IntersectionObserver(es => {
      const e = es[es.length - 1]; clearTimeout(wait);
      if (e.intersectionRatio >= .5 || e.intersectionRect.height >= innerHeight * .38) { if (!seen && !calm) { wait = setTimeout(() => { seen = true; run(); }, v && v.currentTime ? 0 : late); } }
      else if (e.intersectionRatio < .15) { seen = false; if (v) v.pause(); }
    }, { threshold: [0, .15, .25, .35, .5] }).observe(box);
    document.addEventListener("film:open", () => { if (v) v.pause(); });
    document.addEventListener("film:shut", run);
    narrow(box).addEventListener("change", () => { if (!v) return; const done = v.ended; if (v.src.startsWith("blob:")) URL.revokeObjectURL(v.src); v.remove(); v = null; picture(box, done || calm); paint(); if (!done && !calm) get(); });   // turned or resized: the other shape, from its start unless it had finished
  });

  /* ---------- the film, in a window of its own: nothing is downloaded until someone asks for it ---------- */
  const cinema = $("#cinema"), movie = $("#movie"), fail = $("#film-fail"), broke = () => { fail.hidden = false; };
  const watch = () => { document.documentElement.classList.add("film"); document.dispatchEvent(new Event("film:open")); movie.poster = "/film/poster.webp"; cinema.showModal(); movie.focus({ preventScroll: true }); movie.play().catch(() => {}); setTimeout(() => { if (cinema.open) document.documentElement.classList.add("lock"); }, 450); };
  $("#shut").addEventListener("click", () => cinema.close());
  cinema.addEventListener("click", e => { if (e.target === cinema) cinema.close(); });
  cinema.addEventListener("close", () => { movie.pause(); document.documentElement.classList.remove("lock", "film"); document.dispatchEvent(new Event("film:shut")); });
  movie.addEventListener("error", broke);
  $("source:last-of-type", movie).addEventListener("error", broke);
  movie.addEventListener("playing", () => { fail.hidden = true; });
  $$(".js-watch").forEach(a => a.addEventListener("click", e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); watch(); }));

  /* ---------- the top bar slides away on the way down, once the first cards or scene would pass under it, and comes back on the way up. Over the homepage highlights it stays away both ways. ---------- */
  const nav = $(".nav"), cards = $(".duo, .top .clip"), scenery = $("#reel");
  let from = scrollY;
  const bar = () => {
    const y = scrollY, edge = nav.offsetTop + nav.firstElementChild.offsetHeight + 14, r = scenery && scenery.getBoundingClientRect(), over = r && r.top < edge && r.bottom > edge;
    if (cards.getBoundingClientRect().top > edge) nav.classList.remove("away");
    else if (nav.classList.contains("open")) return;
    else if (over) nav.classList.add("away");
    else if (Math.abs(y - from) > 6) nav.classList.toggle("away", y > from);
    else return;
    from = y;
  };
  addEventListener("scroll", bar, { passive: true });
  nav.addEventListener("focusin", () => nav.classList.remove("away"));   // reaching it with the keyboard brings it back
  bar();

  return { $, $$, still, calm, picture, clip };
})();
