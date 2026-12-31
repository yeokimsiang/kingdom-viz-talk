"use strict";
document.body.insertAdjacentHTML("afterbegin", `<button class="skip" id="skip">Message your AIs</button>`);
document.body.insertAdjacentHTML("beforeend", `<div id="live" aria-live="polite" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"></div>`);
document.querySelector("#skip").addEventListener("click", () => { if (document.body.classList.contains("shut") && !PH()) document.querySelector("#openside")?.click(); const s = document.querySelector("#say"); s.scrollIntoView({ block: "center" }); s.focus(); });
new IntersectionObserver(l => document.querySelector("#skip").classList.toggle("near", l.at(-1).isIntersecting)).observe(document.querySelector("aside"));

const wireR = wire; wire = function () {
  wireR();
  for (const s of document.querySelectorAll("main svg,aside svg")) {
    const web = [...s.querySelectorAll("[data-url]")], live = web.length || s.querySelector("[data-go],[data-fk]");
    web.forEach((x, i) => { x.setAttribute("tabindex", i || s.querySelector('[data-go][tabindex="0"]') ? -1 : 0); x.setAttribute("role", "link"); });
    if (!live) { if (!s.getAttribute("aria-label")) s.setAttribute("aria-hidden", "true"); continue; }
    s.setAttribute("role", "group"); /* a picture you can open things in isn't one flat image */
    if (!s.getAttribute("aria-label")) s.setAttribute("aria-label", (s.closest(".r,.mi,.li,section")?.querySelector("b,h2") || document.querySelector("main h1"))?.textContent || "Chart");
  }
  for (const x of document.querySelectorAll("main [tabindex][data-tip]:not([role]):not([aria-label])")) { x.setAttribute("role", "img"); x.setAttribute("aria-label", x.dataset.tip); }
  if (PH()) for (const x of document.querySelectorAll("main .key span")) if (/^Point at/.test(x.textContent)) x.textContent = x.textContent.replace(/^Point at/, "Tap");
  document.title = `${document.querySelector("main h1")?.textContent || "Everything"} · Kingdom`;
};
let byKey = false; addEventListener("keydown", () => { byKey = true; }, true); addEventListener("pointerdown", () => { byKey = false; }, true);
addEventListener("hashchange", () => { const h = document.querySelector("main h1"); if (!h) return; document.querySelector("#live").textContent = h.textContent; if (byKey && (document.activeElement === document.body || !document.activeElement)) { h.tabIndex = -1; h.focus({ preventScroll: true }); } });
document.addEventListener("keydown", e => {
  const x = e.target.closest?.("svg [data-url]"); if (!x) return; if (e.key === "Enter" || e.key === " ") { e.preventDefault(); window.open(x.dataset.url, "_blank", "noopener"); return; }
  const st = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!st) return; const l = [...x.closest("svg").querySelectorAll("[data-url]")], n = l[l.indexOf(x) + st]; e.preventDefault(); if (n) { x.setAttribute("tabindex", -1); n.setAttribute("tabindex", 0); n.focus(); }
});
