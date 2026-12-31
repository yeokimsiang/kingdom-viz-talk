"use strict";
let DAY = 0; const MINE = {}; try { localStorage.clear(); localStorage.setItem("kingdom.view", "map"); } catch (e) {}
const answer = (u, o) => {
  const q = new URL(u, "http://x"), p = q.searchParams;
  if (q.pathname === "/api/summary") { const s = structuredClone(DAYS[DAY]); for (const x of s.projects) { const m = MINE[x.project]; if (m === "keep") Object.assign(x, {kept: true, state: "awake", shelves_in: null}); if (m === "sink") Object.assign(x, {state: "sunk", sunk_at: "2020-01-01T00:00:00Z"}); if (m === "undo") {} } return s; }
  if (q.pathname === "/api/query") { const k = (p.get("kinds") || "").split(",").filter(Boolean), l = EVENTS.filter(e => (!p.get("project") || e.project === p.get("project")) && (!p.get("chat") || e.chat === p.get("chat")) && (!k.length || k.includes(e.kind))); return {events: l, total: l.length, truncated: false}; }
  if (q.pathname === "/api/events") return {events: [], now: DAYS[DAY].now, collector_seen: DAYS[DAY].collector_seen};
  if (q.pathname === "/api/island") { const b = new URLSearchParams(o.body); MINE[b.get("project")] = b.get("choice"); return {ok: true}; }
  return {missing: true, ok: true};
};
window.fetch = async (u, o) => ({ok: true, status: 200, json: async () => answer(String(u), o || {})});
addEventListener("message", e => {
  if (e.data === "reset") { DAY = 0; for (const k in MINE) delete MINE[k]; location.hash = "#/map"; K.refresh(); }
  if (/^day:/.test(e.data)) { DAY = +e.data.slice(4); if (!/map|^$|^#\/$/.test(location.hash)) location.hash = "#/map"; K.refresh(); }
});
