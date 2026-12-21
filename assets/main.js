/* Cyber Sec — Enterprise Cybersecurity · interactions */
(function () {
  "use strict";

  /* ── origin guard: flag & neutralise rehosted / fraudulent copies ── */
  (function () {
    try {
      var official = ["cybersec.org.za", "www.cybersec.org.za", "s-b-repo.github.io"];
      var h = location.hostname;
      var dev = h === "localhost" || h === "127.0.0.1" || h === "" || /\.local$/.test(h);
      if (dev || official.indexOf(h) !== -1) return;
      var warn = function () {
        var bar = document.createElement("div");
        bar.setAttribute("role", "alert");
        bar.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:2147483647;" +
          "background:#7a0010;color:#fff;font:600 14px/1.5 system-ui,-apple-system,sans-serif;" +
          "padding:12px 16px;text-align:center;box-shadow:0 2px 20px rgba(0,0,0,.55)";
        bar.innerHTML = "\u26A0 You are viewing an unofficial copy of this website. " +
          "The official Cyber Sec site is <a href=\"https://cybersec.org.za/\" " +
          "style=\"color:#fff;text-decoration:underline\">cybersec.org.za</a> \u2014 " +
          "do not enter any personal information here.";
        (document.body || document.documentElement).appendChild(bar);
        /* Neutralise any forms a phishing clone may have copied verbatim. */
        var forms = document.querySelectorAll("form");
        for (var i = 0; i < forms.length; i++) {
          forms[i].addEventListener("submit", function (e) {
            e.preventDefault(); e.stopPropagation();
          }, true);
        }
        /* Send visitors on to the genuine site. */
        setTimeout(function () { location.replace("https://cybersec.org.za/"); }, 6000);
      };
      if (document.body) warn();
      else document.addEventListener("DOMContentLoaded", warn);
    } catch (e) {}
  })();

  var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var compactTouch = window.matchMedia("(pointer: coarse) and (max-width: 1023px)");
  var lowPower = (navigator.hardwareConcurrency || 8) <= 4;
  var af = document.documentElement.lang === "af";

  function watchMedia(query, callback) {
    if (query.addEventListener) query.addEventListener("change", callback);
    else if (query.addListener) query.addListener(callback);
  }

  function canvasSize(canvas, context, width, height) {
    var ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  var globe = document.getElementById("globe-canvas");
  var globeContext = globe && globe.getContext("2d");
  var background = document.getElementById("bg-canvas");
  var backgroundContext = background && background.getContext("2d");
  var hero = document.querySelector(".hero");
  var heroVisible = !!hero;
  var frame = 0;
  var last = 0;
  var elapsed = 0;
  var width = 0;
  var height = 0;
  var waveActive = false;

  function drawGlobe() {
    if (!globeContext) return;

    var ctx = globeContext;
    var r = 15;
    var centre = 22;
    ctx.clearRect(0, 0, 44, 44);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#83bcff";
    ctx.beginPath();
    ctx.arc(centre, centre, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(131,188,255,.57)";
    ctx.beginPath();
    for (var ring = 0; ring < 3; ring++) {
      var angle = elapsed / 3900 + ring * Math.PI / 3;
      var radius = Math.max(.2, Math.abs(Math.cos(angle)) * r);
      ctx.moveTo(centre + radius, centre);
      ctx.ellipse(centre, centre, radius, r, 0, 0, Math.PI * 2);
    }
    for (var line = -1; line <= 1; line++) {
      var y = line * 7;
      var span = Math.sqrt(r * r - y * y);
      ctx.moveTo(centre - span, centre + y);
      ctx.quadraticCurveTo(centre, centre + y + 4, centre + span, centre + y);
    }
    ctx.stroke();
  }

  function drawWaves() {
    var ctx = backgroundContext;
    ctx.clearRect(0, 0, width, height);
    for (var line = 0; line < 4; line++) {
      ctx.beginPath();
      for (var x = 0; x <= width + 6; x += 6) {
        var y = height * (.22 + line * .16) +
          Math.sin(x * .005 + elapsed * .0004 + line * .8) * (18 + line * 9);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(103,174,255," + (.12 - line * .018) + ")";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawFrame(now) {
    var delta = last ? now - last : 34;
    if (delta >= 30) {
      elapsed += Math.min(delta, 50);
      last = now;
      drawGlobe();
      if (waveActive) drawWaves();
    }
    frame = requestAnimationFrame(drawFrame);
  }

  function updateMotion() {
    var animate = !document.hidden && !motionQuery.matches && !compactTouch.matches && !lowPower;
    waveActive = Boolean(backgroundContext && heroVisible && animate);
    if (background) background.classList.toggle("is-active", waveActive);
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    if (animate && (globeContext || waveActive)) frame = requestAnimationFrame(drawFrame);
    else drawGlobe();
  }

  function sizeVisuals() {
    if (globeContext) {
      canvasSize(globe, globeContext, 44, 44);
      drawGlobe();
      globe.parentElement.classList.add("has-canvas");
    }
    if (backgroundContext) {
      width = window.innerWidth;
      height = window.innerHeight;
      if (!motionQuery.matches && !compactTouch.matches && !lowPower) {
        canvasSize(background, backgroundContext, width, height);
      }
    }
    updateMotion();
  }

  if (globeContext || backgroundContext) {
    sizeVisuals();
    var resizeTimer;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(sizeVisuals, 120);
    });
    document.addEventListener("visibilitychange", updateMotion);
    watchMedia(motionQuery, sizeVisuals);
    watchMedia(compactTouch, sizeVisuals);
    if (backgroundContext && hero && "IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        heroVisible = entries[0].isIntersecting;
        updateMotion();
      }).observe(hero);
    }
  }

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  var header = document.querySelector(".site-header");
  var toTop = document.querySelector(".to-top");
  function onScroll() {
    if (header) header.classList.toggle("scrolled", window.scrollY > 8);
    if (toTop) toTop.classList.toggle("show", window.scrollY > 600);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var menu = document.querySelector(".mobile-menu");
  if (menu) {
    var summary = menu.querySelector("summary");
    var mobile = window.matchMedia("(max-width: 1080px)");

    menu.querySelector("nav").addEventListener("click", function (event) {
      if (event.target.closest("a")) menu.open = false;
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menu.open) {
        menu.open = false;
        summary.focus();
      }
    });
    document.addEventListener("click", function (event) {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    });
    watchMedia(mobile, function (query) {
      if (!query.matches) menu.open = false;
    });
  }

  if ("IntersectionObserver" in window) {
    var reveals = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        reveals.unobserve(entry.target);
        if (motionQuery.matches) return;
        var siblings = Array.prototype.filter.call(entry.target.parentElement.children, function (node) {
          return node.classList.contains("reveal");
        });
        entry.target.style.setProperty("--reveal-delay", Math.min(siblings.indexOf(entry.target) * 35, 140) + "ms");
        entry.target.classList.add("in");
      });
    }, { threshold: .04 });
    document.querySelectorAll(".reveal").forEach(function (element) { reveals.observe(element); });
  }

  /* ── indicative price localisation (store page only) ──
     Region comes from the browser's own IANA time zone. No geo-IP lookup: that would
     mean shipping every visitor's address to a third party, which is exactly the kind
     of finding this site sells audits for, and it would need a CSP exception too.
     Time zone is approximate — a VPN or a traveller reads wrong — so the picker below
     is the real answer and the guess is only the default. */
  (function () {
    var amounts = document.querySelectorAll(".amt[data-usd]");
    if (!amounts.length) return;

    var RATES = (window.CS_RATES && window.CS_RATES.rates) || null;
    if (!RATES) return;                       // rates.js missing — leave the USD markup alone

    var ZONE_CCY = {
      "Africa/Johannesburg": "ZAR", "Africa/Windhoek": "ZAR", "Africa/Maseru": "ZAR", "Africa/Mbabane": "ZAR",
      "Europe/London": "GBP", "Europe/Belfast": "GBP", "Europe/Zurich": "CHF",
      "Asia/Dubai": "AED", "Asia/Singapore": "SGD",
      "Asia/Kolkata": "INR", "Asia/Calcutta": "INR",
      "Pacific/Auckland": "NZD"
    };
    var EURO = ["Dublin","Paris","Berlin","Madrid","Rome","Amsterdam","Brussels","Vienna","Lisbon",
                "Helsinki","Athens","Ljubljana","Bratislava","Tallinn","Riga","Vilnius","Luxembourg",
                "Malta","Nicosia","Zagreb","Podgorica","Andorra","Monaco","San_Marino","Vatican"];
    var CAD_ZONES = ["Toronto","Vancouver","Edmonton","Winnipeg","Halifax","St_Johns","Regina","Montreal","Whitehorse","Yellowknife"];

    function guess() {
      var tz = "";
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
      if (ZONE_CCY[tz]) return ZONE_CCY[tz];
      if (tz.indexOf("Australia/") === 0) return "AUD";
      var city = tz.split("/")[1] || "";
      if (tz.indexOf("Europe/") === 0 && EURO.indexOf(city) > -1) return "EUR";
      if (tz.indexOf("America/") === 0 && CAD_ZONES.indexOf(city) > -1) return "CAD";
      /* Last resort: the locale's region, e.g. en-ZA. Less reliable than the zone —
         plenty of people run a US-English browser outside the US. */
      var region = (navigator.language || "").split("-")[1];
      var BY_REGION = { ZA:"ZAR", GB:"GBP", IE:"EUR", DE:"EUR", FR:"EUR", ES:"EUR", IT:"EUR", NL:"EUR",
                        AU:"AUD", NZ:"NZD", CA:"CAD", CH:"CHF", AE:"AED", SG:"SGD", IN:"INR" };
      return (region && BY_REGION[region]) || "USD";
    }

    /* Converted figures are estimates, so present them as estimates — a price like
       "R8,227" implies a precision the exchange rate does not have. */
    function tidy(v) {
      var step = v < 1000 ? 10 : v < 10000 ? 50 : v < 100000 ? 500 : 1000;
      return Math.ceil(v / step) * step;       // round up: these are "from" prices
    }

    function fmt(v, ccy, display) {
      return new Intl.NumberFormat(navigator.language || "en", {
        style: "currency", currency: ccy, currencyDisplay: display,
        minimumFractionDigits: 0, maximumFractionDigits: 0
      }).format(v);
    }

    function money(v, ccy) {
      try {
        var out = fmt(v, ccy, "narrowSymbol");
        /* AUD, CAD, NZD and SGD all narrow to a bare "$", so an Australian would read
           "$710" as US dollars on a page whose list price genuinely is USD. Fall back
           to the ISO code whenever the symbol is an unqualified dollar sign. */
        if (ccy !== "USD" && out.indexOf("$") > -1) out = fmt(v, ccy, "code");
        return out;
      } catch (e) {
        try { return fmt(v, ccy, "code"); }
        catch (e2) { return ccy + " " + v.toLocaleString("en"); }
      }
    }

    var note = document.getElementById("ccy-note");
    /* persist only on an explicit pick. Storing the auto-detected guess too would
       freeze the first guess forever — a visitor who travels, or whose zone was
       misread once, would keep seeing the wrong currency with no way to re-detect. */
    function render(ccy, persist) {
      var rate = RATES[ccy];
      if (!rate) { ccy = "USD"; rate = 1; }
      Array.prototype.forEach.call(amounts, function (el) {
        var usd = parseFloat(el.getAttribute("data-usd"));
        if (ccy === "USD") {
          el.textContent = "from " + money(usd, "USD");
          el.removeAttribute("title");
        } else {
          el.textContent = "≈ " + money(tidy(usd * rate), ccy);
          el.setAttribute("title", "Indicative. List price is USD " + usd.toLocaleString("en") + ".");
        }
      });
      if (note) {
        note.textContent = ccy === "USD"
          ? "Prices in US dollars. Every engagement is quoted and invoiced in USD."
          : "Indicative conversion at " + (window.CS_RATES.updated || "recent") +
            " rates, rounded up. Quoted and invoiced in USD.";
      }
      if (persist) { try { localStorage.setItem("cs-ccy", ccy); } catch (e) {} }
    }

    var saved = null;
    try { saved = localStorage.getItem("cs-ccy"); } catch (e) {}
    var initial = (saved && RATES[saved]) ? saved : guess();

    var sel = document.getElementById("ccy-select");
    if (sel) {
      sel.replaceChildren();
      Object.keys(RATES).forEach(function (c) {
        var o = document.createElement("option");
        o.value = c; o.textContent = c;
        sel.appendChild(o);
      });
      sel.value = initial;
      sel.disabled = false;
      sel.addEventListener("change", function () { render(sel.value, true); });
    }
    render(initial, false);
  })();

  /* pre-select engagement type from ?offer=... on contact page */
  (function () {
    var select = document.getElementById("f-type");
    var msg = document.getElementById("f-msg");
    if (!select || typeof URLSearchParams === "undefined") return;
    var offer = (new URLSearchParams(window.location.search).get("offer") || "").toLowerCase();
    var map = {
      "code-audit": ["Code Audit — Sprint (from $1,800)", "Interested in a fixed-scope Code Audit Sprint.\nRepository size / stack:\nTimeline:\n"],
      "pentest": ["Web App Pentest — Fixed Scope (from $2,500)", "Interested in a fixed-scope Web App Pentest.\nApp type / roles / endpoints:\nTarget timeline:\n"],
      "vendor": ["Vendor Product Security Testing", "Interested in a Vendor Product Security Review (from $3,500).\nProduct / version:\nDecision deadline:\n"],
      "detection": ["Detection Engineering & SOC Build-out", "Interested in a Wazuh / Elastic SIEM build & handover (from $4,000).\nEndpoints / log sources:\nTarget timeline:\n"],
      "vuln-research": ["Vulnerability Research & Exploit Development", "Interested in vulnerability research / reverse engineering.\nTarget software or protocol:\nTimeline:\n"],
      "oss-audit": ["Open-Source Security Audits", "Interested in an open-source dependency or repository audit.\nRepo URL / stack:\nTimeline:\n"],
      "tooling": ["Custom Pentesting Tools", "Interested in custom tooling / module development.\nWhat it needs to do:\nLanguage / environment:\n"],
      "partner": ["White-Label / MSP / Agency Partnership", "Interested in partnering for client security audits, hardening, or Wazuh monitoring.\nCompany type & typical client stack:\n"],
      "retainer": ["Detection Engineering & SOC Build-out", "Interested in ongoing support, maintenance, or monitoring.\nTools / environment:\n"]
    };
    var entry = map[offer];
    if (!entry) return;
    for (var i = 0; i < select.options.length; i++) {
      if (select.options[i].text === entry[0] || select.options[i].value === entry[0]) {
        select.selectedIndex = i;
        break;
      }
    }
    if (msg && !msg.value.trim()) msg.value = entry[1];
  })();

  /* one-click copy buttons (e.g. copy email address) */
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var val = btn.getAttribute("data-copy") || "";
      var original = btn.textContent;
      var done = function () {
        btn.textContent = af ? "Gekopieer ✓" : "Copied ✓";
        setTimeout(function () { btn.textContent = original; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(done).catch(function () {
          window.prompt(af ? "Kopieer hierdie adres:" : "Copy this address:", val);
        });
      } else {
        window.prompt(af ? "Kopieer hierdie adres:" : "Copy this address:", val);
      }
    });
  });

  /* forms — mailto compose by default; Formspree/Web3Forms if data-endpoint set.
     Works for any <form data-mailto="addr" data-subject="…"> (contact + facts). */

  /* Anything past this and the mailto: URL starts getting truncated by mail clients
     and by Windows' ~2048-character shell limit. */
  var MAILTO_BODY_LIMIT = 1500;

  var forms = document.querySelectorAll("form[data-mailto]");
  Array.prototype.forEach.call(forms, function (form) {
    var status = form.querySelector(".form-status");
    var to = form.getAttribute("data-mailto") || "stephan@cybersec.org.za";
    var subjectBase = form.getAttribute("data-subject") || "Website enquiry";

    /* Honeypot: a real person never fills this in, a scraper bot fills everything.
       Hidden from sight, from screen readers, and from autofill. */
    var pot = document.createElement("div");
    pot.setAttribute("aria-hidden", "true");
    pot.style.cssText = "position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden";
    pot.innerHTML = '<label>Leave this field empty' +
      '<input type="text" name="website" tabindex="-1" autocomplete="off"></label>';
    form.appendChild(pot);

    function collect() {
      var data = {};
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name || el.type === "submit" || el.type === "button") return;
        /* An unchecked box used to be submitted with its value anyway, so a form
           could report consent that was never given. */
        if ((el.type === "checkbox" || el.type === "radio") && !el.checked) return;
        data[el.name] = (el.value || "").trim();
      });
      return data;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      if (!form.reportValidity()) return;

      var data = collect();
      if (data.website) return;          // honeypot tripped — drop it silently
      delete data.website;

      var endpoint = (form.getAttribute("data-endpoint") || "").trim();

      if (endpoint) {
        if (status) status.textContent = af ? "Besig om te stuur…" : "Sending…";
        /* Without a timeout a hung endpoint leaves "Sending…" on screen forever
           with no way for the visitor to know it failed. */
        var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 15000) : null;

        fetch(endpoint, {
          method: "POST",
          headers: { "Accept": "application/json", "Content-Type": "application/json" },
          body: JSON.stringify(data),
          signal: ctrl ? ctrl.signal : undefined
        }).then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          form.reset();
          if (status) status.textContent = af ? "Gestuur. Ons kom binnekort terug na jou toe." : "Sent. We’ll be in touch shortly.";
        }).catch(function () {
          if (status) status.textContent = af ? "Stuur jou boodskap direk aan " + to + "." : "Couldn’t send. Email " + to + " directly.";
        }).then(function () {
          if (timer) clearTimeout(timer);
        });
        return;
      }

      /* default: open the visitor's mail client with a prefilled message */
      var who = data.name ? " (" + data.name + ")" : "";
      var subject = data.engagement ? subjectBase + " — " + data.engagement + who : subjectBase + who;
      var body = "";
      Object.keys(data).forEach(function (k) {
        if (k !== "message") body += k.charAt(0).toUpperCase() + k.slice(1) + ": " + data[k] + "\n";
      });
      body += "\n" + (data.message || "") + "\n";

      var truncated = body.length > MAILTO_BODY_LIMIT;
      if (truncated) body = body.slice(0, MAILTO_BODY_LIMIT) + (af ? "\n\n[Voeg die res van jou boodskap hier by.]" : "\n\n[Paste the rest of your message here.]");

      window.location.href = "mailto:" + to +
        "?subject=" + encodeURIComponent(subject) +
        "&body=" + encodeURIComponent(body);

      if (status) {
        if (af) {
          status.textContent = truncated
            ? "Jou e-posprogram maak oop. Voeg enige afgesnyde teks by voordat jy stuur."
            : "Jou e-posprogram maak oop. Jy kan ook direk aan " + to + " skryf.";
        } else {
          status.textContent = truncated
            ? "Your email app is opening. Check whether any text was cut off before you send it."
            : "Your email app is opening. You can also email " + to + " directly.";
        }
      }
    });
  });
})();
