"use strict";
const TIDY = {}; {
  const note = (k, n = 1) => { TIDY[k] = (TIDY[k] || 0) + n; }, dayOf = t => Math.floor((t + 28800) / 86400), end = dayOf(D.made), ids = new Set(D.chats.map(c => c.id)), names = new Set(HOME.projects.map(p => p.name));
  const okT = t => typeof t === "number" && isFinite(t) && dayOf(t) <= end && dayOf(t) > end - 400, fixT = (x, k = "t") => { if (!okT(x[k])) { x[k] = D.made; note("with a date that can’t be right, shown on the last day"); } };
  const code = (x, k) => { if (typeof x[k] === "string" && /[<>&"]/.test(x[k])) { x[k] = x[k].replace(/[<>&"]/g, ""); note("with stray code in them, taken out"); } };
  for (const l of [D.asks, D.runs, D.stops, TH.dec, FL.fixes]) for (const x of l) fixT(x);
  for (const a of D.asks) { for (const k of ["f", "h", "d", "r"]) a[k] ||= []; if (a.at && !okT(a.at)) a.at = a.t; }
  for (const r of D.runs) { for (const k of ["m", "j", "g"]) code(r, k); if (!r.m) { r.m = "AI not recorded"; note("helpers whose AI wasn’t recorded"); } r.n ||= "Helper without a name"; if (r.i != null && !D.asks[r.i]) { r.i = null; note("helpers whose request is missing"); } if (r.e && r.e < r.t) r.e = 0; }
  for (const s of D.stops) { if (s.ai && !["wrong", "right", "unsure"].includes(s.ai)) { s.ai = ""; note("safety stops with a verdict nobody can read, shown as not judged"); } if (s.i != null && !D.asks[s.i]) s.i = null; s.y ||= "no reason recorded"; }
  for (const d of TH.dec) for (const k of ["by", "undo", "id"]) code(d, k);
  for (const w of TH.watch) code(w, "every");
  for (const l of FL.lessons) code(l, "id");
  for (const b of TH.board || []) for (const k of ["date", "name", "id"]) code(b, k);
  const lost = {}; for (const x of [...D.asks, ...D.runs, ...D.stops]) if (x.c && !ids.has(x.c)) { const z = lost[x.c] ||= { id: x.c, n: "Chat whose record is missing", p: x.p, a: x.t, b: x.t, z: x.t, s: "done", q: "", say: "", m: 0, act: [], by: null }; z.a = z.b = Math.min(z.a, x.t); z.z = Math.max(z.z, x.t); }
  for (const c of Object.values(lost)) { D.chats.push(c); ids.add(c.id); note("chats whose own record is missing"); }
  for (const c of D.chats) { if (c.by && !ids.has(c.by)) c.by = null; c.n ||= "Chat without a name"; c.q ||= ""; c.say ||= ""; }
  D.mail = D.mail.filter(m => ids.has(m[0]) && ids.has(m[1]) && okT(m[2])); D.links = D.links.filter(m => ids.has(m[0]) && ids.has(m[1]));
  for (const p of new Set([...D.asks, ...D.runs, ...D.chats].map(x => x.p))) if (p && !names.has(p)) { HOME.projects.push({ name: p, group: "personal", days: {}, by: {}, n: {}, new: {}, ai: [], last: null, open: [] }); names.add(p); note("projects without an entry of their own"); }
  const at1 = TH.burn.at, made1 = Date.parse(HOME.made) / 1e3; if (HOME.claude?.used != null && okT(made1) && !(at1.at(-1)?.[0] >= made1)) at1.push([made1, HOME.claude.used]);
}
const FIRST = [D.asks, D.runs, D.stops, TH.dec, FL.fixes, ...TH.q.map(q => Object.keys(q.by || {}).map(d => ({ t: Date.parse(d) / 1e3 - 28800 })))].reduce((m, l) => l.reduce((n, x) => x.t > 0 ? Math.min(n, x.t) : n, m), D.made - 31 * 86400);
