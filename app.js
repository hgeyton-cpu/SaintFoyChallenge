// Saint Foy Challenge v3: the page. Counting, the board, the four sections, the run card and picks, and the snow.
(function () {
  "use strict";
  const SF = window.SF;
  const KEY = "saintfoy-v2";                 // the same saved ticks as before
  const RING = 314.16;                       // the circle rings (r 50) and the dial's half circle (r 100)
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const RUN = Object.fromEntries(SF.RUNS.map((r) => [r.id, r]));
  const BAR = Object.fromEntries(SF.BARS.map((b) => [b.id, b]));
  const SECTOR = Object.fromEntries(SF.SECTORS.map((s) => [s.id, s]));
  const COLOUR = { green: "Green piste", blue: "Blue piste", red: "Red piste", black: "Black piste" };
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0) + "%";
  const km1 = (v) => v.toFixed(1) + " km";
  const reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // ISO week, e.g. "2026-53", in the viewer's local time
  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return t.getUTCFullYear() + "-" + Math.ceil(((t - y0) / 86400000 + 1) / 7);
  }
  const THIS_WEEK = isoWeek(new Date());

  // Me: the only state kept here. The board is read from the database.
  const me = { uid: "", name: "", runs: {}, bars: {}, updated: 0 };
  let board = [];
  let mode = { all: false };                 // false: groomed runs only
  let scope = "week";                        // board period
  let sector = "all";                        // board section
  let rankBy = "km";                         // the board ranks by km, or by runs
  let boardAll = false;                      // the board shows the top five, or everyone
  let db = null, synced = false, loadTimer = 0, pendingAction = null;
  let menuFor = null, cardFor = null;        // the run whose menu is open, and the run on the card
  let picking = false, picks = {};           // select several runs: on or off, and the runs picked
  let snowTarget = 0;
  let flakes = [];

  const status = (s, id) => (s.runs[id] ? s.runs[id].s : "open");
  const counts = (r) => mode.all || !r.ung;  // groomed-only mode leaves the ungroomed runs out of every total

  // Your progress: the counted runs, with closed ones left out of the total
  function progress(s) {
    const list = SF.RUNS.filter((r) => counts(r) && status(s, r.id) !== "closed");
    const done = list.filter((r) => status(s, r.id) === "done");
    return {
      runsTotal: list.length,
      runsDone: done.length,
      kmTotal: sum(list.map((r) => r.kmF)),
      kmDone: sum(done.map((r) => r.kmF)),
      barsDone: SF.BARS.filter((b) => s.bars[b.id]).length
    };
  }

  // The board's measure: counted runs marked done, in a period and a section
  function skied(s, period, sec) {
    let runs = 0, km = 0;
    for (const id in s.runs) {
      const v = s.runs[id], r = RUN[id];
      if (!r || v.s !== "done" || !counts(r)) continue;
      if (sec !== "all" && r.sector !== sec) continue;
      if (period === "week" && isoWeek(new Date(v.at)) !== THIS_WEEK) continue;
      runs += 1;
      km += r.kmF;
    }
    return { runs, km };
  }

  // Storage: this device always; the board too once the database answers.
  function saveLocal() {
    try { localStorage.setItem(KEY, JSON.stringify(me)); } catch (e) { /* private browsing: keep going */ }
  }
  function loadLocal() {
    try {
      const j = JSON.parse(localStorage.getItem(KEY) || "null");
      if (j) Object.assign(me, j);
    } catch (e) { /* unreadable: start again */ }
  }
  function note(msg) { $("#saveNote").textContent = msg; }
  function pushMe() {
    if (!db || !synced || !me.uid) return;
    const data = { uid: me.uid, name: me.name || "Skier", runs: me.runs, bars: me.bars, updated: me.updated };
    try {
      const p = db.doc("board/" + me.uid).set(data);
      if (p && p.catch) p.catch(() => note("The board did not save. Your ticks are kept on this device."));
    } catch (e) {
      note("The board did not save. Your ticks are kept on this device.");
    }
  }
  function save() {
    me.updated = Date.now();
    saveLocal();
    pushMe();
  }
  function adopt(d) {
    me.runs = d.runs || {};
    me.bars = d.bars || {};
    me.name = d.name || me.name;
    me.updated = d.updated || 0;
    saveLocal();
  }
  function onBoard(snap) {
    const docs = (snap && snap.docs) || [];
    board = [];
    let mine = null;
    for (const d of docs) {
      const data = d && d.data ? d.data() : null;
      if (!data || !data.uid) continue;
      board.push(data);
      if (data.uid === me.uid) mine = data;
    }
    const cached = !!(snap && snap.metadata && snap.metadata.fromCache);
    if (!synced && !cached) {
      synced = true;
      clearTimeout(loadTimer);
      if (mine && (mine.updated || 0) > (me.updated || 0)) adopt(mine);
      else pushMe();
      note("Saved to the board.");
    }
    render();
  }
  async function connect() {
    try {
      if (!window.claude || !window.claude.use) return;
      loadTimer = setTimeout(() => note("The board is taking a while. Your ticks are saved on this device."), 10000);
      const user = await window.claude.use("user");
      const id = user ? await user.id() : "";
      db = await window.claude.use("db");
      if (!db || !id) {
        db = null;
        clearTimeout(loadTimer);
        note("Saved on this device.");
        return;
      }
      me.uid = id;
      db.collection("board").onSnapshot(onBoard, () => note("The board could not load. Your ticks are saved on this device."));
    } catch (e) {
      db = null;
      clearTimeout(loadTimer);
      note("Saved on this device.");
    }
  }

  // Every change goes through here. The first change asks for a name, once.
  function tick(fn) {
    if (me.name) return fn();
    pendingAction = fn;
    $("#nameInput").value = "";
    $("#nameDlg").showModal();
  }
  function setRun(id, s) {
    if (s === "open") delete me.runs[id];
    else me.runs[id] = { s, at: new Date().toISOString() };
    save();
    render();
    const name = RUN[id].name;
    toast(s === "done" ? name + " ticked off." : s === "closed" ? name + " closed." : name + " reopened.");
  }
  function toggleDone(id) {
    tick(() => setRun(id, status(me, id) === "done" ? "open" : "done"));
  }
  function toggleBar(id) {
    tick(() => {
      const on = !me.bars[id];
      if (on) me.bars[id] = new Date().toISOString();
      else delete me.bars[id];
      save();
      render();
      toast(BAR[id].name + (on ? " ticked off." : " unticked."));
    });
  }
  // A group change: every picked run gets the same status, then the picks clear
  function setMany(ids, s) {
    for (const id of ids) {
      if (s === "open") delete me.runs[id];
      else me.runs[id] = { s, at: new Date().toISOString() };
    }
    picks = {};
    save();
    paintPicks();
    render();
    const n = ids.length;
    const what = s === "done" ? "marked done" : s === "closed" ? "closed" : "reopened";
    toast(n + (n === 1 ? " run " : " runs ") + what + ".");
  }

  // The three dots: a small menu under the button you pressed
  function openMenu(id, anchor) {
    menuFor = id;
    const m = $("#runMenu");
    $("#rmTitle").textContent = RUN[id].name;
    m.hidden = false;
    const s = status(me, id);
    for (const b of m.querySelectorAll("[data-act]")) b.disabled = b.dataset.act === s;
    const r = anchor.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    let top = r.bottom + 6;
    if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 6);
    m.style.left = Math.max(8, Math.min(r.right - mw, window.innerWidth - mw - 8)) + "px";
    m.style.top = top + "px";
    anchor.setAttribute("aria-expanded", "true");
    const first = m.querySelector("[data-act]:not(:disabled)");
    if (first) first.focus({ preventScroll: true });
  }
  function closeMenu() {
    if (!menuFor) return;
    $("#runMenu").hidden = true;
    for (const b of $$("[aria-expanded='true']")) b.setAttribute("aria-expanded", "false");
    menuFor = null;
  }
  $("#runMenu").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b || !menuFor) return;
    const id = menuFor, act = b.dataset.act;
    closeMenu();
    tick(() => setRun(id, act));
  });
  document.addEventListener("click", (e) => {
    if (!menuFor) return;
    if (e.target.closest("#runMenu, [data-menu], #rcDots")) return;
    closeMenu();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
  window.addEventListener("scroll", closeMenu, { passive: true });

  // The card under the map, for the run you tapped. Tapping another run moves it.
  function openCard(id) {
    cardFor = id;
    closeMenu();
    renderStrip();
  }
  function closeCard() {
    cardFor = null;
    closeMenu();
    renderStrip();
  }
  // After a tap on the map, bring the strip under the map into view if it is below the screen
  function reveal() {
    const s = $("#strip");
    if (s.hidden) return;
    const r = s.getBoundingClientRect();
    if (r.bottom > window.innerHeight || r.top < 0) {
      s.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
    }
  }
  function renderCard() {
    if (!cardFor) return;
    const r = RUN[cardFor], s = status(me, r.id);
    const sec = SECTOR[r.sector];
    $("#rcName").textContent = r.name;
    let meta = COLOUR[r.c] + ", " + km1(r.kmF) + (r.ung ? ", ungroomed" : "") + (sec ? ". " + sec.name + " section" : "");
    if (s === "done") meta += ". Done";
    if (s === "closed") meta += ". Closed";
    $("#rcMeta").textContent = meta;
    $("#runCard").classList.toggle("is-done", s === "done");
    $("#rcCheck").setAttribute("aria-label", (s === "done" ? "Undo: " : "Mark done: ") + r.name);
  }
  $("#rcCheck").addEventListener("click", () => { if (cardFor) toggleDone(cardFor); });
  $("#rcDots").addEventListener("click", (e) => {
    if (!cardFor) return;
    if (menuFor === cardFor) closeMenu();
    else openMenu(cardFor, e.currentTarget);
  });
  $("#rcClose").addEventListener("click", closeCard);

  // Select several: tap runs on the map to pick them, then mark them all at once
  function togglePick(id) {
    if (picks[id]) delete picks[id];
    else picks[id] = true;
    paintPicks();
    renderStrip();
  }
  // The run marks on the map: picked for a group change, and the one whose card is open
  function paintPicks() {
    for (const r of SF.RUNS) {
      const g = document.querySelector('#overlay [data-run="' + r.id + '"]');
      if (!g) continue;
      g.classList.toggle("picked", !!picks[r.id]);
      g.classList.toggle("focus", !picking && cardFor === r.id);
    }
  }
  function setPicking(on) {
    picking = on;
    if (on) { cardFor = null; closeMenu(); }
    else picks = {};
    const b = $("#selBtn");
    b.setAttribute("aria-pressed", String(on));
    b.textContent = on ? "Done selecting" : "Select several runs";
    paintPicks();
    renderStrip();
  }
  function renderPicks() {
    const ids = Object.keys(picks).filter((id) => RUN[id]);
    const names = ids.map((id) => RUN[id].name);
    $("#picksText").textContent = ids.length === 0
      ? "Tap runs on the map to pick them."
      : (ids.length <= 3 ? names.join(", ") : ids.length + " runs") + " picked.";
    for (const b of $$("[data-pick]")) b.disabled = ids.length === 0;
  }
  // Under the map: the card for one run, or the pick bar while selecting. Never both.
  function renderStrip() {
    const showPicks = picking, showCard = !picking && !!cardFor;
    $("#picksBar").hidden = !showPicks;
    $("#runCard").hidden = !showCard;
    $("#strip").hidden = !(showPicks || showCard);
    if (showCard) renderCard();
    if (showPicks) renderPicks();
    paintPicks();
  }
  $("#selBtn").addEventListener("click", () => setPicking(!picking));
  for (const b of $$("[data-pick]")) b.addEventListener("click", () => {
    const act = b.dataset.pick;
    if (act === "clear") {
      picks = {};
      paintPicks();
      renderStrip();
      return;
    }
    const ids = Object.keys(picks).filter((id) => RUN[id]);
    if (!ids.length) return;
    tick(() => setMany(ids, act));
  });

  // Name
  $("#nameForm").addEventListener("submit", () => {
    me.name = ($("#nameInput").value || "").trim().slice(0, 16) || "Skier";
    save();
    const fn = pendingAction;
    pendingAction = null;
    render();
    if (fn) fn();
  });
  $("#nameBtn").addEventListener("click", () => {
    $("#nameInput").value = me.name || "";
    $("#nameDlg").showModal();
  });

  // Rendering
  function ring(sel, f) { $(sel).style.strokeDasharray = (f * RING).toFixed(1) + " " + RING; }
  function renderGauges() {
    const s = progress(me);
    $("#runsPct").textContent = pct(s.runsDone, s.runsTotal);
    $("#runsCount").textContent = s.runsDone + " of " + s.runsTotal + " pistes";
    ring("#runsRing", s.runsTotal ? s.runsDone / s.runsTotal : 0);
    const kf = s.kmTotal ? Math.min(1, s.kmDone / s.kmTotal) : 0;
    $("#kmArc").style.strokeDasharray = (kf * RING).toFixed(1) + " " + RING;
    $("#needle").style.transform = "translate(120px, 120px) rotate(" + (-90 + 180 * kf).toFixed(1) + "deg)";
    $("#kmNow").textContent = km1(s.kmDone);
    $("#kmMetres").textContent = Math.round(s.kmDone * 1000).toLocaleString("en-GB") + " m of " + km1(s.kmTotal);
    $("#barsPct").textContent = pct(s.barsDone, SF.BARS.length);
    $("#barsCount").textContent = s.barsDone + " of " + SF.BARS.length + " bars";
    ring("#barsRing", s.barsDone / SF.BARS.length);
    $("#modeNote").textContent = mode.all
      ? "Counting all " + SF.RUNS.length + " pistes, groomed and ungroomed. Closed pistes leave the total."
      : "Counting the groomed pistes only. Closed pistes leave the total.";
    const season = skied(me, "season", "all");
    $("#heroKm").textContent = season.km.toFixed(1);
    snowTarget = Math.min(1, season.km / SF.TOTAL_KM);
    if (reduce) snowStep();
  }
  function renderSectionBars() {
    $("#sectionBars").innerHTML = SF.SECTORS.map((sec) => {
      const list = SF.RUNS.filter((r) => r.sector === sec.id && counts(r) && status(me, r.id) !== "closed");
      const done = list.filter((r) => status(me, r.id) === "done").length;
      const w = list.length ? Math.round((100 * done) / list.length) : 0;
      return "<li><span>" + esc(sec.name) + '</span><span class="sb-bar"><i style="width:' + w + '%"></i></span>' +
        '<span class="sb-count">' + done + " of " + list.length + "</span></li>";
    }).join("");
  }
  const TOP = 5;                             // the board shows the top five until you ask for everyone
  function renderBoard() {
    const rows = board.filter((p) => p.uid !== me.uid)
      .concat([{ uid: me.uid, name: me.name || "You", runs: me.runs, bars: me.bars }])
      .map((p) => Object.assign({ name: p.name || "Skier", mine: p.uid === me.uid }, skied(p, scope, sector)))
      .filter((r) => r.runs > 0 || r.mine)
      .sort((a, b) => rankBy === "runs"
        ? b.runs - a.runs || b.km - a.km || a.name.localeCompare(b.name)
        : b.km - a.km || b.runs - a.runs || a.name.localeCompare(b.name));
    rows.forEach((r, i) => { r.rank = i + 1; });
    const when = scope === "week" ? "this week" : "this season";
    const where = SECTOR[sector] ? " in " + SECTOR[sector].name : "";
    const shown = boardAll ? rows.slice() : rows.slice(0, TOP);
    const mine = rows.find((r) => r.mine);
    if (!boardAll && mine && mine.rank > TOP) shown.push(mine);   // you stay visible below the top five
    const val = (r) => {
      const runs = r.runs + (r.runs === 1 ? " run" : " runs");
      return rankBy === "runs"
        ? "<b>" + runs + "</b><small>" + km1(r.km) + "</small>"
        : "<b>" + km1(r.km) + "</b><small>" + runs + "</small>";
    };
    const html = shown.map((r) =>
      '<li class="' + (r.mine ? "me" : "") + (!boardAll && r.rank > TOP ? " gap" : "") + '">' +
      '<span class="rank">' + r.rank + "</span>" +
      '<span class="who">' + esc(r.name) + (r.mine ? " (you)" : "") + "</span>" +
      '<span class="val">' + val(r) + "</span></li>").join("");
    $("#boardRows").innerHTML = html || '<li class="empty">Nobody has ticked a run ' + when + where + ". Tap a run on the map to start.</li>";
    $("#boardNote").textContent = (rankBy === "runs" ? "Ranked by runs" : "Ranked by km") + ", counting runs marked done " + when + where + ".";
    const more = $("#boardMore");
    more.hidden = rows.length <= TOP;
    more.textContent = boardAll ? "Show fewer" : "Show everyone (" + rows.length + ")";
  }
  function runRow(r) {
    const s = status(me, r.id), name = esc(r.name);
    const chip = s === "done" ? '<span class="chip done">Done</span>' : s === "closed" ? '<span class="chip closed">Closed</span>' : '<span class="chip">Open</span>';
    return '<li class="run-row' + (s === "done" ? " is-done" : "") + (s === "closed" ? " is-closed" : "") + (counts(r) ? "" : " skip") + '">' +
      '<button class="check" type="button" data-check="' + r.id + '" aria-label="' + (s === "done" ? "Undo: " : "Mark done: ") + name + '">&#10003;</button>' +
      '<span class="nm" data-show="' + r.id + '"><i class="sh-inline ' + r.c + '"></i>' + name + (r.ung ? ' <em class="ung-tag">Ungroomed</em>' : "") + "</span>" +
      '<span class="meta">' + km1(r.kmF) + "</span>" + chip +
      '<button class="dots" type="button" data-menu="' + r.id + '" aria-haspopup="menu" aria-expanded="false" aria-label="Options: ' + name + '">&#8943;</button></li>';
  }
  function renderSections() {
    $("#sections").innerHTML = SF.SECTORS.map((sec) => {
      const list = SF.RUNS.filter((r) => r.sector === sec.id);
      const open = list.filter((r) => counts(r) && status(me, r.id) !== "closed");
      const done = open.filter((r) => status(me, r.id) === "done").length;
      return '<div class="sec"><div class="sec-title"><h3>' + esc(sec.name) + "</h3><span>" + done + " of " + open.length + " done</span></div>" +
        '<p class="sec-lift">' + esc(sec.lift) + '</p><ul class="runlist">' + list.map(runRow).join("") + "</ul></div>";
    }).join("");
  }
  function renderBars() {
    $("#barRows").innerHTML = SF.BARS.map((b) =>
      '<li><button class="tick-row" type="button" data-bar="' + b.id + '"><span class="nm">' + esc(b.name) +
      '</span><span class="meta">' + esc(b.type) + "</span>" +
      (me.bars[b.id] ? '<span class="chip done">Ticked</span>' : '<span class="chip">Not yet</span>') + "</button></li>").join("");
  }
  function render() {
    renderGauges();
    renderSectionBars();
    renderBoard();
    renderSections();
    renderBars();
    renderStrip();
    paintPicks();
    SF.MapView.paint((id) => status(me, id), (id) => !!me.bars[id]);
  }

  // Taps in the lists: the round tick, the three dots, or the name, which shows the run under the map
  $("#sections").addEventListener("click", (e) => {
    const c = e.target.closest("[data-check]");
    if (c) { toggleDone(c.dataset.check); return; }
    const d = e.target.closest("[data-menu]");
    if (d) {
      if (menuFor === d.dataset.menu) closeMenu();
      else openMenu(d.dataset.menu, d);
      return;
    }
    const n = e.target.closest("[data-show]");
    if (n) {
      if (picking) setPicking(false);
      openCard(n.dataset.show);
      $("#map").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  $("#barRows").addEventListener("click", (e) => {
    const b = e.target.closest("[data-bar]");
    if (b) toggleBar(b.dataset.bar);
  });

  // Filters
  for (const b of $$("[data-mode]")) b.addEventListener("click", () => {
    mode.all = b.dataset.mode === "all";
    for (const x of $$("[data-mode]")) x.setAttribute("aria-pressed", String(x === b));
    render();
  });
  for (const b of $$("[data-scope]")) b.addEventListener("click", () => {
    scope = b.dataset.scope;
    for (const x of $$("[data-scope]")) x.setAttribute("aria-pressed", String(x === b));
    renderBoard();
  });
  $("#sectorSel").addEventListener("change", (e) => {
    sector = e.target.value;
    renderBoard();
  });
  for (const b of $$("[data-rank]")) b.addEventListener("click", () => {
    rankBy = b.dataset.rank;
    for (const x of $$("[data-rank]")) x.setAttribute("aria-pressed", String(x === b));
    renderBoard();
  });
  $("#boardMore").addEventListener("click", () => {
    boardAll = !boardAll;
    renderBoard();
  });

  // Toast
  let toastT = 0;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("show"), 2200);
  }

  // Reset: two taps
  let resetArmed = false, resetT = 0;
  $("#resetBtn").addEventListener("click", () => {
    const b = $("#resetBtn");
    if (!resetArmed) {
      resetArmed = true;
      b.textContent = "Tap again to clear all my ticks";
      clearTimeout(resetT);
      resetT = setTimeout(() => { resetArmed = false; b.textContent = "Reset my ticks"; }, 3500);
      return;
    }
    resetArmed = false;
    clearTimeout(resetT);
    b.textContent = "Reset my ticks";
    me.runs = {};
    me.bars = {};
    save();
    render();
    toast("Ticks cleared.");
  });

  $("#zin").addEventListener("click", () => SF.MapView.zoom(1.35));
  $("#zout").addEventListener("click", () => SF.MapView.zoom(1 / 1.35));
  $("#zfit").addEventListener("click", () => SF.MapView.fit(true));

  // Snow: falls in the hero, and more of it the more you have skied this season.
  const cv = $("#snow"), cx = cv.getContext("2d");
  function newFlake(w, h, anywhere) {
    return { x: Math.random() * w, y: anywhere ? Math.random() * h : -6, r: 1 + Math.random() * 2.6,
      v: 0.5 + Math.random() * 1.3, drift: (Math.random() - 0.5) * 0.4, p: Math.random() * 6, a: 0.4 + Math.random() * 0.5 };
  }
  function sizeSnow() {
    const box = cv.parentElement.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(box.width * dpr);
    cv.height = Math.round(box.height * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function snowStep() {
    const box = cv.parentElement.getBoundingClientRect();
    const want = Math.round(30 + 170 * snowTarget);
    while (flakes.length < want) flakes.push(newFlake(box.width, box.height, true));
    if (flakes.length > want) flakes.length = want;
    cx.clearRect(0, 0, box.width, box.height);
    cx.fillStyle = "#fff";
    for (const f of flakes) {
      if (!reduce) {
        f.y += f.v;
        f.p += 0.02;
        f.x += Math.sin(f.p) * 0.4 + f.drift;
        if (f.y > box.height + 4) Object.assign(f, newFlake(box.width, box.height, false));
      }
      cx.globalAlpha = f.a;
      cx.beginPath();
      cx.arc(f.x, f.y, f.r, 0, 6.2832);
      cx.fill();
    }
    cx.globalAlpha = 1;
    if (!reduce) requestAnimationFrame(snowStep);
  }

  // Start: show this device at once, then join the board when the database answers.
  loadLocal();
  note("Saved on this device.");
  SF.MapView.init({
    vp: $("#vp"), stage: $("#stage"), svg: $("#overlay"),
    onRun: (id) => { if (picking) togglePick(id); else openCard(id); reveal(); },
    onBar: toggleBar
  });
  SF.MapView.fit(true);
  setTimeout(() => SF.renderTerrain($("#terrain")), 0);
  sizeSnow();
  window.addEventListener("resize", sizeSnow);
  render();
  snowStep();
  connect();
})();
