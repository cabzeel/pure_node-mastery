// menu.js — Mobile drawer: the hamburger opens the sidebar, and it closes on a link tap, backdrop tap, Esc or route change.
const body = document.body,
  btn = document.getElementById("menu-btn");
const set = (open) => {
  body.classList.toggle("nav-open", open);
  btn.setAttribute("aria-expanded", String(open));
  btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
};
btn.addEventListener("click", () => set(!body.classList.contains("nav-open")));
document.getElementById("scrim").addEventListener("click", () => set(false));
document.getElementById("sidebar").addEventListener("click", (e) => {
  if (e.target.closest("nav a, #logout")) set(false);
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape") set(false);
});
addEventListener("hashchange", () => set(false));
matchMedia("(min-width: 761px)").addEventListener("change", (m) => {
  if (m.matches) set(false);
});
