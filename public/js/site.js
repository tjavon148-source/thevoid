/* Shared on every page: where the buy and Discord buttons go, and the phone menu. */
window.LINKS = { buy: "https://buy.stripe.com/aFafZgfVj79r5Jq0zffw400", discord: "https://discord.gg/gethevoid" };
(function () {
  const point = (sel, url) => document.querySelectorAll(sel).forEach(a => { if (url) { a.href = url; a.target = "_blank"; a.rel = "noopener"; } });
  point(".js-buy", window.LINKS.buy);
  point(".js-discord", window.LINKS.discord);

  const btn = document.getElementById("menu"), links = document.getElementById("links");
  if (!btn || !links) return;
  const set = open => { links.classList.toggle("open", open); btn.setAttribute("aria-expanded", open); };
  btn.addEventListener("click", () => set(!links.classList.contains("open")));
  links.addEventListener("click", () => set(false));
  document.addEventListener("click", e => { if (!e.target.closest(".nav")) set(false); });
  links.addEventListener("focusout", e => { if (e.relatedTarget && !links.contains(e.relatedTarget) && e.relatedTarget !== btn) set(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && links.classList.contains("open")) { set(false); btn.focus(); } });
})();
