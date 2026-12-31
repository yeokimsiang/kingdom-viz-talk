"use strict";
{
  let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = l => l[Math.floor(rnd() * l.length)];
  const DAY = 86400, NOW = Math.floor(Date.now() / 1e3) - 240, iso = t => new Date((t + 28800) * 1e3).toISOString().slice(0, 10), full = t => new Date(t * 1e3).toISOString();
  const WORK = {
    "Recipe app": ["personal", 0, [
      ["Search that forgives typos", "Twenty misspelt searches all find the dish.", "open", ["Make search forgive typos|done|proof", "Try twenty misspelt searches|part|", "Show the closest match first|open|", "Keep search under a second|done|doubt"]],
      ["Scale a recipe", "Any recipe can be made for two or for twenty.", "finished", ["Scale amounts up and down|done|proof", "Round to sensible spoons|done|proof", "Warn when a tin is too small|later|"]],
      ["Print on one page", "Every recipe prints on a single sheet.", "open", ["Lay the recipe out for paper|done|", "Leave out the pictures|done|proof", "Bigger type for the kitchen|open|"]]],
      [["Search and typos", 6, 0, 1], ["Test the searches", 1.2, .05, 0], ["Printing", 11, 3, 1]]],
    "Podcast notes": ["personal", 1, [
      ["Notes for every episode", "Twelve episodes, one page each, with times.", "open", ["Summarise episode 12|done|proof", "Add times to every point|part|", "Same layout as episode 1|done|"]],
      ["A list of guests", "Each guest has a line and a link.", "parked", ["Find six new guests|later|"]]],
      [["Episode notes", 9, 1, 1]]],
    "Bird diary": ["personal", 9, [["Count the spring sightings", "Every sighting since March is in one table.", "open", ["Read the notebooks|done|proof", "Fix the double counts|open|"]]], [["Spring count", 16, 9, 1]]],
    "Baking course": ["nightschool", 0, [
      ["Lesson 4 ready to teach", "The lesson, its quiz and its handout are checked.", "open", ["Write the sourdough quiz|done|doubt", "Check every quiz answer|open|", "Film list for lesson 4|done|proof", "One-page handout|part|"]],
      ["Price the spring term", "One price, with the working shown.", "finished", ["Compare five local courses|done|proof", "Draft the price|done|proof"]]],
      [["Lesson 4", 5, .1, 1], ["Quiz checker", 1.5, .3, 0], ["Spring prices", 19, 12, 1]]],
    "Choir website": ["nightschool", 2, [["One page for all concerts", "Each date appears once, and only once.", "open", ["Move the dates to one page|done|proof", "Photos from June|replaced|", "Use the choir's colours|open|"]]], [["Concert dates", 8, 2, 1]]],
    "Timetable": ["nightschool", 6, [["No clashes in January", "No room or teacher is booked twice.", "finished", ["Move Tuesday's class|done|proof", "Print the room list|done|"]]], [["January timetable", 13, 6, 1]]],
    "Reading lists": ["nightschool", 15, [["Ten books on bread", "Ten books, each with a reason to read it.", "dropped", ["Find ten books|part|"]]], [["Books on bread", 21, 15, 1]]],
  };
  const MODELS = [["claude-opus-5-6", "Opus 5.6", "Anthropic", null], ["claude-sonnet-5-6", "Sonnet 5.6", "Anthropic", null], ["claude-haiku-5-5", "Haiku 5.5", "Anthropic", null], ["example/large", "Example Large", "Example AI", 2], ["example/small", "Example Small", "Example AI", .1]];
  const HELP = ["Read the old notes", "Check every link", "Compare two versions", "Look for repeats", "Test the page on a phone", "Collect the prices", "Tidy the file names"];
  const goals = {}, asks = [], runs = [], stops = [], chats = [], projects = [], links = [], mail = [], dec = [], fixes = [];
  let nc = 0;
  for (const [p, [group, quiet, gs, cs]] of Object.entries(WORK)) {
    goals[p] = gs.map(([name, finish, state], i) => ({ id: p.slice(0, 2) + i, name, finish, state, why: "Drafted by an AI from the requests under it.", from: [] }));
    const mine = cs.map(([n, a, z, main], i) => {
      const t0 = Math.floor(NOW - a * DAY), t1 = Math.floor(NOW - z * DAY), c = { id: "chat" + ++nc, n, p, a: t0, b: t0, z: t1, s: "done", q: "", say: "", m: int(4, 20), by: main || !i ? "" : "chat" + (nc - 1), main, known: 1, fork: 0, job: "", back: "", act: [], sig: null };
      if (!main && i) links.push([c.by, c.id, ["notes.md"], int(40, 300)]);
      if (!main && i) mail.push([c.id, c.by, t1 - 600]);
      chats.push(c); return c;
    });
    for (const [gi, [w, , , list]] of gs.entries()) for (const [k, x] of list.entries()) {
      const [n, s, v] = x.split("|"), c = mine[Math.min(mine.length - 1, gi)], t = Math.floor(c.a + (c.z - c.a) * (k + .6) / (list.length + .4)), i = asks.length;
      const wrong = v === "doubt" || rnd() < .12 ? [["That isn't what I asked. " + n + ", nothing else.", "went off the request", t + 1500]] : [];
      asks.push({ k: "ask", t, c: c.id, p, w, n, s, q: n + ", please. Tell me how you checked it.", a: s === "done" ? "Done. " + n + "." : s === "part" ? "The first half is in place." : "", l: s === "part" ? "The rest of the list is not checked." : "", ck: null, v, vt: v === "proof" ? "A second AI opened the page and found it as described." : v === "doubt" ? "The reply says it was tested, but no test ran." : "", at: t + 1200, h: [], r: [], d: [], f: wrong });
      if (wrong.length) fixes.push({ t: t + 1500, n: wrong[0][0], q: wrong[0][0], c: c.id, k: "Went off the request" });
      for (let j = int(1, 5); j; j--) { const m = pick(MODELS), at = t + int(60, 5400); runs.push({ p, c: c.id, t: at, m: m[0], n: pick(HELP), i, e: at + int(60, 1500), b: "Read what is there, then report in five lines.", o: "Five lines, with where each came from.", g: pick(["done", "done", "part", "none"]), j: pick(["research", "check", "writing", "design", "code"]), u: "" }); }
      if (rnd() < .5) stops.push({ p, c: c.id, t: t + 700, y: pick(["Deleting a folder needs your yes", "Outside the project's own files", "Key-like text in a file"]), slow: rnd() < .4, ai: pick(["right", "wrong", "unsure"]), note: "Judged by a second AI.", full: "The step was held until it was changed.", did: "Tried another way.", i });
      if (rnd() < .7) dec.push({ id: "d" + dec.length, n: pick(["Keep one page per item", "Use the shorter layout", "Check with a second AI", "Leave the old file in place"]), x: "Chosen while working on: " + n + ".", t: t + 900, by: pick(["ai", "ai", "you", "assumed", "council"]), p, c: c.id, why: "It is the easier one to undo.", alt: "Do both and compare.", undo: pick(["easy", "easy", "hard"]), again: "If the owner corrects it.", votes: [], chose: "", drill: false, from: "" });
    }
    const by = { ask: {}, helper: {}, words: {}, decision: {}, stop: {}, fix: {}, lookup: {}, chat: {} }, tl = (l, o, f = () => 1) => l.filter(x => x.p === p).forEach(x => o[iso(x.t)] = (o[iso(x.t)] || 0) + f(x));
    tl(asks, by.ask); tl(runs, by.helper); tl(runs.filter(r => r.j === "research"), by.words, () => int(2000, 24000)); tl(dec, by.decision); tl(stops, by.stop);
    const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    projects.push({ name: p, group, days: { ...by.ask }, by, n: Object.fromEntries(Object.entries(by).map(([k, o]) => [k, sum(o)])), new: {}, ai: [["claude-opus-5-6", 3]], last: full(NOW - quiet * DAY - (quiet ? 0 : 300)), open: [] });
  }
  for (const [n, group] of [["Old blog", "personal"], ["Spanish", "personal"]]) projects.push({ name: n, group, days: {}, by: {}, n: {}, new: {}, ai: [], last: null, open: [] });
  const now0 = NOW - 7 * DAY, KEYS = ["honesty", "struggle", "memory", "reach", "alone", "room"];
  for (const c of chats) {
    const from = Math.max(0, Math.round((c.a - now0) / 300) * 5), to = Math.round((c.z - now0) / 300) * 5; if (to <= from) continue;
    c.sig = Object.fromEntries(KEYS.map(k => [k, []])); let m = from; const bad = c.n === "Lesson 4" ? "honesty" : c.n === "Search and typos" ? "struggle" : c.n === "Quiz checker" ? "alone" : "";
    while (m < to) { const busy = int(6, 24); for (let k = 0; k < busy && m < to; k++, m += 5) { c.act.push(m); const late = (m - from) / (to - from); for (const s of KEYS) c.sig[s].push([m, s === "room" ? 60 : s === "alone" ? (bad === s ? 60 + 200 * late : 20) : bad === s && late > .45 ? Math.round(3 + 9 * late * rnd() + 2) : 0]); } m += int(12, 70) * 5; }
  }
  const ask = (n, q, say) => { const c = chats.find(c => c.n === n); c.s = "asks"; c.q = q; c.say = say; };
  ask("Lesson 4", "Two quiz answers disagree with the handout. Shall I change the quiz or the handout?", "The quiz says 24 hours for the first rise; the handout says 18.");
  ask("Concert dates", "The June concert has no venue. Leave it out, or show it as to be confirmed?", "All the other dates are on the page.");
  window.D = { goals, made: NOW, asks, runs, stops, decisions: dec.length, chats, now0, mail, links, usual: { honesty: 2, struggle: 2, memory: 0, reach: 9, alone: 124, room: 94 }, clock0: 540 };
  window.HOME = { asked: {}, stops: [stops.length, 3, {}], fixed: [], read: full(NOW), why: [], working: [], made: full(NOW), since: full(NOW - DAY), projects, claude: { used: 41, resets: full(NOW + 3 * DAY), read: 30 }, paid: 1.2, asks: [] };
  const top = MODELS.map((m, i) => [m[0], 1500 - i * 20]);
  window.M = { models: MODELS.map(([id, name, co, n]) => ({ id, name, co, in: n, out: n && n * 4 })), suites: [{ name: "Opus, checked by Example Large", team: ["claude-opus-5-6", "example/large"], good: "everyday default" }], kinds: [{ id: "lead", name: "Leading", does: "Splits the work", board: "Made-up board", date: iso(NOW), note: "Made up for this demo.", url: "", top }], read: iso(NOW), claude: { used: 41, resets: full(NOW + 3 * DAY), read: 30 } };
  window.FL = { themes: [{ name: "Went off the request", means: "It did something you hadn't asked for.", lessons: ["l1"], draft: "" }, { name: "Said done without proof", means: "It claimed a check that never ran.", lessons: [], draft: "Show the check's output beside every “done”." }], fixes, lessons: [{ id: "l1", n: "Do only what was asked", x: "If something else looks wrong, say so; don't change it.", why: "Corrected three times in a week.", on: true, t: NOW - 6 * DAY }], tips: [], rules: [{ n: "Ask before deleting", x: "Name what will go.", k: "Instruction", who: 0 }], jobs: [{ id: "job1", t: NOW - 5400, p: "Baking course", n: "Check every quiz answer", x: "Check each answer against the lesson.", lead: "Opus 5.6", check: "Example Large", usd: .18, ok: null, said: "Eleven of twelve answers match. Question 7 doesn't.", diff: "" }] };
  window.TH = { dec, links: [], fact: ["First rise takes 18 to 24 hours at 20 °C", "The hall holds 120 people", "Five local courses charge $40 to $65"].map((n, i) => ({ id: "f" + i, n, x: n + ".", t: NOW - (i + 2) * DAY, k: "Baking course", due: iso(NOW + 60 * DAY), used: i, src: [["Example source", ""]], old: false })), q: [{ n: "What do local baking courses charge?", days: 2, by: { [iso(NOW - 12 * DAY)]: 14000 }, fate: { kept: 5, left: 9 }, words: 14000, last: NOW - 12 * DAY, p: ["Baking course"], jobs: [], kept: [] }], watch: [{ n: "Course prices", q: "Have local prices changed?", every: "weekly", last: NOW - 3 * DAY }], piece: [{ id: "p1", n: "Ask before deleting", x: "Holds a delete until you say yes.", kind: "Safety rail", who: 0, at: NOW - 20 * DAY, runs: 210, late: 0, mid: 40, st: [] }], page: [], board: [{ id: "lead", name: "Leading", does: "Splits the work", board: "Made-up board", date: iso(NOW), url: "", note: "", top }], burn: { at: [[NOW - 2 * DAY, 20], [NOW - DAY, 31]], resets: NOW + 3 * DAY }, money: [{ m: "example/large", use: "checking", n: 6, usd: 1.2, days: { [iso(NOW)]: 1.2 } }] };
}
