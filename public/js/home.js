/* Homepage motion. Everything is drawn from the same made-up month as the live demo's style: 27 trades, 17 won, +$1,748.00.
   Nothing runs unless the page is scrolling or the pointer is moving. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (p, a, b) => clamp((p - a) / (b - a));
  const inOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out = t => 1 - Math.pow(1 - t, 3);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const phone = () => innerWidth <= 800;
  const money = (n, d = 2) => (n < 0 ? "−$" : "+$") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const sum = a => a.reduce((x, y) => x + y, 0), plural = n => n + (n === 1 ? " trade" : " trades"), tone = n => n > 0 ? "pos" : "neg";

  /* ---------- sample data ---------- */
  const DAYS = { 2: [84, -26], 3: [-72, -64, -48], 4: [112], 5: [56], 6: [112, -28], 9: [144], 10: [152, 72], 11: [80, -24], 12: [312, 198, 58], 13: [108], 16: [96, -24, -32], 17: [200], 18: [-36], 19: [188, 120], 20: [-80, 90] };
  const WEEKS = [[2, 3, 4, 5, 6], [9, 10, 11, 12, 13], [16, 17, 18, 19, 20]], NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const SIDES = { 12: ["Long 2", "Short 2", "Long 2"] }, SETUPS = [["Breakout", 625], ["Reversal", 432], ["Opening range", 385], ["Pullback", 306]];
  const ORDERS = [["09:34:08", "Buy", 2, "27,204.00"], ["09:51:40", "Sell", 2, "27,282.00"], ["10:12:15", "Sell", 2, "27,257.25"], ["10:29:02", "Buy", 2, "27,207.75"], ["10:41:33", "Buy", 2, "27,310.50"], ["10:48:19", "Sell", 2, "27,325.00"]];
  const PAIRED = [["09:34", "Long 2 MNQZ6", 312], ["10:12", "Short 2 MNQZ6", 198], ["10:41", "Long 2 MNQZ6", 58]];
  const NOTE = "Waited for the retest and sized down. Followed the plan.";
  const days = Object.keys(DAYS).map(Number).sort((a, b) => a - b), total = d => sum(DAYS[d]), weekTotal = w => sum(w.map(total));

  /* ---------- fill the page ---------- */
  const ticks = [...days].reverse().flatMap(d => DAYS[d].map((v, i) => `<div class="tick"><span>${NAMES[new Date(2026, 10, d).getDay()]} Nov ${d}</span><span>${SIDES[d]?.[i] || ((d + i) % 2 ? "Long 1" : "Short 1")} MNQZ6</span><b class="${tone(v)}">${money(v)}</b></div>`)).join("");
  $("#belt").innerHTML = ticks + ticks;
  $("#pairs").innerHTML = PAIRED.map(([time, name, v], i) => `<div class="pair"><div class="orders">${ORDERS.slice(i * 2, i * 2 + 2).map(o => `<div>${o.map(c => `<span>${c}</span>`).join("")}</div>`).join("")}</div><svg viewBox="0 0 88 100" preserveAspectRatio="none"><path pathLength="1" d="M4 24C52 24 36 50 84 50"/><path pathLength="1" d="M4 76C52 76 36 50 84 50"/></svg><div class="slot"><div class="trade"><div><strong>${name}</strong><span>${time}</span></div><b class="pos">${money(v)}</b></div></div></div>`).join("");
  $("#cal").innerHTML = ["Mon", "Tue", "Wed", "Thu", "Fri", "Week"].map(d => `<span>${d}</span>`).join("") + WEEKS.map(w => w.map(d => `<div class="day ${total(d) > 0 ? "w" : "l"}" style="--k:${Math.sqrt(Math.min(1, Math.abs(total(d)) / 568)).toFixed(2)}"><i>${d}</i><b>${money(total(d), 0)}</b></div>`).join("") + `<div class="wk"><span>${plural(sum(w.map(d => DAYS[d].length)))}</span><b>${money(weekTotal(w), 0)}</b></div>`).join("");
  $("#bars").innerHTML = SETUPS.map(([n, v]) => `<div><span>${n}</span><u><i style="width:${v / 625 * 100}%"></i></u><b>+$${v}</b></div>`).join("");
  $("#weeks").innerHTML = [...WEEKS].reverse().map(w => { const top = Math.max(...w.map(d => Math.abs(total(d)))); return `<div><svg viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M0 38H100" stroke="var(--line)" vector-effect="non-scaling-stroke"/>${w.map((d, i) => { const v = total(d), h = Math.max(2, Math.abs(v) / top * (v > 0 ? 34 : 18)); return `<rect x="${4 + i * 19}" y="${v > 0 ? 38 - h : 38}" width="15" height="${h}" rx="1.5" fill="var(--${v > 0 ? "win" : "loss"})"/>`; }).join("")}</svg><b class="pos">${money(weekTotal(w), 0)}</b><span class="lbl">Nov ${w[0]} to ${w[4]}</span></div>`; }).join("");
  (function curve() {
    let c = 0; const run = [0, ...days.flatMap(d => DAYS[d]).map(v => c += v)], lo = Math.min(...run), hi = Math.max(...run), W = 600, H = 180;
    const y = v => H - 6 - (v - lo) / (hi - lo) * (H - 14), line = "M" + run.map((v, i) => `${(i / (run.length - 1) * W).toFixed(1)} ${y(v).toFixed(1)}`).join("L");
    $("#curve").innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="var(--win)" stop-opacity=".3"/><stop offset="1" stop-color="var(--win)" stop-opacity="0"/></linearGradient></defs><path class="area" d="${line}L${W} ${H}L0 ${H}Z" fill="url(#fill)"/><path d="M0 ${y(0)}H${W}" stroke="var(--line)" stroke-dasharray="3 5" fill="none"/><path class="line" d="${line}" pathLength="1" fill="none" stroke="var(--win)" stroke-width="2.2" stroke-linejoin="round" stroke-dasharray="1"/></svg>`;
  })();

  /* ---------- candles ---------- */
  const css = getComputedStyle(document.documentElement), UP = css.getPropertyValue("--up").trim(), DOWN = css.getPropertyValue("--dn").trim(), GRID = "rgba(255,255,255,.055)";
  const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  /* four depths of the same valley; "swing" is how much price wanders on the way, "edge" keeps the closest layer out of the middle */
  const LAYERS = [{ w: 10, y: -.12, noise: .06, seed: 5, swing: .03, f: 19 }, { w: 15, y: -.04, noise: .062, seed: 21, swing: .035, f: 15 }, { w: 20, y: .05, noise: .074, seed: 12, swing: .045, f: 12 }, { w: 66, y: .2, noise: .05, seed: 33, swing: 0, f: 1, edge: .5 }];
  const layers = $$("#valley canvas");
  function drawValley(cv, L, sharp) {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    const cw = L.w * (phone() ? .62 : 1), dpr = Math.min(2, devicePixelRatio || 1) * (sharp ? 1 : .5), x = cv.getContext("2d");   // blurred layers do not need full resolution
    cv.width = w * dpr; cv.height = h * dpr; x.scale(dpr, dpr);
    const r = dice(L.seed); for (let i = 0; i < 9; i++) r();
    const n = Math.ceil(w / cw), off = i => Math.abs(i / n - .5) * 2, at = i => .93 - .78 * Math.pow(off(i), 1.45) + L.y + L.swing * Math.sin(i / n * L.f * 3.1 + L.seed);
    let drift = 0, prev = at(0);
    for (let i = 0; i < n; i++) {
      drift = drift * .8 + (r() - .5) * L.noise * (L.edge ? 1.3 : 1);
      const close = at(i) + drift, open = prev, d = off(i); prev = close; if (L.edge && d < L.edge) continue;
      const X = i * cw + cw / 2, hi = Math.min(open, close) - r() * L.noise * .55, lo = Math.max(open, close) + r() * L.noise * .55, body = cw * .62;
      x.fillStyle = close < open ? UP : DOWN; x.globalAlpha = clamp(.25 + d * 1.1);
      x.fillRect(X - Math.max(1, cw * .05), hi * h, Math.max(1.4, cw * .1), (lo - hi) * h);
      x.beginPath(); x.roundRect(X - body / 2, Math.min(open, close) * h, body, Math.max(2, Math.abs(close - open) * h), Math.min(3, body * .16)); x.fill();
    }
  }
  /* one-minute chart in the review screen: passes through the sample fills */
  const PATH = [[0, 27228], [10, 27204], [17, 27262], [27, 27282], [38, 27236]];
  function drawChart(cv) {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    const dpr = Math.min(2, devicePixelRatio || 1), x = cv.getContext("2d"), r = dice(6), closes = []; cv.width = w * dpr; cv.height = h * dpr; x.scale(dpr, dpr);
    for (let k = 0; k < PATH.length - 1; k++) { const [a, p] = PATH[k], [b, q] = PATH[k + 1], n = b - a, walk = [0]; for (let i = 1; i <= n; i++) walk.push(walk[i - 1] + (r() - .5) * 17); for (let i = 0; i < n; i++) closes.push(p + (q - p) * i / n + walk[i] - walk[n] * i / n); }
    const bars = closes.map((c, i) => { const o = i ? closes[i - 1] : c - 4; return { o, c, h: Math.max(o, c) + r() * 8, l: Math.min(o, c) - r() * 8 }; });
    const hi = Math.max(...bars.map(b => b.h)), lo = Math.min(...bars.map(b => b.l)), Y = p => h * .16 + (hi - p) / (hi - lo) * h * .68, cw = w / bars.length;
    x.strokeStyle = GRID; x.lineWidth = 1; x.beginPath();
    for (let p = Math.ceil((lo - 60) / 40) * 40; p < hi + 60; p += 40) { const y = Math.round(Y(p)) + .5; x.moveTo(0, y); x.lineTo(w, y); }
    for (const i of [6, 21, 36]) { const X = Math.round(i * cw) + .5; x.moveTo(X, 0); x.lineTo(X, h); } x.stroke();
    bars.forEach((b, i) => { const X = i * cw + cw / 2, a = Y(Math.max(b.o, b.c)), z = Y(Math.min(b.o, b.c)), body = cw * .66; x.fillStyle = b.c >= b.o ? UP : DOWN; x.fillRect(X - cw * .06, Y(b.h), Math.max(1, cw * .12), Y(b.l) - Y(b.h)); x.beginPath(); x.roundRect(X - body / 2, a, body, Math.max(1.2, z - a), 2); x.fill(); });
  }

  /* ---------- the journal window ---------- */
  const desk = $("#desk"), pin = $(".pin"), stage = $(".stage"), win = $("#win"), words = $("#words"), steps = $$("#words button"), rail = $$(".rail p"), pairs = $$(".pair"), valley = $("#valley");
  const lines = steps.map(b => $("i", b)), bars = $$("#bars i"), line = $("#curve .line"), area = $("#curve .area"), note = $("#note"), chip = $("#chip");
  let m, step = -1;
  const measure = () => { const vh = pin.offsetHeight; m = { vh, top: desk.offsetTop, run: desk.offsetHeight - vh, peek: -parseFloat(getComputedStyle(desk).marginTop), rise: stage.offsetTop - 24, tilt: phone() ? 20 : 32 }; };
  function render(p, lift, reach) {
    const e = inOut(clamp(lift));
    win.style.transform = still || e > .999 ? "translate3d(0,0,0)" : `translate3d(0,${-(1 - e) * m.rise}px,0) rotateX(${(1 - e) * m.tilt}deg)`;
    words.style.opacity = still ? 1 : Math.max(.004, seg(e, .62, 1));   // never fully 0 here or in the styles: the browser then draws it ahead of time
    valley.classList.toggle("away", reach > .42);
    const k = p < .34 ? 0 : p < .67 ? 1 : 2;
    if (k !== step) { step = k; win.dataset.step = k; steps.forEach((b, i) => i === k ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")); rail.forEach(r => r.classList.toggle("on", r.dataset.n == k)); }
    lines.forEach((l, i) => l.style.setProperty("--f", seg(p, i / 3, (i + 1) / 3)));
    const q = still ? 1 : p;   // with reduced motion each screen simply shows its finished state
    pairs.forEach((r, i) => { r.style.setProperty("--q", seg(q, .03 + i * .07, .1 + i * .07)); r.style.setProperty("--g", seg(q, .08 + i * .07, .13 + i * .07)); });
    chip.classList.toggle("on", q > .42);
    const text = NOTE.slice(0, Math.round(NOTE.length * seg(q, .45, .58))); if (note.textContent !== text) note.textContent = text;
    line.style.strokeDashoffset = 1 - inOut(seg(q, .7, .86)); area.style.opacity = seg(q, .82, .9);
    bars.forEach((b, i) => b.style.transform = `scaleX(${out(seg(q, .74 + i * .03, .86 + i * .03))})`);
  }

  /* ---------- one loop, asleep when nothing moves ---------- */
  let raf = 0, last = 0, p = 0, lift = 0, tx = 0, ty = 0, cx = 0, cy = 0;
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  function frame(now) {
    const dt = last ? Math.min(50, now - last) : 16.7, y = scrollY; let live = false; raf = 0;
    const ease = (from, to, k, eps) => { if (still || Math.abs(to - from) < eps) return to; live = true; return from + (to - from) * (1 - Math.pow(1 - k, dt / 16.7)); };
    const reach = clamp(1 - (m.top - y) / (m.vh - m.peek));
    lift = ease(lift, reach, .3, .0005); p = ease(p, clamp((y - m.top) / m.run), .26, .0004);
    render(p, lift, reach);
    if (!still && fine && y < m.vh * 1.4) {
      cx = ease(cx, tx, .13, .0008); cy = ease(cy, ty, .13, .0008);
      layers.forEach((c, i) => { const d = [5, 10, 18, 46, 18][i]; c.style.transform = `translate3d(${cx * -d}px,${cy * -d * .5 + y * [.16, .1, .04, -.12, .04][i]}px,0)`; });
    }
    last = live ? now : 0; if (live) wake();
  }
  const setup = () => { measure(); layers.forEach((c, i) => drawValley(c, LAYERS[i] || LAYERS[2], i === 2)); drawChart($("#snap")); wake(); };
  addEventListener("scroll", wake, { passive: true });
  if (fine && !still) addEventListener("pointermove", e => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; if (scrollY < m.vh * 1.4) wake(); }, { passive: true });
  /* phones resize the page every time the address bar slides away: only redraw when the width really changes */
  let timer, width = innerWidth, height = innerHeight;
  addEventListener("resize", () => { clearTimeout(timer); timer = setTimeout(() => { if (innerWidth !== width || (!phone() && innerHeight !== height)) { width = innerWidth; height = innerHeight; setup(); } }, 120); });

  const jump = i => scrollTo({ top: m.top + [.02, .36, .7][i] * m.run + 4, behavior: still ? "auto" : "smooth" });
  steps.forEach((b, i) => { b.addEventListener("click", () => jump(i)); b.addEventListener("focus", () => { if (b.matches(":focus-visible")) jump(i); }); });

  /* ---------- small things ---------- */
  new IntersectionObserver(es => $(".tape").classList.toggle("off", !es[0].isIntersecting)).observe($(".tape"));
  new IntersectionObserver((es, o) => es.forEach(e => { if (!e.isIntersecting) return; o.disconnect(); $$("#checks li").slice(0, 4).forEach((l, i) => setTimeout(() => l.classList.add("on"), still ? 0 : 260 + i * 300)); }), { threshold: .6 }).observe($("#checks"));
  if (fine) $$(".cell").forEach(c => c.addEventListener("pointermove", e => { const r = c.getBoundingClientRect(); c.style.setProperty("--mx", e.clientX - r.left + "px"); c.style.setProperty("--my", e.clientY - r.top + "px"); }));

  setup(); lift = clamp(1 - (m.top - scrollY) / (m.vh - m.peek)); p = clamp((scrollY - m.top) / m.run);
  document.fonts.ready.then(measure).then(wake);
})();
