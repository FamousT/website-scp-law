/* ============================================================
   SimmonsCooper Partners — script.js
   Shared behaviour across every page.
   ============================================================ */
(function () {
  "use strict";

  /* Lets the CSS show .reveal content when scripts do not run. */
  document.documentElement.classList.add("js");
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const header = document.getElementById("siteHeader");
  const nav = document.getElementById("primaryNav");
  const toggle = document.getElementById("menuToggle");
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));

  /* ---------- Sticky header state ---------- */
  if (header) {
    const onScroll = () => {
      if (window.scrollY > 40) header.classList.add("scrolled");
      else header.classList.remove("scrolled");
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Mobile / tablet menu (drawer + submenu accordion) ---------- */
  const DRAWER_MQ = "(min-width: 901px)";
  let backdrop = null;

  if (nav && toggle) {
    backdrop = document.createElement("div");
    backdrop.className = "nav-backdrop";
    document.body.appendChild(backdrop);
  }

  /* every top-level item that owns a dropdown panel */
  const dropItems = nav ? Array.from(nav.querySelectorAll(".nav-item")).filter((i) => i.querySelector(".nav-panel")) : [];

  const collapseSubmenus = () => {
    dropItems.forEach((item) => {
      item.classList.remove("open");
      const b = item.querySelector(".nav-sub-toggle");
      if (b) b.setAttribute("aria-expanded", "false");
    });
  };

  const isDrawer = () => !window.matchMedia(DRAWER_MQ).matches;

  const setMenu = (open) => {
    if (!nav || !toggle) return;
    const wasOpen = nav.classList.contains("open");
    nav.classList.toggle("open", open);
    toggle.classList.toggle("open", open);
    document.body.classList.toggle("menu-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (backdrop) backdrop.classList.toggle("is-shown", open);
    if (!open) collapseSubmenus();
    /* move focus into the drawer when it opens, and back to the button when it closes */
    if (open && !wasOpen && isDrawer()) {
      const first = nav.querySelector("a, button");
      if (first) window.setTimeout(() => first.focus(), 60);
    } else if (!open && wasOpen && isDrawer() && nav.contains(document.activeElement)) {
      toggle.focus();
    }
  };

  const closeMenu = () => setMenu(false);

  if (toggle && nav) {
    toggle.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
    if (backdrop) backdrop.addEventListener("click", closeMenu);
    nav.querySelectorAll("a").forEach((l) => l.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (nav.classList.contains("open")) {
          closeMenu();
          toggle.focus();
        }
        return;
      }
      /* keep Tab inside the open drawer (the toggle stays reachable to close it) */
      if (e.key === "Tab" && nav.classList.contains("open") && isDrawer()) {
        const items = [toggle].concat(
          Array.from(nav.querySelectorAll("a, button")).filter((el) => el.offsetParent !== null && getComputedStyle(el).visibility !== "hidden")
        );
        /* the toggle sits after the nav in the page, so move focus by hand */
        const i = items.indexOf(document.activeElement);
        e.preventDefault();
        const nextIndex = i === -1 ? 0 : (i + (e.shiftKey ? -1 : 1) + items.length) % items.length;
        items[nextIndex].focus();
      }
    });

    /* accordion toggles — hidden by CSS above the drawer breakpoint */
    dropItems.forEach((item) => {
      const link = item.querySelector(".nav-link");
      const label = ((link && link.textContent) || "submenu").trim();
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nav-sub-toggle";
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("aria-label", "Show " + label + " links");
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const willOpen = !item.classList.contains("open");
        collapseSubmenus();
        item.classList.toggle("open", willOpen);
        btn.setAttribute("aria-expanded", String(willOpen));
      });
      item.appendChild(btn);
    });

    /* Escape hides the desktop mega-menu until the pointer or focus leaves it (WCAG 1.4.13) */
    dropItems.forEach((item) => {
      item.addEventListener("keydown", (e) => {
        if (e.key !== "Escape" || isDrawer()) return;
        item.classList.add("is-dismissed");
        const link = item.querySelector(".nav-link");
        if (link && item.contains(document.activeElement) && document.activeElement !== link) link.focus();
      });
      item.addEventListener("mouseleave", () => item.classList.remove("is-dismissed"));
      item.addEventListener("focusout", (e) => {
        if (!item.contains(e.relatedTarget)) item.classList.remove("is-dismissed");
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || isDrawer()) return;
      dropItems.forEach((item) => { if (item.matches(":hover")) item.classList.add("is-dismissed"); });
    });

    /* leaving drawer widths (rotate / resize) resets everything */
    const mq = window.matchMedia(DRAWER_MQ);
    const onBreakpoint = () => {
      if (mq.matches) closeMenu();
    };
    if (mq.addEventListener) mq.addEventListener("change", onBreakpoint);
    else if (mq.addListener) mq.addListener(onBreakpoint);
    onBreakpoint();
  }

  /* ---------- Smooth scroll for same-page anchors ---------- */
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (!id || id.length <= 1) return;
      let target = null;
      try {
        target = document.querySelector(id);
      } catch (err) {
        return;
      }
      if (!target) return;
      e.preventDefault();
      const y = target.getBoundingClientRect().top + window.scrollY - 90;
      window.scrollTo({ top: y, behavior: reduceMotion ? "auto" : "smooth" });
      /* move keyboard focus too, so the skip link and in-page links work for keyboard users */
      if (!target.matches("a[href], button, input, select, textarea, [tabindex]")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
      if (history.replaceState) history.replaceState(null, "", id);
    });
  });

  /* ---------- Scroll reveal ---------- */
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          /* A block taller than the viewport (e.g. the legal pages) can never
             reach a 0.12 ratio, so reveal it as soon as it comes into view. */
          const tall = entry.boundingClientRect.height > window.innerHeight * 0.7;
          if (tall || entry.intersectionRatio >= 0.12) {
            entry.target.classList.add("in");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: [0, 0.12], rootMargin: "0px 0px -6% 0px" }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("in"));
  }

  /* ---------- Section reveal on scroll ---------- */
  /* Every section animates in as it enters the viewport, except the
     hero and the page banners, which are above the fold. */
  const animSections = Array.prototype.filter.call(
    document.querySelectorAll("main section, main > .cta-band, footer.site-footer"),
    (el) => !el.classList.contains("hero") && !el.classList.contains("page-banner")
  );
  if (animSections.length && "IntersectionObserver" in window) {
    animSections.forEach((el) => el.classList.add("section-anim"));
    const sio = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-inview");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0, rootMargin: "0px 0px -8% 0px" }
    );
    animSections.forEach((el) => sio.observe(el));
    /* Anything already on screen at load shows immediately. */
    requestAnimationFrame(() => {
      animSections.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) el.classList.add("is-inview");
      });
    });
  }

  /* ---------- Count-up stats ---------- */
  const stats = document.querySelectorAll(".stat-num");
  const runCount = (el) => {
    const target = parseInt(el.dataset.target, 10) || 0;
    const suffix = el.dataset.suffix || "";
    const duration = 1600;
    const start = performance.now();
    const step = (now) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + (p === 1 ? suffix : "");
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if ("IntersectionObserver" in window && stats.length) {
    const so = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            runCount(entry.target);
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.6 }
    );
    stats.forEach((el) => so.observe(el));
  } else {
    stats.forEach((el) => (el.textContent = (el.dataset.target || "") + (el.dataset.suffix || "")));
  }

  /* ---------- Section scroll-spy (home page only) ---------- */
  const hashLinks = navLinks.filter((l) => (l.getAttribute("href") || "").startsWith("#"));
  const sections = hashLinks
    .map((l) => {
      try {
        return document.querySelector(l.getAttribute("href"));
      } catch (err) {
        return null;
      }
    })
    .filter(Boolean);
  if ("IntersectionObserver" in window && sections.length) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = "#" + entry.target.id;
            hashLinks.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === id));
          }
        });
      },
      { threshold: 0.5, rootMargin: "-20% 0px -60% 0px" }
    );
    sections.forEach((s) => spy.observe(s));
  }

  /* ---------- Hero background slideshow ---------- */
  (function heroSlideshow() {
    const slides = Array.from(document.querySelectorAll(".hero-slide"));
    if (slides.length < 2) return;

    const bars = Array.from(document.querySelectorAll(".hero-bar"));
    const caption = document.querySelector(".hero-caption");
    const controls = document.getElementById("heroControls");
    const hero = document.querySelector(".hero");
    const pauseBtn = document.querySelector("[data-hero-pause]");
    /* WCAG 2.2.2: visitors can stop the slideshow; it never starts for reduced-motion users */
    let paused = reduceMotion;

    const cssMs = getComputedStyle(document.documentElement)
      .getPropertyValue("--hero-slide-ms")
      .trim();
    const parsed = parseFloat(cssMs);
    const HOLD = parsed ? (cssMs.endsWith("ms") ? parsed : parsed * 1000) : 6000;

    let index = slides.findIndex((s) => s.classList.contains("is-active"));
    if (index < 0) index = 0;
    let timer = null;

    const restartAnim = (el) => {
      if (!el) return;
      el.style.animation = "none";
      void el.offsetWidth;
      el.style.animation = "";
    };

    const show = (n) => {
      index = (n + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        const on = i === index;
        slide.classList.toggle("is-active", on);
        if (on) restartAnim(slide.querySelector("img"));
      });
      bars.forEach((bar, i) => {
        bar.classList.remove("is-active");
        if (i === index) {
          restartAnim(bar.querySelector(".hero-bar-fill"));
          bar.classList.add("is-active");
        }
      });
      if (caption) {
        const text = slides[index].getAttribute("data-caption");
        if (text) caption.textContent = text;
      }
    };

    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const start = () => {
      stop();
      if (paused) return;
      timer = setInterval(() => show(index + 1), HOLD);
    };
    const setPaused = (p) => {
      paused = p;
      if (hero) hero.classList.toggle("is-paused", p);
      if (pauseBtn) {
        pauseBtn.setAttribute("aria-pressed", p ? "true" : "false");
        pauseBtn.setAttribute("aria-label", p ? "Play slideshow" : "Pause slideshow");
      }
      if (p) stop();
      else start();
    };
    const goTo = (n) => {
      show(n);
      start();
    };

    if (controls) {
      controls.addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        if (btn.hasAttribute("data-hero-pause")) { setPaused(!paused); return; }
        const dir = btn.getAttribute("data-hero");
        const jump = btn.getAttribute("data-hero-go");
        if (dir === "next") goTo(index + 1);
        else if (dir === "prev") goTo(index - 1);
        else if (jump !== null) goTo(parseInt(jump, 10));
      });
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
      else if (!paused) goTo(index + 1);
    });

    show(index);
    setPaused(paused);
  })();

  /* ============================================================
     ANALYTICS  (brief §13)
     Sends events to GA4 once the visitor has consented.
     ============================================================ */
  /* Events are recorded only after the visitor accepts analytics
     cookies (see js/consent.js). Before that, nothing is collected. */
  const track = (event, params) => {
    if (!(window.SCPConsent && window.SCPConsent.analytics())) return;
    const payload = Object.assign(
      { page_path: window.location.pathname, page_title: document.title },
      params || {}
    );
    if (typeof window.gtag === "function") {
      window.gtag("event", event, payload);
    } else {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(Object.assign({ event: event }, payload));
    }
  };

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-track]");
    if (!el) return;
    track("cta_click", { cta_id: el.getAttribute("data-track"), cta_text: (el.textContent || "").trim().slice(0, 60) });
  });

  /* ============================================================
     SOURCE CAPTURE + NEWSLETTER SIGN-UP FORMS
     Enquiry and newsletter forms post to Web3Forms, which delivers
     them by email to scprecords@scp-law.com (the inbox the access key
     below was issued to). There is no routing by topic or team.
     Careers applications open the applicant's own email app instead,
     so they can attach a CV and covering letter.
     ============================================================ */
  const pageName = document.body.getAttribute("data-page") || "";
  document.querySelectorAll("[data-source-page]").forEach((i) => {
    i.value = pageName + " — " + document.title;
  });
  document.querySelectorAll("[data-source-url]").forEach((i) => {
    i.value = window.location.href;
  });

  /* ---------- Web3Forms access key ----------
     Get a free key at https://web3forms.com (enter scprecords@scp-law.com;
     the key arrives by email) and paste it between the quotes below.
     Until a real key is set, forms skip straight to the email fallback. */
  const WEB3FORMS_KEY = "7f9f5190-6e73-44d4-a857-3d4faecc2aeb";
  const WEB3FORMS_URL = "https://api.web3forms.com/submit";
  const hasWeb3Key = /^[0-9a-f-]{30,}$/i.test(WEB3FORMS_KEY);
  const web3Data = (form) => {
    const fd = new FormData(form);
    fd.set("access_key", WEB3FORMS_KEY);
    return fd;
  };
  /* Web3Forms answers {success: true|false, message} */
  const web3Send = (form) =>
    (hasWeb3Key ? postWithTimeout(WEB3FORMS_URL, web3Data(form), 15000) : Promise.reject(new Error("no access key")))
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, body: j })))
      .then((res) => {
        if (!res.ok || res.body.success !== true) throw new Error(res.body.message || "failed");
        return res;
      });

  /* ---------- Email fallback ----------
     If the form service cannot be reached, the visitor
     is offered a ready-written email instead, so nothing is lost. */
  const FALLBACK_TO = "scprecords@scp-law.com";
  const mailtoHref = (subject, lines) =>
    "mailto:" + FALLBACK_TO + "?subject=" + encodeURIComponent(subject) +
    "&body=" + encodeURIComponent(lines.filter(Boolean).join("\n"));
  const fallbackStatus = (box, lead, href) => {
    if (!box) return;
    box.textContent = lead + " ";
    const a = document.createElement("a");
    a.href = href;
    a.className = "form-fallback-link";
    a.textContent = "Send it by email instead";
    box.appendChild(a);
    box.appendChild(document.createTextNode(" — your email app will open with your message filled in."));
    box.classList.remove("is-ok");
    box.classList.add("is-error", "is-shown");
  };
  /* fetch with a time limit, so a stalled service fails fast */
  const postWithTimeout = (url, body, ms) => {
    const ctl = window.AbortController ? new AbortController() : null;
    const t = ctl ? setTimeout(() => ctl.abort(), ms) : null;
    return fetch(url, { method: "POST", body, headers: { Accept: "application/json" }, signal: ctl ? ctl.signal : undefined })
      .finally(() => { if (t) clearTimeout(t); });
  };

  const showStatus = (form, message, isError) => {
    const box = form.querySelector(".form-status");
    if (!box) return;
    box.textContent = message;
    box.classList.toggle("is-error", isError === true);
    box.classList.toggle("is-ok", isError === false);
    box.classList.add("is-shown");
  };

  document.querySelectorAll('form[data-form="newsletter"]').forEach((form) => {
    form.addEventListener("submit", (e) => {
      if (typeof form.reportValidity === "function" && !form.reportValidity()) {
        e.preventDefault();
        return;
      }
      if (!window.fetch) return; /* native POST */

      e.preventDefault();
      const submit = form.querySelector('button[type="submit"]');
      if (submit) submit.setAttribute("disabled", "disabled");
      showStatus(form, "Sending…");

      web3Send(form)
        .then(() => {
          form.reset();
          showStatus(form, "Thank you — your sign-up has been received.", false);
          track("form_submit", { form_id: form.id, form_type: "newsletter", ok: true, source_page: pageName });
        })
        .catch(() => {
          const em = form.querySelector('input[type="email"]');
          fallbackStatus(form.querySelector(".form-status"), "We could not send your sign-up just now.",
            mailtoHref("Newsletter sign-up", [
              "Please add me to the SimmonsCooper Partners email updates.",
              "",
              "Email: " + (em ? em.value.trim() : ""),
              "I agree to receive email updates and can unsubscribe at any time.",
              "(Sent from: " + pageName + " — " + document.title + ")",
            ]));
          track("form_submit", { form_id: form.id, form_type: "newsletter", ok: false, source_page: pageName });
        })
        .then(() => {
          if (submit) submit.removeAttribute("disabled");
        });
    });
  });

  /* ============================================================
     FILTERS  (insights, services, careers)
     ============================================================ */
  (function filters() {
    const bars = Array.from(document.querySelectorAll("[data-filter-group]"));
    if (!bars.length) return;

    const items = Array.from(document.querySelectorAll(".filterable"));
    const empty = document.querySelector("[data-empty]");
    const state = {};
    bars.forEach((b) => (state[b.getAttribute("data-filter-group")] = "all"));

    const apply = () => {
      let visible = 0;
      items.forEach((item) => {
        const ok = Object.keys(state).every((key) => {
          const want = state[key];
          if (want === "all") return true;
          return (item.getAttribute("data-" + key) || "") === want;
        });
        item.classList.toggle("is-hidden", !ok);
        if (ok) visible++;
      });
      if (empty) empty.classList.toggle("is-hidden", visible > 0);
      track("filter_apply", { filters: JSON.stringify(state), results: visible });
    };

    bars.forEach((bar) => {
      bar.addEventListener("click", (e) => {
        const chip = e.target.closest("[data-filter]");
        if (!chip) return;
        const group = chip.getAttribute("data-filter");
        state[group] = chip.getAttribute("data-value");
        bar.querySelectorAll("[data-filter]").forEach((c) => c.classList.toggle("is-active", c === chip));
        apply();
      });
    });

    document.querySelectorAll("[data-filter-reset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        bars.forEach((bar) => {
          const group = bar.getAttribute("data-filter-group");
          state[group] = "all";
          bar.querySelectorAll("[data-filter]").forEach((c) =>
            c.classList.toggle("is-active", c.getAttribute("data-value") === "all")
          );
        });
        apply();
      });
    });
  })();

  /* ============================================================
     PEOPLE SEARCH  (our-people.html)
     Filters the profile cards live on name, role and practice areas.
     ============================================================ */
  (function peopleSearch() {
    const form = document.querySelector("[data-people-search]");
    if (!form) return;

    const input = form.querySelector('input[type="search"], input[name="q"]');
    if (!input) return;

    const status = document.querySelector("[data-people-count]");
    const empty = document.querySelector("[data-people-empty]");
    const groups = Array.from(document.querySelectorAll(".people-group"));
    const cards = Array.from(document.querySelectorAll(".person"));
    if (!cards.length) return;

    const norm = (s) =>
      (s || "")
        .toLowerCase()
        .replace(/[\[\]]/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim();

    /* Build a haystack once per card: name + role + practice areas. */
    const records = cards.map((card) => {
      const pick = (sel) => {
        const el = card.querySelector(sel);
        return el ? el.textContent : "";
      };
      return {
        card: card,
        group: card.closest(".people-group"),
        office: card.getAttribute("data-office") || "",
        haystack: norm([pick(".person-name"), pick(".person-role"), pick(".person-areas")].join(" ")),
      };
    });

    const total = records.length;
    let lastQuery = null;

    /* Office filter (Lagos / Abuja). Also honours ?office=lagos|abuja in the URL. */
    const officeChips = Array.from(document.querySelectorAll("[data-office-filter]"));
    let office = "all";
    try {
      const fromUrl = (new URLSearchParams(window.location.search).get("office") || "").toLowerCase();
      if (officeChips.some((c) => c.getAttribute("data-office-filter") === fromUrl)) office = fromUrl;
    } catch (e) {}
    const syncChips = () =>
      officeChips.forEach((c) => {
        const on = c.getAttribute("data-office-filter") === office;
        c.classList.toggle("is-active", on);
        c.setAttribute("aria-pressed", on ? "true" : "false");
      });

    /* Remember each group's published headcount before any filtering. */
    groups.forEach((group) => {
      const countEl = group.querySelector(".people-group-head span");
      if (countEl && !countEl.hasAttribute("data-total")) {
        countEl.setAttribute("data-total", countEl.textContent.trim());
      }
    });

    const setCount = (visible, query) => {
      if (!status) return;
      if (!query) {
        status.textContent = "";
        return;
      }
      status.textContent =
        visible === 0
          ? "No matches for “" + query + "”."
          : visible + " of " + total + " " + (visible === 1 ? "match" : "matches") + " “" + query + "”.";
    };

    const apply = () => {
      const query = norm(input.value);
      if (query + "|" + office === lastQuery) return;
      lastQuery = query + "|" + office;
      const filtering = query !== "" || office !== "all";

      const terms = query ? query.split(" ") : [];
      let visible = 0;

      records.forEach((rec) => {
        const ok = terms.every((t) => rec.haystack.indexOf(t) !== -1) && (office === "all" || rec.office === office);
        rec.card.classList.toggle("is-hidden", !ok);
        /* Cards revealed after the observer has passed still need the reveal class. */
        if (ok) {
          rec.card.classList.add("in");
          visible++;
        }
      });

      /* Hide a seniority group entirely when none of its cards survive,
         and keep its headline count honest while a search is active. */
      groups.forEach((group) => {
        const inGroup = records.filter((r) => r.group === group);
        const shown = inGroup.filter((r) => !r.card.classList.contains("is-hidden")).length;
        group.classList.toggle("is-hidden", filtering && shown === 0);
        const countEl = group.querySelector(".people-group-head span");
        if (countEl) countEl.textContent = filtering ? String(shown) : countEl.getAttribute("data-total") || String(inGroup.length);
      });

      if (empty) empty.classList.toggle("is-hidden", visible > 0 || !filtering);

      form.querySelectorAll("[data-people-clear]").forEach((btn) => {
        btn.hidden = !query;
      });

      setCount(visible, query);
      if (query) track("people_search", { query: query, results: visible });
    };

    const reset = () => {
      input.value = "";
      apply();
      input.focus();
    };

    let debounce = null;
    input.addEventListener("input", () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(apply, 120);
    });
    input.addEventListener("search", apply);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && input.value) {
        e.preventDefault();
        reset();
      }
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      window.clearTimeout(debounce);
      apply();
    });

    document.querySelectorAll("[data-people-clear]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        reset();
      });
    });

    officeChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        office = chip.getAttribute("data-office-filter");
        syncChips();
        apply();
        track("people_office_filter", { office: office });
      });
    });

    syncChips();
    if (office !== "all") apply();
    else setCount(total, "");
  })();


  /* ---------- Footer year ---------- */
  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = new Date().getFullYear();
  });

  /* ============================================================
     ENQUIRY FORM  (contact.html)
     Validates, then posts to Web3Forms so the visitor stays on
     the page. If that fails, the visitor is offered a ready-written
     email instead.
     ============================================================ */
  (function enquiryForm() {
    const form = document.querySelector("[data-enquiry-form]");
    if (!form) return;

    const status = form.querySelector("[data-form-status]");
    const submit = form.querySelector('button[type="submit"]');

    const setStatus = (msg, kind) => {
      if (!status) return;
      status.textContent = msg;
      status.classList.remove("is-error", "is-ok");
      if (kind) status.classList.add(kind);
      status.classList.toggle("is-shown", Boolean(msg));
    };

    const clearError = (el) => {
      el.classList.remove("is-invalid");
      el.removeAttribute("aria-invalid");
      const next = el.parentNode.querySelector(".field-error");
      if (next) {
        const ids = (el.getAttribute("aria-describedby") || "").split(" ").filter((x) => x && x !== next.id);
        if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
        else el.removeAttribute("aria-describedby");
        next.remove();
      }
    };

    const setError = (el, msg) => {
      el.classList.add("is-invalid");
      el.setAttribute("aria-invalid", "true");
      if (!el.parentNode.querySelector(".field-error")) {
        const p = document.createElement("p");
        p.className = "field-error";
        p.id = (el.id || el.name) + "-error";
        p.textContent = msg;
        el.parentNode.appendChild(p);
        const ids = (el.getAttribute("aria-describedby") || "").split(" ").filter(Boolean);
        if (ids.indexOf(p.id) === -1) ids.push(p.id);
        el.setAttribute("aria-describedby", ids.join(" "));
      }
    };

    const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const PHONE = /^[+()\-\s0-9]{7,}$/;

    const validate = () => {
      const checks = [
        ["name", "Please tell us your full name."],
        ["phone", "Please give a phone number we can reach you on."],
        ["email", "Please give an email address."],
        ["enquiry", "Please tell us briefly what your enquiry is about."],
      ];
      let firstBad = null;
      checks.forEach(([field, msg]) => {
        const el = form.elements[field];
        if (!el) return;
        clearError(el);
        const v = (el.value || "").trim();
        let bad = !v ? msg : "";
        if (!bad && field === "email" && !EMAIL.test(v)) bad = "That email address does not look right.";
        if (!bad && field === "phone" && !PHONE.test(v)) bad = "That phone number does not look right.";
        if (bad) {
          setError(el, bad);
          if (!firstBad) firstBad = el;
        }
      });
      return firstBad;
    };

    form.addEventListener("input", (e) => {
      if (e.target && e.target.classList.contains("is-invalid")) clearError(e.target);
    });

    form.addEventListener("submit", (e) => {
      const firstBad = validate();
      if (firstBad) {
        e.preventDefault();
        setStatus("Please check the highlighted fields and try again.", "is-error");
        firstBad.focus();
        return;
      }
      if (!window.fetch) return; /* let the native POST happen */

      e.preventDefault();
      if (submit) {
        submit.setAttribute("disabled", "disabled");
        submit.dataset.label = submit.textContent;
        submit.textContent = "Sending…";
      }
      setStatus("Sending your enquiry…", null);

      web3Send(form)
        .then(() => {
          form.reset();
          setStatus(
            "Thank you — your enquiry has been sent. A lawyer will get in touch with you.",
            "is-ok"
          );
          track("enquiry_form_submit", { ok: true });
        })
        .catch(() => {
          const v = (n) => ((form.elements[n] && form.elements[n].value) || "").trim();
          fallbackStatus(status, "We could not send your enquiry just now.",
            mailtoHref("Website enquiry — " + v("name"), [
              "Name: " + v("name"),
              "Phone: " + v("phone"),
              "Email: " + v("email"),
              v("organisation") ? "Organisation: " + v("organisation") : "",
              "",
              v("enquiry"),
            ]));
          track("enquiry_form_submit", { ok: false });
        })
        .then(() => {
          if (submit) {
            submit.removeAttribute("disabled");
            submit.textContent = submit.dataset.label || "Send enquiry";
          }
        });
    });
  })();


  /* ============================================================
     CAREERS APPLICATION  (careers.html)
     Opens the applicant's email app with the application written
     out, addressed to the firm, so they can attach their CV and
     covering letter before sending.
     ============================================================ */
  (function careersForm() {
    const form = document.querySelector("[data-careers-form]");
    if (!form) return;
    const status = form.querySelector(".form-status");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (typeof form.reportValidity === "function" && !form.reportValidity()) return;
      const v = (n) => ((form.elements[n] && form.elements[n].value) || "").trim();
      const href = mailtoHref("Careers application — " + v("name") + " — " + v("role"), [
        "Dear SimmonsCooper Partners,",
        "",
        "Please find my application below. My CV and covering letter are attached.",
        "",
        "Name: " + v("name"),
        "Email: " + v("email"),
        "Role: " + v("role"),
        "Preferred office: " + v("office"),
        v("message") ? "\nAnything else:\n" + v("message") : "",
        "",
        "I consent to SimmonsCooper Partners storing and processing my application in line with the Privacy Policy and the Nigeria Data Protection Act.",
      ]);
      window.location.href = href;
      if (status) {
        status.textContent = "Your email app should now be open with your application written out. Attach your CV and covering letter, then press Send. ";
        const a = document.createElement("a");
        a.href = href;
        a.className = "form-fallback-link";
        a.textContent = "Nothing opened? Click here";
        status.appendChild(a);
        status.appendChild(document.createTextNode(", or email your application to " + FALLBACK_TO + "."));
        status.classList.remove("is-error");
        status.classList.add("is-ok", "is-shown");
      }
      track("form_submit", { form_id: form.id, form_type: "careers_email", ok: true, source_page: pageName });
    });
  })();

  /* ---------- Practice-area cards: click to pin the sub-practice list ---------- */
  (function () {
    const cards = Array.from(document.querySelectorAll("[data-pa-card]"));
    if (!cards.length) return;

    cards.forEach((card) => {
      const btn = card.querySelector(".pa-card-btn");
      if (!btn) return;
      btn.addEventListener("click", () => {
        const open = card.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    });

    /* a tap outside closes whatever was pinned open */
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-pa-card]")) return;
      cards.forEach((c) => {
        c.classList.remove("is-open");
        const b = c.querySelector(".pa-card-btn");
        if (b) b.setAttribute("aria-expanded", "false");
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      cards.forEach((c) => {
        c.classList.remove("is-open");
        const b = c.querySelector(".pa-card-btn");
        if (b) b.setAttribute("aria-expanded", "false");
      });
    });
  })();

  /* ---------- Events: image switcher + zoomable, downloadable notice reader ---------- */
  (function () {
    const box = document.getElementById("evLightbox");

    /* thumbnails swap the main image of their own card */
    document.querySelectorAll(".ev-thumbs").forEach((strip) => {
      const stage = strip.closest(".ev-stage");
      const main = stage ? stage.querySelector(".ev-main") : null;
      const view = stage ? stage.querySelector(".ev-view") : null;
      if (!main || !view) return;
      strip.querySelectorAll(".ev-thumb").forEach((thumb) => {
        thumb.addEventListener("click", () => {
          const src = thumb.getAttribute("data-src");
          if (!src) return;
          main.setAttribute("src", src);
          view.setAttribute("data-lightbox", src);
          strip.querySelectorAll(".ev-thumb").forEach((t) => t.classList.remove("is-active"));
          thumb.classList.add("is-active");
        });
      });
    });

    if (!box) return;

    const viewport = box.querySelector("[data-lb-viewport]");
    const img = box.querySelector("img");
    const closeBtn = box.querySelector(".ev-lightbox-close");
    const levelEl = box.querySelector("[data-lb-level]");
    const getBtn = box.querySelector('[data-lb="download"]');
    const inBtn = box.querySelector('[data-lb="in"]');
    const outBtn = box.querySelector('[data-lb="out"]');
    const resetBtn = box.querySelector('[data-lb="reset"]');
    const prevBtn = box.querySelector('[data-lb="prev"]');
    const nextBtn = box.querySelector('[data-lb="next"]');
    const countEl = box.querySelector("[data-lb-count]");

    /* gallery state: a trigger may list several images in data-gallery="a|b|c" */
    let gallery = [];
    let gIndex = 0;
    let baseAlt = "";

    const MIN = 1;
    const MAX = 6;
    const STEP = 1.5;

    let scale = 1;
    let tx = 0;
    let ty = 0;
    let lastFocus = null;

    const clampPan = () => {
      if (!viewport || !img) return;
      const vp = viewport.getBoundingClientRect();
      /* natural (unscaled) size of the rendered image */
      const w = img.offsetWidth * scale;
      const h = img.offsetHeight * scale;
      const maxX = Math.max(0, (w - vp.width) / 2);
      const maxY = Math.max(0, (h - vp.height) / 2);
      tx = Math.min(maxX, Math.max(-maxX, tx));
      ty = Math.min(maxY, Math.max(-maxY, ty));
    };

    const paint = () => {
      clampPan();
      if (img) img.style.transform = "translate(" + tx + "px, " + ty + "px) scale(" + scale + ")";
      if (levelEl) levelEl.textContent = Math.round(scale * 100) + "%";
      if (viewport) viewport.classList.toggle("is-zoomed", scale > 1.001);
      if (outBtn) outBtn.setAttribute("aria-disabled", scale <= MIN + 0.001 ? "true" : "false");
      if (inBtn) inBtn.setAttribute("aria-disabled", scale >= MAX - 0.001 ? "true" : "false");
    };

    /* zoom keeping the point under (px, py) — viewport coordinates — in place */
    const zoomTo = (next, px, py) => {
      const target = Math.min(MAX, Math.max(MIN, next));
      if (!viewport) { scale = target; paint(); return; }
      const vp = viewport.getBoundingClientRect();
      const cx = typeof px === "number" ? px : vp.left + vp.width / 2;
      const cy = typeof py === "number" ? py : vp.top + vp.height / 2;
      const ox = vp.left + vp.width / 2;
      const oy = vp.top + vp.height / 2;
      const k = target / scale;
      tx = cx - ox - k * (cx - ox - tx);
      ty = cy - oy - k * (cy - oy - ty);
      scale = target;
      if (scale <= MIN + 0.001) { tx = 0; ty = 0; }
      paint();
    };

    const reset = () => { scale = 1; tx = 0; ty = 0; paint(); };

    const close = () => {
      box.classList.remove("is-shown");
      window.setTimeout(() => {
        box.hidden = true;
        if (img) img.setAttribute("src", "");
        reset();
      }, 280);
      document.body.style.removeProperty("overflow");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    };

    /* ---- opening ---- */
    const setImage = (src, alt) => {
      reset();
      img.setAttribute("src", src);
      img.setAttribute("alt", alt || "");
      if (getBtn) {
        getBtn.setAttribute("href", src);
        let name = src.split("?")[0].split("/").pop() || "notice";
        try { name = decodeURIComponent(name); } catch (err) { /* keep raw */ }
        getBtn.setAttribute("download", name);
      }
    };

    const showAt = (i) => {
      if (!gallery.length) return;
      gIndex = (i + gallery.length) % gallery.length;
      const multi = gallery.length > 1;
      setImage(gallery[gIndex], multi ? baseAlt + " (image " + (gIndex + 1) + " of " + gallery.length + ")" : baseAlt);
      if (countEl) { countEl.hidden = !multi; countEl.textContent = (gIndex + 1) + " / " + gallery.length; }
      if (prevBtn) prevBtn.hidden = !multi;
      if (nextBtn) nextBtn.hidden = !multi;
      /* warm the neighbours so stepping feels instant */
      if (multi) [gIndex + 1, gIndex - 1].forEach((n) => { const pre = new Image(); pre.src = gallery[(n + gallery.length) % gallery.length]; });
    };
    const step = (d) => { if (gallery.length > 1) showAt(gIndex + d); };

    document.querySelectorAll("[data-lightbox]").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const src = trigger.getAttribute("data-lightbox");
        if (!src || !img) return;
        lastFocus = trigger;
        const list = (trigger.getAttribute("data-gallery") || "").split("|").map((x) => x.trim()).filter(Boolean);
        gallery = list.length ? list : [src];
        const start = gallery.indexOf(src);
        const inner = trigger.querySelector("img");
        baseAlt = inner ? inner.getAttribute("alt") || "" : "";
        showAt(start < 0 ? 0 : start);
        box.hidden = false;
        document.body.style.overflow = "hidden";
        window.requestAnimationFrame(() => { box.classList.add("is-shown"); paint(); });
        if (closeBtn) closeBtn.focus();
      });
    });

    if (prevBtn) prevBtn.addEventListener("click", (e) => { e.stopPropagation(); step(-1); });
    if (nextBtn) nextBtn.addEventListener("click", (e) => { e.stopPropagation(); step(1); });

    /* ---- toolbar ---- */
    if (inBtn) inBtn.addEventListener("click", () => zoomTo(scale * STEP));
    if (outBtn) outBtn.addEventListener("click", () => zoomTo(scale / STEP));
    if (resetBtn) resetBtn.addEventListener("click", reset);
    if (closeBtn) closeBtn.addEventListener("click", close);

    /* save the notice without ever navigating away from the page */
    if (getBtn) {
      getBtn.addEventListener("click", (e) => {
        const url = getBtn.getAttribute("href");
        const name = getBtn.getAttribute("download") || "notice";
        if (!url || url === "#") { e.preventDefault(); return; }
        const viaAnchor = () => {
          const a = document.createElement("a");
          a.href = url;
          a.download = name;
          a.target = "_blank";
          a.rel = "noopener";
          document.body.appendChild(a);
          a.click();
          a.remove();
        };
        if (!window.fetch || !window.URL || !window.URL.createObjectURL) return; /* native */
        e.preventDefault();
        window.fetch(url)
          .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("fetch failed"))))
          .then((blob) => {
            const obj = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = obj;
            a.download = name;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.setTimeout(() => window.URL.revokeObjectURL(obj), 5000);
          })
          .catch(viaAnchor);
      });
    }

    /* ---- wheel zoom ---- */
    if (viewport) {
      viewport.addEventListener("wheel", (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
        zoomTo(scale * factor, e.clientX, e.clientY);
      }, { passive: false });

      /* ---- double click / tap toggles ---- */
      viewport.addEventListener("dblclick", (e) => {
        if (scale > 1.001) reset();
        else zoomTo(2.5, e.clientX, e.clientY);
      });

      /* ---- drag to pan, pinch to zoom ---- */
      const points = new Map();
      let startTx = 0, startTy = 0, startX = 0, startY = 0;
      let pinchDist = 0, pinchScale = 1;
      let moved = false;

      const dist = () => {
        const p = Array.from(points.values());
        return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      };
      const mid = () => {
        const p = Array.from(points.values());
        return { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 };
      };

      viewport.addEventListener("pointerdown", (e) => {
        if (e.button && e.button !== 0) return;
        points.set(e.pointerId, { x: e.clientX, y: e.clientY });
        viewport.setPointerCapture(e.pointerId);
        moved = false;
        if (points.size === 1) {
          startX = e.clientX; startY = e.clientY;
          startTx = tx; startTy = ty;
          if (scale > 1.001) viewport.classList.add("is-panning");
          if (img) img.classList.add("is-dragging");
        } else if (points.size === 2) {
          pinchDist = dist();
          pinchScale = scale;
          if (img) img.classList.add("is-dragging");
        }
      });

      viewport.addEventListener("pointermove", (e) => {
        if (!points.has(e.pointerId)) return;
        points.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (points.size >= 2) {
          const d = dist();
          if (pinchDist > 0) {
            const m = mid();
            zoomTo(pinchScale * (d / pinchDist), m.x, m.y);
          }
          moved = true;
          return;
        }
        if (scale <= 1.001) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
        tx = startTx + dx;
        ty = startTy + dy;
        paint();
      });

      const release = (e) => {
        /* swipe left / right between gallery images when not zoomed */
        if (points.size === 1 && points.has(e.pointerId) && scale <= 1.001 && gallery.length > 1 && e.type === "pointerup") {
          const sdx = e.clientX - startX;
          const sdy = e.clientY - startY;
          if (Math.abs(sdx) > 50 && Math.abs(sdx) > Math.abs(sdy) * 1.2) {
            moved = true;
            step(sdx < 0 ? 1 : -1);
          }
        }
        if (points.has(e.pointerId)) points.delete(e.pointerId);
        if (points.size < 2) pinchDist = 0;
        if (points.size === 0) {
          viewport.classList.remove("is-panning");
          if (img) img.classList.remove("is-dragging");
        }
      };
      viewport.addEventListener("pointerup", release);
      viewport.addEventListener("pointercancel", release);

      /* click the backdrop to close; click the image to zoom in */
      viewport.addEventListener("click", (e) => {
        if (moved) { moved = false; return; }
        if (e.target === img) {
          if (scale <= 1.001) zoomTo(2.5, e.clientX, e.clientY);
          return;
        }
        close();
      });
    }

    box.addEventListener("click", (e) => { if (e.target === box) close(); });

    document.addEventListener("keydown", (e) => {
      if (box.hidden) return;
      if (e.key === "Escape") { close(); return; }
      if (e.key === "Tab") {
        const items = Array.from(box.querySelectorAll("a[href], button")).filter((el) => !el.hidden && el.offsetParent !== null);
        if (!items.length) return;
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        if (!box.contains(document.activeElement)) { e.preventDefault(); firstEl.focus(); }
        else if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
        return;
      }
      if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomTo(scale * STEP); return; }
      if (e.key === "-" || e.key === "_") { e.preventDefault(); zoomTo(scale / STEP); return; }
      if (e.key === "0") { e.preventDefault(); reset(); return; }
      if (e.key === "ArrowLeft" && scale <= 1.001) { e.preventDefault(); step(-1); return; }
      if (e.key === "ArrowRight" && scale <= 1.001) { e.preventDefault(); step(1); }
    });

    window.addEventListener("resize", () => { if (!box.hidden) paint(); });
  })();


  /* ============================================================
     SELECTED MATTERS SLIDER  (index.html #work)
     Native horizontal scroll with snap; the arrows move one card
     at a time and the bar shows where you are.
     ============================================================ */
  (function workSlider() {
    document.querySelectorAll("[data-wslider]").forEach((wrap) => {
      const track = wrap.querySelector(".wslider-track");
      const sec = wrap.closest("section") || document;
      const prev = sec.querySelector("[data-wslider-prev]");
      const next = sec.querySelector("[data-wslider-next]");
      const bar = sec.querySelector("[data-wslider-bar]");
      if (!track) return;
      const step = () => {
        const card = track.querySelector(".evc-card");
        if (!card) return track.clientWidth;
        const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
        return card.getBoundingClientRect().width + gap;
      };
      const update = () => {
        const max = track.scrollWidth - track.clientWidth;
        const x = track.scrollLeft;
        if (prev) prev.disabled = x <= 2;
        if (next) next.disabled = x >= max - 2;
        if (bar) {
          const vis = track.scrollWidth ? track.clientWidth / track.scrollWidth : 1;
          bar.style.width = Math.min(100, vis * 100) + "%";
          bar.style.left = (max > 0 ? (x / max) * (100 - vis * 100) : 0) + "%";
        }
      };
      if (prev) prev.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: reduceMotion ? "auto" : "smooth" }));
      if (next) next.addEventListener("click", () => track.scrollBy({ left: step(), behavior: reduceMotion ? "auto" : "smooth" }));
      track.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); track.scrollBy({ left: step(), behavior: reduceMotion ? "auto" : "smooth" }); }
        if (e.key === "ArrowLeft") { e.preventDefault(); track.scrollBy({ left: -step(), behavior: reduceMotion ? "auto" : "smooth" }); }
      });
      track.addEventListener("scroll", update, { passive: true });
      window.addEventListener("resize", update);
      update();
    });
  })();

  /* ============================================================
     LATEST NEWSLETTER POSTS  (index.html #insights)
     The four cards are written into the page as a fallback, then
     replaced with the latest four posts from the Newsletter
     category on resource.scp-law.com (WordPress REST API).
     ============================================================ */
  /* Featured images chosen locally for particular posts (post slug -> image).
     These replace the image set on resource.scp-law.com. */
  const LOCAL_POST_IMAGES = {
    "simmonscooper-partners-forms-strategic-alliance-with-primerio-international-and-mwebesa-law-group": "images/all.jpeg"
  };

  (function latestNewsletter() {
    const wrap = document.querySelector("[data-wp-feed]");
    if (!wrap || !window.fetch) return;
    const lead = wrap.querySelector(".il-lead");
    const list = wrap.querySelector(".il-list");
    if (!lead || !list) return;

    const plain = (html) => {
      /* DOMParser never runs scripts or loads images from the feed */
      const d = new DOMParser().parseFromString(html || "", "text/html");
      return (d.body.textContent || "").replace(/\s+/g, " ").replace(/\s*\[(…|&hellip;|\.\.\.)\]\s*$/, "").trim();
    };
    const shorten = (text, max) => {
      if (text.length <= max) return text;
      const cut = text.slice(0, max);
      const dot = cut.lastIndexOf(". ");
      if (dot > max * 0.5) return cut.slice(0, dot + 1);
      return cut.slice(0, cut.lastIndexOf(" ")) + "…";
    };
    const fmtDate = (iso) => {
      const d = new Date(iso);
      if (isNaN(d)) return "";
      return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
    };
    const safeUrl = (u) => (/^https:\/\//i.test(u || "") ? u : "");
    const image = (post) => {
      if (post.slug && LOCAL_POST_IMAGES[post.slug]) return LOCAL_POST_IMAGES[post.slug];
      const m = post._embedded && post._embedded["wp:featuredmedia"] && post._embedded["wp:featuredmedia"][0];
      if (!m) return "";
      const sizes = (m.media_details && m.media_details.sizes) || {};
      const pick = sizes["post-thumbnail"] || sizes.large || sizes.medium_large || sizes.full;
      return safeUrl((pick && pick.source_url) || m.source_url);
    };
    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    };
    const meta = (post) => el("p", "il-meta", fmtDate(post.date));

    window
      .fetch(wrap.getAttribute("data-wp-feed"), { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("feed " + r.status))))
      .then((posts) => {
        posts = (Array.isArray(posts) ? posts : []).filter((p) => safeUrl(p.link) && p.title);
        if (!posts.length) return;
        posts = posts.slice(0, 4);

        /* lead card */
        const first = posts[0];
        lead.setAttribute("href", first.link);
        const img = image(first);
        const leadImg = lead.querySelector(".il-img img");
        if (img && leadImg) leadImg.setAttribute("src", img);
        lead.querySelector(".il-meta").replaceWith(meta(first));
        lead.querySelector(".il-title").textContent = plain(first.title.rendered);
        lead.querySelector(".il-desc").textContent = shorten(plain(first.excerpt && first.excerpt.rendered), 170);

        /* list rows */
        const rows = posts.slice(1).map((post) => {
          const a = el("a", "il-row");
          a.href = post.link;
          a.target = "_blank";
          a.rel = "noopener";
          a.setAttribute("data-type", "Newsletter");
          a.appendChild(meta(post));
          a.appendChild(el("h3", "il-title", plain(post.title.rendered)));
          a.appendChild(el("p", "il-desc", shorten(plain(post.excerpt && post.excerpt.rendered), 160)));
          a.appendChild(el("span", "sr-only", " (opens in a new tab)"));
          return a;
        });
        list.replaceChildren(...rows);
      })
      .catch(() => { /* keep the cards already in the page */ });
  })();

})();

/* ---------- Homepage practice areas: hover / click / arrow keys switch the group ---------- */
(function () {
  document.querySelectorAll("[data-pz]").forEach(function (root) {
    var tabs = Array.prototype.slice.call(root.querySelectorAll(".pz-tab"));
    var imgs = root.querySelectorAll(".pz-img");
    var chips = root.querySelectorAll(".pz-chips");
    var current = 0;
    function show(i) {
      if (i === current) return;
      current = i;
      tabs.forEach(function (t, n) {
        var on = n === i;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
      });
      Array.prototype.forEach.call(imgs, function (im, n) { im.classList.toggle("is-active", n === i); });
      Array.prototype.forEach.call(chips, function (c, n) { c.hidden = n !== i; c.classList.toggle("is-active", n === i); });
    }
    tabs.forEach(function (t, n) {
      t.tabIndex = n === 0 ? 0 : -1;
      t.addEventListener("click", function () { show(n); });
      t.addEventListener("mouseenter", function () { if (window.matchMedia("(hover: hover)").matches) show(n); });
      t.addEventListener("keydown", function (e) {
        var k = e.key, to = null;
        if (k === "ArrowDown" || k === "ArrowRight") to = (n + 1) % tabs.length;
        if (k === "ArrowUp" || k === "ArrowLeft") to = (n - 1 + tabs.length) % tabs.length;
        if (to !== null) { e.preventDefault(); show(to); tabs[to].focus(); }
      });
    });
  });
  /* ============================================================
     INSIGHTS PAGE: nine latest Newsletter posts
     The nine cards are written into the page as a fallback, then
     replaced with the latest nine posts from the Newsletter
     category on resource.scp-law.com (WordPress REST API).
     ============================================================ */
  (function insightsNewsletterGrid() {
    const grid = document.querySelector("[data-wp-grid]");
    if (!grid || !window.fetch) return;
    const plain = (h) => ((new DOMParser().parseFromString(h || "", "text/html").body.textContent) || "")
      .replace(/\s+/g, " ").replace(/\s*\[(…|&hellip;|\.\.\.)\]\s*$/, "").trim();
    const shorten = (t, max) => {
      if (t.length <= max) return t;
      const cut = t.slice(0, max); const dot = cut.lastIndexOf(". ");
      return dot > max * 0.5 ? cut.slice(0, dot + 1) : cut.slice(0, cut.lastIndexOf(" ")) + "…";
    };
    const safeUrl = (u) => (/^https:\/\//i.test(u || "") ? u : "");
    const fmtDate = (iso) => {
      const d = new Date(iso);
      return isNaN(d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
    };
    const image = (post) => {
      if (post.slug && LOCAL_POST_IMAGES[post.slug]) return LOCAL_POST_IMAGES[post.slug];
      const m = post._embedded && post._embedded["wp:featuredmedia"] && post._embedded["wp:featuredmedia"][0];
      if (!m) return "";
      const sz = (m.media_details && m.media_details.sizes) || {};
      const pick = sz.medium_large || sz.large || sz["post-thumbnail"] || sz.full;
      return safeUrl((pick && pick.source_url) || m.source_url);
    };
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const arrowSvg = (grid.querySelector(".icard-arrow") || {}).outerHTML || "";

    window.fetch(grid.getAttribute("data-wp-grid"), { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("feed " + r.status))))
      .then((posts) => {
        posts = (Array.isArray(posts) ? posts : []).filter((p) => safeUrl(p.link) && p.title).slice(0, 9);
        if (!posts.length) return;
        const cards = posts.map((post) => {
          const title = plain(post.title.rendered);
          const card = el("article", "icard");
          const media = el("div", "icard-media");
          const src = image(post);
          if (src) { const img = el("img"); img.src = src; img.alt = ""; img.loading = "lazy"; img.decoding = "async"; media.appendChild(img); }
          card.appendChild(media);
          const body = el("div", "icard-body");
          body.appendChild(el("h3", "icard-title", title));
          body.appendChild(el("p", "icard-desc", shorten(plain(post.excerpt && post.excerpt.rendered), 170)));
          const cta = el("span", "icard-cta");
          const time = el("time", "icard-date", fmtDate(post.date));
          cta.appendChild(time);
          cta.insertAdjacentHTML("beforeend", arrowSvg);
          body.appendChild(cta);
          card.appendChild(body);
          const a = el("a", "icard-link");
          a.href = post.link; a.target = "_blank"; a.rel = "noopener";
          a.setAttribute("aria-label", "Read: " + title + " (opens in a new tab)");
          a.appendChild(el("span", "sr-only", "Read: " + title));
          card.appendChild(a);
          return card;
        });
        grid.replaceChildren(...cards);
      })
      .catch(() => { /* keep the cards already in the page */ });
  })();

})();
