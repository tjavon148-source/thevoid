/* Homepage: the showcase film and the small sample pictures. The page works without this file: the film then shows the browser's own controls. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const money = n => (n < 0 ? "−$" : "+$") + Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 0 }), sum = a => a.reduce((x, y) => x + y, 0);

  /* ---------- showcase film: nothing is downloaded until someone asks for it ---------- */
  const reel = $("#reel"), play = $("#play"), fail = $("#film-fail");
  const start = () => { play.hidden = true; reel.controls = true; reel.focus({ preventScroll: true }); reel.play().catch(() => {}); };
  const broke = () => { fail.hidden = false; };
  reel.controls = false; play.hidden = false;
  play.addEventListener("click", start);
  reel.addEventListener("error", broke);
  $("source:last-of-type", reel).addEventListener("error", broke);
  reel.addEventListener("playing", () => { fail.hidden = true; });
  $$(".js-watch").forEach(a => a.addEventListener("click", e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); start(); $("#screen").scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" }); }));

  /* ---------- sample weeks: the same made-up month as the live demo's style ---------- */
  const DAYS = { 2: [84, -26], 3: [-72, -64, -48], 4: [112], 5: [56], 6: [112, -28], 9: [144], 10: [152, 72], 11: [80, -24], 12: [312, 198, 58], 13: [108], 16: [96, -24, -32], 17: [200], 18: [-36], 19: [188, 120], 20: [-80, 90] };
  const WEEKS = [[16, 17, 18, 19, 20], [9, 10, 11, 12, 13], [2, 3, 4, 5, 6]], total = d => sum(DAYS[d]);
  $("#weeks").innerHTML = WEEKS.map(w => { const top = Math.max(...w.map(d => Math.abs(total(d)))); return `<div><svg viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M0 38H100" stroke="var(--line)" vector-effect="non-scaling-stroke"/>${w.map((d, i) => { const v = total(d), h = Math.max(2, Math.abs(v) / top * (v > 0 ? 34 : 18)); return `<rect x="${4 + i * 19}" y="${v > 0 ? 38 - h : 38}" width="15" height="${h}" rx="1.5" fill="var(--${v > 0 ? "win" : "loss"})"/>`; }).join("")}</svg><b class="pos">${money(sum(w.map(total)))}</b><span class="lbl">Nov ${w[0]} to ${w[4]}</span></div>`; }).join("");

  /* ---------- small things ---------- */
  new IntersectionObserver((es, o) => es.forEach(e => { if (!e.isIntersecting) return; o.disconnect(); $$("#checks li").slice(0, 4).forEach((l, i) => setTimeout(() => l.classList.add("on"), still ? 0 : 260 + i * 300)); }), { threshold: .6 }).observe($("#checks"));
  if (fine) $$(".cell").forEach(c => c.addEventListener("pointermove", e => { const r = c.getBoundingClientRect(); c.style.setProperty("--mx", e.clientX - r.left + "px"); c.style.setProperty("--my", e.clientY - r.top + "px"); }));
})();
