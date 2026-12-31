"use strict";
const $ = s => document.querySelector(s), S = [...document.querySelectorAll(".slide")], stage = $("#stage"), phone = matchMedia("(max-width:820px)");
let cur = 0, pop = null;
/* ---- the record under every slide: commits to the project's screens, backend and design files, by day in December ---- */
const COMMITS = { 12: 4, 13: 7, 14: 1, 15: 0, 16: 0, 17: 0, 18: 115, 19: 12, 20: 25, 21: 98, 22: 74, 23: 17 }, V = [[1, 12, 14, "Control room"], [2, 17, 18, "Game world"], [3, 18, 20, "Cleaner map"], [4, 20, 21, "Reset"], [5, 21, 22, "Console"], [6, 22, 23, "Levels"]];
const X = d => (d - 12) * 100, first = v => S.findIndex(s => +s.dataset.v === v);
function rail() {
  const on = +S[cur].dataset.v || 0;
  $("#rail svg").innerHTML = V.filter(v => v[0] === on).map(v => `<rect x="${X(v[1])}" y="0" width="${(v[2] - v[1] + 1) * 100}" height="84" fill="#dcebef"/>`).join("")
    + Object.entries(COMMITS).map(([d, n]) => `<g><title>${d} December: ${n} commits</title><rect x="${X(d)}" y="0" width="${n ? 98 : 0}" height="${n ? Math.max(2, n / 115 * 22) : 0}" fill="${on && V[on - 1][1] <= d && d <= V[on - 1][2] ? "#0b5f73" : "#a9b8c2"}"/><text x="${X(d) + 4}" y="74" font-size="15" fill="#66737f">${d} Dec</text></g>`).join("")
    + V.map(v => `<g class="v" role="button" tabindex="0" data-v="${v[0]}" aria-label="Go to version ${v[0]}, ${v[3]}"><rect x="${X(v[1])}" y="24" width="${v[0] === 1 ? 180 : 99}" height="32" fill="transparent"/><text x="${X(v[1]) + 4}" y="48" font-size="17" font-weight="${v[0] === on ? 700 : 500}" fill="${v[0] === on ? "#0b5f73" : "#17222d"}">${v[0]} ${v[3].replace("Control room", "Control room").replace("Game world", "World").replace("Cleaner map", "Clean map")}</text></g>`).join("")
    + `<text x="304" y="16" font-size="14" fill="#66737f">bars: commits a day</text>`;
}
/* ---- snippets load when their slide is next, and fill the frame at the width they were designed for ---- */
function load(s) { const f = s?.querySelector(".frame[data-src]"); if (!f || f.dataset.done || phone.matches) return; f.dataset.done = 1; const w = +f.dataset.w, k = 1520 / w, i = document.createElement("iframe"); i.title = f.dataset.title; i.src = f.dataset.src; i.style.cssText = `width:${w}px;height:${698 / k}px;transform:scale(${k})`; f.append(i); }
const frame = s => s.querySelector("iframe");
function show(n, push = true) {
  cur = Math.max(0, Math.min(S.length - 1, n)); S.forEach((s, i) => s.classList.toggle("on", i === cur)); load(S[cur]); load(S[cur + 1]);
  $("#pos").textContent = `${cur + 1} / ${S.length}`; const note = S[cur].querySelector(".note")?.innerHTML || ""; $("#notes").innerHTML = note; rail();
  if (push) history.replaceState(null, "", "#" + (cur + 1)); document.title = `${S[cur].querySelector("h1,h2").textContent} · Kingdom`; if (pop && !pop.closed) talk();
}
function fit() { if (phone.matches) return; const k = Math.min(innerWidth / 1600, innerHeight / 900); stage.style.transform = `translate(${(innerWidth - 1600 * k) / 2}px,${(innerHeight - 900 * k) / 2}px) scale(${k})`; }
/* ---- a second window with the notes and what comes next ---- */
function talk() { pop.document.body.innerHTML = `<p style="color:#66737f">Slide ${cur + 1} of ${S.length}</p><h2>${S[cur].querySelector("h1,h2").textContent}</h2><div style="font-size:22px;line-height:1.5">${$("#notes").innerHTML}</div><p style="color:#66737f;margin-top:30px">Next: ${S[cur + 1]?.querySelector("h1,h2").textContent || "the end"}</p>`; }
function presenter() { pop = open("", "kingdom-notes", "width=760,height=620"); if (!pop) return; pop.document.title = "Speaker notes"; pop.document.body.style.cssText = "font-family:Segoe UI,sans-serif;margin:28px;color:#17222d"; pop.onkeydown = keys; talk(); }
function keys(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target, inCtl = t.closest?.("button,a,input,[role=button]");
  if (inCtl && (e.key === " " || e.key === "Enter")) { const v = t.closest(".v"); if (v) { e.preventDefault(); show(first(+v.dataset.v)); } return; }
  if (t.matches?.("input") && /^Arrow|Home|End/.test(e.key)) return;
  const go = { ArrowRight: 1, PageDown: 1, " ": 1, ArrowLeft: -1, PageUp: -1 }[e.key];
  if (go) { e.preventDefault(); show(cur + go); } else if (e.key === "Home") show(0); else if (e.key === "End") show(S.length - 1); else if (e.key === "n") $("#notes").classList.toggle("on"); else if (e.key === "s") presenter(); else if (e.key === "f") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
}
addEventListener("keydown", keys); addEventListener("resize", fit); addEventListener("hashchange", () => show((+location.hash.slice(1) || 1) - 1, false));
addEventListener("message", e => { if (![...document.querySelectorAll("iframe")].some(f => f.contentWindow === e.source)) return; const k = e.data?.key; if (k === "PageDown") show(cur + 1); if (k === "PageUp") show(cur - 1); if (k === "Escape") { focus(); $("#next").focus(); } });
document.addEventListener("click", e => {
  const v = e.target.closest("[data-v].v,[data-jump]"); if (v) return phone.matches ? S[first(+(v.dataset.jump || v.dataset.v))].scrollIntoView() : show(first(+(v.dataset.jump || v.dataset.v)));
  const m = e.target.closest("[data-send]"), s = e.target.closest(".slide"); if (m) { const f = frame(s); if (!f) return; f.contentWindow.postMessage(m.dataset.send, "*"); if (m.hasAttribute("aria-pressed")) s.querySelectorAll("[data-send][aria-pressed]").forEach(b => b.setAttribute("aria-pressed", b === m)); }
  if (e.target.closest("[data-reset]")) { const f = frame(s); if (f) f.src = f.src; s.querySelectorAll("[data-send][aria-pressed]").forEach((b, i) => b.setAttribute("aria-pressed", b.hasAttribute("data-first"))); }
  const g = e.target.closest("[data-pic]"); if (g) { s.querySelectorAll("[data-pic]").forEach(b => b.setAttribute("aria-pressed", b === g)); const i = s.querySelector("figure img"); i.src = g.dataset.pic; i.alt = g.dataset.alt; s.querySelector("figcaption").textContent = g.dataset.say; }
});
$("#prev").onclick = () => show(cur - 1); $("#next").onclick = () => show(cur + 1); $("#nb").onclick = () => $("#notes").classList.toggle("on");
fit(); show((+location.hash.slice(1) || 1) - 1, false);
