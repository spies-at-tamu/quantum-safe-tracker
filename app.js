/* Quantum-Safe Web Tracker: renders data.json (built daily by pqcwatch.py export). */
(function () {
  var root = document.getElementById("pqw");
  if (!root) return;
  var NS = "http://www.w3.org/2000/svg";
  var C = { s1: "#2a78d6", s2: "#eb6834", s3: "#1baf7a" };
  var TREND = [["all", "All sites", C.s1], ["edu", ".edu", C.s2], ["gov", ".gov / .mil", C.s3]];
  var HOST = { cdn: ["Behind a CDN", C.s1], cloud: ["Large cloud provider", C.s2], other: ["Own or other network", C.s3] };
  var tip = root.querySelector(".pqw-tip");

  function pct(x, d) { return (100 * x).toFixed(d == null ? 1 : d) + "%"; }
  function num(n) { return Number(n).toLocaleString("en-US"); }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, cls, anchor) {
    var t = el("text", { x: x, y: y, "text-anchor": anchor || "start" }, parent);
    if (cls) t.setAttribute("class", cls);
    t.textContent = s;
    return t;
  }
  function localTime(iso) {
    var t = new Date(iso);
    if (isNaN(t)) return "";
    var z = "";
    try { z = new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(t).filter(function (p) { return p.type === "timeZoneName"; })[0].value; } catch (e) {}
    return t.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) + ", " +
      t.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) + (z ? " " + z : "");
  }
  function setK(k, v) { document.querySelectorAll('[data-k="' + k + '"]').forEach(function (n) { n.textContent = v; }); }
  function fmtDate(s) {
    var d = new Date(s + "T00:00:00Z");
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  }
  function showTip(html, evt) {
    tip.innerHTML = html;
    tip.hidden = false;
    var r = root.getBoundingClientRect(), tw = tip.offsetWidth;
    var x = evt.clientX - r.left + 14, y = evt.clientY - r.top + 14;
    if (x + tw > r.width) x = evt.clientX - r.left - tw - 14;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  }
  function hideTip() { tip.hidden = true; }
  function whoFixes(w) {
    var sec = document.getElementById("who-fixes");
    if (!w || !w.series || !w.series.length) { if (sec) sec.hidden = true; return; }
    var t = w.series[w.series.length - 1];
    setK("wf_ca", num(t.ca_p256));
    setK("wf_cdn", num(t.cdn_managed));
    setK("wf_cdn_pct", pct(t.ca_p256 ? t.cdn_managed / t.ca_p256 : 0, 0));
    setK("wf_self", num(t.own_cert));
    setK("wf_leaf", num(t.leaf_only));
    var tb = document.querySelector("#pqw-whofix tbody");
    if (!tb) return;
    tb.textContent = "";
    w.series.slice().reverse().forEach(function (s) {
      row(tb, [fmtDate(s.date), { t: num(s.ca_p256), n: 1 }, { t: num(s.cdn_managed), n: 1 }, { t: num(s.own_cert), n: 1 }, { t: num(s.leaf_only), n: 1 }]);
    });
  }
  function row(tbody, cells, cls) {
    var tr = document.createElement("tr");
    if (cls) tr.className = cls;
    cells.forEach(function (c) {
      var td = document.createElement("td");
      if (c && typeof c === "object") { td.textContent = c.t; if (c.n) td.className = "n"; }
      else td.textContent = c;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  }
  function legend(name, items, square) {
    root.querySelectorAll('[data-legend="' + name + '"]').forEach(function (box) {
      box.innerHTML = "";
      items.forEach(function (it) {
        var s = document.createElement("span"), i = document.createElement("i");
        if (square) i.className = "sq";
        i.style.background = it[1];
        s.appendChild(i);
        s.appendChild(document.createTextNode(it[0]));
        box.appendChild(s);
      });
    });
  }

  /* line chart: one y axis (0-100%), crosshair tooltip, end labels */
  function lineChart(host, series, key, yMax, mc) {
    var W = 440, H = 220, L = 34, R = 92, T = 10, B = 26;
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img" });
    var dates = series[0].pts.map(function (p) { return p.date; });
    var n = dates.length;
    var xs = function (i) { return n === 1 ? (L + (W - R)) / 2 : L + i * (W - R - L) / (n - 1); };
    var ys = function (v) { return T + (H - T - B) * (1 - v / yMax); };
    var g = el("g", { "class": "grid" }, svg);
    for (var t = 0; t <= yMax + 1e-9; t += yMax / 4) {
      el("line", { x1: L, x2: W - R, y1: ys(t), y2: ys(t) }, g);
      txt(svg, L - 6, ys(t) + 4, Math.round(100 * t) + "%", "", "end");
    }
    var ticks = n <= 6 ? dates.map(function (d, i) { return i; }) : [0, Math.floor((n - 1) / 2), n - 1];
    ticks.forEach(function (i) { txt(svg, xs(i), H - 8, fmtDate(dates[i]).replace(/ \d{4}$/, ""), "", "middle"); });
    var ci = mc ? dates.indexOf(mc) : -1;   /* first day counted the new way: the line breaks there */
    if (ci > 0) {
      var mx = (xs(ci - 1) + xs(ci)) / 2;
      el("line", { "class": "mchange", x1: mx, x2: mx, y1: T, y2: H - B }, svg);
      txt(svg, mx + 4, T + 10, "new count", "", "start");
    }
    var ends = [];
    series.forEach(function (s) {
      if (n > 1) {
        var d = s.pts.map(function (p, i) { return (i && i !== ci ? "L" : "M") + xs(i).toFixed(1) + " " + ys(p[key]).toFixed(1); }).join(" ");
        el("path", { d: d, fill: "none", stroke: s.color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
      }
      s.pts.forEach(function (p, i) {
        if (n === 1 || i === n - 1) el("circle", { cx: xs(i), cy: ys(p[key]), r: 4, fill: s.color, stroke: "#fff", "stroke-width": 2 }, svg);
        else if (ci > 0 && (i === ci - 1 || i === ci)) el("circle", { cx: xs(i), cy: ys(p[key]), r: 3, fill: i < ci ? "#fff" : s.color, stroke: s.color, "stroke-width": 1.5 }, svg);
      });
      ends.push({ y: ys(s.pts[n - 1][key]), s: s });
    });
    ends.sort(function (a, b) { return a.y - b.y; });
    for (var k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 15) ends[k].y = ends[k - 1].y + 15;
    ends.forEach(function (e) {
      txt(svg, xs(n - 1) + 9, e.y + 4, e.s.label + " " + pct(e.s.pts[n - 1][key], 0), "lab");
    });
    var cross = el("line", { "class": "cross", y1: T, y2: H - B, x1: L, x2: L, visibility: "hidden" }, svg);
    var hit = el("rect", { "class": "hit", x: L, y: T, width: W - R - L, height: H - T - B }, svg);
    function at(evt) {
      var pt = svg.createSVGPoint(); pt.x = evt.clientX; pt.y = evt.clientY;
      var p = pt.matrixTransform(svg.getScreenCTM().inverse());
      var i = n === 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round((p.x - L) / ((W - R - L) / (n - 1)))));
      cross.setAttribute("x1", xs(i)); cross.setAttribute("x2", xs(i)); cross.setAttribute("visibility", "visible");
      showTip("<b>" + fmtDate(dates[i]) + "</b><br>" + series.map(function (s) {
        return '<i style="background:' + s.color + '"></i>' + s.label + ": " + pct(s.pts[i][key]) + " of " + num(s.pts[i].ok);
      }).join("<br>"), evt);
    }
    hit.addEventListener("mousemove", at);
    hit.addEventListener("mouseleave", function () { hideTip(); cross.setAttribute("visibility", "hidden"); });
    host.innerHTML = "";
    host.appendChild(svg);
  }

  /* horizontal bars, grouped by who answers the connection */
  function hostBars(host, rows) {
    var order = ["cdn", "cloud", "other"], items = [];
    order.forEach(function (cat) {
      var rs = rows.filter(function (r) { return r.cat === cat; }).sort(function (a, b) { return b.n - a.n; });
      if (!rs.length) return;
      items.push({ head: HOST[cat][0] });
      rs.forEach(function (r) { items.push({ r: r, color: HOST[cat][1] }); });
    });
    var W = 760, rowH = 24, headH = 24, L = 190, R = 170, T = 4;
    var H = T + items.reduce(function (a, it) { return a + (it.head ? headH : rowH); }, 0) + 4;
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img" });
    var x0 = L, x1 = W - R, y = T;
    var g = el("g", { "class": "grid" }, svg);
    [0, .25, .5, .75, 1].forEach(function (t) { el("line", { x1: x0 + t * (x1 - x0), x2: x0 + t * (x1 - x0), y1: T, y2: H - 4 }, g); });
    items.forEach(function (it) {
      if (it.head) { txt(svg, 0, y + 15, it.head, "grp"); y += headH; return; }
      var r = it.r, w = Math.max(2, r.pq_lock * (x1 - x0)), name = r.provider === "other" ? "Other networks" : r.provider;
      txt(svg, 12, y + 15, name, "lab");
      el("rect", { x: x0, y: y + 5, width: w, height: rowH - 10, rx: 2, fill: it.color }, svg);
      txt(svg, x0 + w + 6, y + 15, pct(r.pq_lock, 0) + " of " + num(r.n), "val");
      var hit = el("rect", { "class": "bar-hit", x: 0, y: y, width: W, height: rowH }, svg);
      hit.addEventListener("mousemove", function (evt) {
        showTip("<b>" + name + "</b><br>" + num(r.n) + " sites<br>" + pct(r.pq_lock) + " use post-quantum key exchange", evt);
      });
      hit.addEventListener("mouseleave", hideTip);
      y += rowH;
    });
    host.innerHTML = "";
    host.appendChild(svg);
  }


  /* doom banner: live countdown, time used vs sites migrated, verdict */
  var ANNOUNCED = Date.UTC(2026, 11, 3), CUTOFF = Date.UTC(2027, 2, 15);
  function countdown() {
    var el2 = document.getElementById("qst-cd");
    if (!el2) return;
    var ms = Math.max(0, CUTOFF - Date.now());
    var d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
    function z(x) { return (x < 10 ? "0" : "") + x; }
    el2.textContent = d + (d === 1 ? " day, " : " days, ") + z(h) + ":" + z(m) + ":" + z(s);
  }
  countdown();
  setInterval(countdown, 1000);
  (function () {
    var n = document.getElementById("qst-cutoff-local");
    if (n && new Date(CUTOFF).getTimezoneOffset() !== 0) n.textContent = " (" + localTime(new Date(CUTOFF).toISOString()) + " where you are)";
  })();
  function caCounts(d) {
    return (d.series.all || []).map(function (p) { return { date: p.date, t: Date.parse(p.date + "T00:00:00Z"), n: Math.round(p.ca_p256 * p.ok), old: !!d.method_change && p.date < d.method_change }; });
  }
  function doom(d) {   /* progress and projection only from the day the count changed method */
    var pts = caCounts(d).filter(function (p) { return !p.old; });
    if (!pts.length) return;
    var timeUsed = Math.min(1, Math.max(0, (Date.now() - ANNOUNCED) / (CUTOFF - ANNOUNCED)));
    var start = pts[0].n, now = pts[pts.length - 1].n, moved = start ? Math.max(0, (start - now) / start) : 0;
    document.getElementById("qst-time-pct").textContent = pct(timeUsed, 0);
    document.getElementById("qst-mig-pct").textContent = pct(moved, 0) + " (" + num(start - now) + " of " + num(start) + ")";
    var mv = document.getElementById("qst-mig-moves"), m = d.p256_moves;
    if (mv && m && m.off + m.onto > 0)
      mv.textContent = "Since " + new Date(m.from + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })
        + ", " + num(m.off) + (m.off === 1 ? " site" : " sites")
        + " moved off a P-256 CA and " + num(m.onto) + (m.onto === 1 ? " other site" : " other sites")
        + " moved onto one (counting sites that answered on both days).";
    setTimeout(function () {
      document.getElementById("qst-time-fill").style.width = (100 * timeUsed) + "%";
      document.getElementById("qst-mig-fill").style.width = Math.max(0.4, 100 * moved) + "%";
    }, 60);
    var v = document.getElementById("qst-verdict");
    if (pts.length < 3) {
      v.innerHTML = "<b>" + num(now) + " sites</b> in the daily list still chain to a P-256 CA key. Unless they move to a chain without a P-256 CA key, Chrome will show a full-page warning on these sites in " + Math.floor((CUTOFF - Date.now()) / 864e5) + " days. We will add a projection once we have a few days of data.";
    } else {
      var n = pts.length, mx = 0, my = 0, sxx = 0, sxy = 0;
      pts.forEach(function (p) { mx += p.t; my += p.n; }); mx /= n; my /= n;
      pts.forEach(function (p) { sxx += (p.t - mx) * (p.t - mx); sxy += (p.t - mx) * (p.n - my); });
      var slope = sxx ? sxy / sxx : 0, proj = Math.max(0, Math.round(my + slope * (CUTOFF - mx)));
      var perDay = -slope * 864e5;
      v.innerHTML = perDay > 0
        ? "<b>" + num(now) + " sites</b> still chain to a P-256 CA key, and on average " + num(Math.round(perDay)) + (Math.round(perDay) === 1 ? " site per day has" : " sites per day have") + " moved off one. At this rate, about <b>" + num(proj) + " sites</b> would still be affected on 15 March 2027."
        : "<b>" + num(now) + " sites</b> still chain to a P-256 CA key, and the number has not decreased. At this rate, <b>all of them</b> would be affected on 15 March 2027.";
    }
  }

  /* burndown: P-256-CA sites from the announcement to the cutoff, ideal pace dashed */
  function burndown(host, d) {
    var all = caCounts(d), pts = all.filter(function (p) { return !p.old; });
    if (!pts.length) return;
    var W = 800, H = 250, L = 52, R = 100, T = 14, B = 30;
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img" });
    var t0 = ANNOUNCED, t1 = CUTOFF, yMax = Math.ceil(Math.max.apply(null, all.map(function (p) { return p.n; })) * 1.15 / 1000) * 1000;
    var xs = function (t) { return L + (W - R - L) * (t - t0) / (t1 - t0); };
    var ys = function (v) { return T + (H - T - B) * (1 - v / yMax); };
    var g = el("g", { "class": "grid" }, svg);
    for (var v = 0; v <= yMax; v += yMax / 4) { el("line", { x1: L, x2: W - R, y1: ys(v), y2: ys(v) }, g); txt(svg, L - 8, ys(v) + 4, num(v), "", "end"); }
    [Date.UTC(2026, 11, 3), Date.UTC(2027, 0, 1), Date.UTC(2027, 1, 1), Date.UTC(2027, 2, 1)].forEach(function (t) {
      txt(svg, xs(t), H - 9, new Date(t).toLocaleDateString("en-GB", { month: "short", day: "numeric", timeZone: "UTC" }), "", "middle");
    });
    el("path", { "class": "ideal", d: "M" + xs(pts[0].t) + " " + ys(pts[0].n) + " L" + xs(t1) + " " + ys(0) }, svg);
    var tm = (pts[0].t + t1) / 2, ym = pts[0].n / 2 + 0;
    txt(svg, xs(tm) + 6, ys(ym) - 10, "linear path to zero", "", "start");
    var now = Math.min(Date.now(), t1);
    el("line", { "class": "today", x1: xs(now), x2: xs(now), y1: T, y2: H - B }, svg);
    if (all.length > pts.length) {   /* earlier days, counted the old way: grey, not joined to the line */
      var mx = xs(pts[0].t - 432e5);
      el("line", { "class": "mchange", x1: mx, x2: mx, y1: T, y2: H - B }, svg);
      txt(svg, mx + 6, H - B - 8, "new count from " + fmtDate(pts[0].date).replace(/ \d{4}$/, ""), "", "start");
      all.filter(function (p) { return p.old; }).forEach(function (p) {
        el("circle", { cx: xs(p.t), cy: ys(p.n), r: 4, fill: "#fff", stroke: "#9a9a9a", "stroke-width": 1.5 }, svg);
      });
    }
    var cut = el("g", { "class": "cut" }, svg);
    el("line", { x1: xs(t1), x2: xs(t1), y1: T, y2: H - B }, cut);
    txt(svg, xs(t1) + 8, T + 12, "Chrome cutoff", "lab");
    txt(svg, xs(t1) + 8, T + 27, "15 Mar 2027", "");
    if (pts.length > 1) el("path", { "class": "actual", d: pts.map(function (p, i) { return (i ? "L" : "M") + xs(p.t) + " " + ys(p.n); }).join(" ") }, svg);
    pts.forEach(function (p) {
      var c = el("circle", { cx: xs(p.t), cy: ys(p.n), r: 4.5, fill: "#d93a35", stroke: "#fff", "stroke-width": 2 }, svg);
      var hit = el("circle", { cx: xs(p.t), cy: ys(p.n), r: 12, fill: "transparent" }, svg);
      hit.addEventListener("mousemove", function (evt) { showTip("<b>" + fmtDate(p.date) + "</b><br>" + num(p.n) + " sites still chain to a P-256 CA", evt); });
      hit.addEventListener("mouseleave", hideTip);
    });
    var last = pts[pts.length - 1];
    txt(svg, xs(last.t) + 9, ys(last.n) - 8, num(last.n) + " sites left", "lab");
    host.innerHTML = "";
    host.appendChild(svg);
  }



  /* organizations that asked everyone to move, and the agencies behind the guidance */
  function signers(d) {
    var tb = root.querySelector("#pqw-signers tbody");
    if (!tb) return;
    function line(x) {
      if (!x.ok) return "<tr><td>" + esc(x.name) + "</td><td>" + esc(x.host) + '</td><td colspan="4">did not answer</td></tr>';
      return "<tr><td>" + esc(x.name) + "</td><td>" + esc(x.host) + "</td><td>" +
        (x.p256_ca ? '<span class="bad">Certificate warning</span>' : "Trusted") + "</td><td>" +
        esc(x.kex) + (x.kex_pq ? " (post-quantum)" : " (classical)") + "</td><td>" + esc(x.cert_key) + "</td><td>" +
        (x.p256_ca && x.p256_name ? esc(x.p256_ca) + " (on " + esc(x.p256_name) + ", whose own key is " + esc(x.p256_name_cert_key || "?") + ")" : esc(x.p256_ca || "none")) + "</td></tr>";
    }
    var html = (d.signers || []).map(line).join("");
    if ((d.agencies || []).length) html += '<tr class="head"><td colspan="6">US government</td></tr>' + d.agencies.map(line).join("");
    tb.innerHTML = html;
  }

  /* the 1,000 most popular sites, one square each */
  var GRADE_LABEL = { A: "A: post-quantum key exchange, no P-256", B: "B: post-quantum key exchange, P-256 in chain",
                      C: "C: classical key exchange, no P-256", D: "D: classical key exchange, P-256 in chain", "-": "no answer" };
  function waffle(d) {
    var box = root.querySelector("#pqw-waffle"), leg = root.querySelector("#wf-legend");
    var rows = d.top1000 || [];
    if (!box || !rows.length) return;
    var counts = {};
    var blocked = 0;
    rows.forEach(function (r) { counts[r[2]] = (counts[r[2]] || 0) + 1; blocked += r[3] ? 1 : 0; });
    var cls = { A: "var(--gA)", B: "var(--gB)", C: "var(--gC)", D: "var(--gD)", "-": "var(--gN)" };
    leg.innerHTML = ["A", "B", "C", "D", "-"].map(function (g) {
      return '<span><i style="background:' + cls[g] + '"></i>' + (g === "-" ? "No answer" : "Grade " + g) + " <b>" + num(counts[g] || 0) + "</b></span>";
    }).join("") + '<span><i class="ring"></i>Chrome stops trusting <b>' + num(blocked) + "</b></span>";
    var order = { A: 0, B: 1, C: 2, D: 3, "-": 4 };
    function draw(by) {
      var list = rows.slice();
      if (by === "grade") list.sort(function (a, b) { return order[a[2]] - order[b[2]] || a[1] - b[1]; });
      box.innerHTML = list.map(function (r) { return '<i class="' + (r[2] === "-" ? "N" : r[2]) + (r[3] ? " x" : "") + '" data-h="' + esc(r[0]) + '" data-r="' + r[1] + '" data-g="' + r[2] + '" data-x="' + (r[3] ? 1 : 0) + '"></i>'; }).join("");
    }
    draw("rank");
    root.querySelectorAll("#top1000 .seg button").forEach(function (b) {
      b.addEventListener("click", function () {
        root.querySelectorAll("#top1000 .seg button").forEach(function (x) { x.classList.toggle("on", x === b); });
        draw(b.getAttribute("data-sort"));
      });
    });
    box.addEventListener("mousemove", function (evt) {
      var t = evt.target;
      if (t.tagName !== "I") { hideTip(); return; }
      showTip("<b>#" + num(t.getAttribute("data-r")) + " " + esc(t.getAttribute("data-h")) + "</b><br>" + GRADE_LABEL[t.getAttribute("data-g")] +
        (t.getAttribute("data-x") === "1" ? "<br>Chrome stops trusting it on 15 March 2027" : ""), evt);
    });
    box.addEventListener("mouseleave", hideTip);
    box.addEventListener("click", function (evt) {
      var t = evt.target;
      if (t.tagName !== "I") return;
      var q = root.querySelector("#pqw-q");
      q.value = t.getAttribute("data-h");
      q.dispatchEvent(new Event("focus")); q.dispatchEvent(new Event("input"));
      document.getElementById("check").scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  /* who can fix it: P-256 CA certificates ranked by sites depending on them */
  function spark(vals) {
    if (!vals || vals.length < 2) return '<span class="muted" title="A line appears from the second day of data">–</span>';
    var W = 90, H = 20, mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals), span = (mx - mn) || 1;
    var pts = vals.map(function (v, i) { return (i * W / (vals.length - 1)).toFixed(1) + "," + (H - 2 - (v - mn) * (H - 4) / span).toFixed(1); });
    return '<svg class="spark" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' +
      vals.join(", ") + '"><polyline points="' + pts.join(" ") + '" fill="none" stroke="#c8312b" stroke-width="1.5"/></svg>';
  }
  function caTable(d) {
    var tb = root.querySelector("#pqw-ca tbody");
    if (!tb) return;
    tb.innerHTML = "";
    var tr = (d.ca_trend && d.ca_trend.rows) || {};
    var shown = (d.ca_table || []).filter(function (r) { return r.sites; }).slice(0, 12);
    shown.forEach(function (r) {
      var ch = r.change == null ? "–" : (r.change > 0 ? "+" + num(r.change) : r.change < 0 ? "−" + num(-r.change) : "0");
      tb.insertAdjacentHTML("beforeend", "<tr><td>" + esc(r.ca) + "</td><td>" + esc(r.org || "–") + '</td><td class="n">' + num(r.sites) +
        '</td><td class="n">' + ch + "</td><td>" + spark(tr[r.ca]) + "</td><td>" + esc(r.cdn === "other" ? "own or other network" : (r.cdn || "–")) + "</td></tr>");
    });
    var tot = d.ca_total, rest = tot ? tot.sites - shown.reduce(function (a, r) { return a + r.sites; }, 0) : 0;
    if (rest > 0) tb.insertAdjacentHTML("beforeend", "<tr><td>Other (" + num(tot.cas - shown.length) + " CA certificates)</td><td>–</td><td class=\"n\">" + num(rest) + "</td><td class=\"n\">–</td><td></td><td>–</td></tr>");
    var gts = (d.ca_table || []).filter(function (r) { return r.org === "Google Trust Services"; }).reduce(function (a, r) { return a + r.sites; }, 0);
    var gp = root.querySelector("#pqw-gts");
    if (gp && gts && tot) gp.textContent = "Google Trust Services signs " + num(gts) + " of the " + num(tot.sites) + " affected chains (" + pct(gts / tot.sites, 0) +
      "). On 3 December it said it will temporarily stop ECDSA issuance until it has new intermediates with P-384 or larger keys, and plans to revoke all its P-256 intermediates within 90 days. Our sample of newly issued certificates still shows WE1 signing millions of certificates a day after that, so far all for 90 days; a 90-day certificate signed from about 15 December on would still be valid on 15 March.";
    var nc = root.querySelector("#pqw-newcas");
    if (nc) {
      if (d.new_cas == null) nc.textContent = "From the second day of data on, CA certificates that appear for the first time are listed here.";
      else if (!d.new_cas.length) nc.textContent = "No CA certificate has appeared for the first time since " + fmtDate(d.new_cas_since) + ".";
      else nc.textContent = "CA certificates seen for the first time since " + fmtDate(d.new_cas_since) + ": " +
        d.new_cas.map(function (c) { return c.ca + " (" + c.key + ", " + num(c.sites) + (c.sites === 1 ? " site)" : " sites)"); }).join("; ") + ".";
    }
  }

  /* when the certificates of affected sites expire, by week and CA */
  var RENEW_COLORS = [C.s1, C.s2, C.s3, "#9aa0a6"];
  function renewChart(host, rn) {
    if (!host || !rn || !rn.weeks || !rn.weeks.length) return;
    var cas = rn.cas, W = 800, H = 230, L = 46, R = 12, T = 12, B = 30;
    var totals = rn.weeks.map(function (w) { return cas.reduce(function (a, c) { return a + (w.counts[c] || 0); }, 0); });
    var yMax = Math.max.apply(null, totals) || 1;
    var mag = Math.pow(10, Math.floor(Math.log10(yMax / 4))), step = [1, 2, 5, 10].map(function (m) { return m * mag; }).filter(function (s) { return yMax / s <= 5; })[0] || 10 * mag;
    var top = Math.ceil(yMax / step) * step;
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Certificates of affected sites by expiry week" });
    var g = el("g", { "class": "grid" }, svg);
    for (var v = 0; v <= top; v += step) {
      var y = T + (H - T - B) * (1 - v / top);
      el("line", { x1: L, x2: W - R, y1: y, y2: y }, g);
      txt(svg, L - 8, y + 4, num(Math.round(v)), "", "end");
    }
    var n = rn.weeks.length, bw = (W - L - R) / n;
    rn.weeks.forEach(function (w, i) {
      var x = L + i * bw + 2, y0 = H - B;
      cas.forEach(function (c, ci) {
        var v = w.counts[c] || 0;
        if (!v) return;
        var h = (H - T - B) * v / top;
        el("rect", { x: x, y: y0 - h, width: Math.max(1, bw - 4), height: h, fill: RENEW_COLORS[ci] }, svg);
        y0 -= h;
      });
      var hit = el("rect", { x: L + i * bw, y: T, width: bw, height: H - T - B, "class": "bar-hit" }, svg);
      hit.addEventListener("mousemove", function (evt) {
        showTip("<b>Week of " + fmtDate(w.week) + "</b><br>" + cas.map(function (c, ci) {
          return '<i style="background:' + RENEW_COLORS[ci] + '"></i>' + esc(c) + ": " + num(w.counts[c] || 0);
        }).join("<br>"), evt);
      });
      hit.addEventListener("mouseleave", hideTip);
      if (i % 2 === 0) txt(svg, L + i * bw + bw / 2, H - 9, fmtDate(w.week).replace(/ \d{4}$/, ""), "", "middle");
    });
    host.innerHTML = "";
    host.appendChild(svg);
  }

  /* what changed since the previous day */
  function changes(d) {
    var box = root.querySelector("#pqw-changes");
    if (!box) return;
    var c = d.changes;
    if (!c) {
      box.innerHTML = '<p class="note">Changes appear here from the second day measured with the current method (' + (d.method_version || "v1.1").replace(/ \(.*/, "") + ', from ' + fmtDate(d.method_change || d.lookup_date || d.date) + ').</p>';
      return;
    }
    var parts = [["moved_off_p256_ca", "No longer chain to a P-256 CA"], ["gained_pq", "Enabled post-quantum key exchange"],
                 ["new_p256_ca", "Newly chain to a P-256 CA"], ["lost_pq", "No longer use post-quantum key exchange"]];
    var nc = (c.not_counted && c.not_counted.count) || 0;
    var html = '<p class="note">' + "From " + fmtDate(d.changes_prev_date) + " to " + fmtDate(d.changes_date) + (d.method_change
      ? ". Each site is compared on the same names on both days. A few sites alternate between servers with different configurations, so small counts may reflect such fluctuations."
      : ". Each move onto or off a P-256 CA is checked again right after the scan; sites that serve two chains side by side, rotate between servers, or were reached under another name are left out" + (nc ? " (" + num(nc) + " on this day)" : "") + ". A few sites alternate between servers with different configurations, so small counts in the post-quantum categories may reflect such fluctuations.") + '</p><div class="pqw-chg">';
    parts.forEach(function (p) {
      var x = c[p[0]] || { count: 0, top: [] };
      var list = x.top.slice(0, 10).map(function (s) { return s.host; }).join(", ");
      html += "<div><h3>" + p[1] + ": " + num(x.count) + "</h3><p>" + (list || "none") + (x.count > 10 ? ", …" : "") + "</p></div>";
    });
    box.innerHTML = html + "</div>";
  }

  /* key exchange in full, RSA sizes, TLS versions */
  var KEX_NAME = {
    X25519MLKEM768: "X25519MLKEM768 (post-quantum hybrid)",
    X25519: "X25519 (elliptic curve)",
    "P-256": "ECDHE on P-256",
    "P-384": "ECDHE on P-384",
    "P-521": "ECDHE on P-521",
    ECDH: "ECDHE on P-256 or P-384 (curve recorded from 7 December)",
    DH: "Finite-field Diffie-Hellman (DHE)",
    RSA: "RSA key transport (no forward secrecy)"
  };
  function kexName(g, pq) {
    if (!g) return "";
    if (KEX_NAME[g]) return KEX_NAME[g];
    if (/^DH-\d+$/.test(g)) return "Finite-field Diffie-Hellman, " + g.slice(3) + "-bit (DHE)";
    return g + (pq ? " (post-quantum hybrid)" : " (classical)");
  }
  function bitsList(o) {
    return Object.keys(o).sort(function (a, b) { return parseInt(a.replace(/\D/g, ""), 10) - parseInt(b.replace(/\D/g, ""), 10); })
      .map(function (k) { return num(o[k]) + " with " + num(k.replace(/^RSA-/, "")) + " bits"; });
  }
  function joinAnd(a) { return a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : (a[0] || ""); }
  function kexTable(k) {
    var tb = root.querySelector("#pqw-kex tbody");
    if (!tb || !k || !k.answered) return;
    var n = k.answered, by = {};
    k.rows.forEach(function (r) { by[r.kex] = r; });
    tb.innerHTML = "";
    var classical = k.rows.filter(function (r) { return !/mlkem|kyber/i.test(r.kex); });
    k.rows.forEach(function (r, i) {
      if (r === classical[0]) {
        var hr = document.createElement("tr"), hd = document.createElement("td");
        hr.className = "head"; hd.colSpan = 6; hd.textContent = "Classical key exchange";
        hr.appendChild(hd); tb.appendChild(hr);
      }
      var name = kexName(r.kex, !/^(X25519|P-|ECDH|DH|RSA)/.test(r.kex));
      var dh = r.kex === "DH" ? Object.keys(k.dh_bits || {}).filter(function (b) { return b !== "?"; }) : [];
      if (dh.length) name += ", " + dh.map(function (b) { return b + "-bit"; }).join(", ");
      row(tb, [name, { t: num(r.n), n: 1 }, { t: r.n / n < 0.001 ? "<0.1%" : pct(r.n / n), n: 1 }, { t: num(r.tls12), n: 1 }, { t: num(r.rsa_cert), n: 1 }, { t: num(r.p256), n: 1 }]);
    });
    var cls = classical.reduce(function (a, x) { return a + x.n; }, 0);
    var ec = classical.filter(function (r) { return /^(X25519|P-|ECDH)/.test(r.kex); }).reduce(function (a, x) { return a + x.n; }, 0);
    var rsaCert = Object.keys(k.cert_keys).filter(function (x) { return /^RSA/.test(x); }).reduce(function (a, x) { return a + k.cert_keys[x]; }, 0);
    var rsaKx = by.RSA ? by.RSA.n : 0, p256 = by["P-256"];
    var lede = num(cls) + " of the " + num(n) + " sites that answered (" + pct(cls / n, 0) + ") still use a classical key exchange, and " +
      num(ec) + " of them use elliptic curves: X25519 or ECDHE on a NIST curve. ";
    if (p256) lede += num(p256.n) + " sites agree on their session keys over P-256 itself, so their recorded traffic is only as safe as P-256, quantum computer or not. ";
    lede += "RSA shows up mostly in certificates: " + num(rsaCert) + " sites (" + pct(rsaCert / n, 0) + ") have an RSA key in their own certificate, but only " +
      num(rsaKx) + " use RSA for the key exchange itself. " + (k.ec_free ? "Just " + num(k.ec_free) + " sites complete the handshake without any elliptic curve in the key exchange, the certificate or the CA chain." : "");
    root.querySelector("#pqw-kex-lede").textContent = lede;
    var rsaSites = Object.keys(k.cert_keys).filter(function (x) { return /^RSA/.test(x); }).reduce(function (o, x) { o[x] = k.cert_keys[x]; return o; }, {});
    var rsa = (k.rsa_under_2048_count ? num(k.rsa_under_2048_count) + " sites have an RSA key shorter than 2,048 bits (" + esc(k.rsa_under_2048.slice(0, 5).join(", ")) + "). "
      : "No site has an RSA key shorter than 2,048 bits, in its own certificate or in a CA certificate. ") +
      "RSA certificate keys: " + joinAnd(bitsList(rsaSites)) + ". ";
    if (rsaKx) rsa += "RSA key transport gives no forward secrecy: whoever later obtains or breaks the site's RSA key can decrypt every recorded session. The " +
      num(rsaKx) + " servers that use it chose it over the elliptic-curve options our scanner also offered; their keys: " + joinAnd(bitsList(k.rsa_kx_bits)) + ".";
    if (k.pq_intolerant) rsa += " " + num(k.pq_intolerant) + (k.pq_intolerant === 1 ? " site" : " sites") +
      " failed twice on our post-quantum offer and answered a classical one. This can be the server, something in front of it or the network between it and our scanner: most of these sites answered the same offer from another of our vantage points.";
    root.querySelector("#pqw-kex-rsa").textContent = rsa;
    var t13 = k.tls["TLSv1.3"] || 0, t12 = k.tls["TLSv1.2"] || 0;
    root.querySelector("#pqw-kex-tls").textContent = "TLS versions: TLS 1.3 on " + num(t13) + " sites (" + pct(t13 / n) + "), TLS 1.2 on " + num(t12) + " (" + pct(t12 / n) +
      "). Post-quantum key exchange needs TLS 1.3, so the TLS 1.2 sites cannot turn it on without upgrading first. Neither our scanner nor Chrome connects with TLS 1.1 or older.";
  }
  function sameOwner(s) {
    var p = root.querySelector("#pqw-same-owner");
    if (!p || !s) return;
    function who(h) { return h.host_cat === "cdn" ? h.provider : h.host_cat === "cloud" ? "a server at " + h.provider : "its own servers"; }
    var a = s.hosts[0], b = s.hosts[1];
    p.textContent = "One company can get both answers. " + a.host + ", answered by " + who(a) + ", uses " + a.kex + (a.kex_pq ? " (post-quantum)" : " (classical)") +
      "; " + b.host + ", answered by " + who(b) + ", uses " + b.kex + (b.kex_pq ? " (post-quantum)" : " (classical)") + ". Which server answers matters more than which company owns the name.";
    p.hidden = false;
  }

  /* country map: CrUX top 1,000 per country */
  var ISO_NUM = {us: 840, cn: 156, "in": 356, gb: 826, jp: 392, kr: 410, br: 76, ru: 643, au: 36, ca: 124, mx: 484, id: 360,
    tr: 792, za: 710, ng: 566, sa: 682, ae: 784, sg: 702, vn: 704, ua: 804, il: 376, ar: 32, eg: 818, pk: 586, de: 276,
    fr: 250, it: 380, es: 724, nl: 528, pl: 616, se: 752, be: 56, at: 40, ie: 372, dk: 208, fi: 246, pt: 620, cz: 203,
    gr: 300, ro: 642, hu: 348};
  var CNAME = {us: "United States", cn: "China", "in": "India", gb: "United Kingdom", jp: "Japan", kr: "South Korea",
    br: "Brazil", ru: "Russia", au: "Australia", ca: "Canada", mx: "Mexico", id: "Indonesia", tr: "Turkey",
    za: "South Africa", ng: "Nigeria", sa: "Saudi Arabia", ae: "United Arab Emirates", sg: "Singapore", vn: "Vietnam",
    ua: "Ukraine", il: "Israel", ar: "Argentina", eg: "Egypt", pk: "Pakistan", de: "Germany", fr: "France",
    it: "Italy", es: "Spain", nl: "Netherlands", pl: "Poland", se: "Sweden", be: "Belgium", at: "Austria",
    ie: "Ireland", dk: "Denmark", fi: "Finland", pt: "Portugal", cz: "Czechia", gr: "Greece", ro: "Romania",
    hu: "Hungary", eu: "European Union (17 members together)"};
  function countries(c) {
    var box = root.querySelector("#pqw-map");
    if (!box || !c || !c.countries) return;
    setK("crux_month", "October 2026".replace("October 2026", (function (m) {
      var mo = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      return mo[parseInt(m.slice(4), 10) - 1] + " " + m.slice(0, 4); })(c.month)));
    var data = c.countries, byNum = {};
    Object.keys(data).forEach(function (cc) { if (ISO_NUM[cc]) byNum[ISO_NUM[cc]] = cc; });
    var tb = root.querySelector("#pqw-countries tbody");
    var keys = Object.keys(data).sort(function (a, b) { return data[b].pq_lock - data[a].pq_lock; });
    tb.innerHTML = "";
    keys.forEach(function (cc) {
      var v = data[cc];
      row(tb, [CNAME[cc] || cc, { t: num(v.ok), n: 1 }, { t: pct(v.pq_lock), n: 1 }, { t: pct(v.p256_any), n: 1 }, { t: pct(v.ca_p256), n: 1 }], cc === "eu" ? "sub" : "");
    });
    var us = data.us, eu = data.eu, cn = data.cn, inn = data["in"];
    var note = root.querySelector("#pqw-countries-note");
    if (note && us && eu) note.textContent = "Post-quantum key exchange on each country's 1,000 most visited sites (the European Union counts 17 member states together): " +
      [["United States", us], ["European Union", eu], ["China", cn], ["India", inn]].filter(function (x) { return x[1]; })
        .map(function (x) { return x[0] + " " + pct(x[1].pq_lock, 0); }).join(", ") + ". Data of " + fmtDate(c.date) + ".";
    if (!window.d3 || !window.topojson) { box.innerHTML = '<p class="note">The map needs scripts from cdn.jsdelivr.net; the table below has the same numbers.</p>'; return; }
    d3.json("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json").then(function (world) {
      var geo = topojson.feature(world, world.objects.countries);
      var W = box.clientWidth || 900, H = Math.round(W * 0.48);
      var proj = d3.geoNaturalEarth1().fitSize([W, H], geo), path = d3.geoPath(proj);
      var svg = d3.select(box).append("svg").attr("viewBox", "0 0 " + W + " " + H).attr("width", "100%");
      var mode = "pq_lock";
      var RANGE = { pq_lock: [0.3, 0.9], ca_p256: [0.1, 0.5] };  // the range the countries actually span
      var color = function (v) {
        var r = RANGE[mode], t = Math.max(0, Math.min(1, (v - r[0]) / (r[1] - r[0])));
        return mode === "pq_lock" ? d3.interpolateBlues(0.12 + 0.88 * t) : d3.interpolateReds(0.1 + 0.9 * t);
      };
      var shapes = svg.append("g").selectAll("path").data(geo.features).join("path").attr("d", path)
        .attr("stroke", "#fff").attr("stroke-width", 0.5)
        .on("mousemove", function (evt, f) {
          var cc = byNum[parseInt(f.id, 10)];
          var v = cc && data[cc];
          showTip("<b>" + esc(cc ? CNAME[cc] : f.properties.name) + "</b><br>" + (v ? "Post-quantum key exchange " + pct(v.pq_lock) +
            "<br>Lose Chrome's trust " + pct(v.ca_p256) + "<br>" + num(v.ok) + " of its top 1,000 sites answered" : "not measured"), evt);
        }).on("mouseleave", hideTip);
      function paint() {
        shapes.attr("fill", function (f) { var cc = byNum[parseInt(f.id, 10)]; return cc && data[cc] ? color(data[cc][mode]) : "#e4e4e4"; });
        var lg = root.querySelector("#map-legend");
        var r = RANGE[mode];
        lg.innerHTML = [0, 0.5, 1].map(function (t, i) {
          var v = r[0] + t * (r[1] - r[0]);
          return '<span><i style="background:' + color(v) + '"></i>' + (i === 0 ? "≤ " : i === 2 ? "≥ " : "") + Math.round(100 * v) + "%</span>";
        }).join("") + '<span><i style="background:#e4e4e4"></i>not measured</span>';
      }
      paint();
      root.querySelectorAll("#map-mode button").forEach(function (b) {
        b.addEventListener("click", function () {
          root.querySelectorAll("#map-mode button").forEach(function (x) { x.classList.toggle("on", x === b); });
          mode = b.getAttribute("data-m"); paint();
        });
      });
    });
  }

  /* look up a site in the daily list */
  var SITES = null;
  var GRADE_WHY = {
    A: "post-quantum key exchange, no P-256 key in the certificate or the chain",
    B: "post-quantum key exchange; a P-256 key in the certificate or in a CA above it",
    C: "classical key exchange, no P-256 key in the certificate or the chain",
    D: "classical key exchange; a P-256 key in the certificate or in a CA above it",
    "-": "did not answer our TLS handshake"
  };
  /* green / red mark for one field of the live check (advisor 2026-12-07) */
  function mark(ok) {
    return ok == null ? "" : '<span class="st ' + (ok ? "st-ok" : "st-bad") + '">' + (ok ? "good" : "needs attention") + "</span>";
  }
  function smallRsa(k) { return /^RSA-\d+$/.test(k || "") && parseInt(k.slice(4), 10) < 2048; }
  /* what the site's operator can do, from the fields of one live check; general notes, not an audit */
  function advice(d) {
    var a = [], onCdn = d.host_cat === "cdn" || d.host_cat === "cloud";
    var theirs = onCdn ? " This site's TLS is served by " + esc(d.provider) + ", so the setting is on their side." : " If a CDN or hosting company serves TLS for this site, the setting is on their side.";
    if (d.valid_now === false) a.push("The certificate already fails in browsers today. Fix that first.");
    if (d.proto && d.proto !== "TLSv1.3") a.push("Turn on TLS 1.3. Post-quantum key exchange needs it." + theirs);
    else if (!d.kex_pq) a.push("Turn on post-quantum key exchange (X25519MLKEM768). It needs a TLS library with ML-KEM, such as OpenSSL 3.5 or later; on some systems it must also be allowed in the system crypto policy." + theirs);
    if (d.ca_p256 && d.provider === "Cloudflare") a.push("Before 15 March 2027, this site needs a certificate whose chain has no P-256 CA key. With Cloudflare's free certificates the site cannot choose the CA: Cloudflare picks it and can change it at each renewal, and CAA records do not change that. " +
      "The options are Cloudflare's paid Advanced certificates with Let's Encrypt chosen for every certificate pack that covers this name, or uploading the site's own certificate whose intermediate is not P-256 and renewing it before it expires (when an uploaded certificate expires, Cloudflare falls back to its own).");
    else if (d.ca_p256) a.push("Before 15 March 2027, get a certificate whose chain has no P-256 CA key, for example an RSA chain or Let's Encrypt's ECDSA chain, which uses P-384. The site does not need a new key of its own for this." +
      (onCdn ? " " + esc(d.provider) + " issues or holds this certificate, so check its certificate settings or ask it." : " Check both the bare domain and www, and keep post-quantum key exchange on after the change."));
    else if (d.leaf_key === "P-256") a.push("No change is needed for Chrome's 15 March deadline: the P-256 key is the site's own, and Chrome keeps trusting it. To stop depending on P-256 altogether, the next certificate can use an RSA or P-384 key.");
    if (smallRsa(d.leaf_key)) a.push("The certificate key is shorter than 2048 bits. The next certificate should use at least RSA-2048.");
    if (!a.length) a.push("Nothing to change for now.");
    return a;
  }
  function liveSummary(d) {
    var s = [d.kex_pq ? "post-quantum key exchange" : "classical key exchange"];
    s.push(d.leaf_key === "P-256" ? "a P-256 certificate key" : "a " + esc(d.leaf_key) + " certificate key");
    s.push(d.ca_p256 ? "a P-256 CA in the chain, which Chrome stops trusting on 15 March 2027" : "no P-256 CA in the chain");
    return s.join(", ");
  }

  /* live check of any site through the small check service (data-api on #pqw) */
  var LIVE_API = (root.getAttribute("data-api") || "").replace(/\/$/, "");
  var REQUEST_URL = "https://github.com/spies-at-tamu/quantum-safe-tracker-updates/issues/new?template=request-site.yml";
  function requestLink(h) {
    return '<a href="' + REQUEST_URL + "&title=" + encodeURIComponent("Track " + h) + "&hostname=" + encodeURIComponent(h) + '">Ask us to check ' + esc(h) + " every day</a>";
  }
  if (LIVE_API) root.querySelectorAll(".pqw-live-only").forEach(function (n) { n.hidden = false; });
  if (LIVE_API) { try { fetch(LIVE_API + "/health", { cache: "no-store" }).catch(function () {}); } catch (e) {} }  // wake the check server early
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function cleanHost(raw) {
    var h = String(raw || "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").split(/[\/?#]/)[0].replace(/\.$/, "");
    return /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(h) ? h : "";
  }
  var form = root.querySelector("#check");
  if (form) form.addEventListener("submit", function (evt) {
    evt.preventDefault();
    var h = cleanHost(root.querySelector("#pqw-q").value);
    var box = root.querySelector("#pqw-live");
    if (!h) { box.innerHTML = '<p class="note">Type a domain name such as example.com.</p>'; return; }
    if (LIVE_API) liveCheck(h);
  });
  function liveCheck(h) {
    var box = root.querySelector("#pqw-live");
    if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: "live-check", title: "Live check", event: true });
    box.innerHTML = '<p class="note">Checking ' + esc(h) + "… If nobody has used the check for a while, the server needs up to a minute to start.</p>";
    fetch(LIVE_API + "/check?host=" + encodeURIComponent(h)).then(function (r) {
      return r.json().then(function (j) { return { status: r.status, j: j }; });
    }).then(function (x) {
      var d = x.j;
      if (x.status !== 200) { box.innerHTML = '<p class="note">' + esc(d.error || "The check failed.") + "</p>"; return; }
      if (!d.ok) { box.innerHTML = '<p class="note">Could not complete a TLS handshake with ' + esc(h) + " (" + esc(d.err) + ").</p>"; return; }
      var chain = (d.chain || []).map(function (c) { return esc(c.subject) + " (" + esc(c.key) + ")"; }).join("; ") || "not sent by the server";
      var root_ = (d.root || []).map(function (c) { return esc(c.subject) + " (" + esc(c.key) + ")"; }).join(", ");
      var ep = d.host_cat === "cdn" ? "CDN (" + esc(d.provider) + ")" : d.host_cat === "cloud" ? "large cloud provider (" + esc(d.provider) + ")" : "own or other network";
      var rows = [
        ["Key exchange", esc(d.kex_group ? kexName(d.kex_group, d.kex_pq) + (d.kex_pq ? "" : ", a classical key exchange: traffic recorded today could be decrypted later") : d.kex + (d.kex_pq ? " (post-quantum hybrid)" : " (classical)")) +
          (d.kex_group === "RSA" ? ", with the certificate's " + esc(d.leaf_key) + " key" : "") +
          (d.pq_intolerant ? "; our post-quantum offer failed twice before a classical one worked (this can also be the network between the site and our server, so try again)" : ""), !!d.kex_pq],
        ["Certificate key", esc(d.leaf_key) + " (issued by " + esc(d.leaf_issuer) + ", valid until " + esc(d.leaf_not_after) + ")" +
          (d.leaf_key === "P-256" ? ": someone who can break P-256 could pose as the site, but Chrome keeps trusting this key after 15 March" : ""),
          d.leaf_key !== "P-256" && !smallRsa(d.leaf_key)],
        ["CA chain", chain + (root_ ? "; root " + root_ : ""), null],
        ["P-256 CA in chain", d.ca_p256 ? "<b>yes</b>: Chrome will stop trusting this chain on 15 March 2027 unless the certificate is replaced"
          : d.ca_p256_path ? "yes, but Chrome already rejects this certificate today" : "no", !d.ca_p256],
        ["Valid in Chrome today", d.valid_now === false ? "<b>no</b>: " + [d.trust === "untrusted_root" ? "the chain ends at a root Chrome does not trust" : d.trust === "incomplete" ? "the chain is incomplete" :
          d.trust === "invalid_ca" ? "a CA certificate in the chain is expired or may not sign" :
          d.trust === "chrome_constraint" ? "Chrome limits the root of this chain to certificates logged before a cutoff date, and this one is later" :
          d.trust === "distrusted_after" ? "the root no longer covers certificates issued after its distrust date" : "",
          d.name_ok === false ? "the certificate does not name this host" : "", d.in_date === false ? "the certificate is expired or not yet valid" : ""].filter(Boolean).join("; ") : "yes", d.valid_now !== false],
        ["Protocol", esc(d.proto) + ", " + esc(d.cipher), d.proto ? d.proto === "TLSv1.3" : null],
        ["TLS endpoint", ep + ", " + esc(d.ip), null]
      ];
      box.innerHTML = '<div class="pqw-live-res"><div class="pqw-hit"><b class="g g-' + esc(d.status) + '">' + esc(d.status) + "</b>" + esc(d.probed) +
        '<span class="why"><a href="#grades">Grade ' + esc(d.status) + "</a>: " + liveSummary(d) + ". Checked " + esc(localTime(String(d.checked_at || "").replace(" UTC", "Z").replace(" ", "T")) || d.checked_at) + ".</span></div><table class=\"pqw-table\"><tbody>" +
        rows.map(function (r) { return "<tr><td>" + r[0] + "</td><td>" + mark(r[2]) + r[1] + "</td></tr>"; }).join("") + "</tbody></table>" +
        '<p class="pqw-advice-h">What the site\'s operator can do</p><ul class="pqw-advice">' + advice(d).map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>" +
        '<p class="note">These notes are general and come from one handshake made from one place; a site can answer differently elsewhere. We measure how the web changes; this is not a security audit of the site. How easy it is to change a key or a certificate depends on the server software, the hosting company and the CA, and a new certificate can come with a different chain, so check the chain again after any change.</p>' +
        '<p class="note">' + requestLink(d.probed || h) + " (if it is not in our daily list yet).</p></div>";
    }).catch(function () {
      box.innerHTML = '<p class="note">The live check service did not respond. Please try again in a minute.</p>';
    });
  }

  function lookup() {
    var q = root.querySelector("#pqw-q"), out = root.querySelector("#pqw-results");
    if (!q || !out) return;
    function show() {
      var v = q.value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
      if (v.length < 3) { out.innerHTML = ""; return; }
      if (!SITES) { out.innerHTML = '<p class="note">Loading the site list…</p>'; return; }
      var hits = [];
      for (var i = 0; i < SITES.rows.length && hits.length < 8; i++) {
        var r = SITES.rows[i];
        if (r[0] === v) hits.unshift(r); else if (r[0].indexOf(v) !== -1) hits.push(r);
      }
      if (!hits.length) { out.innerHTML = '<p class="note">This site is not in our daily list (the Tranco top 10,000, the .edu, .gov and .mil domains in the Tranco top 1,000,000, and sites people asked us to follow).' + (LIVE_API && !root.querySelector("#pqw-live").innerHTML ? " Press Check to test it now." : "") + " " + (cleanHost(q.value) ? requestLink(cleanHost(q.value)) + "." : "") + "</p>"; return; }
      out.innerHTML = hits.slice(0, 8).map(function (r) {
        var g = r[3], extra = [];
        if (g !== "-") {
          var other = r[10] || "";   /* only the other name (bare or www) has the P-256 CA */
          if (other && r[9]) extra.push("on " + r[9] + ", which serves the pages");
          if (r[8]) extra.push("key exchange " + kexName(r[8], !!r[4]));
          extra.push("certificate key " + (r[5] || "?"));
          if (other) extra.push("on " + other + ": certificate key " + (r[11] || "?") + ", P-256 CA " + r[6] + " (Chrome plans to distrust it on 15 March 2027)");
          else if (r[6]) extra.push("P-256 CA " + r[6] + " (Chrome plans to distrust it on 15 March 2027)");
          else if (r[5] === "P-256") extra.push("the P-256 key is the site's own, which Chrome keeps trusting after 15 March");
          if (r[7]) extra.push("TLS endpoint: " + (r[7] === "other" ? "own or other network" : r[7]));
          if (r.length > 12 && r[12] === 0) extra.push("its certificate is not valid in Chrome even today (wrong name, expired or an untrusted chain), whatever its keys");
        }
        return '<div class="pqw-hit"><b class="g g-' + g + '">' + g + "</b>" + r[0] + (r[1] ? ", Tranco rank " + num(r[1]) : (r[2] === "requested" ? ", followed on request" : "")) +
          '<span class="why">' + GRADE_WHY[g] + (extra.length ? "; " + extra.join("; ") : "") + ". Data of " + fmtDate(SITES.date) + ".</span></div>";
      }).join("");
    }
    var timer;
    q.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(show, 150); });
    q.addEventListener("focus", function () {
      if (SITES) return;
      fetch("sites.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (s) { SITES = s; show(); });
    }, { once: true });
  }
  lookup();
  (function () {
    var m = /[?&]host=([^&#]+)/.exec(location.search);
    if (!m) return;
    var q = root.querySelector("#pqw-q"); if (!q) return;
    q.value = decodeURIComponent(m[1]);
    q.dispatchEvent(new Event("focus")); q.dispatchEvent(new Event("input"));
    var h = cleanHost(q.value);
    if (h && LIVE_API) liveCheck(h);
    setTimeout(function () { document.getElementById("check").scrollIntoView(); }, 300);
  })();

  /* table of contents: highlight the section being read, keep its link in view */
  (function () {
    var links = Array.prototype.slice.call(document.querySelectorAll(".qst-toc a"));
    if (!links.length || !("IntersectionObserver" in window)) return;
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
    var visible = {};
    function mark() {
      var heads = Object.keys(byId).map(function (id) { return document.getElementById(id); }).filter(Boolean);
      var cur = null;
      heads.forEach(function (h) { if (h.getBoundingClientRect().top < 120) cur = h.id; });
      links.forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#" + cur); });
      var on = cur && byId[cur];
      if (on) { var bar = on.parentNode, l = on.offsetLeft, r = l + on.offsetWidth;
        if (l < bar.scrollLeft || r > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = l - 20; }
    }
    var io = new IntersectionObserver(function () { mark(); }, { rootMargin: "-80px 0px -60% 0px" });
    Object.keys(byId).forEach(function (id) { var h = document.getElementById(id); if (h) io.observe(h); });
    window.addEventListener("scroll", function () { window.requestAnimationFrame(mark); }, { passive: true });
    mark();
  })();


  /* warn when the data is old */
  function stale(d) {
    var el3 = document.getElementById("qst-stale");
    if (!el3) return;
    var age = (Date.now() - Date.parse(d.date + "T12:00:00Z")) / 864e5;
    // each day's scan is published the next day (user 2026-12-09), so data one to two days old is normal
    if (age > 3.5) { el3.hidden = false; el3.textContent = "The latest data is from " + fmtDate(d.date) + ", " + Math.floor(age) + " days ago. The daily scan may be paused."; }
  }

  function render(d) {
    var G = {};
    d.groups.forEach(function (g) { G[g.group] = g; });
    var hc = {};
    (d.hosting_cats || []).forEach(function (h) { hc[h.cat] = h; });
    setK("date", fmtDate(d.date));
    setK("days_left", d.days_left);
    setK("updated", d.updated);
    var up = document.getElementById("qst-updated"); if (up) up.textContent = d.updated;
    setK("hero_pq", pct(G.all.pq_lock, 0));
    setK("banner_pq", pct(G.all.pq_lock, 0));
    setK("banner_ok", num(G.all.ok));
    setK("scan_time", (d.scan_time_iso && localTime(d.scan_time_iso)) || d.scan_time || fmtDate(d.date));
    setK("panel_size", num(d.panel_size || 15103));
    var ex = (d.signers || []).filter(function (s) { return s.ok && s.p256_ca; }).map(function (s) { return s.host; });
    if (ex.length < 3) ex = ex.concat((d.p256_top || []).filter(function (r) { return r.chrome_blocks; }).map(function (r) { return r.host; })).filter(function (h, i, a) { return a.indexOf(h) === i; });
    ex = ex.slice(0, 4);
    setK("banner_examples", ex.length > 1 ? ex.slice(0, -1).join(", ") + " and " + ex[ex.length - 1] : (ex[0] || "–"));
    signers(d);
    waffle(d);
    if ((d.cipher_share || []).length) {
      var cn = document.querySelector('[data-k="cipher_note"]');
      cn.hidden = false;
      cn.textContent = "The most common cipher suites are " + d.cipher_share.map(function (c) { return c.cipher + " (" + pct(c.share, 0) + ")"; }).join(", ") +
        ". The symmetric encryption in these suites is not the urgent part: Grover's algorithm at most halves the effective key length, and AES-128 is the baseline of NIST's lowest post-quantum security category, so both AES-128 and AES-256 hold up. The key exchange and the certificate are what need to change.";
    }
    setK("hero_p256", pct(G.all.live, 0));
    var cc = caCounts(d);
    setK("hero_block", num(cc.length ? cc[cc.length - 1].n : d.chrome_block_count));
    setK("banner_block", num(cc.length ? cc[cc.length - 1].n : d.chrome_block_count));
    setK("hero_own", hc.other ? pct(hc.other.pq_lock, 0) : "–");
    setK("hero_cdn", hc.cdn ? pct(hc.cdn.pq_lock, 0) : "–");
    setK("chain_only", num(d.chain_only_count));
    setK("p256_count", num(d.p256_count));
    doom(d);
    caTable(d);
    kexTable(d.kex_detail);
    countries(d.countries);
    sameOwner(d.same_owner);
    whoFixes(d.who_fixes);
    if (d.renewal) {
      setK("renew_before", num(d.renewal.before));
      setK("renew_total", num(d.renewal.total));
      setK("renew_after", num(d.renewal.after) + (d.renewal.expired ? " (another " + num(d.renewal.expired) + " had already expired)" : ""));
      legend("renew", d.renewal.cas.map(function (c, i) { return [c, RENEW_COLORS[i]]; }), true);
      renewChart(root.querySelector("#pqw-renew"), d.renewal);
    }
    setK("pq_certs", d.pq_certs == null ? "–" : num(d.pq_certs) + (d.pq_cert_sites && d.pq_cert_sites.length ? " (" + d.pq_cert_sites.join(", ") + ")" : ""));
    if (d.pq_certs) {
      var pc = document.getElementById("qst-pqcert");
      if (pc) pc.textContent = num(d.pq_certs) + (d.pq_certs === 1 ? " site already has" : " sites already have") + " a post-quantum certificate.";
    }
    changes(d);
    stale(d);
    setK("method_version", d.method_version || "v1");
    burndown(root.querySelector("#pqw-burn"), d);

    var tb = root.querySelector("#pqw-groups tbody");
    tb.innerHTML = "";
    [["all", "All sites"], ["top10k", "Tranco top 10,000"], ["edu", ".edu"], ["gov", ".gov / .mil"]].forEach(function (g) {
      var v = G[g[0]];
      if (v) row(tb, [g[1], { t: num(v.ok), n: 1 }, { t: pct(v.pq_lock), n: 1 }, { t: pct(v.harvest), n: 1 }, { t: pct(v.live), n: 1 }, { t: pct(v.ca_p256), n: 1 }]);
    });
    ["host_cdn", "host_cloud", "host_other"].forEach(function (k) {
      var v = G[k], lab = { host_cdn: "Behind a CDN", host_cloud: "Large cloud provider", host_other: "Own or other network" }[k];
      if (v) row(tb, [lab, { t: num(v.ok), n: 1 }, { t: pct(v.pq_lock), n: 1 }, { t: pct(v.harvest), n: 1 }, { t: pct(v.live), n: 1 }, { t: pct(v.ca_p256), n: 1 }], "sub");
    });

    var series = TREND.map(function (t) { return { label: t[1], color: t[2], pts: d.series[t[0]] || [] }; })
      .filter(function (s) { return s.pts.length; });
    legend("trend", TREND.map(function (t) { return [t[1], t[2]]; }));
    var days = series.length ? series[0].pts.length : 0;
    setK("trend_note", (days < 2 ? "The series starts on " + fmtDate(d.date) + " and is extended daily." : days + " days of data since " + fmtDate(series[0].pts[0].date) + ".") +
      (d.method_change && days > 1 && series[0].pts[0].date < d.method_change ? " From " + fmtDate(d.method_change) + " we count each site on both its bare name and www., so the lines break there (dashed); see How we measure." : ""));
    if (series.length) {
      lineChart(root.querySelector("#pqw-trend-pq"), series, "pq_lock", 1, d.method_change);
      lineChart(root.querySelector("#pqw-trend-ca"), series, "ca_p256", 0.4, d.method_change);
    }

    legend("host", ["cdn", "cloud", "other"].map(function (k) { return HOST[k]; }), true);
    hostBars(root.querySelector("#pqw-host"), d.hosting || []);
    var ht = root.querySelector("#pqw-host-table tbody");
    ht.innerHTML = "";
    (d.hosting || []).forEach(function (r) {
      row(ht, [HOST[r.cat][0], r.provider === "other" ? "Other networks" : r.provider, { t: num(r.n), n: 1 }, { t: pct(r.pq_lock), n: 1 }]);
    });

    var pt = root.querySelector("#pqw-p256 tbody");
    pt.innerHTML = "";
    (d.p256_top || []).slice(0, 25).forEach(function (r) {
      row(pt, [{ t: r.rank ? num(r.rank) : "–", n: 1 }, r.host, r.leaf_key, r.p256_ca || "–", r.chrome_blocks ? "Yes" : "No", r.kex]);
    });

    var pn = root.querySelector("#pqw-panels tbody");
    pn.innerHTML = "";
    [["weekly", "Top 100,000 + .edu/.gov"], ["full1m", "Top 1,000,000"]].forEach(function (p) {
      var x = d.panels && d.panels[p[0]];
      if (!x) return;
      var a = x.groups.filter(function (g) { return g.group === "all"; })[0];
      if (a && x.date < (d.method_start || "")) {
        var pnn = root.querySelector("#pqw-panels-note");
        if (pnn) { pnn.hidden = false; pnn.textContent = "These larger scans were made with method version 1.0, before the changes described under How we measure, so they are not directly comparable with the daily numbers above."; }
      }
      if (a) row(pn, [p[1], fmtDate(x.date), { t: num(a.ok), n: 1 }, { t: pct(a.pq_lock), n: 1 }, { t: pct(a.leaf_p256), n: 1 }, { t: pct(a.ca_p256), n: 1 }]);
    });
  }

  fetch(root.getAttribute("data-src"), { cache: "no-cache" })
    .then(function (r) { return r.json(); })
    .then(render)
    .catch(function () { setK("date", "unavailable"); });
})();
