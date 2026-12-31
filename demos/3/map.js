"use strict";
(() => {
  const TERR = {  // world-space rectangles: a soft tint and one name banner each; the angle of its quay
    clientwork: {r: [20, 40, 400, 430], tint: "rgba(232,170,120,.18)", quay: Math.PI},
    nightschool: {r: [700, 40, 380, 430], tint: "rgba(150,190,120,.20)", quay: 0},
    personal: {r: [40, 520, 880, 240], tint: "rgba(120,160,220,.18)", quay: Math.PI / 2},
  };
  const KR = {rx: 112, ry: 84};  // the kingdom's wall
  const STATE = {scaffold: "Being built now (active in the last 10 min)", fire: "Needs you: a failed strong review you haven't answered, or stuck on a block",
    fog: "Not checked yet (no enforcer checks exist yet)", flag: "Checked and passed", quiet: "Untouched 7+ days"};
  const RANK = {fire: 6, scaffold: 3, quiet: 2, fog: 1, flag: 0};
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let root, cv, g, W = 900, H = 600, k = 1, tx = 0, ty = 0, fr = 0, raf = 0, anim = null;
  let WORLD = [1100, 780], KING = {x: 550, y: 300}, ARCH = {x: 1030, y: 660}, ISL = [], BOATS = [], SHELVED = [], hits = [];
  let DV = {out: [], helmets: [], more: 0};  // the diver: this frame's poses from the summary
  const DX = -(KR.rx + 3) * .72, DY = (KR.ry + 3) * .7;  // where the diver rests, on the kingdom's south-west shore
  let L = "mid", lx = 0, ly = 0, gy = 0;  // this frame's zoom level, and where the lighthouse and guard house stand
  let fitted = false, overlays = {};

  const S = (x, y) => [x * k + tx, y * k + ty];
  function txt(t, x, y, o = {}) { g.font = (o.b ? "600 " : "") + (o.s || 11) + "px system-ui,sans-serif"; g.fillStyle = o.c || "#2C2C2A"; g.textAlign = o.a || "left"; g.fillText(t, x, y); }
  function tw(t, s, b) { g.font = (b ? "600 " : "") + s + "px system-ui,sans-serif"; return g.measureText(t).width; }
  function label(t, x, y, o = {}) {
    const s = o.s || 10.5, w = tw(t, s, o.b), lx = x - w / 2;
    if (o.max && w > o.max) { let s2 = t; while (s2.length > 2 && tw(s2 + "…", s, o.b) > o.max) s2 = s2.slice(0, -1); return label(s2 + "…", x, y, {...o, max: 0}); }
    g.fillStyle = o.bg || "rgba(250,243,227,.94)"; g.beginPath(); g.roundRect(lx - 3, y - s, w + 6, s + 4, 3); g.fill();
    txt(t, lx, y, {s, b: o.b, c: o.c});
  }

  function layout(sum) {
    const ax = Math.max(1, Math.min(1.8, (W / Math.max(300, H)) / (1100 / 780)));
    WORLD = [1100 * ax, 780]; KING = {x: 550 * ax, y: 300}; ARCH = {x: (1100 * ax) - 70, y: 700};
    const by = {clientwork: [], nightschool: [], personal: []};
    const four = new Date(K.nowMs()); if (four.getHours() < 4) four.setDate(four.getDate() - 1); four.setHours(4, 0, 0, 0);
    SHELVED = [];
    for (const p of (sum && sum.projects) || []) {
      const under = p.state === "shelved" || p.state === "sunk";
      if (under) SHELVED.push(p);
      if (!by[p.country]) continue;  // unlabelled work: not drawn, the card counts it
      if (!under) by[p.country].push(p);
      else if ((p.state === "sunk" ? new Date(p.sunk_at) : new Date(new Date(p.last_at).getTime() + 30 * 864e5)) >= four) by[p.country].push({...p, ghost: true});
    }
    ISL = []; BOATS = [];
    for (const [key, T] of Object.entries(TERR)) {
      T.R = T.r.map((v, q) => q % 2 === 0 ? v * ax : v);
      const list = by[key].slice().sort((a, b) => a.first_at < b.first_at ? -1 : a.first_at > b.first_at ? 1 : a.project.localeCompare(b.project));
      T.count = list.filter(p => !p.ghost).length; T.home = []; T.stack = null;
      T.q = [KING.x + Math.cos(T.quay) * (KR.rx + 4), KING.y + Math.sin(T.quay) * (KR.ry + 4)];
      const [rx, ry, rw, rh] = T.R, n = list.length;
      if (!n) continue;
      const cols = Math.max(Math.ceil(Math.sqrt(n * rw / rh)), Math.ceil(n / Math.max(1, Math.floor((rh - 50) / 110))));
      const rows = Math.ceil(n / cols), cw = rw / cols, ch = (rh - 50) / rows;
      list.forEach((p, i) => {
        if (p.ghost) return;
        const c = i % cols, r = Math.floor(i / cols);
        const sz = Math.min(1.8, 0.35 + 0.4 * Math.log10(Math.max(1, p.events)));
        const rad = Math.min(16 + 20 * sz, cw * 0.36, ch * 0.42);
        const st = p.buildings.map(b => b.state).sort((a, b) => RANK[b] - RANK[a])[0] || "fog";
        const I = {p, t: key, cw, x: rx + (c + 0.5) * cw + (rows > 1 && r % 2 ? 8 : -8), y: ry + 38 + (r + 0.5) * ch, rad, sz, st};
        const qx = T.q[0] + Math.cos(T.quay) * 20, qy = T.q[1] + Math.sin(T.quay) * 20, a = Math.atan2(qy - I.y, qx - I.x);
        const sx = I.x + Math.cos(a) * (I.rad + 4), sy = I.y + Math.sin(a) * (I.rad * .78 + 4);
        I.lane = [qx, qy, (qx + sx) / 2 + (sy - qy) * .12, (qy + sy) / 2 - (sx - qx) * .12, sx, sy];
        ISL.push(I);
      });
    }
    for (const I of ISL) for (const b of I.p.boats) (b.state === "home" ? TERR[I.t].home : BOATS).push({I, b, ph: (BOATS.length * 0.17) % 1});
  }

  function bld(x, y, s, st, replay, blocks) {
    const w = 12 * s, h = 10 * s;
    if (replay) { g.save(); g.globalAlpha = .55; }
    g.fillStyle = "#C9A27A"; g.fillRect(x - w / 2, y - h, w, h);
    g.fillStyle = "#8A4A2A"; g.beginPath(); g.moveTo(x - w / 2 - 2, y - h); g.lineTo(x, y - h - 7 * s); g.lineTo(x + w / 2 + 2, y - h); g.fill();
    g.fillStyle = "#FAE7B0"; g.fillRect(x - w / 4, y - h * .6, w / 5, h / 4); g.fillRect(x + w / 10, y - h * .6, w / 5, h / 4);
    if (st === "scaffold") { g.strokeStyle = "#8A6B4A"; g.lineWidth = 1; for (let q = -1; q <= 1; q++) { g.beginPath(); g.moveTo(x + q * w / 2, y); g.lineTo(x + q * w / 2, y - h - 8 * s); g.stroke(); } g.beginPath(); g.moveTo(x - w / 2, y - h * .5); g.lineTo(x + w / 2, y - h * .5); g.stroke(); }
    if (st === "flag") { g.strokeStyle = "#5A3A1A"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - h - 7 * s); g.lineTo(x, y - h - 15 * s); g.stroke(); g.fillStyle = "#639922"; g.beginPath(); g.moveTo(x, y - h - 15 * s); g.lineTo(x + 7 * s, y - h - 12 * s); g.lineTo(x, y - h - 10 * s); g.fill(); }
    if (st === "fire") for (let q = 0; q < 3; q++) { const fl = reduce ? 0 : Math.sin(fr / 5 + q) * 2; g.fillStyle = q % 2 ? "#EF9F27" : "#E24B4A"; g.beginPath(); g.moveTo(x - 5 * s + q * 5 * s, y - h - 2); g.quadraticCurveTo(x - 4 * s + q * 5 * s + fl, y - h - 15 * s, x - 2 * s + q * 5 * s, y - h - 2); g.fill(); }
    if (st === "fog") { g.fillStyle = "rgba(240,240,240,.45)"; g.beginPath(); g.ellipse(x, y - h / 2, w * .9, h * .55, 0, 0, 7); g.fill(); }
    if (replay) { g.restore(); g.fillStyle = "rgba(123,92,196,.35)"; g.fillRect(x - w / 2 - 1, y - h - 7 * s, w + 2, h + 7 * s); }
    if (blocks && st !== "fire") {  // blocked in the last day, worked around: a small no-entry sign, not a fire
      const r = 2.6 * s + 1, mx = x + w / 2, my = y - h - 1; g.fillStyle = "#C0392B"; g.beginPath(); g.arc(mx, my, r, 0, 7); g.fill();
      g.fillStyle = "#fff"; g.fillRect(mx - r * .6, my - r * .2, r * 1.2, r * .4);
    }
  }
  function islandShape(I) {
    g.fillStyle = "#E8D9A8"; g.beginPath(); g.ellipse(I.x, I.y, I.rad + 5, I.rad * .78 + 5, 0, 0, 7); g.fill();
    g.fillStyle = "#A9C27A"; g.beginPath(); g.ellipse(I.x, I.y, I.rad, I.rad * .78, 0, 0, 7); g.fill();
  }
  function water(I) {
    const p = I.p; I.waterTop = Infinity; if (p.state !== "quiet" || p.shelves_in == null) return;
    const f = Math.max(.1, Math.min(.9, 1 - p.shelves_in / 23)), rx = I.rad + 5, ry = I.rad * .78 + 5, top = I.y + ry - 2 * ry * f;
    I.waterTop = top;
    g.save(); g.beginPath(); g.ellipse(I.x, I.y, rx, ry, 0, 0, 7); g.clip();
    g.fillStyle = "rgba(127,179,207,.9)"; g.fillRect(I.x - rx, top, 2 * rx, 2 * ry); g.restore();
    const half = Math.sqrt(Math.max(0, 1 - ((top - I.y) / ry) ** 2)) * rx;
    g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1.2; g.beginPath();
    for (let x = -half; x <= half; x += 3) { const y = top + Math.sin(x / 3 + (reduce ? 0 : fr / 12)) * 1.2; if (x === -half) g.moveTo(I.x + x, y); else g.lineTo(I.x + x, y); }
    g.stroke();
  }
  function boat(x, y, st, dir) { g.save(); g.translate(x, y); g.scale(dir, 1); g.fillStyle = "#6B4A2E"; g.beginPath(); g.moveTo(-9, 0); g.lineTo(9, 0); g.lineTo(6, 5); g.lineTo(-6, 5); g.fill(); g.strokeStyle = "#3E2A1A"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -12); g.stroke(); g.fillStyle = st === "home" ? "#C0DD97" : "#FAF3E3"; g.beginPath(); g.moveTo(1, -11); g.lineTo(8, -2); g.lineTo(1, -2); g.fill(); if (st === "home") txt("✓", 3, -4, {s: 7, b: 1, c: "#3B6D11"}); g.restore(); }

  const POSE = {stop: "held for you: its strong review failed and you haven't written since", review: "a strong review in the last hour",
    lantern: "a model check in the last hour", nudge: "nudged this chat"};
  function helmet(x, y, r, top) {
    g.fillStyle = "#C9A227"; g.beginPath(); top ? g.arc(x, y, r, Math.PI, 0) : g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = !reduce && Math.floor(fr / 24) % 2 ? "#FAC775" : "#2C3E50"; g.beginPath(); g.arc(x, y - (top ? r * .45 : -r * .05), r * .4, 0, 7); g.fill();
  }
  function giant(x, y, f, pose) {  // x, y: where it stands, behind the building; f: its size
    const leg = 20 * f, body = 24 * f, top = y - leg - body;
    g.fillStyle = "#8C7852"; g.fillRect(x - 6 * f, y - leg, 5 * f, leg); g.fillRect(x + 1 * f, y - leg, 5 * f, leg);
    g.fillStyle = "#9A865E"; g.beginPath(); g.roundRect(x - 8 * f, top, 16 * f, body, 4 * f); g.fill();
    g.strokeStyle = "#9A865E"; g.lineWidth = 4 * f; g.lineCap = "round";
    const arm = (x1, y1) => { g.beginPath(); g.moveTo(x + Math.sign(x1 - x) * 7 * f, top + 5 * f); g.lineTo(x1, y1); g.stroke(); };
    const head = () => { g.fillStyle = "#E8C39E"; g.beginPath(); g.arc(x, top - 5 * f, 5 * f, 0, 7); g.fill(); };
    if (pose === "lantern") {
      helmet(x, top - 7 * f, 8 * f); arm(x - 10 * f, top + 18 * f); arm(x + 15 * f, top - 6 * f);
      const glow = reduce ? .55 : .45 + .3 * Math.sin(fr / 8);
      g.fillStyle = `rgba(250,199,117,${glow})`; g.beginPath(); g.arc(x + 16 * f, top - 9 * f, 9 * f, 0, 7); g.fill();
      g.fillStyle = "#5A3A1A"; g.fillRect(x + 13.5 * f, top - 12 * f, 5 * f, 6 * f); g.fillStyle = "#FAC775"; g.fillRect(x + 14.5 * f, top - 11 * f, 3 * f, 4 * f);
    } else if (pose === "review") {  // leaning in, helmet tucked under one arm
      head(); arm(x - 9 * f, top + 16 * f); arm(x + 10 * f, top + 13 * f); helmet(x + 11 * f, top + 13 * f, 6.5 * f);
    } else {  // stop: arms out like a barrier, red signal flag raised, helmet set down
      head(); arm(x - 20 * f, top + 2 * f); arm(x + 20 * f, top + 2 * f);
      g.strokeStyle = "#5A3A1A"; g.lineWidth = 1.5 * f; g.beginPath(); g.moveTo(x + 20 * f, top + 6 * f); g.lineTo(x + 20 * f, top - 18 * f); g.stroke();
      g.fillStyle = "#E24B4A"; g.beginPath(); g.moveTo(x + 20 * f, top - 18 * f); g.lineTo(x + 32 * f, top - 14 * f); g.lineTo(x + 20 * f, top - 10 * f); g.fill();
      helmet(x - 13 * f, y - 4 * f, 5.5 * f);
    }
    g.lineCap = "butt";
  }
  function surfacing(x, y, ageMin, fadeH) {  // a nudge: the helmet surfaces with bubbles, then sinks back; ripples fade over hours
    const left = Math.max(0, 1 - ageMin / (60 * fadeH));
    g.strokeStyle = `rgba(255,255,255,${(.7 * left).toFixed(2)})`; g.lineWidth = 1.2;
    for (const r of [7, 11, 15]) { g.beginPath(); g.ellipse(x, y, r, r * .35, 0, 0, 7); g.stroke(); }
    if (ageMin < 10) {
      helmet(x, y, 6, true);
      g.fillStyle = "rgba(255,255,255,.8)";
      for (let q = 0; q < 3; q++) { const rise = reduce ? q * 5 : (fr * .4 + q * 7) % 18; g.beginPath(); g.arc(x - 3 + q * 3, y - 8 - rise, 1.3, 0, 7); g.fill(); }
    }
  }
  function resting(x, y) {  // on the kingdom's shore, helmet off beside it
    g.fillStyle = "#8C7852"; g.fillRect(x - 2, y - 4, 11, 4);
    g.fillStyle = "#9A865E"; g.beginPath(); g.roundRect(x - 7, y - 17, 9, 14, 3); g.fill();
    g.fillStyle = "#E8C39E"; g.beginPath(); g.arc(x - 2.5, y - 20, 3.6, 0, 7); g.fill();
    helmet(x + 14, y - 4, 4.5);
  }
  function fitK() { return Math.min((W - 20) / WORLD[0], (H - 90) / WORLD[1]); }
  function level(I) {
    const f = fitK();
    if (!I) return k < f * .85 ? "far" : k >= f * 2 ? "near" : "mid";
    const room = I.cw * k;
    return k < f * .85 || room < 62 ? "far" : k >= f * 1.6 && room >= 110 ? "near" : "mid";
  }
  function fit(go) {
    const kk = fitK(), x = (W - WORLD[0] * kk) / 2, y = 36 + (H - 76 - WORLD[1] * kk) / 2;
    if (go) anim = {t0: performance.now(), k0: k, k1: kk, x0: tx, x1: x, y0: ty, y1: y}; else { k = kk; tx = x; ty = y; }
  }

  function draw() {
    fr++; hits = [];
    if (anim) { const t = Math.min(1, (performance.now() - anim.t0) / 350), e = t * (2 - t); k = anim.k0 + (anim.k1 - anim.k0) * e; tx = anim.x0 + (anim.x1 - anim.x0) * e; ty = anim.y0 + (anim.y1 - anim.y0) * e; if (t >= 1) anim = null; }
    L = level(); const sum = K.summary;
    DV = (sum && sum.diver) || {out: [], helmets: [], more: 0}; for (const D of [...DV.out, ...DV.helmets]) { D.pos = null; D.I = null; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#7FB3CF"; g.fillRect(0, 0, W, H);
    g.setTransform(k, 0, 0, k, tx, ty);
    for (let i = 0; i < 60; i++) { const x = (i * 173 + (reduce ? 0 : fr * .15)) % WORLD[0], y = (i * 97) % WORLD[1]; g.strokeStyle = "rgba(255,255,255,.16)"; g.lineWidth = 1 / k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 12, y); g.stroke(); }
    for (const T of Object.values(TERR)) {
      if (!T.count) continue;
      const [x, y, w, h] = T.R; g.fillStyle = T.tint; g.beginPath(); g.roundRect(x, y, w, h, 28); g.fill();
    }
    for (const I of ISL) {
      if (!I.p.traffic) continue;
      const [qx, qy, mx, my, sx, sy] = I.lane; g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 2 + 1.5 * Math.min(6, I.p.traffic); g.lineCap = "round";
      g.beginPath(); g.moveTo(qx, qy); g.quadraticCurveTo(mx, my, sx, sy); g.stroke();
    }
    g.save(); g.translate(KING.x, KING.y);
    g.fillStyle = "#E8D9A8"; g.beginPath(); g.ellipse(0, 0, KR.rx + 10, KR.ry + 10, 0, 0, 7); g.fill(); g.fillStyle = "#D9C7A0"; g.beginPath(); g.ellipse(0, 0, KR.rx, KR.ry, 0, 0, 7); g.fill();
    g.strokeStyle = "#8A7A66"; g.lineWidth = 6; g.beginPath(); g.ellipse(0, 0, KR.rx, KR.ry, 0, 0, 7); g.stroke();
    g.fillStyle = "#E6D8B6"; g.beginPath(); g.roundRect(-46, 4, 92, 40, 6); g.fill(); g.strokeStyle = "rgba(138,122,102,.45)"; g.lineWidth = 1;
    for (let q = -30; q <= 30; q += 15) { g.beginPath(); g.moveTo(q, 6); g.lineTo(q, 42); g.stroke(); }
    for (const [, x, y, w, h] of PLACES) { g.fillStyle = "#B5A48A"; g.fillRect(x - w / 2, y - h, w, h); g.fillStyle = "#8A4A2A"; g.beginPath(); g.moveTo(x - w / 2 - 3, y - h); g.lineTo(x, y - h - 11); g.lineTo(x + w / 2 + 3, y - h); g.fill(); }
    for (const T of Object.values(TERR)) {  // one quay per country with islands
      if (!T.count) continue;
      g.save(); g.translate(T.q[0] - KING.x, T.q[1] - KING.y); g.rotate(T.quay);
      g.fillStyle = "#8A6B4A"; g.fillRect(-6, -5, 26, 10); g.fillStyle = "#5A3A1A"; for (const px of [2, 10, 18]) { g.fillRect(px, -7, 2, 2); g.fillRect(px, 5, 2, 2); }
      g.restore();
    }
    const denies = (sum && sum.rails.today.deny) || 0, gh = (sum && sum.guards) || {}; gy = -KR.ry;
    const gstate = gh.failing ? "failed" : gh.silent ? "silent" : denies ? "look" : "fine";
    g.fillStyle = gstate === "silent" ? "#5E564C" : "#8A7A66"; g.fillRect(-20, gy - 12, 40, 24);
    g.fillStyle = gstate === "failed" ? "#7A2A1A" : gstate === "silent" ? "#1E1A16" : "#3E2A1A"; g.fillRect(gstate === "silent" ? -9 : -6, gy - 2, gstate === "silent" ? 18 : 12, 14);
    g.fillStyle = gstate === "silent" ? "#2A2622" : "#F6E7B8"; g.fillRect(-16, gy - 8, 6, 5); g.fillRect(10, gy - 8, 6, 5);  // windows
    g.strokeStyle = "#5A3A1A"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(16, gy - 12); g.lineTo(16, gy - 30); g.stroke();
    if (gstate !== "silent") { g.fillStyle = {fine: "#639922", look: "#EF9F27", failed: "#E24B4A"}[gstate]; g.beginPath(); g.moveTo(16, gy - 30); g.lineTo(30, gy - 26); g.lineTo(16, gy - 22); g.fill(); }
    const issues = (gh.failing || 0) + (gh.silent || 0);
    if (issues) { g.fillStyle = "#A32D2D"; g.beginPath(); g.arc(-20, gy - 14, 6, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = "bold 8px sans-serif"; g.textAlign = "center"; g.fillText(String(issues), -20, gy - 11); }
    const stale = K.staleFor == null ? 1e9 : K.staleFor, beam = stale > K.STALE ? null : stale > 15 ? "rgba(239,159,39,.30)" : "rgba(250,199,117,.24)";
    lx = KR.rx * .78; ly = KR.ry * .72;
    g.fillStyle = "#7A7A72"; g.beginPath(); g.ellipse(lx, ly + 22, 14, 4, 0, 0, 7); g.fill(); g.fillStyle = "#F6EEDC"; g.beginPath(); g.moveTo(lx - 6, ly + 20); g.lineTo(lx - 4, ly - 6); g.lineTo(lx + 4, ly - 6); g.lineTo(lx + 6, ly + 20); g.fill();
    g.fillStyle = beam ? "#FAC775" : "#3E3A36"; g.fillRect(lx - 4, ly - 14, 8, 8);
    if (beam) { const la = reduce ? 0.6 : fr / 40; g.fillStyle = beam; g.beginPath(); g.moveTo(lx, ly - 10); g.arc(lx, ly - 10, 56, la, la + .35); g.fill(); }
    if (L !== "far" && !DV.out.length) resting(DX, DY);
    g.restore();
    g.fillStyle = "#E8D9A8"; g.beginPath(); g.ellipse(ARCH.x, ARCH.y, 60, 36, 0, 0, 7); g.fill(); g.fillStyle = "#C2B4D6"; g.beginPath(); g.ellipse(ARCH.x, ARCH.y, 52, 29, 0, 0, 7); g.fill(); g.fillStyle = "#B5A48A"; g.fillRect(ARCH.x - 22, ARCH.y - 6, 44, 22); g.fillStyle = "#8A4A2A"; g.beginPath(); g.moveTo(ARCH.x - 26, ARCH.y - 6); g.lineTo(ARCH.x, ARCH.y - 20); g.lineTo(ARCH.x + 26, ARCH.y - 6); g.fill();
    for (const I of ISL) {
      const IL = level(I);
      I.houses = []; islandShape(I);
      if (IL !== "far") {
        const bs = I.p.buildings.slice(0, IL === "near" ? 8 : 5), n = bs.length;
        bs.forEach((b, q) => { const step = Math.min(18, I.rad * 1.4 / Math.max(1, n - 1)), hx = I.x + (q - (n - 1) / 2) * step, hy = I.y + 6 + (q % 2 ? -6 : 2), s = .55 + I.sz * .35;
          I.houses.push({b, x: hx, y: hy, s}); });
        for (const D of DV.out) if (D.project === I.p.project) {  // behind the building, so the building and its label stay readable
          const H = I.houses.find(h => h.b.chat === D.chat); D.pos = H ? [H.x + 6, H.y - 3] : [I.x, I.y - 2]; D.I = I;
          giant(D.pos[0], D.pos[1], .62 + I.sz * .18, D.pose);
        }
        for (const H of I.houses) bld(H.x, H.y, H.s, H.b.state, H.b.replay, H.b.blocks_24h);
      }
      water(I);
      if (IL !== "far") DV.helmets.filter(D => D.project === I.p.project).forEach((D, q) => {
        D.pos = [I.x + I.rad + 12 + q * 4, I.y + I.rad * .3 + q * 13]; D.I = I; surfacing(D.pos[0], D.pos[1], D.age_min, DV.fade_h || 3);
      });
    }
    for (const B of BOATS) {
      const [px, py, mx, my, dx, dy] = B.I.lane, st = B.b.state;
      const t = st === "moored" ? 1 : .15 + (reduce ? .35 : ((fr * .002 + B.ph) % 1) * .7);
      const x = (1 - t) * (1 - t) * px + 2 * (1 - t) * t * mx + t * t * dx, y = (1 - t) * (1 - t) * py + 2 * (1 - t) * t * my + t * t * dy; B.p = [x, y];
      if (level(B.I) === "far") { g.fillStyle = "#3E2A1A"; g.beginPath(); g.arc(x, y, 3.5 / k, 0, 7); g.fill(); } else boat(x, y, st, dx > px ? 1 : -1);
    }
    for (const T of Object.values(TERR)) {
      T.stack = null;
      if (!T.count || !T.home.length) continue;
      const c = Math.cos(T.quay), s = Math.sin(T.quay), bx = T.q[0] + c * 34, by = T.q[1] + s * 34, n = Math.min(3, T.home.length);
      T.stack = [bx, by];
      for (let q = 0; q < n; q++) { const o = (q - (n - 1) / 2) * 15; if (L === "far") { g.fillStyle = "#3B6D11"; g.beginPath(); g.arc(bx - s * o, by + c * o, 3.5 / k, 0, 7); g.fill(); } else boat(bx - s * o, by + c * o, "home", c < 0 ? -1 : 1); }
    }

    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const [key, T] of Object.entries(TERR)) {
      if (!T.count) continue;
      const [x, y, w] = T.R, [sx, sy] = S(x + w / 2, y);
      label(K.country(key) + " · " + T.count + " project" + (T.count === 1 ? "" : "s"), sx, Math.max(16, sy + 16), {b: 1, s: 12.5, c: "#3E2A1A"});
    }
    const [kx, ky] = S(KING.x, KING.y), needs = ((sum && sum.needs_you) || []).length, stamps = ((sum && sum.gate) || []).filter(x => x.what !== "joblist").length,
      waits = ((sum && sum.waiting) || []).length + stamps;
    hits.push({x: kx - (KR.rx + 10) * k, y: ky - (KR.ry + 10) * k, w: 2 * (KR.rx + 10) * k, h: 2 * (KR.ry + 10) * k, tip: "The kingdom's wall: click for the realm sheet, every part of the system at a glance", act: () => K.realm(true)});
    if (L === "far") label("Kingdom", kx, ky + 4, {b: 1, s: 12});
    else {
      for (const [n, x, y] of PLACES) label(n, kx + x * k, ky + (y + 12) * k, {s: 10});
      label("Courtyard" + (needs ? ` · ${needs} need${needs === 1 ? "s" : ""} you` : "") + (waits ? ` · ${waits} waiting` : ""), kx, ky + 30 * k,
        {s: 9.5, b: !!(needs || waits), c: needs ? "#A32D2D" : waits ? "#854F0B" : "#3E2A1A"});
    }
    for (const [n, x, y, w, h, links] of PLACES) hits.push({x: kx + (x - w / 2) * k, y: ky + (y - h - 11) * k, w: w * k, h: (h + 24) * k, tip: n + ": click to go in", pop: p => { p.append(K.h(n)); for (const [t, href, note] of links) { p.append(K.link(t, href)); if (note) p.append(K.el("div", "note", note)); } }});
    hits.push({x: kx - 46 * k, y: ky + 18 * k, w: 92 * k, h: 26 * k, tip: "Courtyard: what waits on you · click for what waits for your stamp and the chats waiting for your OK or answer", go: "#/courtyard"});
    for (const [key, T] of Object.entries(TERR)) {  // the quays and the boats back home
      if (!T.count) continue;
      const [qx, qy] = S(...T.q), home = T.home, box = T.stack ? S(...T.stack) : [qx, qy];
      if (T.stack && L !== "far") { const t = `${K.country(key)} · ${home.length} back`, yard = "Courtyard" + (needs ? ` · ${needs} need${needs === 1 ? "s" : ""} you` : "") + (waits ? ` · ${waits} waiting` : ""),
        out = Math.max(KR.rx * k * .9, tw(yard, 9.5, 1) / 2 + 9) + tw(t, 9.5, 1) / 2, dx = box[0] - kx;
        label(t, Math.abs(dx) < 40 * k ? box[0] : kx + Math.sign(dx) * Math.max(Math.abs(dx), out), box[1] + 20 * k + 6, {s: 9.5, b: 1, c: "#3B6D11"}); }
      hits.push({x: Math.min(qx, box[0]) - 24 * k, y: Math.min(qy, box[1]) - 22 * k, w: Math.abs(box[0] - qx) + 48 * k, h: Math.abs(box[1] - qy) + 40 * k,
        tip: `${K.country(key)}'s quay · ` + (home.length ? `${home.length} boat${home.length === 1 ? "" : "s"} back: replied, waiting for you` : "no boats back"), pop: p => {
          p.append(K.h(`${K.country(key)}'s quay`), K.el("div", "note", "A chat's boat comes back here once it replies, and waits until you write in that chat again or a day passes."));
          if (!home.length) p.append(K.el("div", "note", "No boats back."));
          for (const {I, b} of home.slice(0, 12)) p.append(K.link(`${I.p.project}: ${K.short(b.title || "(no ask recorded)", 70)} · ${K.ago(b.last_at)}`, siteHref(I.p.project, b.chat)));
          if (home.length > 12) p.append(K.el("div", "note", `+${home.length - 12} more.`));
        }});
    }
    const gh2 = (sum && sum.guards) || {}, gbad = (gh2.failing || 0) + (gh2.silent || 0);
    if (L !== "far") label(gbad ? `Guard house · ${gbad} guard${gbad === 1 ? "" : "s"} down` : denies ? `Guard house · ${denies} blocked today` : "Guard house", kx, ky + (gy - 36) * k,
      {s: 9.5, b: 1, c: gbad ? "#A32D2D" : denies ? "#854F0B" : "#3E2A1A"});
    hits.push({x: kx - 24 * k, y: ky + (gy - 32) * k, w: 48 * k, h: 46 * k, tip: "Guard house: the safety rails, and whether each guard is running", pop: p => {
      const t = (sum && sum.rails.today) || {};
      p.append(K.h("Guard house · the safety rails"), K.el("div", null, `Last 24 h: ${t.deny || 0} blocked, ${t.ask || 0} asked you, ${t.settled || 0} settled.`));
      if (gh2.measured) {
        const down = (gh2.guards || []).filter(x => x.state === "silent" || x.state === "failing");
        p.append(K.el("div", down.length ? "bad" : "note", down.length ? "Not running as it should: " + down.map(x => x.words + (x.state === "silent" ? " (stopped)" : " (failing)")).join(", ") + "."
          : `All ${gh2.guards.length} guards ran when a chat needed them.`));
      } else p.append(K.el("div", "note", "Whether each guard is running isn't recorded here, only what it decided."));
      if (sum && sum.rails.last_at) p.append(K.el("div", "note", "Last verdict " + K.ago(sum.rails.last_at) + "."));
      p.append(K.link("Open the guard house", "#/guardhouse"));
    }});
    hits.push({x: kx + (lx - 16) * k, y: ky + (ly - 16) * k, w: 32 * k, h: 44 * k, tip: "Lighthouse: the collector's heartbeat", pop: p => {
      p.append(K.h("Lighthouse · " + (stale > K.STALE ? "light out" : stale > 15 ? "slow" : "steady beam")),
        K.el("div", null, K.seen ? "The collector last reported " + K.ago(K.seen.toISOString()) + "." : "No heartbeat yet."),
        K.el("div", "note", "Steady: heartbeat within 15 s. Amber: within a minute. Out: quiet for over a minute. Disk, memory and logins per machine aren't in the event store yet."));
    }});
    const [ax2, ay2] = S(ARCH.x, ARCH.y); label("Archive", ax2, ay2 + 36 * k + 12, {b: 1, s: 11});
    const quiet = SHELVED.filter(q => q.state === "shelved"), byYou = SHELVED.filter(q => q.state === "sunk");
    const sunk = (sum && sum.sunk) || {islands: [], chats: 0};
    hits.push({x: ax2 - 60 * k, y: ay2 - 36 * k, w: 120 * k, h: 72 * k, tip: "Archive: the islands that went under", pop: p => {
      p.append(K.h("Archive"), K.el("div", null, quiet.length ? `Under after 30 quiet days: ${quiet.map(q => q.project).join(", ")}.` : "No island has been quiet for 30 days."));
      if (byYou.length) {
        p.append(K.el("div", null, "Sunk by you:"));
        for (const q of byYou) { const row = K.el("div", "item"); row.append(K.el("span", null, `${q.project} (${K.when(q.sunk_at)}) `)); const up = K.el("button", "go", "Raise it again ›"); up.type = "button"; up.onclick = () => choose(q.project, "clear", p); row.append(up); p.append(row); }
      }
      p.append(K.el("div", null, sunk.islands.length ? `Sunk as tests or scratch work: ${sunk.islands.join(", ")} (${K.num(sunk.chats)} chat${sunk.chats === 1 ? "" : "s"}).` : "Nothing sunk as tests."),
        K.el("div", "note", "Nothing here is deleted: every event stays in the store, and new work raises an island again. Retired agents' journals and the Book of lessons need their own events; not recorded yet."));
    }});
    const away = [...DV.out, ...DV.helmets].filter(D => !D.pos).length, more = (DV.more || 0) + away;
    for (const D of [...DV.out, ...DV.helmets]) {
      if (!D.pos) continue;
      const [sx, sy] = S(...D.pos), tall = D.pose === "nudge" ? 14 : 60 * k;
      hits.push({x: sx - 14, y: sy - tall, w: 28, h: tall + 8, tip: `The referee · ${D.project}: ${POSE[D.pose]} · ${K.short(D.summary || "", 90)} · ${K.ago(D.at)}`,
        pop: p => { p.append(K.h("The referee · " + D.project), K.el("div", D.pose === "stop" ? "note bad" : "note", POSE[D.pose] + " · " + K.ago(D.at)),
          K.el("div", null, K.short(D.summary || "", 300)), K.link("Open this chat", siteHref(D.project, D.chat)), K.link("Open the referee's page", "#/enforcer")); }});
    }
    if (L !== "far") {
      const [rx, ry] = S(KING.x + DX, KING.y + DY), ref = ((sum && sum.realm && sum.realm.slots) || []).find(x => x.key === "referee") || {};
      if (more) label(`Referee · +${more} more`, rx, ry + 12, {s: 9.5, b: 1, c: "#854F0B"});
      hits.push({x: rx - 16 * k, y: ry - 24 * k, w: 40 * k, h: 30 * k, tip: (DV.out.length ? "The referee is out at a project" : "The referee, resting on the shore") + (ref.figure ? " · " + ref.figure : ""),
        pop: p => { p.append(K.h("The referee · the enforcer"), K.el("div", null, DV.out.length ? `Out at ${DV.out.map(D => D.project).join(" and ")}.` : "Resting: no model check or strong review in the last hour, and nothing held for you."));
          if (more) p.append(K.el("div", "note", `+${more} more not drawn: ${DV.more || 0} past the limit of two divers and three helmets` + (away ? `, ${away} on islands not on the map or zoomed out` : "") + "."));
          if (ref.note) p.append(K.el("div", "note bad", ref.note));
          p.append(K.link("Open the referee's page", "#/enforcer")); }});
    }
    for (const I of ISL) {
      const [sx, sy] = S(I.x, I.y), sr = I.rad * k, p = I.p;
      const quietSoon = p.state === "quiet" && p.shelves_in <= 5;
      const IL = level(I);
      if (IL !== "far") {
        const c = I.st === "fire" ? "#A32D2D" : "#2C2C2A";
        label(p.project, sx, sy + sr * .78 + 16, {s: 10, b: I.st === "fire" || I.st === "scaffold", c, max: Math.max(40, I.cw * k - 8)});
        if (p.state === "quiet") label(p.shelves_in ? `under in ${p.shelves_in} day${p.shelves_in === 1 ? "" : "s"}` : "under today", sx, sy + sr * .78 + 30, {s: 9.5, b: 1, c: quietSoon ? "#A32D2D" : "#854F0B", max: Math.max(40, I.cw * k - 8)});
        if (IL === "near") p.buildings.slice(0, 3).forEach((b, q) => b.title && label((b.replay ? "replay · " : "") + b.title, sx, sy - sr * .78 - 8 - q * 14, {s: 9, c: "#3E2A1A", bg: "rgba(255,248,232,.85)", max: Math.max(60, I.cw * k - 8)}));
      } else if (I.st === "fire" || quietSoon) {
        g.fillStyle = I.st === "fire" ? "#E24B4A" : "#A32D2D"; g.beginPath(); g.arc(sx, sy - sr * .6 - 6, 10, 0, 7); g.fill();
        txt(I.st === "fire" ? "🔥" : "⏳", sx, sy - sr * .6 - 2, {a: "center", b: 1, s: 11, c: "#fff"});
      }
      hits.push({x: sx - sr - 4, y: sy - sr - 8, w: 2 * sr + 8, h: 2 * sr * .78 + 16, island: I,
        tip: `${p.project} · ${K.country(p.country)} · ${K.num(p.events)} events in ${p.chats} chat${p.chats === 1 ? "" : "s"}${p.replay_events ? ` (${K.num(p.replay_events)} replayed)` : ""} · last ${K.ago(p.last_at)}`,
        pop: pp => islandPop(pp, I)});
      for (const H of I.houses || []) {
        const [hx, hy] = S(H.x, H.y), hw = 12 * H.s * k, hh = 17 * H.s * k, b = H.b;
        if (hw < 6 || H.y - 17 * H.s > I.waterTop) continue;  // too small, or fully under water
        const onFire = b.state === "fire";  // a fire opens its status and the chair's suggested fix; the rest open the chat
        hits.push({x: hx - hw / 2 - 2, y: hy - hh - 2, w: hw + 4, h: hh + 4, go: onFire ? null : siteHref(p.project, b.chat),
          pop: onFire ? pp => pp.append(K.h(K.short(b.title || "(no ask recorded)", 90)), K.el("div", "note bad", "Needs you: " + b.needs_you), K.fixBox(b.fix), K.link("Open this chat", siteHref(p.project, b.chat))) : null,
          tip: `"${K.short(b.title || "(no ask recorded)", 70)}" · ` + (b.needs_you ? "needs you: " + b.needs_you : STATE[b.state] || b.state)
            + (onFire && b.fix ? ` · the chair suggests: ${K.short(b.fix.title, 60)}` : "")
            + (b.blocks_24h ? ` · blocked ${b.blocks_24h} time${b.blocks_24h === 1 ? "" : "s"} in the last day` : "") + ` · last ${K.ago(b.last_at)} · click to ${onFire ? "see the fix" : "open this chat"}`});
      }
    }
    for (const B of BOATS) {
      const [sx, sy] = S(...B.p), b = B.b;
      hits.push({x: sx - 10, y: sy - 14, w: 20, h: 20, tip: `${B.I.p.project}: "${K.short(b.title || "a chat", 60)}" · ` + (b.state === "sea" ? "at sea: you wrote, it hasn't started" : "tied up: working") + " · " + K.ago(b.last_at),
        pop: pp => { pp.append(K.h(B.I.p.project), K.el("div", null, K.short(b.title, 200) || "(no ask recorded)"), K.link("Open its construction site", siteHref(B.I.p.project, b.chat))); }});
    }
    const lv = ISL.map(level), far = lv.filter(x => x === "far").length;
    overlays.level.textContent = !ISL.length ? "No islands yet" : far === lv.length ? "Zoomed out: shapes and alerts; zoom in for names"
      : far ? "Names where there's room; zoom in for the rest" : lv.includes("near") ? "Close up: what each chat was asked" : "Middle: names, buildings, boats · the wall opens the realm sheet";
    raf = requestAnimationFrame(draw);
  }

  const siteHref = (project, chat) => "#/site/" + encodeURIComponent(project) + (chat ? "/" + encodeURIComponent(chat) : "");
  function islandPop(p, I) {
    const d = I.p;
    p.append(K.h(d.project + " · " + K.country(d.country)));
    const facts = K.el("ul");
    for (const t of [`${K.num(d.events)} events, ${d.chats} chat${d.chats === 1 ? "" : "s"}, ${d.asks} asks`,
      `${K.tokens(d.tokens_out)} tokens out, ${K.tokens(d.tokens_in)} in`,
      `${d.failed} failed calls, ${d.refused} refused` + (d.compactions ? `, ${d.compactions} memory compactions` : ""),
      d.replay_events ? `${K.num(d.replay_events)} of the ${K.num(d.events)} events are replayed history (rebuilt from past transcripts); purple-tinted buildings are replay only` : "",
      `first ${K.when(d.first_at)}, last ${K.ago(d.last_at)}`,
      d.state === "quiet" ? `sinking: untouched ${Math.floor(d.idle_days)} days, under in ${d.shelves_in} day${d.shelves_in === 1 ? "" : "s"}` : d.kept ? "kept afloat by you: it won't sink from being quiet" : ""]) if (t) facts.append(K.el("li", null, t));
    p.append(facts);
    const st = STATE[I.st];
    if (st) p.append(K.el("div", "note", "Worst building: " + st));
    p.append(K.link("Open its construction site", siteHref(d.project)));
    const acts = K.el("div", "item");
    const btn = (text, choice) => { const b = K.el("button", "go", text); b.type = "button"; b.onclick = () => choose(d.project, choice, p); acts.append(b); };
    if (d.kept) btn("Let it sink when quiet again ›", "clear"); else btn("Keep afloat ›", "keep");
    btn("Sink now ›", "sink");
    p.append(acts, K.el("div", "note", "Sink now takes it off the map into the Archive; new work there raises it again, and the Archive can raise it too."));
    const zoom = K.el("button", "go", "Zoom into this island ›"); zoom.type = "button";
    zoom.onclick = () => { K.unpop(); const nk = Math.max(fitK() * 2.4, 2.2); anim = {t0: performance.now(), k0: k, k1: nk, x0: tx, x1: W / 2 - I.x * nk, y0: ty, y1: H / 2 - I.y * nk}; };
    p.append(zoom);
  }

  const PLACES = [
    ["Throne room", 0, -14, 64, 34, [["What waits on you: your stamp, the chats waiting, stop everything", "#/courtyard"], ["The handover and the chats that need you", "#/phone", "The chair, the rules of the game and the charter aren't built yet."]]],
  ];
  function choose(project, choice, pop) {
    fetch("/api/island", {method: "POST", credentials: "same-origin", headers: {"Content-Type": "application/x-www-form-urlencoded"}, body: new URLSearchParams({project, choice})})
      .then(r => { if (r.status === 401) { location.href = "/login"; throw new Error("signed out"); } return r.json(); })
      .then(d => { if (!d.ok) throw new Error(d.error || "refused"); K.unpop(); return K.refresh(); })
      .catch(e => { if (pop && !pop.hidden) pop.append(K.el("div", "note", "Not saved: " + e.message + ". Nothing changed.")); });
  }

  function buildOverlays() {
    const tick = K.el("div", "ticker"); const live = K.el("span", "live", "LIVE"); const run = K.el("div", "run"); const line = K.el("span", "line");
    run.append(line); tick.append(live, run);
    const hand = K.el("button", "handover plaque"); hand.type = "button"; hand.setAttribute("data-keep-pop", "");
    const pill = K.el("a", "pill plaque"); pill.href = "#/treasury";
    const level = K.el("div", "level");
    const zc = K.el("div", "zoomctl");
    for (const [t, title, f] of [["+", "Zoom in", () => zoomAt(1.35)], ["−", "Zoom out", () => zoomAt(1 / 1.35)], ["⤢", "Fit everything", () => fit(true)]]) { const b = K.el("button", "plaque", t); b.type = "button"; b.title = title; b.setAttribute("aria-label", title); b.onclick = f; zc.append(b); }
    hand.onclick = e => { const r = hand.getBoundingClientRect(); K.pop(r.left - 14, r.bottom + 10, handoverPop); e.stopPropagation(); };
    root.append(tick, hand, pill, level, zc);
    overlays = {tick, live, line, hand, pill, level};
  }
  function handoverPop(p) {
    const h = K.summary && K.summary.handover; if (!h) { p.append(K.h("Since you looked"), K.el("div", null, "Loading…")); return; }
    p.append(K.h("Since you looked " + K.ago(h.since)));
    const sinking = () => {  // after what needs you, before what is worth watching
      if (h.sinking && h.sinking.length) {
        p.append(K.el("div", "sub warn", `Going under (${h.sinking.length})`));
        for (const it of h.sinking.slice(0, 5)) p.append(K.el("div", "item", `${it.project}: goes under in ${it.under_in} day${it.under_in === 1 ? "" : "s"}`));
        if (h.sinking.length > 5) p.append(K.el("div", "note", `+${h.sinking.length - 5} more; click an island to keep it afloat.`));
      }
      if (h.unlabelled_chats) p.append(K.el("div", "note", `${h.unlabelled_chats} chat${h.unlabelled_chats === 1 ? " has" : "s have"} no label, so ${h.unlabelled_chats === 1 ? "it isn't" : "they aren't"} on the map.`));
    };
    for (const [title, items, cls, what] of [["Needs you now", h.trouble_items, "bad", "The houses on fire. Each stays until you write in that chat, or for a day."],
                                             [sinking],
                                             ["Worth watching", h.watch_items, "warn", "Blocks, failed calls, rails questions and referee notes since you looked."]]) {
      if (typeof title === "function") { title(); continue; }
      p.append(K.el("div", "sub " + cls, `${title} (${cls === "bad" ? h.trouble : h.watch})`), K.el("div", "note", what));
      if (!items.length) p.append(K.el("div", "note", "Nothing."));
      for (const it of items) {
        const text = `${K.when(it.at)}${K.rmark(it)} · ${it.project || "rails"} · ${K.short(it.summary, 110)}`, row = K.el("div", "item");
        if (it.project && it.chat) { const a = K.el("a", null, text); a.href = siteHref(it.project, it.chat); row.append(a); } else row.textContent = text;
        p.append(row);
      }
    }
    p.append(K.el("div", "sub ok", `Fine (${h.fine})`), K.el("div", "item", h.busy_projects.length ? "Replies in: " + h.busy_projects.map(b => `${b.project} (${b.replies})`).join(", ") : "No replies since."));
    const ok = K.el("button", "go", "Got it, I'm caught up ✓"); ok.type = "button"; ok.onclick = () => { K.unpop(); K.caughtUp(); }; p.append(ok);
  }
  function paintOverlays() {
    const s = K.summary; if (!s) return;
    overlays.live.textContent = `LIVE · ${s.last_hour} in last hour`;
    overlays.tick.classList.toggle("stale", (K.staleFor || 0) > K.STALE);
    overlays.line.textContent = s.ticker.length ? s.ticker.map(e => `${K.isReplay(e) ? "[replay] " : ""}${e.project || "rails"}: ${K.short(e.summary, 90)}`).join("   ◆   ") : "No events yet.";
    const h = s.handover;
    overlays.hand.textContent = h ? `📜 Since you looked: ${h.fine} fine · ${h.watch} to watch · ${h.trouble} need${h.trouble === 1 ? "s" : ""} you` : "📜 Since you looked";
    overlays.hand.classList.toggle("trouble", !!(h && h.trouble));
    const sp = s.spend;
    overlays.pill.textContent = sp.calls ? `Outside models ${K.usd(sp.usd)} this month` + (sp.cap_left_usd != null ? ` · ${K.usd(sp.cap_left_usd)} left of ${K.usd(sp.cap_usd)}` : "") : "Outside models: no calls yet";
  }

  function zoomAt(f) { const nk = Math.max(fitK() * .9, Math.min(4, k * f)), cx = W / 2, cy = H / 2, wx = (cx - tx) / k, wy = (cy - ty) / k; anim = {t0: performance.now(), k0: k, k1: nk, x0: tx, x1: cx - wx * nk, y0: ty, y1: cy - wy * nk}; }
  function pt(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
  function hitAt(p) { return hits.slice().reverse().find(h => p[0] >= h.x && p[0] <= h.x + h.w && p[1] >= h.y && p[1] <= h.y + h.h); }
  function size() { const r = root.getBoundingClientRect(); W = Math.max(320, Math.round(r.width)); H = Math.max(300, Math.round(r.height)); cv.width = W; cv.height = H; layout(K.summary); fit(false); }

  let drag = null, moved = false, off = null;
  K.screens.map = {
    title: () => "World map",
    mount(el) {
      root = K.el("div", "world"); el.append(root);
      cv = K.el("canvas"); cv.setAttribute("aria-label", "World map: each country is a sea territory, each project an island. Find any project, sunk ones too, with the search on the ☰ realm sheet; the phone view lists what needs you."); root.append(cv); g = cv.getContext("2d");
      buildOverlays();
      cv.addEventListener("wheel", e => { e.preventDefault(); const [cx, cy] = pt(e), nk = Math.max(fitK() * .9, Math.min(4, k * (e.deltaY < 0 ? 1.15 : 1 / 1.15))), wx = (cx - tx) / k, wy = (cy - ty) / k; k = nk; tx = cx - wx * k; ty = cy - wy * k; anim = null; }, {passive: false});
      cv.addEventListener("pointerdown", e => { drag = {p: pt(e), tx, ty}; moved = false; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener("pointermove", e => {
        const p = pt(e);
        if (drag) { const dx = p[0] - drag.p[0], dy = p[1] - drag.p[1]; if (Math.abs(dx) + Math.abs(dy) > 4) { moved = true; tx = drag.tx + dx; ty = drag.ty + dy; anim = null; K.tip(); cv.classList.add("grabbing"); return; } }
        const h = hitAt(p); cv.classList.toggle("pointer", !!h); K.tip(e.clientX, e.clientY, h && document.getElementById("pop").hidden ? h.tip : "");
      });
      cv.addEventListener("pointerup", e => { const was = moved; drag = null; cv.classList.remove("grabbing"); if (was) return; const h = hitAt(pt(e)); K.tip(); if (h && h.go) { location.hash = h.go; return; } if (h && h.act) { h.act(); return; } if (h && h.pop) K.pop(e.clientX, e.clientY, h.pop); });
      cv.addEventListener("pointerleave", () => K.tip());
      cv.addEventListener("dblclick", e => { const h = hitAt(pt(e)); if (h && h.island) location.hash = siteHref(h.island.p.project); });
      addEventListener("resize", size);
      off = K.on(kind => { if (kind === "summary") { layout(K.summary); paintOverlays(); } });
      fitted = false; size(); paintOverlays(); draw();
    },
    unmount() { cancelAnimationFrame(raf); removeEventListener("resize", size); if (off) off(); K.tip(); },
  };
})();
