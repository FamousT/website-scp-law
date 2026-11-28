/* About page interactions: progress bar, section dots, word reveal,
   sticky story, counters, tabs, expanding panels, network, parallax. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasIO = "IntersectionObserver" in window;

  /* ---------- Reading progress + section dots ---------- */
  var bar = document.getElementById("abxProgress");
  var dots = document.querySelector(".abx-dots");
  var banner = document.querySelector(".ab-banner");
  var darkSections = Array.prototype.slice.call(document.querySelectorAll(".abx-stats, .abx-beyond, .site-footer"));
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var p = h > 0 ? Math.min(window.scrollY / h, 1) : 0;
      if (bar) bar.style.transform = "scaleX(" + p + ")";
      if (dots && banner) {
        dots.classList.toggle("is-on", banner.getBoundingClientRect().bottom < window.innerHeight * 0.4);
        var mid = window.innerHeight / 2, dark = false;
        darkSections.forEach(function (s) { var r = s.getBoundingClientRect(); if (r.top < mid && r.bottom > mid && !s.classList.contains("site-footer")) dark = true; });
        dots.classList.toggle("on-dark", dark);
      }
      wordsUpdate();
      parallaxUpdate();
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  if (dots && hasIO) {
    var dotLinks = dots.querySelectorAll("a");
    var so = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        dotLinks.forEach(function (a) { a.classList.toggle("is-active", a.dataset.dot === e.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll("[data-section]").forEach(function (s) { so.observe(s); });
  }

  /* ---------- Statement: words light up with scroll ---------- */
  var big = document.querySelector("[data-words]");
  var words = [];
  if (big) {
    big.innerHTML = big.textContent.trim().split(/\s+/).map(function (w) { return '<span class="w">' + w + "</span>"; }).join(" ");
    words = Array.prototype.slice.call(big.querySelectorAll(".w"));
    if (reduce) words.forEach(function (w) { w.classList.add("on"); });
  }
  function wordsUpdate() {
    if (!big || reduce) return;
    var r = big.getBoundingClientRect();
    var start = window.innerHeight * 0.85, end = window.innerHeight * 0.35;
    var p = (start - r.top) / (start - end + r.height * 0.5);
    p = Math.max(0, Math.min(1, p));
    var n = Math.round(p * words.length);
    words.forEach(function (w, i) { w.classList.toggle("on", i < n); });
  }

  /* ---------- Sticky story ---------- */
  var steps = document.querySelectorAll(".abx-step");
  var stepImgs = document.querySelectorAll("[data-step-img]");
  var stepNow = document.getElementById("abxStepNow");
  if (steps.length && hasIO) {
    var sto = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var i = e.target.dataset.step;
        steps.forEach(function (s) { s.classList.toggle("is-active", s === e.target); });
        stepImgs.forEach(function (img) { img.classList.toggle("is-active", img.dataset.stepImg === i); });
        if (stepNow) stepNow.textContent = "0" + (Number(i) + 1);
      });
    }, { rootMargin: "-45% 0px -45% 0px" });
    steps.forEach(function (s) { sto.observe(s); });
  }

  /* ---------- Counters ---------- */
  function count(el) {
    var to = parseInt(el.dataset.count, 10) || 0;
    var from = parseInt(el.dataset.from || "0", 10);
    if (reduce) { el.textContent = to; return; }
    var t0 = performance.now(), dur = 1800;
    (function step(now) {
      var p = Math.min((now - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  var counters = document.querySelectorAll("[data-count]");
  if (hasIO) {
    var co = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (e) { if (e.isIntersecting) { count(e.target); obs.unobserve(e.target); } });
    }, { threshold: 0.6 });
    counters.forEach(function (c) { c.textContent = c.dataset.from || "0"; co.observe(c); });
  }

  /* ---------- Tabs (auto-advance until the visitor interacts) ---------- */
  document.querySelectorAll("[data-tabs]").forEach(function (wrap) {
    var tabs = Array.prototype.slice.call(wrap.querySelectorAll('[role="tab"]'));
    var cur = 0, timer = null, DUR = 7000, stopped = reduce;
    wrap.style.setProperty("--abx-dur", DUR + "ms");
    function show(i, focus) {
      cur = (i + tabs.length) % tabs.length;
      tabs.forEach(function (t, k) {
        var on = k === cur, panel = document.getElementById(t.getAttribute("aria-controls"));
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        if (panel) { panel.hidden = !on; panel.classList.toggle("is-active", on); }
      });
      if (focus) tabs[cur].focus();
      /* restart the progress-bar animation */
      var b = tabs[cur].querySelector(".abx-tab-bar i");
      if (b) { b.style.animation = "none"; void b.offsetWidth; b.style.animation = ""; }
    }
    function stop() { stopped = true; wrap.classList.remove("is-auto"); clearInterval(timer); }
    function start() {
      if (stopped) return;
      wrap.classList.add("is-auto");
      clearInterval(timer);
      timer = setInterval(function () { show(cur + 1); }, DUR);
    }
    tabs.forEach(function (t, k) {
      t.addEventListener("click", function () { stop(); show(k); });
      t.addEventListener("keydown", function (e) {
        var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (d) { e.preventDefault(); stop(); show(cur + d, true); }
        if (e.key === "Home") { e.preventDefault(); stop(); show(0, true); }
        if (e.key === "End") { e.preventDefault(); stop(); show(tabs.length - 1, true); }
      });
    });
    wrap.addEventListener("mouseenter", function () { clearInterval(timer); wrap.classList.remove("is-auto"); });
    wrap.addEventListener("mouseleave", function () { if (!stopped) { show(cur); start(); } });
    wrap.addEventListener("focusin", stop);
    if (hasIO) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { show(cur); start(); } else { clearInterval(timer); wrap.classList.remove("is-auto"); } });
      }, { threshold: 0.35 }).observe(wrap);
    }
  });

  /* ---------- Expanding panels ---------- */
  document.querySelectorAll("[data-accordion]").forEach(function (acc) {
    var items = Array.prototype.slice.call(acc.querySelectorAll(".abx-acc"));
    function open(item) { items.forEach(function (it) { it.classList.toggle("is-open", it === item); }); }
    items.forEach(function (it) {
      it.addEventListener("mouseenter", function () { if (window.matchMedia("(hover: hover)").matches) open(it); });
      it.addEventListener("click", function () { open(it); });
      it.addEventListener("focus", function () { open(it); });
      it.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(it); } });
    });
  });

  /* ---------- Alliance network draws in ---------- */
  var net = document.querySelector(".abx-net");
  if (net) {
    if (hasIO && !reduce) {
      new IntersectionObserver(function (entries, obs) {
        entries.forEach(function (e) { if (e.isIntersecting) { net.classList.add("is-drawn"); obs.disconnect(); } });
      }, { threshold: 0.5 }).observe(net);
    } else { net.classList.add("is-drawn"); }
  }

  /* ---------- Parallax photo ---------- */
  var px = document.querySelector("[data-parallax]");
  function parallaxUpdate() {
    if (!px || reduce) return;
    var r = px.parentElement.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;
    var p = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
    px.style.transform = "translateY(" + (-8 - p * 10).toFixed(2) + "%)";
  }

  onScroll();
})();
