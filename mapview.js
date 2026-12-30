// Saint Foy Challenge v2: the piste map. Pan, zoom and tap. Pins and labels keep their size on screen.
(function (ns) {
  "use strict";
  const W = 1600, H = 1239, NS = "http://www.w3.org/2000/svg", MAX_K = 1.8;
  let vp, stage, svg, k = 0.25, tx = 0, ty = 0, onRun = () => {}, onBar = () => {};
  const scaled = [];          // [element, x, y]: kept at a fixed size on screen
  const runEls = {}, barEls = {};
  let runList = [], barList = [];   // the runs' lines and the bars' pins, for the nearest tap
  const pointers = new Map();
  let drag = null, pinch = null;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pts = (a) => a.map((p) => p[0] + "," + p[1]).join(" ");
  function make(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const a in attrs) e.setAttribute(a, attrs[a]);
    if (parent) parent.appendChild(e);
    return e;
  }
  // The point halfway along a polyline, by length.
  function midpoint(a) {
    const seg = [];
    let total = 0;
    for (let i = 1; i < a.length; i++) {
      const d = Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]);
      seg.push(d);
      total += d;
    }
    let half = total / 2;
    for (let i = 0; i < seg.length; i++) {
      if (half <= seg[i]) {
        const t = seg[i] ? half / seg[i] : 0;
        return [a[i][0] + (a[i + 1][0] - a[i][0]) * t, a[i][1] + (a[i + 1][1] - a[i][1]) * t];
      }
      half -= seg[i];
    }
    return a[a.length - 1];
  }

  function build(data) {
    runList = data.RUNS;
    barList = data.BARS;
    const gl = make("g", { class: "lifts" }, svg);
    for (const L of data.LIFTS) {
      make("polyline", { class: "lift", points: pts(L.pts) }, gl);
      const a = L.pts[0], b = L.pts[1];
      const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 55));
      for (let i = 1; i < n; i++) {
        make("circle", { class: "pylon", cx: a[0] + ((b[0] - a[0]) * i) / n, cy: a[1] + ((b[1] - a[1]) * i) / n, r: 3.5 }, gl);
      }
    }
    for (const C of data.CARPETS) make("polyline", { class: "carpet", points: pts(C.pts) }, gl);

    const gr = make("g", { class: "runs" }, svg);
    for (const r of data.RUNS) {
      const cls = "run c-" + r.c + (r.ung ? " ung" : "") + (r.ret ? " ret" : "");
      const g = make("g", { class: cls, "data-run": r.id }, gr);
      make("polyline", { class: "halo", points: pts(r.pts) }, g);
      make("polyline", { class: "line", points: pts(r.pts) }, g);
      if (!r.ret) make("polyline", { class: "hit", points: pts(r.pts) }, g);
      const m = midpoint(r.pts);
      const mk = make("g", { class: "mark" }, g);
      make("path", { d: "M-6,-6L6,6M6,-6L-6,6" }, mk);
      scaled.push([mk, m[0], m[1]]);
      runEls[r.id] = g;
    }

    const glab = make("g", { class: "rlabels" }, svg);
    for (const r of data.RUNS) {
      const m = midpoint(r.pts);
      const g = make("g", {}, glab);
      make("text", { class: "rtext", x: 0, y: -10, "text-anchor": "middle" }, g).textContent = r.name;
      scaled.push([g, m[0], m[1]]);
    }

    const gp = make("g", { class: "places" }, svg);
    for (const p of data.PLACES) {
      const g = make("g", {}, gp);
      const t = make("text", { class: "ptext", x: 0, y: 0, "text-anchor": "middle" }, g);
      t.textContent = p.s ? p.t + "  " + p.s : p.t;
      scaled.push([g, p.x, p.y]);
    }

    const gb = make("g", { class: "bars" }, svg);
    for (const b of data.BARS) {
      const g = make("g", { class: "bar", "data-bar": b.id }, gb);
      make("circle", { class: "pin-hit", r: 22 }, g);
      make("circle", { class: "pin", r: 13 }, g);
      make("path", { class: "tick", d: "M-5,0L-1.5,4L5,-4" }, g);
      make("text", { class: "btext", x: 0, y: -17, "text-anchor": "middle" }, g).textContent = b.name;
      scaled.push([g, b.x, b.y]);
      barEls[b.id] = g;
    }
  }

  function apply() {
    stage.style.transform = "translate(" + tx + "px, " + ty + "px) scale(" + k + ")";
    stage.style.setProperty("--k", k.toFixed(4));
    vp.classList.toggle("small", k < 0.42);
    const s = (1 / k).toFixed(4);
    for (const it of scaled) it[0].setAttribute("transform", "translate(" + it[1] + "," + it[2] + ") scale(" + s + ")");
  }
  const fitK = () => Math.min(vp.clientWidth / W, vp.clientHeight / H);
  const minK = () => Math.max(0.12, fitK() * 0.98);
  function clampPan() {
    const vw = vp.clientWidth, vh = vp.clientHeight, sw = W * k, sh = H * k;
    tx = sw <= vw ? (vw - sw) / 2 : clamp(tx, vw - sw - 60, 60);
    ty = sh <= vh ? (vh - sh) / 2 : clamp(ty, vh - sh - 60, 60);
  }
  function zoomAt(cx, cy, nk) {
    nk = clamp(nk, minK(), MAX_K);
    const f = nk / k;
    tx = cx - (cx - tx) * f;
    ty = cy - (cy - ty) * f;
    k = nk;
    clampPan();
    apply();
  }
  // whole: the whole mountain in view. Otherwise the full width, which crops the top and bottom.
  function fit(whole) {
    k = whole ? fitK() : Math.max(minK(), vp.clientWidth / W);
    tx = (vp.clientWidth - W * k) / 2;
    ty = (vp.clientHeight - H * k) / 2;
    clampPan();
    apply();
  }

  // Distance from a point to a line segment, in map units
  function segDist(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const L = dx * dx + dy * dy;
    const t = L ? clamp(((px - a[0]) * dx + (py - a[1]) * dy) / L, 0, 1) : 0;
    return Math.hypot(px - (a[0] + dx * t), py - (a[1] + dy * t));
  }
  // A tap counts for whichever is nearest: a bar's pin, or a run's line, within about 22 screen pixels.
  // Taps are matched by position, not by what is drawn on top, so a bar's tap area cannot take a run's tap.
  function tap(cx, cy) {
    const r = vp.getBoundingClientRect();
    const px = (cx - r.left - tx) / k, py = (cy - r.top - ty) / k;
    const reach = 22 / k;
    let bar = null, barD = reach;
    for (const b of barList) {
      const d = Math.hypot(px - b.x, py - b.y);
      if (d < barD) { barD = d; bar = b.id; }
    }
    let run = null, runD = reach;
    for (const rn of runList) {
      for (let i = 1; i < rn.pts.length; i++) {
        const d = segDist(px, py, rn.pts[i - 1], rn.pts[i]);
        if (d < runD) { runD = d; run = rn.id; }
      }
    }
    if (bar && barD <= runD) onBar(bar);
    else if (run) onRun(run);
  }

  function bind() {
    vp.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, tx, ty, moved: false, t: Date.now(), target: e.target };
      if (pointers.size === 2) {
        drag = null;
        const [a, b] = [...pointers.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k };
      }
    });
    vp.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2 && pinch) {
        const [a, b] = [...pointers.values()];
        const r = vp.getBoundingClientRect();
        zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, (pinch.k * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d);
      } else if (drag && pointers.size === 1) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) > 6) drag.moved = true;
        if (drag.moved) {
          tx = drag.tx + dx;
          ty = drag.ty + dy;
          clampPan();
          apply();
        }
      }
    });
    const up = (e) => {
      const was = pointers.size;
      pointers.delete(e.pointerId);
      if (pointers.size === 0 && drag) {
        if (!drag.moved && was === 1 && Date.now() - drag.t < 600) tap(drag.x, drag.y);
        drag = null;
      }
      if (pointers.size < 2) pinch = null;
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    vp.addEventListener("wheel", (e) => {
      e.preventDefault();
      const r = vp.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, k * (e.deltaY < 0 ? 1.12 : 1 / 1.12));
    }, { passive: false });
    window.addEventListener("resize", () => {
      k = Math.max(k, minK());
      clampPan();
      apply();
    });
  }

  ns.MapView = {
    init(opts) {
      vp = opts.vp;
      stage = opts.stage;
      svg = opts.svg;
      onRun = opts.onRun;
      onBar = opts.onBar;
      build(ns);
      bind();
      fit();
    },
    // status(id) -> 'open' | 'done' | 'closed'; barOn(id) -> boolean
    paint(status, barOn) {
      for (const id in runEls) {
        const s = status(id), g = runEls[id];
        g.classList.toggle("done", s === "done");
        g.classList.toggle("closed", s === "closed");
      }
      for (const id in barEls) barEls[id].classList.toggle("on", !!barOn(id));
    },
    fit,
    zoom(f) { zoomAt(vp.clientWidth / 2, vp.clientHeight / 2, k * f); },
    scale() { return k; }
  };
})(window.SF = window.SF || {});
