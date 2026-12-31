"use strict";
(() => {
  const menu = document.getElementById("menu"), btn = document.getElementById("menuBtn");
  const ICON = {armour: "🛡", purse: "👛", referee: "⚖", council: "🏛", companions: "🧭", library: "📚", lighthouse: "🗼",
    throne: "👑", archive: "🗄", training: "🎯", backroom: "🚪"};
  const MARK = {ok: "✓", warn: "!", bad: "✕", none: "–", unbuilt: "◌"};
  const SAY = {ok: "fine", warn: "needs a look", bad: "in trouble", none: "no figures yet", unbuilt: "not built yet"};
  const MORE = {council: [["Boardroom votes", "#/boardroom"]], companions: [["Who is worth it", "#/workers"]]};
  const LEFT = ["throne", "armour", "referee", "council", "lighthouse", "training"], RIGHT = ["purse", "companions", "library", "backroom", "archive"];
  const MEASURES = [["false_done", "False “done”"], ["corrections_per_hour", "Your corrections per hour"], ["errors_after_compaction", "Errors after compaction"],
    ["compaction_summary_score", "Compaction summary score"], ["danger_fill", "Memory danger point"], ["cost_per_accepted_task", "Cost per accepted task"],
    ["loops", "Going in circles"], ["drift", "Drift"]];
  let arena = null, arenaAt = 0;

  const pct = v => (100 * v).toFixed(1) + "%";
  function measureText(key, m) {
    if (!m) return null;
    if (m.status) return "not scored yet";
    const v = m.value;
    if (v == null) return "–";
    if (["false_done", "loops", "drift"].includes(key)) return pct(v);
    if (key === "corrections_per_hour") return v.toFixed(2);
    if (key === "errors_after_compaction") return v + " per 100";
    if (key === "compaction_summary_score") return pct(v) + " kept";
    if (key === "cost_per_accepted_task" && m.usd_per_accepted != null) return (m.usd_exact_share === 1 ? "" : "≥ ") + K.usd(m.usd_per_accepted);
    return K.tokens(v) + " tokens";
  }
  function trend(m) {  // up or down against the week before, from the busiest model's weekly figures
    const by = m && m.per_model_by_week; if (!by) return "";
    const weeks = Object.values(by).sort((a, b) => Object.keys(b).length - Object.keys(a).length)[0] || {};
    const vals = Object.keys(weeks).sort().map(w => weeks[w]).map(x => x && typeof x === "object" ? (x.usd_per_accepted != null ? x.usd_per_accepted : x.value) : x).filter(x => x != null);
    if (vals.length < 2) return "";
    const [a, b] = vals.slice(-2);
    return b > a ? "↑" : b < a ? "↓" : "→";
  }

  function portrait() {  // Claude, the chair, on its throne: drawn like the map, nothing loaded
    const c = K.el("canvas", "chair"); c.width = 120; c.height = 150; c.setAttribute("aria-hidden", "true");
    const g = c.getContext("2d"), fill = (col, f) => { g.fillStyle = col; g.beginPath(); f(); g.fill(); };
    fill("#8A4A2A", () => g.roundRect(22, 14, 76, 120, 10));                          // the throne's back
    fill("#B07A3F", () => g.roundRect(30, 22, 60, 104, 7));
    fill("#7B5CC4", () => { g.moveTo(38, 132); g.lineTo(48, 72); g.lineTo(72, 72); g.lineTo(82, 132); });   // robe
    fill("#FAF3E3", () => { g.moveTo(48, 72); g.lineTo(60, 96); g.lineTo(72, 72); });
    fill("#F1C9A5", () => g.arc(60, 56, 15, 0, 7));                                       // head
    fill("#E0B23A", () => { g.moveTo(45, 44); for (const [x, y] of [[49, 30], [55, 39], [60, 27], [65, 39], [71, 30], [75, 44]]) g.lineTo(x, y); });  // crown
    fill("#5A3A1A", () => g.roundRect(14, 128, 92, 10, 3));
    return c;
  }

  function slotEl(x) {
    const box = K.el("div", "slot " + x.colour);
    const main = K.el(x.href ? "a" : "div", "slot-main");
    if (x.href) main.href = x.href;
    const head = K.el("div", "slot-head");
    head.append(K.el("span", "slot-icon", ICON[x.key] || "•"), K.el("b", null, x.name), K.el("span", "slot-mark", MARK[x.colour] || ""));
    main.append(head, K.el("div", "slot-part", x.part), K.el("div", "slot-fig", x.figure));
    main.setAttribute("aria-label", `${x.name}, ${x.part}: ${x.figure}; ${SAY[x.colour] || ""}${x.note ? ". " + x.note : ""}`);
    if (x.note) main.title = x.note;
    box.append(main);
    if (x.colour === "bad" && x.note) box.append(K.el("div", "slot-note", x.note));
    for (const [t, href] of MORE[x.key] || []) { const a = K.el("a", "slot-more", t + " ›"); a.href = href; box.append(a); }
    return box;
  }

  function statsEl() {
    const box = K.el("section", "stats"), m = (arena && arena.measures) || {};
    const head = K.el("a", "stats-head", "Arena · the eight measures ›"); head.href = "#/arena"; box.append(head);
    if (!arena) box.append(K.el("p", "note", "Loading…"));
    else if (arena.missing || !Object.keys(m).length) box.append(K.el("p", "note", "No figures yet: the Arena's measuring job isn't running on your server yet."));
    for (const [key, name] of MEASURES) {
      const v = measureText(key, m[key]), row = K.el("div", "stat" + (v == null ? " none" : ""));
      row.append(K.el("span", "stat-name", name), K.el("span", "stat-val", v == null ? "no figures yet" : v + (m[key].too_few ? " · few tasks" : "")),
        K.el("span", "stat-arrow", v == null ? "" : trend(m[key])));
      box.append(row);
    }
    return box;
  }

  function searchEl() {
    const wrap = K.el("div", "realm-search"), id = "realmFind";
    const lab = K.el("label", null, "Find a project, sunk ones too"); lab.htmlFor = id;
    const inp = K.el("input"); inp.id = id; inp.type = "search"; inp.autocomplete = "off";
    const out = K.el("div", "found");
    inp.oninput = () => {
      out.replaceChildren(); const q = inp.value.trim().toLowerCase(); if (!q) return;
      const s = K.summary || {}, seen = new Set(), hits = [];
      for (const p of s.projects || []) { seen.add(p.project); if (p.project.toLowerCase().includes(q)) hits.push([p.project, p.state === "shelved" || p.state === "sunk" ? "under, in the Archive" : K.country(p.country)]); }
      for (const n of (s.sunk && s.sunk.islands) || []) if (!seen.has(n) && n.toLowerCase().includes(q)) hits.push([n, "sunk: tests and scratch work"]);
      for (const [n, where] of hits.slice(0, 12)) { const a = K.el("a", null, n); a.href = "#/site/" + encodeURIComponent(n); a.append(K.el("small", null, " · " + where)); out.append(a); }
      if (!hits.length) out.append(K.el("span", "note", "No project by that name."));
    };
    wrap.append(lab, inp, out);
    return wrap;
  }

  function render() {
    const s = K.summary, R = s && s.realm;
    menu.replaceChildren();
    const top = K.el("div", "realm-top");
    const close = K.el("button", "plaque", "✕"); close.type = "button"; close.title = "Close the realm sheet"; close.setAttribute("aria-label", "Close the realm sheet");
    close.onclick = () => K.realm(false);
    top.append(K.el("h2", null, "The realm"), close);
    menu.append(top);
    if (!R) { menu.append(K.el("p", "note", "Loading the realm's health…")); return; }
    const by = Object.fromEntries(R.slots.map(x => [x.key, x]));
    const trouble = R.slots.filter(x => x.colour === "bad"), warn = R.slots.filter(x => x.colour === "warn"), unbuilt = R.slots.filter(x => x.colour === "unbuilt");
    const body = K.el("div", "realm-body");
    const left = K.el("div", "slots left"), right = K.el("div", "slots right"), mid = K.el("div", "realm-mid");
    for (const k of LEFT) if (by[k]) left.append(slotEl(by[k]));
    for (const k of RIGHT) if (by[k]) right.append(slotEl(by[k]));
    const glance = K.el("div", "glance");
    glance.append(K.el("div", trouble.length ? "g bad" : "g ok", trouble.length ? "In trouble: " + trouble.map(x => x.name).join(", ") : "No part in trouble"),
      K.el("div", "g " + (by.purse ? by.purse.colour : "none"), by.purse ? "Spending: " + by.purse.figure : "Spending: no figures yet"),
      K.el("div", "g " + (warn.length ? "warn" : "none"), warn.length ? "Needs a look: " + warn.map(x => x.name).join(", ")
        : unbuilt.length ? `${unbuilt.length} part${unbuilt.length === 1 ? "" : "s"} not built yet` : "Nothing else needs a look"));
    mid.append(portrait(), K.el("div", "chair-name", "Claude · the chair"), glance);
    body.append(left, mid, right, statsEl());
    menu.append(body);
    if (unbuilt.length) { const low = K.el("div", "slots unbuilt"); for (const x of unbuilt) low.append(slotEl(x)); menu.append(K.el("h3", null, "Not built yet"), low); }
    const bar = K.el("div", "realm-plaques");
    const feed = K.el("a", "plaque", "Live feed"); feed.href = "#/feed";
    const onPhone = location.hash.startsWith("#/phone");
    const sw = K.el("a", "plaque", onPhone ? "World map" : "Phone view"); sw.href = onPhone ? "#/map" : "#/phone";
    sw.onclick = () => localStorage.setItem("kingdom.view", onPhone ? "map" : "phone");
    const form = K.el("form"); form.method = "post"; form.action = "/logout";
    const out = K.el("button", "plaque", "Sign out"); out.type = "submit"; form.append(out);
    bar.append(searchEl(), feed, sw, form);
    menu.append(bar);
  }

  K.realm = open => {
    const show = open == null ? menu.hidden : open;
    menu.hidden = !show; btn.setAttribute("aria-expanded", String(show));
    if (!show) { btn.focus(); return; }
    K.unpop(); menu.style.top = Math.round(document.getElementById("bar").getBoundingClientRect().bottom) + "px"; render();  // under the bar, even when it wraps on a phone
    const first = menu.querySelector(".slot-main[href]"); if (first) first.focus();
    if (Date.now() - arenaAt > 60000) {
      arenaAt = Date.now();
      K.json("/api/arena").then(a => { arena = a; if (!menu.hidden) render(); }).catch(() => { arena = {missing: true}; });
    }
  };
  K.on(kind => { if (kind === "summary" && !menu.hidden && !menu.contains(document.activeElement)) render(); });
})();
