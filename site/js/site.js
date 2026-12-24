/* Shared on every page: where the buy and Discord buttons go, and the menu in the top bar. */
window.LINKS = { buy: "https://buy.stripe.com/aFafZgfVj79r5Jq0zffw400", discord: "https://discord.gg/gethevoid" };
(function () {
  const point = (sel, url) => document.querySelectorAll(sel).forEach(a => { if (url) { a.href = url; a.target = "_blank"; a.rel = "noopener"; } });
  point(".js-buy", window.LINKS.buy);
  point(".js-discord", window.LINKS.discord);

  /* the top bar opens into the two products. On a phone the same menu also holds the other links. */
  const nav = document.querySelector(".nav"), shelf = document.getElementById("shelf");
  if (!nav || !shelf) return;
  const keys = [...nav.querySelectorAll("[aria-controls=shelf]")], first = shelf.querySelector("a"), isOpen = () => nav.classList.contains("open");
  const set = open => { nav.classList.toggle("open", open); keys.forEach(b => b.setAttribute("aria-expanded", open)); };
  keys.forEach(b => {
    b.addEventListener("click", () => set(!isOpen()));
    b.addEventListener("keydown", e => { if (e.key === "Tab" && !e.shiftKey && isOpen()) { e.preventDefault(); first.focus(); } });   // Tab goes from the button into the open menu
  });
  first.addEventListener("keydown", e => { if (e.key === "Tab" && e.shiftKey) { e.preventDefault(); keys.find(b => b.offsetParent).focus(); } });
  shelf.addEventListener("click", e => { const a = e.target.closest("a"); if (a && (e.defaultPrevented || a.pathname === location.pathname)) set(false); });
  document.addEventListener("click", e => { if (!e.target.closest(".nav")) set(false); });
  nav.addEventListener("focusout", e => { if (e.relatedTarget && !nav.contains(e.relatedTarget)) set(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && isOpen()) { set(false); keys.find(b => b.offsetParent).focus(); } });
  addEventListener("pagehide", () => set(false));
})();
