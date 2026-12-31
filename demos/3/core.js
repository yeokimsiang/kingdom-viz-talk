"use strict";
const K = {
  screens: {}, summary: null, recent: [], last: 0, seen: null, skew: 0, listeners: new Set(),
  STALE: 60,
  COUNTRY: {personal: "Personal", clientwork: "Client work", nightschool: "Night school", unknown: "Not labelled yet"},
};

K.el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
K.esc = s => String(s == null ? "" : s);
K.country = c => K.COUNTRY[c] || c || "Not labelled yet";
K.when = iso => {
  const d = new Date(iso); if (isNaN(d)) return "";
  const t = d.toLocaleTimeString([], {hour: "2-digit", minute: "2-digit"});
  return d.toDateString() === new Date().toDateString() ? t : d.toLocaleDateString([], {day: "numeric", month: "short"}) + " " + t;
};
K.nowMs = () => Date.now() - K.skew;
K.ago = iso => {
  const s = Math.max(0, Math.round((K.nowMs() - new Date(iso).getTime()) / 1000));
  if (s < 90) return s + " s ago"; if (s < 5400) return Math.round(s / 60) + " min ago";
  if (s < 172800) return Math.round(s / 3600) + " h ago"; return Math.round(s / 86400) + " days ago";
};
K.short = (s, n) => { s = K.esc(s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
K.num = n => (n || 0).toLocaleString();
K.tokens = n => n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "k" : String(n || 0);
K.usd = n => { n = n || 0; return "$" + (n > 0 && n < 0.01 ? n.toFixed(4) : n.toFixed(2)); };

K.replay = localStorage.getItem("kingdom.replay") !== "off";
K.isReplay = e => !!(e && (e.replay === true || e.source === "replay"));
K.rmark = e => K.isReplay(e) ? " · replay" : "";
K.withReplay = url => (!K.replay && /^\/api\/(summary|query|hall)/.test(url)) ? url + (url.includes("?") ? "&" : "?") + "replay=0" : url;
K.paintReplay = () => {
  const chip = document.getElementById("replayChip"), r = K.summary && K.summary.replay;
  chip.classList.toggle("on", K.replay && !!(r && r.included));
  chip.textContent = !r ? "history…" : !r.available ? "live only (no replay store)" : K.replay ? `incl. ${K.num(r.events)} replayed events` : "live only · replay hidden";
};
K.json = url => fetch(K.withReplay(url), {credentials: "same-origin"}).then(r => {
  if (r.status === 401) { location.href = "#/map"; throw new Error("signed out"); }
  return r.json();
});
K.query = params => K.json("/api/query?" + new URLSearchParams(params).toString());

K.lastLooked = () => localStorage.getItem("kingdom.lastLooked") || new Date(K.nowMs() - 86400000).toISOString();
K.caughtUp = () => { localStorage.setItem("kingdom.lastLooked", new Date(K.nowMs()).toISOString()); K.refresh(); };

let refreshing = null, again = false;
K.refresh = () => {
  if (refreshing) { again = true; return refreshing; }
  refreshing = K.json("/api/summary?since=" + encodeURIComponent(K.lastLooked())).then(s => {
    K.summary = s; K.note(s); K.paintReplay(); K.listeners.forEach(f => { try { f("summary", s); } catch (e) { console.error(e); } });
  }).catch(e => console.warn("summary not loaded:", e.message)).finally(() => {
    refreshing = null; if (again) { again = false; setTimeout(K.refresh, 3000); }
  });
  return refreshing;
};
setInterval(K.refresh, 30000);

K.note = data => {
  if (data.collector_seen) K.seen = new Date(data.collector_seen);
  if (data.now) K.skew = Date.now() - new Date(data.now).getTime();
  K.tick();
};
K.on = f => { K.listeners.add(f); return () => K.listeners.delete(f); };

K.tick = () => {
  const fresh = document.getElementById("fresh");
  if (!K.seen) { fresh.textContent = "no data yet"; fresh.classList.add("stale"); return; }
  const s = Math.max(0, Math.round((K.nowMs() - K.seen.getTime()) / 1000));
  K.staleFor = s;
  fresh.textContent = s < 3600 ? `updated ${s} second${s === 1 ? "" : "s"} ago` : `updated ${K.ago(K.seen.toISOString())}`;
  fresh.classList.toggle("stale", s > K.STALE);
  if (s > K.STALE) fresh.textContent += " · collector quiet";
};
setInterval(K.tick, 1000);

K.take = (data, isNew) => {
  for (const ev of data.events || []) { K.recent.push(ev); K.last = Math.max(K.last, ev.id); }
  if (K.recent.length > 1500) K.recent.splice(0, K.recent.length - 1500);
  K.note(data);
  if (isNew && data.events && data.events.length) {
    K.listeners.forEach(f => { try { f("events", data.events); } catch (e) { console.error(e); } });
    K.refresh();
  }
};
K.connect = () => {};  // snippet: no live stream
K.start = () => K.json("/api/events?after=0").then(d => { K.take(d, false); K.connect(); }).catch(() => {});

let lastPing = Date.now();
for (const t of ["click", "keydown", "wheel", "touchstart"]) addEventListener(t, () => {
  if (Date.now() - lastPing > 60000) { lastPing = Date.now(); fetch("/api/active", {method: "POST"}).then(r => { if (r.status === 401) location.href = "#/map"; }); }
}, {passive: true});

K.pop = (x, y, build) => {
  const pop = document.getElementById("pop");
  pop.replaceChildren(); pop.className = "pop";
  const close = K.el("button", "x", "×"); close.type = "button"; close.title = "Close"; close.onclick = K.unpop;
  pop.append(close); build(pop); pop.hidden = false;
  const W = innerWidth, H = innerHeight, pw = pop.offsetWidth, ph = pop.offsetHeight;
  let left = x + 14, top = y - 10;
  if (left + pw > W - 6) left = x - pw - 14;
  if (top + ph > H - 6) top = H - ph - 6;
  pop.style.left = Math.max(6, left) + "px"; pop.style.top = Math.max(50, top) + "px";
  K.popOpenedAt = Date.now();
};
K.unpop = () => { document.getElementById("pop").hidden = true; };
addEventListener("keydown", e => {  // Esc closes a pop-up, then the realm sheet (focus goes back to ☰)
  if (e.key !== "Escape") return;
  const pop = document.getElementById("pop"), menu = document.getElementById("menu");
  if (!pop.hidden) K.unpop(); else if (!menu.hidden && K.realm) K.realm(false);
});
addEventListener("pointerdown", e => {
  const pop = document.getElementById("pop");
  if (!pop.hidden && !pop.contains(e.target) && Date.now() - (K.popOpenedAt || 0) > 50 && !e.target.closest("[data-keep-pop]")) K.unpop();
});
K.tip = (x, y, text) => {
  const tip = document.getElementById("tip");
  if (!text) { tip.hidden = true; return; }
  tip.textContent = text; tip.hidden = false;
  tip.style.left = Math.min(x + 12, innerWidth - tip.offsetWidth - 6) + "px"; tip.style.top = Math.max(48, y - 34) + "px";
};
K.link = (text, href) => { const a = K.el("a", "go", text + " ›"); a.href = href; a.onclick = K.unpop; return a; };
K.h = (text, cls) => K.el("div", cls || "h", text);

K.empty = (title, why, shape) => {
  const box = K.el("section", "empty");
  box.append(K.el("h2", null, title), K.el("p", null, why));
  if (shape) { const p = K.el("p", "shape"); p.append("Each event it needs looks like: ", K.el("code", null, shape)); box.append(p); }
  return box;
};

K.glanceStrip = name => {
  const box = K.el("section", "gstrip"); box.setAttribute("aria-label", "At a glance");
  const MARK = {ok: "✓", warn: "!", bad: "✕", none: "–"}, SAY = {ok: "fine", warn: "look at this", bad: "trouble", none: "not recorded"};
  const pic = p => {
    if (!p) return null;
    const w = K.el("div", "gpic " + p.type); w.setAttribute("aria-hidden", "true");
    if (p.type === "meter") {
      const max = +p.max || 0, share = max > 0 ? Math.min(1, (+p.value || 0) / max) : 0;
      const bar = K.el("div", "gmeter"), fill = K.el("span", p.good ? (share >= .5 ? "ok" : "warn") : share >= 1 ? "bad" : share >= .8 ? "warn" : "ok");
      fill.style.width = (100 * share).toFixed(1) + "%"; bar.append(fill);
      if (p.pace != null) { const t = K.el("i", "pace"); t.style.left = (100 * Math.min(1, +p.pace)).toFixed(1) + "%"; t.title = "the month's pace"; bar.append(t); }
      w.append(bar);
    } else if (p.type === "spark") {
      const vals = p.values || [], max = Math.max(0, ...vals);
      for (const v of vals) { const b = K.el("span"); b.style.height = (max > 0 ? Math.max(8, 100 * v / max) : 8).toFixed(0) + "%"; if (!v) b.className = "zero"; w.append(b); }
    } else if (p.type === "dots") {
      for (const d of p.dots || []) { const s = K.el("span", "dot " + (d.tone || "none")); s.title = d.label || ""; w.append(s); }
    } else if (p.type === "bars") {
      const max = Math.max(0, ...(p.bars || []).map(b => +b.value || 0));
      for (const b of p.bars || []) { const l = K.el("div", "gbar"); const f = K.el("span"); f.style.width = (max > 0 ? 100 * b.value / max : 0).toFixed(1) + "%"; l.append(f, K.el("em", null, b.label)); w.append(l); }
    } else if (p.type === "count") {
      w.append(K.el("b", p.value ? "n" : "n zero", String(p.value || 0)));
    }
    return w;
  };
  const draw = s => {
    const g = s && s.glance;
    box.replaceChildren();
    if (!g) return;
    if (g.error) { box.append(K.el("p", "note", "The glance strip couldn't be worked out: " + g.error)); return; }
    for (const t of g[name] || []) {
      const tile = K.el("div", "gtile " + t.tone);
      const head = K.el("div", "gq"); const m = K.el("span", "gmark", MARK[t.tone] || "–"); m.setAttribute("aria-label", SAY[t.tone] || "");
      head.append(m, K.el("span", null, t.q));
      tile.append(head);
      const p = pic(t.pic); if (p) tile.append(p);
      tile.append(K.el("div", "ga", t.a));
      box.append(tile);
    }
  };
  draw(K.summary);
  const off = K.on((kind, s) => { if (!box.isConnected && box.dataset.shown) { off(); return; } if (kind === "summary") draw(s); });
  requestAnimationFrame(() => { box.dataset.shown = "1"; });
  return box;
};

document.getElementById("replayChip").addEventListener("click", () => {
  K.replay = !K.replay; localStorage.setItem("kingdom.replay", K.replay ? "on" : "off");
  K.refresh().then(() => dispatchEvent(new HashChangeEvent("hashchange")));
});

