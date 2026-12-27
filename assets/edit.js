/* Edit Card page – card owner (Card ID + PIN) or master admin */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var adminToken = "", own = null; // own = { slug, token }
  try { adminToken = localStorage.getItem("dc_admin_token") || ""; own = JSON.parse(localStorage.getItem("dc_card") || "null"); } catch (e) {}

  var slug = "", token = "", isAdmin = false;
  if (params.get("c") && adminToken) { slug = params.get("c").toLowerCase(); token = adminToken; isAdmin = true; }
  else if (own && own.token) { slug = own.slug; token = own.token; }

  var card = { data: {} }, data = {};

  function toast(m) { var t = $("toast"); t.textContent = m; t.classList.remove("hidden"); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.add("hidden"); }, 2600); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmtDate(iso) { return iso ? new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : ""; }

  function api(action, extra) {
    return fetch("/api/editor", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(Object.assign({ action: action, slug: slug }, extra || {}))
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401 && action !== "login") { logout(); throw new Error("Please log in again"); }
        if (!r.ok) throw new Error(j.error || "Something went wrong");
        return j;
      });
    });
  }

  /* ---------- Login ---------- */
  function logout() {
    if (isAdmin) { location.href = "/admin"; return; }
    try { localStorage.removeItem("dc_card"); } catch (e) {}
    token = ""; $("mainView").classList.add("hidden"); $("saveBar").classList.add("hidden"); $("loginView").classList.remove("hidden");
  }
  $("logoutBtn").onclick = logout;
  $("lgBtn").onclick = function () {
    $("lgErr").textContent = "";
    slug = $("lgSlug").value.trim().toLowerCase();
    api("login", { id: $("lgSlug").value.trim(), pin: $("lgPin").value.trim() }).then(function (j) {
      token = j.token; slug = j.slug;
      try { localStorage.setItem("dc_card", JSON.stringify({ slug: slug, token: token })); } catch (e) {}
      $("lgPin").value = ""; start();
    }).catch(function (e) { $("lgErr").textContent = e.message; });
  };
  $("lgPin").addEventListener("keydown", function (e) { if (e.key === "Enter") $("lgBtn").click(); });

  function start() {
    $("loginView").classList.add("hidden");
    api("get").then(function (j) {
      card = j; data = JSON.parse(JSON.stringify(j.data || {}));
      fill(); drawPlan(); loadEnquiries();
      $("mainView").classList.remove("hidden"); $("saveBar").classList.remove("hidden");
    }).catch(function (e) {
      if (!isAdmin) { try { localStorage.removeItem("dc_card"); } catch (x) {} token = ""; }
      $("lgErr").textContent = e.message; $("loginView").classList.remove("hidden");
    });
  }

  /* ---------- Plan ---------- */
  function drawPlan() {
    var p = card.plan || {}, b = card.buy || {};
    $("hdTitle").textContent = isAdmin ? "Edit: " + slug : "Edit Card";
    $("viewBtn").href = "/c/" + encodeURIComponent(slug);
    var notice = "", line = "", prem = p.plan === "premium";
    if (prem) {
      line = '<span class="badge life">Premium</span> All features on – never expires.';
      if (p.nfcId) line += "<br>" + (p.nfcActive ? '<span class="badge ok">NFC active</span> till ' + fmtDate(p.nfcUntil)
        : '<span class="badge bad">NFC expired</span> on ' + fmtDate(p.nfcUntil) + " – add an NFC code to renew.");
      else line += '<br><span class="badge">No NFC card yet</span>';
    } else if (p.plan === "free") {
      line = '<span class="badge ok">Free plan</span> ' + p.daysLeft + " days left · till " + fmtDate(p.freeUntil);
      if (p.daysLeft <= 30) notice = '<div class="notice warn">Your free year ends in ' + p.daysLeft + " days. Go Premium to keep your card working.</div>";
    } else {
      line = '<span class="badge bad">Inactive</span>';
      notice = '<div class="notice bad">Your free year has ended and your card is switched off. Go Premium to turn it back on.</div>';
    }
    line += '<br><span class="hint">Your card has been opened ' + (card.views || 0) + " time" + (card.views === 1 ? "" : "s") + ".</span>";
    $("planNotice").innerHTML = notice;
    $("planLine").innerHTML = line;
    var how = [];
    if (b.upi) how.push("UPI <b>" + esc(b.upi) + "</b>");
    if (b.mobile) how.push('call / WhatsApp <a href="https://wa.me/' + esc(String(b.mobile).replace(/\D/g, "")) + '" target="_blank">' + esc(b.mobile) + "</a>");
    $("buyInfo").innerHTML = (prem ? "NFC card ₹" + esc(b.nfc) + " / year" : "Premium ₹" + esc(b.premium) + " one-time (banner, icons, colour themes, background image, gallery, Save Contact)") +
      (how.length ? "<br>To buy a code, pay to " + how.join(" or ") + "." : "");
    $("designBox").classList.toggle("hidden", prem);
    document.querySelectorAll("[data-premium]").forEach(function (el) {
      el.classList.toggle("locked", !prem);
      var tag = el.previousElementSibling && el.previousElementSibling.classList && el.previousElementSibling.classList.contains("prem-tag") ? el.previousElementSibling : null;
      if (!prem && !tag) { tag = document.createElement("div"); tag.className = "prem-tag"; tag.textContent = "PREMIUM"; el.parentNode.insertBefore(tag, el); }
      if (tag) tag.classList.toggle("hidden", prem);
    });
  }
  $("acCode").oninput = function () {
    var v = this.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
    this.value = v.replace(/(.{4})(?=.)/g, "$1-");
  };
  $("acBtn").onclick = function () {
    var btn = this; btn.disabled = true;
    api("activate", { code: $("acCode").value }).then(function (j) {
      card.plan = j.plan; card.lifetime = j.lifetime; $("acCode").value = "";
      drawPlan(); toast(j.activated === "premium" ? "Premium activated ✔" : "NFC: 1 year added ✔");
    }).catch(function (e) { toast(e.message); }).then(function () { btn.disabled = false; });
  };

  /* ---------- Social links (built from assets/social.js) ---------- */
  (function () {
    var S = window.SOCIAL; if (!S) return;
    $("socialList").innerHTML = S.GROUPS.map(function (g, gi) {
      return '<details class="sg" data-g="' + gi + '"><summary>' + esc(g) + "<small></small></summary><div class=\"in\">" +
        S.LIST.filter(function (e) { return e[2] === gi; }).map(function (e) {
          return '<label for="so_' + e[0] + '">' + esc(e[1]) + '</label><input id="so_' + e[0] + '" data-s="' + e[0] + '" autocapitalize="none" placeholder="' +
            (e[3] ? "username or link" : (e[0] === "wechat" || e[0] === "kakaotalk") ? "ID or link" : "paste full link") + '">';
        }).join("") + "</div></details>";
    }).join("");
  })();
  function countSocial() {
    document.querySelectorAll("details.sg").forEach(function (dt) {
      var n = [].filter.call(dt.querySelectorAll("input"), function (i) { return i.value.trim(); }).length;
      dt.querySelector("summary small").textContent = n ? n + " added" : "";
      if (n && !dt.dataset.seen) { dt.open = true; }
      dt.dataset.seen = "1";
    });
  }
  $("socialList").addEventListener("input", countSocial);

  /* ---------- Premium style picker ---------- */
  (function () {
    if (!window.PREMIUM) return;
    $("themeGrid").innerHTML = PREMIUM.LIST.map(function (t, i) {
      return '<label><input type="radio" name="theme" value="' + t[0] + '"><span class="pt hv-' + t[2] + " bv-" + t[3] + '" data-theme="' + t[0] + '">' +
        '<i class="c"></i><i class="a"></i><i class="l1"></i><i class="l2"></i><i class="b"></i><i class="b b2"></i><i class="b b3"></i></span>' + (i + 1) + ". " + esc(t[1]) + "</label>";
    }).join("");
  })();

  /* ---------- Card design picker (Free plan) ---------- */
  function drawDesigns() {
    if (!window.CARD_DESIGNS) return;
    var d = collect(), sel = data.design || "d1";
    $("designGrid").innerHTML = CARD_DESIGNS.DESIGNS.map(function (x, i) {
      return '<button type="button" data-d="' + x[0] + '" class="' + (x[0] === sel ? "on" : "") + '" aria-label="' + esc(x[1]) + '">' +
        CARD_DESIGNS.html(x[0], d, null, true) + "<small>" + (i + 1) + ". " + esc(x[1]) + "</small></button>";
    }).join("");
  }
  $("designGrid").onclick = function (e) {
    var b = e.target.closest("button[data-d]"); if (!b) return;
    data.design = b.dataset.d;
    document.querySelectorAll("#designGrid button").forEach(function (x) { x.classList.toggle("on", x === b); });
    toast("Design selected – tap Save card");
  };
  var dT = null;
  document.addEventListener("input", function (e) { if (e.target.matches("[data-f]")) { clearTimeout(dT); dT = setTimeout(drawDesigns, 500); } });

  /* ---------- Form ---------- */
  function fill() {
    document.querySelectorAll("[data-f]").forEach(function (el) { el.value = data[el.dataset.f] || ""; });
    var L = data.links || {}, S = data.social || {}, U = data.upi || {};
    document.querySelectorAll("[data-l]").forEach(function (el) { el.value = L[el.dataset.l] || ""; });
    if (!Array.isArray(data.catalogues)) data.catalogues = L.catalogue ? [{ name: "", url: L.catalogue }] : [];
    drawCats();
    document.querySelectorAll("[data-s]").forEach(function (el) { el.value = S[el.dataset.s] || ""; });
    countSocial();
    $("upiId").value = U.id || ""; $("upiName").value = U.name || "";
    var th = document.querySelector('input[name="theme"][value="' + ({ retail: "p1", corporate: "p2", creative: "p3" }[data.theme] || data.theme || "p1") + '"]'); if (th) th.checked = true;
    if (window.PREMIUM && PREMIUM.normalize) PREMIUM.normalize(data);
    data.hours = data.hours || [];
    data.showcase = data.showcase || []; data.testimonials = data.testimonials || []; data.certificates = data.certificates || [];
    $("booking").value = data.booking || ""; $("bookingLabel").value = data.bookingLabel || "";
    $("ctaText").value = (data.cta && data.cta.text) || ""; $("ctaUrl").value = (data.cta && data.cta.url) || "";
    $("sms").checked = !!data.sms; $("noBoxes").checked = !!data.noBoxes; $("enquiry").checked = !!data.enquiry;
    $("bgVeil").value = data.bgVeil == null ? 25 : data.bgVeil; $("bgVeilOut").textContent = $("bgVeil").value;
    $("bgVeil").addEventListener("input", function () { $("bgVeilOut").textContent = this.value; updateBgPrev(); });
    $("services").value = (data.services || []).join("\n"); $("video").value = data.video || "";
    $("pdfName").value = (data.brochure && data.brochure.name) || "";
    drawExtras(); drawColors();
    drawShow(); drawTesti(); drawCerts(); drawPdf();
    drawPhotos(); drawHours(); drawDesigns();
  }
  function collect() {
    var d = Object.assign({}, data);
    document.querySelectorAll("[data-f]").forEach(function (el) { d[el.dataset.f] = el.value.trim(); });
    d.links = {}; d.social = {};
    document.querySelectorAll("[data-l]").forEach(function (el) { d.links[el.dataset.l] = el.value.trim(); });
    keepCats();
    d.catalogues = data.catalogues.map(function (c) { return { name: c.name.trim(), url: c.url.trim() }; }).filter(function (c) { return c.url; });
    document.querySelectorAll("[data-s]").forEach(function (el) { if (el.value.trim()) d.social[el.dataset.s] = el.value.trim(); });
    d.upi = { id: $("upiId").value.trim(), name: $("upiName").value.trim() };
    var th = document.querySelector('input[name="theme"]:checked'); d.theme = th ? th.value : (data.theme || "p1");
    d.hours = [].map.call(document.querySelectorAll("#hoursList .row"), function (r) {
      return { day: r.querySelector(".hd").value.trim(), time: r.querySelector(".ht").value.trim() };
    }).filter(function (h) { return h.day || h.time; });
    d.booking = $("booking").value.trim(); d.bookingLabel = $("bookingLabel").value.trim();
    d.cta = { text: $("ctaText").value.trim(), url: $("ctaUrl").value.trim() };
    d.sms = $("sms").checked; d.noBoxes = $("noBoxes").checked; d.enquiry = $("enquiry").checked; d.bgVeil = +$("bgVeil").value;
    d.services = $("services").value.split(/\n|,/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 20);
    d.video = $("video").value.trim();
    d.brochure = { url: (data.brochure && data.brochure.url) || "", name: $("pdfName").value.trim() };
    d.showcase = [].map.call(document.querySelectorAll("#showList .xrow"), function (r) {
      return { photo: r.dataset.photo || "", title: r.querySelector(".st").value.trim(), price: r.querySelector(".sp").value.trim() };
    }).filter(function (x) { return x.photo || x.title; });
    d.testimonials = [].map.call(document.querySelectorAll("#testiList .xrow"), function (r) {
      return { name: r.querySelector(".tn").value.trim(), text: r.querySelector(".tt").value.trim() };
    }).filter(function (t) { return t.text; });
    d.certificates = [].map.call(document.querySelectorAll("#certList .xrow"), function (r) {
      return { title: r.querySelector(".ct").value.trim(), by: r.querySelector(".cb").value.trim() };
    }).filter(function (c) { return c.title; });
    if ($("secList").children.length) keepSecs();
    keepExtras();
    d.galleries = data.galleries; d.sepGaps = Object.assign({}, data.sepGaps || {}); delete d.sepDesign; delete d.sepOff; delete d.sepMode; delete d.dividers; d.notesList = data.notesList.map(function (n) { return { id: n.id, text: n.text.trim() }; });
    delete d.gallery; delete d.notes;
    d.order = (data.order || []).slice(); d.titles = Object.assign({}, data.titles || {}); d.colors = Object.assign({}, data.colors || {});
    return d;
  }
  $("saveBtn").onclick = function () {
    var btn = this, d = collect();
    if (!d.name) { toast("Please enter a name"); $("name").focus(); return; }
    btn.disabled = true; btn.textContent = "Saving…";
    api("save", { data: d }).then(function (j) { card = j; data = JSON.parse(JSON.stringify(j.data)); fill(); drawPlan(); toast("Card saved ✔"); })
      .catch(function (e) { toast(e.message); }).then(function () { btn.disabled = false; btn.textContent = "Save card"; });
  };

  /* ---------- Catalogue links (as many as wanted) ---------- */
  function drawCats() {
    $("catList").innerHTML = data.catalogues.map(function (c, i) {
      return '<div class="catrow">' + '<button class="btn small danger rm" type="button" data-rmcat="' + i + '" aria-label="Remove">×</button>' +
        '<label>Button name</label><input class="cn" maxlength="40" placeholder="Catalogue ' + (i + 1) + '" value="' + esc(c.name || "") + '">' +
        '<label>Catalogue link</label><input class="cu" autocapitalize="none" placeholder="https://…" value="' + esc(c.url || "") + '"></div>';
    }).join("");
    $("addCat").classList.toggle("hidden", data.catalogues.length >= 20);
  }
  function keepCats() {
    if (!data.catalogues) return;
    data.catalogues = [].map.call(document.querySelectorAll("#catList .catrow"), function (r) { return { name: r.querySelector(".cn").value, url: r.querySelector(".cu").value }; });
  }
  $("addCat").onclick = function () { keepCats(); data.catalogues.push({ name: "", url: "" }); drawCats(); };
  $("catList").addEventListener("click", function (e) {
    var b = e.target.closest("[data-rmcat]"); if (!b) return;
    keepCats(); data.catalogues.splice(+b.dataset.rmcat, 1); drawCats();
  });

  /* ---------- Section order & headings ---------- */
  function drawSecs() {
    if (!window.PREMIUM || !PREMIUM.ordered) return;
    var T = data.titles || {}, list = PREMIUM.ordered(data);
    $("secList").innerHTML = list.map(function (sx) {
      var row = '<div class="sec" data-k="' + sx[0] + '">' +
        (sx[3] === "divider" ? '<span class="lbl">— Separator —</span>' :
        '<input maxlength="80" data-fmt data-title="' + sx[0] + '" placeholder="' + esc(sx[2]) + '" value="' + esc(T[sx[0]] || "") + '" aria-label="Heading for ' + esc(sx[2]) + '">') +
        '<span class="dragh" role="button" tabindex="0" aria-label="Press and hold, then drag to move this section" title="Press and hold, then drag">≡</span></div>';
      return row + (sx[3] === "divider" ? "" : sepRow(sx[0]));
    }).join("");
  }
  // Press and hold the ≡ handle, then drag a section (with its separator row) up or down
  (function () {
    var drag = null, timer = null;
    function clearTimer() { if (timer) { clearTimeout(timer); timer = null; } }
    $("secList").addEventListener("pointerdown", function (e) {
      var h = e.target.closest(".dragh"); if (!h) return;
      var row = h.closest(".sec"), next = row.nextElementSibling;
      drag = { h: h, row: row, pair: [row].concat(next && next.classList.contains("secsep") ? [next] : []), y: e.clientY, armed: false };
      try { h.setPointerCapture(e.pointerId); } catch (x) {}
      timer = setTimeout(function () {                      // held for a moment: drag starts
        if (!drag) return; drag.armed = true; drag.pair.forEach(function (x) { x.classList.add("dragging"); });
        if (navigator.vibrate) navigator.vibrate(15);
      }, 350);
    });
    $("secList").addEventListener("pointermove", function (e) {
      if (!drag) return;
      if (!drag.armed) { if (Math.abs(e.clientY - drag.y) > 10) { clearTimer(); drag = null; } return; }
      e.preventDefault();
      var before = null, rows = [].slice.call($("secList").querySelectorAll(".sec")).filter(function (r) { return drag.pair.indexOf(r) < 0; });
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i].getBoundingClientRect();
        if (e.clientY < r.top + r.height / 2) { before = rows[i]; break; }
      }
      if (before === drag.row) return;
      drag.pair.forEach(function (x) { $("secList").insertBefore(x, before); });   // before = null moves to the end
    });
    function finish() {
      clearTimer();
      if (!drag) return;
      var was = drag.armed; drag.pair.forEach(function (x) { x.classList.remove("dragging"); }); drag = null;
      if (was) { keepSecs(); drawSecs(); toast("Moved – tap Save card"); }
    }
    $("secList").addEventListener("pointerup", finish);
    $("secList").addEventListener("pointercancel", finish);
  })();
  function keepSecs() {
    var rows = [].slice.call(document.querySelectorAll("#secList .sec"));
    data.order = rows.map(function (r) { return r.dataset.k; });
  }
  // Heading boxes (in the section list and on each gallery / notes box) stay in step
  document.addEventListener("input", function (e) {
    var k = e.target.getAttribute && e.target.getAttribute("data-title"); if (!k) return;
    data.titles = data.titles || {};
    var v = e.target.value.trim(); if (v) data.titles[k] = v; else delete data.titles[k];
    document.querySelectorAll('[data-title="' + k + '"]').forEach(function (x) { if (x !== e.target) x.value = e.target.value; });
  });

  /* ---------- Galleries and Notes (as many as wanted) ---------- */
  function newKey(list) { var id; do id = (Math.random().toString(36) + "000000").slice(2, 8); while (list.some(function (x) { return x.id === id; })); return id; }
  function keepExtras() {
    document.querySelectorAll("#noteBoxes .xsec").forEach(function (b) {
      var n = data.notesList.filter(function (x) { return x.id === b.dataset.id; })[0]; if (n) n.text = b.querySelector("textarea").value;
    });
    document.querySelectorAll("#galBoxes .xsec").forEach(function (b) {
      var g = data.galleries.filter(function (x) { return x.id === b.dataset.id; })[0];
      var t = b.querySelector(".gdesc"); if (g && t) g.desc = t.value;
    });
  }
  function defName(sx, key) { var x = PREMIUM.ordered(data).filter(function (s) { return s[0] === key; })[0]; return x ? x[2] : ""; }
  function moveBtns(key) {
    var keys = PREMIUM.ordered(data).map(function (s) { return s[0]; }), pos = keys.indexOf(key);
    return '<button class="btn small mv" type="button" data-bmv="-1" data-k="' + key + '" aria-label="Move up"' + (pos > 0 ? "" : " disabled") + '>▲</button>' +
      '<button class="btn small mv" type="button" data-bmv="1" data-k="' + key + '" aria-label="Move down"' + (pos < keys.length - 1 ? "" : " disabled") + '>▼</button>';
  }
  function headHtml(key) {
    var T = data.titles || {}, keys = PREMIUM.ordered(data).map(function (s) { return s[0]; }), pos = keys.indexOf(key);
    return '<div class="xhead"><button class="btn small mv" type="button" data-bmv="-1" data-k="' + key + '" aria-label="Move up"' + (pos > 0 ? "" : " disabled") + '>▲</button>' +
      '<button class="btn small mv" type="button" data-bmv="1" data-k="' + key + '" aria-label="Move down"' + (pos < keys.length - 1 ? "" : " disabled") + '>▼</button><input maxlength="80" data-fmt data-title="' + key + '" placeholder="' + esc(defName(null, key)) + '" value="' + esc(T[key] || "") + '" aria-label="Heading">' +
      '<button class="btn small danger" type="button" data-delx="' + key + '">Delete</button></div>';
  }
  /* ---------- Separators: one design, placed between every section ---------- */
  // Only sections that have content are shown on the card, so only those get a gap here
  function shows(k) {
    var d = data, g = k.charAt(0) === "g" ? (d.galleries || []).filter(function (x) { return "g_" + x.id === k; })[0] : null;
    if (k === "galleries") return !!(d.galleries && d.galleries.some(function (x) { return x.photos && x.photos.length; }));
    var n = k.charAt(0) === "n" ? (d.notesList || []).filter(function (x) { return "n_" + x.id === k; })[0] : null;
    switch (k) {
      case "about": return !!d.about;
      case "services": return !!(d.services && d.services.length);
      case "address": return !!d.address;
      case "hours": return !!(d.hours && d.hours.length);
      case "links": return !!((d.links && d.links.googleReview) || (d.catalogues && d.catalogues.length));
      case "video": return !!d.video;
      case "showcase": return !!(d.showcase && d.showcase.length);
      case "testi": return !!(d.testimonials && d.testimonials.length);
      case "cert": return !!(d.certificates && d.certificates.length);
      case "brochure": return !!(d.brochure && d.brochure.url);
      case "enquiry": return !!d.enquiry;
      case "social": return !!(d.social && Object.keys(d.social).length);
    }
    if (g) return !!(g.photos && g.photos.length);
    if (n) return !!n.text;
    return false;
  }
  var SEP_ORDER = [10, 1, 2, 3, 4, 5, 6, 7, 8, 9];   // straight line is option 1
  function sepLabel(id, pos) { return pos + " · " + (id === 10 ? "Straight line" : "Design " + id); }
  // One separator choice under every section heading: add one from the drop-down, or remove it with ×
  function sepRow(key) {
    if (!window.PREMIUM || !PREMIUM.divider) return "";
    var cur = (data.sepGaps || {})[key] || 0;
    return '<div class="secsep">' + (cur
      ? '<div class="gv"><img alt="" src="' + PREMIUM.divider(cur) + '"><button type="button" class="btn small danger" data-gapoff="' + key + '" aria-label="Remove separator">×</button></div>'
      : '<select class="gsel" data-gapsel="' + key + '" aria-label="Add separator after this section"><option value="">+ Add separator…</option>' +
        SEP_ORDER.map(function (id, i) { return '<option value="' + id + '">' + esc(sepLabel(id, i + 1)) + "</option>"; }).join("") + "</select>") + "</div>";
  }
  $("secList").addEventListener("change", function (e) {
    var sel = e.target.closest("[data-gapsel]"); if (!sel || !sel.value) return;
    keepSecs(); data.sepGaps = data.sepGaps || {}; data.sepGaps[sel.dataset.gapsel] = +sel.value; drawSecs();
  });
  $("secList").addEventListener("click", function (e) {
    var b = e.target.closest("[data-gapoff]"); if (!b) return;
    keepSecs(); delete (data.sepGaps || {})[b.dataset.gapoff]; drawSecs();
  });


  /* ---------- Text formatting (B, U, I) and spelling check ----------
     Selected text in a box marked data-fmt shows B / U / I. The formatting is stored as [b] [u] [i] tags. */
  function fixSpell() {
    document.querySelectorAll("textarea, input[type=text], input:not([type])").forEach(function (el) { el.spellcheck = true; });
  }
  (function () {
    var pop = document.createElement("div");
    pop.id = "fmtPop"; pop.className = "fmtPop hidden";
    pop.innerHTML = '<button type="button" data-tag="b" aria-label="Bold"><b>B</b></button>' +
      '<button type="button" data-tag="u" aria-label="Underline"><u>U</u></button>' +
      '<button type="button" data-tag="i" aria-label="Italic"><i>I</i></button>';
    document.body.appendChild(pop);
    var cur = null;
    function show(el) {
      // A fixed bar just above the keyboard: the phone's own Cut / Copy menu appears near the selection and hid the old position.
      var vv = window.visualViewport, h = vv ? vv.height : innerHeight, off = vv ? vv.offsetTop : 0;
      pop.style.top = Math.max(8, off + h - 62) + "px";
      pop.style.left = "50%"; pop.style.transform = "translateX(-50%)";
      pop.classList.remove("hidden"); cur = el;
    }
    function hide() { pop.classList.add("hidden"); cur = null; }
    pop.addEventListener("mousedown", function (e) { e.preventDefault(); });   // keeps the selection
    pop.addEventListener("touchstart", function (e) { e.preventDefault(); }, { passive: false });
    // The phone clears the selection when the button is touched, so the last real selection is remembered and used.
    var saved = null, appliedAt = 0;
    function apply(t) {
      var cur0 = document.activeElement, g = saved;
      if (cur0 && cur0.matches && cur0.matches("textarea[data-fmt], input[data-fmt]") && cur0.selectionStart !== cur0.selectionEnd) g = { el: cur0, s: cur0.selectionStart, e: cur0.selectionEnd };
      saved = null; appliedAt = Date.now(); if (!g || !document.body.contains(g.el)) return hide();
      var el = g.el, s = g.s, en = g.e, v = el.value, open = "[" + t + "]", close = "[/" + t + "]";
      el.value = v.slice(0, s) + open + v.slice(s, en) + close + v.slice(en);
      el.setSelectionRange(en + open.length + close.length, en + open.length + close.length);   // cursor after the marks, so a second tap cannot wrap it again
      el.dispatchEvent(new Event("input", { bubbles: true })); el.focus(); hide();
    }
    pop.addEventListener("pointerdown", function (e) {
      var b = e.target.closest("[data-tag]"); if (!b) return;
      e.preventDefault(); apply(b.dataset.tag);
    });
    document.addEventListener("selectionchange", function () {
      var el = document.activeElement;
      if (!el || !el.matches || !el.matches("textarea[data-fmt], input[data-fmt]")) return;
      if (Date.now() - appliedAt < 600) return;             // ignore the events caused by the button itself
      if (el.selectionStart !== el.selectionEnd) saved = { el: el, s: el.selectionStart, e: el.selectionEnd };   // remembered while the handles are dragged
      show(el);   // the bar stays while this box has the cursor, so a moving selection never hides it
    });
    document.addEventListener("focusout", function (e) { if (!pop.contains(e.relatedTarget)) setTimeout(function () { if (document.activeElement !== cur) hide(); }, 200); });
    addEventListener("scroll", function () { if (cur) show(cur); }, { passive: true });
  })();
  fixSpell();
  function drawExtras() {
    if (!window.PREMIUM || !PREMIUM.normalize) return;
    var pos = PREMIUM.ordered(data).map(function (s) { return s[0]; });
    var byPos = function (p) { return function (a, b) { return pos.indexOf(p + a.id) - pos.indexOf(p + b.id); }; };
    $("noteBoxes").innerHTML = data.notesList.slice().sort(byPos("n_")).map(function (n) {
      return '<div class="xsec" data-id="' + n.id + '">' + headHtml("n_" + n.id) +
        '<textarea maxlength="2000" data-fmt spellcheck="true" placeholder="Write anything you want to show on your card">' + esc(n.text || "") + "</textarea></div>";
    }).join("");
    var T0 = data.titles || {};
    var gl = data.galleries.map(function (g, gi) {
      return '<div class="xsec" data-id="' + g.id + '"><div class="xhead">' +
        '<button class="btn small mv" type="button" data-gmv="-1" aria-label="Move up"' + (gi ? "" : " disabled") + '>▲</button>' +
        '<button class="btn small mv" type="button" data-gmv="1" aria-label="Move down"' + (gi < data.galleries.length - 1 ? "" : " disabled") + '>▼</button>' +
        '<input maxlength="80" data-fmt data-title="g_' + g.id + '" placeholder="Title, e.g. Kids wear" value="' + esc(T0["g_" + g.id] || "") + '" aria-label="Gallery title">' +
        '<button class="btn small danger" type="button" data-delx="g_' + g.id + '">Delete</button></div>' +
        '<div class="gphotos">' + g.photos.map(function (p, i) {
          return '<div class="gp" data-i="' + i + '"><div class="th" style="background-image:url(\'' + esc(p.url) + '\')"><button type="button" data-rmph aria-label="Remove photo">×</button></div></div>';
        }).join("") + '</div><button class="btn small" type="button" data-addph' + (g.photos.length >= 30 ? ' disabled' : "") + '>+ Add photos</button>' +
        '<label>Description for this title and its pictures (optional)</label><textarea class="gdesc" data-fmt spellcheck="true" maxlength="300" placeholder="One description for the title and all its pictures">' + esc(g.desc || "") + '</textarea></div>';
    }).join("");
    $("galBoxes").innerHTML = '<div class="ggroup"><div class="xhead">' +
      '<button class="btn small mv" type="button" data-bmv="-1" data-k="galleries" aria-label="Move up">▲</button>' +
      '<button class="btn small mv" type="button" data-bmv="1" data-k="galleries" aria-label="Move down">▼</button>' +
      '<input maxlength="80" data-fmt data-title="galleries" placeholder="Gallery" value="' + esc(T0.galleries || "") + '" aria-label="Gallery heading"></div>' + gl + '</div>';
    $("addNote").classList.toggle("hidden", data.notesList.length >= 20); fixSpell();
    $("addGal").classList.toggle("hidden", data.galleries.length >= 20);
    drawSecs();
  }
  $("addNote").onclick = function () { keepSecs(); keepExtras(); data.notesList.push({ id: newKey(data.notesList), text: "" }); drawExtras(); };
  $("addGal").onclick = function () { keepSecs(); keepExtras(); data.galleries.push({ id: newKey(data.galleries), photos: [] }); drawExtras(); };
  var galTarget = null;
  function onExtrasClick(e) {
    var mvb = e.target.closest("[data-bmv]");
    if (mvb) {
      keepExtras();
      if (moveSec(mvb.dataset.k, +mvb.dataset.bmv)) {
        drawExtras();
        var box = document.querySelector('[data-bmv][data-k="' + mvb.dataset.k + '"]'); if (box) box.closest(".xsec, .ggroup").scrollIntoView({ block: "nearest" });
        toast("Moved – tap Save card");
      }
      return;
    }
    var del = e.target.closest("[data-delx]"), rmp = e.target.closest("[data-rmph]"), add = e.target.closest("[data-addph]");
    if (!del && !rmp && !add) return;
    keepSecs(); keepExtras();
    var id = e.target.closest(".xsec").dataset.id;
    if (del) {
      if (!confirm("Delete this section?")) return;
      var key = del.dataset.delx, list = { g: data.galleries, n: data.notesList, d: data.dividers }[key.charAt(0)];
      list.splice(list.findIndex(function (x) { return x.id === id; }), 1);
      if (data.titles) delete data.titles[key];
      data.order = (data.order || []).filter(function (k) { return k !== key; });
      drawExtras(); toast("Deleted – tap Save card");
    } else if (rmp) {
      var g = data.galleries.filter(function (x) { return x.id === id; })[0];
      g.photos.splice(+rmp.closest(".gp").dataset.i, 1); drawExtras();
    } else { galTarget = id; $("fGallery").click(); }
  }
  $("noteBoxes").addEventListener("click", onExtrasClick);
  $("galBoxes").addEventListener("click", onExtrasClick);
  $("galBoxes").addEventListener("click", function (e) {   // move a gallery up or down inside the Gallery section
    var b = e.target.closest("[data-gmv]"); if (!b) return;
    keepExtras();
    var i = data.galleries.map(function (x) { return x.id; }).indexOf(b.closest(".xsec").dataset.id), j = i + (+b.dataset.gmv);
    if (i < 0 || j < 0 || j >= data.galleries.length) return;
    data.galleries.splice(j, 0, data.galleries.splice(i, 1)[0]); drawExtras(); toast("Moved – tap Save card");
  });
  $("fGallery").onchange = function () {
    var g = data.galleries.filter(function (x) { return x.id === galTarget; })[0];
    var files = [].slice.call(this.files, 0, g ? 30 - g.photos.length : 0); this.value = ""; if (!files.length) return;
    toast("Uploading " + files.length + "…");
    files.reduce(function (p, f) {
      return p.then(function () { return upload(f, "gallery").then(function (u) { keepExtras(); g.photos.push({ url: u, text: "" }); drawExtras(); }); });
    }, Promise.resolve()).then(function () { toast("Photos added – tap Save card"); }).catch(function (er) { toast(er.message); });
  };
  function moveSec(k, step) {
    keepSecs();
    var i = data.order.indexOf(k), j = i + step;
    if (i < 0 || j < 0 || j >= data.order.length) return false;
    data.order.splice(i, 1); data.order.splice(j, 0, k);
    return true;
  }
  $("secList").addEventListener("click", function (e) {
    var b = e.target.closest("[data-mv]"); if (!b) return;
    var k = b.closest(".sec").dataset.k;
    if (!moveSec(k, +b.dataset.mv)) return;
    keepExtras(); drawExtras();
    var row = document.querySelector('#secList .sec[data-k="' + k + '"]'); if (row) row.scrollIntoView({ block: "nearest" });
  });

  /* ---------- Text colours (sliders) ---------- */
  var COLORS = [["name", "Name"], ["heading", "Headings"], ["text", "Normal text"]];
  function hsl2hex(h, s, l) {
    s /= 100; l /= 100;
    var f = function (n) { var k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); var c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return ("0" + Math.round(c * 255).toString(16)).slice(-2); };
    return "#" + f(0) + f(8) + f(4);
  }
  function hex2hsl(hex) {
    var r = parseInt(hex.substr(1, 2), 16) / 255, g = parseInt(hex.substr(3, 2), 16) / 255, b = parseInt(hex.substr(5, 2), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, dd = mx - mn;
    if (dd) {
      s = dd / (1 - Math.abs(2 * l - 1));
      h = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
      h = (h * 60 + 360) % 360;
    }
    return [h, s * 100, l * 100];
  }
  // Slider 1: 0–100 = black → white, 100–1000 = rainbow. Slider 2: dark → light for the chosen colour.
  function pick(hueVal, shade) {
    hueVal = +hueVal;
    if (hueVal <= 100) { var g = Math.round(hueVal * 2.55); var x = ("0" + g.toString(16)).slice(-2); return "#" + x + x + x; }
    return hsl2hex((hueVal - 100) / 900 * 360, 90, +shade);
  }
  // Colour sliders are locked by default, so a touch on the screen cannot change them by mistake
  $("colLock").addEventListener("change", function () { $("colorList").classList.toggle("locked", this.checked); });
  $("colorList").classList.add("locked");
  function drawColors() {
    var C = data.colors || {};
    $("colorList").innerHTML = COLORS.map(function (c) {
      return '<div class="clr" data-k="' + c[0] + '"><div class="top"><span class="sw"></span><b>' + c[1] + '</b><button class="btn small" type="button" data-def>Default</button></div>' +
        '<input type="range" class="hue" min="0" max="1000" aria-label="' + c[1] + ' colour"><input type="range" class="shade" min="8" max="92" aria-label="' + c[1] + ' light or dark"></div>';
    }).join("");
    document.querySelectorAll("#colorList .clr").forEach(function (box) {
      var hex = C[box.dataset.k], hue = box.querySelector(".hue"), sh = box.querySelector(".shade");
      if (hex) {
        var hsl = hex2hsl(hex);
        if (hsl[1] < 12) { hue.value = Math.round(hsl[2]); sh.value = 50; } else { hue.value = Math.round(100 + hsl[0] / 360 * 900); sh.value = Math.round(Math.min(92, Math.max(8, hsl[2]))); }
      } else { hue.value = 400; sh.value = 45; }
      showColor(box, hex);
    });
  }
  function showColor(box, hex) {
    var hue = box.querySelector(".hue"), sh = box.querySelector(".shade");
    box.querySelector(".sw").style.background = hex || "";
    hue.classList.toggle("dim", !hex); sh.classList.toggle("dim", !hex);
    sh.classList.toggle("hidden", +hue.value <= 100);
    sh.style.setProperty("--hue", hsl2hex((Math.max(100, +hue.value) - 100) / 900 * 360, 90, 50));
  }
  $("colorList").addEventListener("input", function (e) {
    var box = e.target.closest(".clr"); if (!box) return;
    var hex = pick(box.querySelector(".hue").value, box.querySelector(".shade").value);
    data.colors = data.colors || {}; data.colors[box.dataset.k] = hex; showColor(box, hex);
  });
  $("colorList").addEventListener("click", function (e) {
    var b = e.target.closest("[data-def]"); if (!b) return;
    var box = b.closest(".clr"); if (data.colors) delete data.colors[box.dataset.k]; showColor(box, "");
    toast("Default colour – tap Save card");
  });

  /* ---------- Premium lists ---------- */
  var rm = '<button class="btn small danger rm" type="button" data-rmrow aria-label="Remove">×</button>';
  function drawShow() {
    $("showList").innerHTML = data.showcase.map(function (x) {
      return '<div class="xrow" data-photo="' + esc(x.photo || "") + '">' + rm + '<div class="shrow"><div class="pv" data-pickshow style="' +
        (x.photo ? "background-image:url('" + esc(x.photo) + "')" : "") + '">' + (x.photo ? "" : "Tap to add photo") + '</div><div>' +
        '<label>Title</label><input class="st" value="' + esc(x.title || "") + '" placeholder="e.g. Party wear gown">' +
        '<label>Price (optional)</label><input class="sp" value="' + esc(x.price || "") + '" placeholder="e.g. ₹2,499"></div></div></div>';
    }).join("");
    $("addShow").classList.toggle("hidden", data.showcase.length >= 9);
  }
  function drawTesti() {
    $("testiList").innerHTML = data.testimonials.map(function (t) {
      return '<div class="xrow">' + rm + '<label>Customer name</label><input class="tn" value="' + esc(t.name || "") + '">' +
        '<label>What they said</label><textarea class="tt" style="min-height:70px">' + esc(t.text || "") + "</textarea></div>";
    }).join("");
    $("addTesti").classList.toggle("hidden", data.testimonials.length >= 5);
  }
  function drawCerts() {
    $("certList").innerHTML = data.certificates.map(function (c) {
      return '<div class="xrow">' + rm + '<label>Certificate / award</label><input class="ct" value="' + esc(c.title || "") + '">' +
        '<label>Given by / year (optional)</label><input class="cb" value="' + esc(c.by || "") + '"></div>';
    }).join("");
    $("addCert").classList.toggle("hidden", data.certificates.length >= 10);
  }
  function drawPdf() { $("pdfState").textContent = data.brochure && data.brochure.url ? "PDF added ✔" : "No PDF yet."; }
  function keep() {   // keep typed rows when adding/removing (empty new rows stay too)
    var grab = function (sel, f) { return [].map.call(document.querySelectorAll(sel), f); };
    data.showcase = grab("#showList .xrow", function (r) { return { photo: r.dataset.photo || "", title: r.querySelector(".st").value, price: r.querySelector(".sp").value }; });
    data.testimonials = grab("#testiList .xrow", function (r) { return { name: r.querySelector(".tn").value, text: r.querySelector(".tt").value }; });
    data.certificates = grab("#certList .xrow", function (r) { return { title: r.querySelector(".ct").value, by: r.querySelector(".cb").value }; });
  }
  $("addShow").onclick = function () { keep(); data.showcase.push({ photo: "", title: "", price: "" }); drawShow(); };
  $("addTesti").onclick = function () { keep(); data.testimonials.push({ name: "", text: "" }); drawTesti(); };
  $("addCert").onclick = function () { keep(); data.certificates.push({ title: "", by: "" }); drawCerts(); };
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-rmrow]");
    if (b) { b.closest(".xrow").remove(); keep(); drawShow(); drawTesti(); drawCerts(); }
  });
  var showTarget = null;
  $("showList").addEventListener("click", function (e) { var pv = e.target.closest("[data-pickshow]"); if (pv) { showTarget = pv.closest(".xrow"); $("fShow").click(); } });
  $("fShow").onchange = function () {
    var f = this.files[0], row = showTarget; this.value = ""; if (!f || !row) return; toast("Uploading…");
    upload(f, "showcase").then(function (u) {
      row.dataset.photo = u; var pv = row.querySelector(".pv"); pv.style.backgroundImage = "url('" + u + "')"; pv.textContent = "";
      toast("Photo added – tap Save card");
    }).catch(function (er) { toast(er.message); });
  };
  $("fPdf").onchange = function () {
    var f = this.files[0]; this.value = ""; if (!f) return;
    if (f.size > 1500000) return toast("PDF is too large (max 1.5 MB)");
    toast("Uploading PDF…");
    var rd = new FileReader();
    rd.onload = function () {
      api("upload", { kind: "brochure", dataUrl: rd.result }).then(function (j) {
        data.brochure = { url: j.url, name: $("pdfName").value.trim() }; drawPdf(); toast("PDF added – tap Save card");
      }).catch(function (er) { toast(er.message); });
    };
    rd.readAsDataURL(f);
  };
  $("pdfRemove").onclick = function () { data.brochure = { url: "", name: "" }; drawPdf(); };

  /* ---------- Enquiries inbox ---------- */
  function loadEnquiries() {
    if (!(card.plan && card.plan.plan === "premium")) { $("enqList").innerHTML = ""; return; }
    api("enquiries").then(function (j) {
      $("enqList").innerHTML = j.enquiries.length ? j.enquiries.map(function (q) {
        return '<div class="enq"><b>' + esc(q.name) + " · " + esc(q.mobile) + '</b><span class="hint">' + fmtDate(q.created_at) + "</span><p>" + esc(q.message) + "</p>" +
          '<div class="acts"><a class="btn small" href="https://wa.me/91' + esc(q.mobile) + '" target="_blank">WhatsApp</a><a class="btn small" href="tel:+91' + esc(q.mobile) + '">Call</a>' +
          '<button class="btn small danger" data-delenq="' + esc(q.id) + '">Delete</button></div></div>';
      }).join("") : '<p class="hint">No messages yet.</p>';
    }).catch(function () {});
  }
  $("enqList").addEventListener("click", function (e) {
    var b = e.target.closest("[data-delenq]"); if (!b || !confirm("Delete this message?")) return;
    api("deleteEnquiry", { id: b.dataset.delenq }).then(loadEnquiries).catch(function (er) { toast(er.message); });
  });

  /* Store hours */
  function drawHours() {
    $("hoursList").innerHTML = data.hours.map(function (h) {
      return '<div class="row" style="margin-bottom:8px"><input class="hd" placeholder="Mon – Sat" value="' + esc(h.day) + '">' +
        '<input class="ht" placeholder="10 AM – 9 PM" value="' + esc(h.time) + '"><button class="btn small danger" style="flex:0 0 auto" data-rm>×</button></div>';
    }).join("");
  }
  $("addHour").onclick = function () { data.hours = collect().hours; if (data.hours.length >= 10) return; data.hours.push({ day: "", time: "" }); drawHours(); };
  $("hoursList").onclick = function (e) { if (e.target.matches("[data-rm]")) e.target.closest(".row").remove(); };

  /* ---------- Photos ---------- */
  // Live preview: the chosen background with the veil at the slider's strength, updating as you move it
  function updateBgPrev() {
    var p = $("bgPrev"); if (!p) return;
    p.style.backgroundImage = data.background ? "url('" + data.background + "')" : "";
    p.style.setProperty("--va", ($("bgVeil").value / 100).toFixed(2));
    p.classList.toggle("nophoto", !data.background);
  }
  function drawPhotos() {
    updateBgPrev();
    $("pvPhoto").style.backgroundImage = data.photo ? "url('" + data.photo + "')" : "";
    $("pvCover").style.backgroundImage = data.cover ? "url('" + data.cover + "')" : "";
    $("pvBg").style.backgroundImage = data.background ? "url('" + data.background + "')" : "";
    if (typeof drawDesigns === "function" && $("designGrid").children.length) drawDesigns();
  }
  document.querySelectorAll("[data-pick]").forEach(function (b) { b.onclick = function () { $(b.dataset.pick).click(); }; });
  document.querySelectorAll("[data-clear]").forEach(function (b) { b.onclick = function () { data[b.dataset.clear] = ""; drawPhotos(); }; });

  // Shrink photos on the phone before upload (fast + small)
  function shrink(file, maxW, square) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var sw = img.width, sh = img.height, sx = 0, sy = 0;
        if (square) { var m = Math.min(sw, sh); sx = (sw - m) / 2; sy = (sh - m) / 2; sw = sh = m; }
        var w = Math.min(maxW, sw), h = Math.round(sh * w / sw);
        var c = document.createElement("canvas"); c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = function () { reject(new Error("Could not read this photo")); };
      img.src = url;
    });
  }
  function upload(file, kind) {
    var opts = { photo: [800, true], cover: [1200, false], background: [1400, false], gallery: [1000, false], showcase: [900, false] }[kind];
    return shrink(file, opts[0], opts[1]).then(function (dataUrl) { return api("upload", { kind: kind, dataUrl: dataUrl }); }).then(function (j) { return j.url; });
  }
  $("fPhoto").onchange = function () {
    var f = this.files[0]; this.value = ""; if (!f) return; toast("Uploading…");
    upload(f, "photo").then(function (u) { data.photo = u; drawPhotos(); toast("Photo added – tap Save card"); }).catch(function (e) { toast(e.message); });
  };
  $("fCover").onchange = function () {
    var f = this.files[0]; this.value = ""; if (!f) return; toast("Uploading…");
    upload(f, "cover").then(function (u) { data.cover = u; drawPhotos(); toast("Cover added – tap Save card"); }).catch(function (e) { toast(e.message); });
  };
  $("fBg").onchange = function () {
    var f = this.files[0]; this.value = ""; if (!f) return; toast("Uploading…");
    upload(f, "background").then(function (u) { data.background = u; drawPhotos(); toast("Background added – tap Save card"); }).catch(function (e) { toast(e.message); });
  };

  if (token) start(); else { if (params.get("c")) $("lgSlug").value = params.get("c"); $("loginView").classList.remove("hidden"); }
})();
