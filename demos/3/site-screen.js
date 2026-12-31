"use strict";
(() => {
  let root, project, chat, events = [], cv, g, floors = [], workers = [], replay = null, off = null, hl = null, timer = 0;
  const FLOOR_H = 34, LOOK = {solid: "Solid: no failed calls", cracked: "Cracked: some calls failed, or the referee's strong review found something wrong", fire: "Needs you now", scaffold: "Being built now"};
  const badCheck = e => e.kind === "check" && (e.detail || {}).result === "fail" && +((e.detail || {}).level || 0) >= 4;
  const needs = () => new Map(((K.summary || {}).needs_you || []).map(n => [n.chat, n.why]));

  function chats() {
    const by = new Map();
    for (const e of events) {
      if (!e.chat) continue;
      const c = by.get(e.chat) || {chat: e.chat, first: e.at, last: e.at, n: 0, title: "", failed: 0, refused: 0, replayed: 0};
      c.last = e.at; c.n++; if (K.isReplay(e)) c.replayed++; if (e.kind === "ask" && !c.title) c.title = e.summary;
      if (e.kind === "failed") c.failed++; if (e.kind === "refused") c.refused++;
      by.set(e.chat, c);
    }
    return [...by.values()].sort((a, b) => b.last.localeCompare(a.last));
  }

  function build(evs) {
    floors = []; let cur = null;
    for (const e of evs) {
      if (e.kind === "ask" || !cur) {
        cur = {ask: e.kind === "ask" ? e.summary : "Work before the first recorded ask", at: e.at, evs: [], steps: 0, failed: 0, refused: 0, agents: new Set(), handoffs: 0, tin: 0, tout: 0, end: e.at, compacts: 0, badChecks: 0, replay: K.isReplay(e)};
        floors.push(cur);
      }
      cur.evs.push(e); cur.end = e.at; cur.agents.add(e.agent || "");
      if (e.kind === "step") cur.steps++; if (e.kind === "failed") cur.failed++; if (e.kind === "refused") cur.refused++; if (e.kind === "handoff") cur.handoffs++; if (e.kind === "compact") cur.compacts++; if (badCheck(e)) cur.badChecks++;
      cur.tin += e.tokens_in || 0; cur.tout += e.tokens_out || 0;
    }
    const lastAt = evs.length ? new Date(evs[evs.length - 1].at).getTime() : 0, active = K.nowMs() - lastAt < 600000;
    const why = replay == null ? needs().get(chat) : null;  // the fire is on the latest floor, now
    floors.forEach((f, i) => { const top = i === floors.length - 1;
      f.why = top ? why : null; f.look = f.why ? "fire" : (top && active) ? "scaffold" : (f.failed || f.badChecks) ? "cracked" : "solid"; });
    const ws = new Map();
    for (const e of evs) {
      const id = e.agent || "";
      const w = ws.get(id) || {id, name: id ? "Helper " + id.slice(0, 7) : "Lead (the chat itself)", steps: 0, failed: 0, refused: 0, tin: 0, tout: 0, first: e.at, last: e.at, models: new Set(), firstStep: ""};
      w.last = e.at; if (e.kind === "step") { w.steps++; if (!w.firstStep) w.firstStep = e.summary; }
      if (e.kind === "failed") w.failed++; if (e.kind === "refused") w.refused++;
      w.tin += e.tokens_in || 0; w.tout += e.tokens_out || 0; if (e.model) w.models.add(e.model);
      ws.set(id, w);
    }
    workers = [...ws.values()].sort((a, b) => (a.id ? 1 : 0) - (b.id ? 1 : 0) || a.first.localeCompare(b.first));
  }

  function draw() {
    const all = events.filter(e => e.chat === chat);
    const upto = replay == null ? all : all.slice(0, replay + 1);
    build(upto);
    const n = floors.length, gw = Math.max(520, root.querySelector(".yard").clientWidth - 4);
    const H = Math.max(320, n * FLOOR_H + 150), W = gw;
    cv.width = W; cv.height = H;
    g.fillStyle = "#8FC06A"; g.fillRect(0, 0, W, H); g.fillStyle = "#C9AE7E"; g.fillRect(0, H - 40, W, 40);
    const bw = Math.min(460, Math.max(300, W * .62)), bx = 20, base = H - 40;
    floors.forEach((f, i) => {
      const y = base - (i + 1) * FLOOR_H, lit = hl == null || f.agents.has(hl);
      g.globalAlpha = lit ? 1 : .35;
      g.fillStyle = f.look === "scaffold" ? "#B5D39A" : "#EBDDBB"; g.fillRect(bx, y + 1, bw, FLOOR_H - 2);
      g.fillStyle = f.look === "fire" ? "#E24B4A" : f.look === "cracked" ? "#B07A3F" : f.look === "scaffold" ? "#C27A3A" : "#9A2F55"; g.fillRect(bx, y + 1, 6, FLOOR_H - 2);
      if (f.look === "scaffold") { g.strokeStyle = "#8A6B4A"; g.lineWidth = 1; for (let q = 0; q <= 6; q++) { g.beginPath(); g.moveTo(bx + q * bw / 6, y); g.lineTo(bx + q * bw / 6, y + FLOOR_H); g.stroke(); } }
      if (f.look === "cracked") { g.strokeStyle = "#3E2A1A"; g.lineWidth = 1; g.beginPath(); g.moveTo(bx + bw - 40, y + 3); g.lineTo(bx + bw - 30, y + 11); g.lineTo(bx + bw - 36, y + 19); g.stroke(); }  // above the step count
      if (f.look === "fire") for (let q = 0; q < 3; q++) { g.fillStyle = q % 2 ? "#EF9F27" : "#E24B4A"; g.beginPath(); g.moveTo(bx + bw - 88 + q * 8, y + FLOOR_H - 4); g.quadraticCurveTo(bx + bw - 86 + q * 8, y + 2, bx + bw - 82 + q * 8, y + FLOOR_H - 4); g.fill(); }
      g.fillStyle = "#9ec3e6"; g.fillRect(bx + 16, y + 9, 12, 9); g.fillRect(bx + bw - 60, y + 9, 12, 9);
      if (f.refused && f.look !== "fire") { const mx = bx + bw - 108, my = y + FLOOR_H / 2; g.fillStyle = "#C0392B"; g.beginPath(); g.arc(mx, my, 6, 0, 7); g.fill(); g.fillStyle = "#fff"; g.fillRect(mx - 3.6, my - 1.2, 7.2, 2.4); }
      if (f.compacts) { const cx = bx + bw + 14, cy = y + FLOOR_H - 6; g.fillStyle = "#6B4A2E"; g.fillRect(cx - 7, cy, 14, 3); g.fillStyle = "#EF9F27"; g.beginPath(); g.moveTo(cx - 5, cy); g.quadraticCurveTo(cx, cy - 16, cx + 5, cy); g.fill(); g.fillStyle = "#E24B4A"; g.beginPath(); g.moveTo(cx - 2, cy); g.quadraticCurveTo(cx, cy - 9, cx + 2, cy); g.fill(); }
      g.font = "12px system-ui,sans-serif"; g.fillStyle = "#2C2C2A"; g.textAlign = "left";
      let label = K.short(f.ask, 200); while (label.length > 3 && g.measureText(label).width > bw - 152) label = label.slice(0, -2) + "…";  // clear of the no-entry sign
      g.fillText(label, bx + 36, y + 21);
      g.font = "10.5px system-ui,sans-serif"; g.fillStyle = "#5F5E5A"; g.textAlign = "right";
      g.fillText(`${f.steps} steps${f.failed ? " · " + f.failed + " failed" : ""}`, bx + bw - 8, y + 30);
      g.globalAlpha = 1; f.box = [bx, y, bw, FLOOR_H];
    });
    if (n) { g.fillStyle = "#9A2F55"; g.fillRect(bx - 4, base - n * FLOOR_H - 8, bw + 8, 8); }
    const wx0 = bx + bw + 50, gap = Math.min(90, (W - wx0 - 30) / Math.max(1, workers.length)), named = gap >= 46;
    workers.forEach((w, i) => {
      const x = wx0 + i * gap, y = base - 2; w.box = [x - 14, y - 34, 28, 40];
      g.globalAlpha = hl == null || hl === w.id ? 1 : .45;
      g.fillStyle = w.id ? "#4E7A2A" : "#C27A3A"; g.fillRect(x - 5, y - 18, 10, 14); g.fillStyle = "#F2C29B"; g.fillRect(x - 4, y - 26, 8, 8);
      g.fillStyle = "#3E2A1A"; g.fillRect(x - 5, y - 4, 4, 4); g.fillRect(x + 1, y - 4, 4, 4);
      if (w.refused) { g.fillStyle = "#E24B4A"; g.beginPath(); g.arc(x + 9, y - 30, 4, 0, 7); g.fill(); }
      g.font = "10px system-ui,sans-serif"; g.fillStyle = "#2C2C2A"; g.textAlign = "center"; if (named || !w.id) g.fillText(w.id ? w.id.slice(0, 7) : "Lead", x, y + 14);
      if (w.id && workers[0] && !workers[0].id) {
        const lx = wx0; g.strokeStyle = "#3B6D11"; g.setLineDash([4, 3]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(lx, y - 30); g.quadraticCurveTo((lx + x) / 2, y - 60 - i * 4, x, y - 30); g.stroke(); g.setLineDash([]);
      }
      g.globalAlpha = 1;
    });
    if (!named && workers.some(w => w.id)) { g.font = "10px system-ui,sans-serif"; g.fillStyle = "#2C2C2A"; g.textAlign = "right";
      g.fillText(`${workers.filter(w => w.id).length} helpers: point at one for its name`, W - 10, base + 26); }
    board(all);
  }

  function board(all) {
    const b = root.querySelector(".foreman"); b.replaceChildren();
    const steps = all.filter(e => e.kind === "step").length, failed = all.filter(e => e.kind === "failed").length, refused = all.filter(e => e.kind === "refused").length;
    const tin = all.reduce((s, e) => s + (e.tokens_in || 0), 0), tout = all.reduce((s, e) => s + (e.tokens_out || 0), 0);
    const helpers = new Set(all.map(e => e.agent).filter(Boolean)).size, models = [...new Set(all.map(e => e.model).filter(Boolean))];
    let wait = 0; for (let i = 1; i < all.length; i++) if (all[i].kind === "ask" && !all[i].agent) { let j = i - 1; while (j >= 0 && all[j].agent) j--; if (j >= 0 && all[j].kind === "reply") wait += new Date(all[i].at) - new Date(all[j].at); }
    const span = all.length ? new Date(all[all.length - 1].at) - new Date(all[0].at) : 0;
    const mins = ms => ms >= 3600000 ? (ms / 3600000).toFixed(1) + " h" : Math.round(ms / 60000) + " min";
    b.append(K.el("h3", null, "Foreman's board"));
    const ul = K.el("ul");
    for (const t of [`From ${K.when(all[0] ? all[0].at : "")} to ${K.when(all.length ? all[all.length - 1].at : "")} (${mins(span)})`,
      `${floors.length} asks · ${steps} steps · ${helpers} helper${helpers === 1 ? "" : "s"}`,
      `${failed} failed calls · ${refused} refused` + (all.some(e => e.kind === "compact") ? ` · ${all.filter(e => e.kind === "compact").length} memory compactions (campfires)` : ""),
      `Tokens: ${K.tokens(tin)} in, ${K.tokens(tout)} out` + (models.length ? " · " + models.join(", ") : ""),
      `Between Claude's reply and your next ask: ${mins(wait)}`]) ul.append(K.el("li", null, t));
    if (all.length && all.every(K.isReplay)) b.append(K.el("p", "rnote", "Replayed history: this chat was rebuilt from its transcript by the replay, not seen live."));
    b.append(ul, K.el("p", "note", "Cost in dollars, rework and comparisons with similar past teams need cost, work and check events; none recorded for this chat yet."));
    const bp = root.querySelector(".blueprints"); bp.replaceChildren(K.el("h3", null, "Blueprint room"));
    const decs = events.filter(e => e.kind === "decision");
    if (!decs.length) bp.append(K.el("p", "note", "No whiteboard decisions recorded for this project yet."));
    for (const d of decs.slice(-8).reverse()) { const a = K.el("a", "go", `${K.when(d.at)} · ${K.short((d.detail || {}).title || d.summary, 60)} ›`); a.href = "#/whiteboard"; bp.append(a); }
  }

  function render() {
    const list = chats();
    if (!chat || !list.some(c => c.chat === chat)) chat = list.length ? list[0].chat : null;
    const street = root.querySelector(".street"), need = needs(); street.replaceChildren();
    for (const c of list.slice(0, 30)) {
      const why = need.get(c.chat), a = K.el("a", "sign" + (c.chat === chat ? " on" : "") + (why ? " fire" : ""), "");
      if (why) a.title = "Needs you: " + why;
      a.href = "#/site/" + encodeURIComponent(project) + "/" + encodeURIComponent(c.chat);
      a.append(K.el("b", null, K.short(c.title || "(no ask recorded)", 40)), K.el("small", null, `${K.when(c.last)} · ${c.n} events`));
      if (c.replayed === c.n) a.lastChild.append(K.el("span", "rtag", "replay")); else if (c.replayed) a.lastChild.append(K.el("span", "rtag", "part replay"));
      street.append(a);
    }
    if (list.length > 30) street.append(K.el("span", "note", `+${list.length - 30} older chats`));
    const yard = root.querySelector(".yard");
    if (!chat) { yard.replaceChildren(K.empty("No chats here yet", "This project has no events with a chat attached.")); return; }
    if (!yard.contains(cv)) yard.replaceChildren(cv);
    const all = events.filter(e => e.chat === chat), sl = root.querySelector(".replay input");
    sl.max = Math.max(0, all.length - 1); if (replay == null) sl.value = sl.max;
    root.querySelector(".replay output").textContent = replay == null ? "now" : K.when(all[replay] ? all[replay].at : "");
    draw();
  }

  function load() {
    return K.query({project, limit: 5000}).then(d => {
      events = d.events;
      root.querySelector(".trunc").textContent = d.truncated ? `Showing the latest ${d.events.length.toLocaleString()} of ${d.total.toLocaleString()} events.` : "";
      if (!events.length) { root.querySelector(".yard").replaceChildren(K.empty("Nothing recorded for " + project, "No events carry this project name.")); return; }
      render();
    });
  }

  function hitAt(e) {
    const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * cv.width / r.width, y = (e.clientY - r.top) * cv.height / r.height;
    const inb = b => b && x >= b[0] && x <= b[0] + b[2] + 26 && y >= b[1] && y <= b[1] + b[3];
    return {w: workers.find(w => inb(w.box)), f: floors.find(f => inb(f.box))};
  }

  K.screens.site = {
    title: args => "Construction site · " + decodeURIComponent(args[0] || ""),
    crumbs: args => [["World", "#/"], [decodeURIComponent(args[0] || ""), null]],
    mount(el, args) {
      project = decodeURIComponent(args[0] || ""); chat = args[1] ? decodeURIComponent(args[1]) : null; replay = null; hl = null;
      root = K.el("div", "site");
      root.innerHTML = '<nav class="street" aria-label="Chats in this project"></nav><div class="siteBody"><div class="yardWrap"><div class="yard"></div>' +
        '<label class="replay">Replay <input type="range" min="0" value="0"><output>now</output></label><p class="note legend"></p><p class="note trunc"></p></div>' +
        '<aside><section class="card foreman"></section><section class="card blueprints"></section></aside></div>';
      root.querySelector(".yard").append(K.el("p", "note loading", "Loading this project's events…"));
      root.querySelector(".legend").textContent = "Floors are your asks, bottom up; each holds the work done until your next ask. Purple edge: solid. Brown edge and a crack: some calls failed, or the referee's strong review found something wrong. A red no-entry sign: a call was blocked there, and the chat worked around it. Flames on the top floor, and a red border on its tab above: this chat needs you now. Scaffolding: being built now. A campfire on the right: memory was compacted there. Hover a worker to light up the floors it worked on; click a floor for its steps.";
      el.append(root);
      cv = K.el("canvas"); cv.setAttribute("aria-label", "The chosen chat as a building, one floor per ask"); g = cv.getContext("2d");
      const sl = root.querySelector(".replay input");
      sl.addEventListener("input", () => { replay = +sl.value >= +sl.max ? null : +sl.value; render(); });
      cv.addEventListener("pointermove", e => {
        const h = hitAt(e), id = h.w ? h.w.id : null;
        if (id !== hl) { hl = id; draw(); }
        if (h.w) K.tip(e.clientX, e.clientY, `${h.w.name}: ${h.w.steps} steps, ${h.w.failed} failed, ${h.w.refused} refused, ${K.tokens(h.w.tout)} tokens out${h.w.models.size ? " · " + [...h.w.models].join(", ") : ""}${h.w.firstStep ? " · first step: " + K.short(h.w.firstStep, 60) : ""}`);
        else if (h.f) K.tip(e.clientX, e.clientY, `${h.f.why ? "Needs you: " + h.f.why : LOOK[h.f.look]}${h.f.refused ? ` · blocked ${h.f.refused} time${h.f.refused === 1 ? "" : "s"}` : ""} · ${h.f.steps} steps · ${K.when(h.f.at)}${h.f.compacts ? ` · campfire: memory compacted ${h.f.compacts}×` : ""}${h.f.replay ? " · replayed history" : ""}`);
        else K.tip();
        cv.classList.toggle("pointer", !!(h.w || h.f));
      });
      cv.addEventListener("pointerleave", () => { K.tip(); if (hl != null) { hl = null; draw(); } });
      cv.addEventListener("click", e => {
        const h = hitAt(e); if (!h.f) return; const f = h.f;
        K.pop(e.clientX, e.clientY, p => {
          p.append(K.h(K.short(f.ask, 120)), K.el("div", "note", `${K.when(f.at)}${f.replay ? " · replayed history" : ""} · ${f.why ? "Needs you: " + f.why : LOOK[f.look]}${f.refused ? ` · blocked ${f.refused}×` : ""} · ${K.tokens(f.tout)} tokens out`));
          const ol = K.el("ol", "steps");
          for (const ev of f.evs.slice(0, 80)) { const li = K.el("li", ev.kind); li.append(K.el("span", "k", ev.kind), document.createTextNode(K.short(ev.summary, 140) + (ev.agent ? " · helper " + ev.agent.slice(0, 7) : "") + (ev.kind === "compact" && ev.detail ? ` (${K.tokens(ev.detail.pre_tokens)} → ${K.tokens(ev.detail.post_tokens)} tokens)` : ""))); ol.append(li); }
          p.append(ol); if (f.evs.length > 80) p.append(K.el("div", "note", `+${f.evs.length - 80} more`));
        });
      });
      off = K.on((kind, evs) => {
        if (kind === "events" && evs.some(e => e.project === project)) { clearTimeout(timer); timer = setTimeout(load, 1500); }
        if (kind === "summary" && events.length) render();  // a chat may have started or stopped needing you
      });
      addEventListener("resize", render);
      return load();
    },
    unmount() { if (off) off(); clearTimeout(timer); removeEventListener("resize", render); K.tip(); },
  };
})();
