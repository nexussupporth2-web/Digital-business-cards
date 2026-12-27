/* Digital Business Card – public card page */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };

  var ICONS = {
    call: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    whatsapp: '<path d="M3 21l1.6-4.6A8.5 8.5 0 1 1 8 19.6z"/><path d="M9 9c0 3 3 6 6 6l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z"/>',
    email: '<path d="M3 5h18v14H3z"/><path d="M3 6l9 7 9-7"/>',
    map: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    star: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>',
    menu: '<path d="M5 3h14v18H5z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    card: '<path d="M2 6h20v12H2z"/><path d="M2 10h20M6 15h4"/>',
    bag: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    sms: '<path d="M4 4h16v12H8l-4 4z"/><path d="M8 9h8M8 12h5"/>',
    calendar: '<path d="M4 6h16v14H4z"/><path d="M4 10h16M8 3v5M16 3v5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>',
    file: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    rupee: '<path d="M7 4h11M7 9h11M7 4c6 0 7 10 0 10h-1l8 7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
  };
  function icon(name) { return '<svg viewBox="0 0 24 24">' + (ICONS[name] || ICONS.web) + "</svg>"; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function plainTxt(s) { return String(s || "").replace(/\[\/?[biu]\]/g, ""); }
  function fmt(s) { return esc(s).replace(/\[b\]([\s\S]*?)\[\/b\]/g, "<b>$1</b>").replace(/\[u\]([\s\S]*?)\[\/u\]/g, "<u>$1</u>").replace(/\[i\]([\s\S]*?)\[\/i\]/g, "<i>$1</i>"); }
  function digits(s) { return String(s || "").replace(/[^\d]/g, ""); }
  function toast(msg) { var t = $("toast"); t.textContent = msg; t.classList.remove("hidden"); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.add("hidden"); }, 1800); }

  function getSlug() {
    var m = location.pathname.match(/\/c\/([a-z0-9-]+)/i);
    if (m) return m[1].toLowerCase();
    var q = new URLSearchParams(location.search).get("id");
    return q ? q.toLowerCase().replace(/[^a-z0-9-]/g, "") : "";
  }
  var slug = getSlug();
  var cardUrl = location.origin + "/c/" + slug;

  function load() {
    if (window.__CARD__) return Promise.resolve(window.__CARD__);
    if (window.__CARD_INACTIVE__) return Promise.reject(new Error("inactive"));
    if (!slug) return Promise.reject();
    return fetch("/cards/" + slug + ".json", { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("not found");
      return r.json();
    });
  }

  function absUrl(u) { if (!u) return ""; try { return new URL(u, location.origin).href; } catch (e) { return u; } }

  /* ---------- vCard 3.0 ---------- */
  function vEsc(s) { return String(s || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;"); }
  function fold(line) { var out = [], i = 0; while (i < line.length) { out.push((i ? " " : "") + line.slice(i, i + (i ? 74 : 75))); i += i ? 74 : 75; } return out.join("\r\n"); }
  function buildVcard(d, photoB64) {
    var parts = String(d.name || "").trim().split(/\s+/);
    var last = parts.length > 1 ? parts.pop() : "";
    var first = parts.join(" ");
    var L = ["BEGIN:VCARD", "VERSION:3.0",
      "N:" + vEsc(last) + ";" + vEsc(first) + ";;;", "FN:" + vEsc(d.name)];
    if (d.company) L.push("ORG:" + vEsc(d.company));
    if (d.title) L.push("TITLE:" + vEsc(d.title));
    if (d.phone) L.push("TEL;TYPE=CELL,VOICE:" + d.phone);
    if (d.whatsapp && digits(d.whatsapp) !== digits(d.phone)) L.push("TEL;TYPE=CELL:+" + digits(d.whatsapp));
    if (d.email) L.push("EMAIL;TYPE=INTERNET:" + d.email);
    if (d.website) L.push("URL:" + d.website);
    L.push("URL:" + cardUrl);
    if (d.address) L.push("ADR;TYPE=WORK:;;" + vEsc(d.address) + ";;;;");
    if (d.about) L.push("NOTE:" + vEsc(d.about));
    if (photoB64) L.push(fold("PHOTO;ENCODING=b;TYPE=JPEG:" + photoB64));
    L.push("END:VCARD");
    return L.join("\r\n") + "\r\n";
  }
  function photoToB64(url) {
    return new Promise(function (resolve) {
      if (!url) return resolve("");
      var img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = function () {
        try {
          var s = 240, c = document.createElement("canvas"); c.width = s; c.height = s;
          var x = c.getContext("2d"), m = Math.min(img.width, img.height);
          x.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, s, s);
          resolve(c.toDataURL("image/jpeg", 0.8).split(",")[1]);
        } catch (e) { resolve(""); }
      };
      img.onerror = function () { resolve(""); };
      img.src = url;
    });
  }

  /* ---------- QR drawing ---------- */
  function drawQr(canvas, text) {
    var q = window.makeQR(text, "M"), n = q.getModuleCount(), quiet = 3;
    var size = canvas.width, cell = Math.floor(size / (n + quiet * 2)), off = Math.floor((size - cell * n) / 2);
    var x = canvas.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, size, size); x.fillStyle = "#000";
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect(off + c * cell, off + r * cell, cell, cell);
  }
  function qrPng(d) {
    var W = 900, H = 1080, c = document.createElement("canvas"); c.width = W; c.height = H;
    var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
    var qc = document.createElement("canvas"); qc.width = qc.height = 820; drawQr(qc, cardUrl);
    x.drawImage(qc, 40, 30);
    x.fillStyle = "#111"; x.textAlign = "center";
    x.font = "bold 52px system-ui, sans-serif"; x.fillText(d.name || "", W / 2, 920);
    x.font = "34px system-ui, sans-serif"; x.fillStyle = "#555";
    x.fillText([d.title, d.company].filter(Boolean).join(" · "), W / 2, 975);
    x.font = "28px system-ui, sans-serif"; x.fillText("Scan to save my contact", W / 2, 1035);
    return c.toDataURL("image/png");
  }

  /* ---------- Render ---------- */
  // Grey brand logo for the plain card; first letter if the logo can't load
  function greyBrand(e) {
    var slugName = (SOCIAL.ICON && SOCIAL.ICON[e[0]] || [])[1] || "", letter = e[1].replace(/[^A-Za-z]/g, "").charAt(0);
    var lib = window.SI_LIB, o = lib && slugName ? lib["si" + slugName.charAt(0).toUpperCase() + slugName.slice(1)] : null;
    if (o && o.path) return '<span class="pc"><svg viewBox="0 0 24 24" aria-hidden="true" class="fill"><path d="' + o.path + '"/></svg></span>';
    if (!slugName || lib) return '<span class="pc pl">' + letter + "</span>";
    return '<span class="pc"><img alt="" loading="lazy" src="https://cdn.jsdelivr.net/npm/simple-icons@13/icons/' + slugName +
      '.svg" onerror="this.parentNode.classList.add(\'pl\');this.parentNode.textContent=\'' + letter + '\'"></span>';
  }

  /* ---------- Free plan: plain text card ---------- */
  function renderPlain(d) {
    document.body.setAttribute("data-theme", "plain");
    document.title = d.name + (d.company ? " – " + d.company : "");
    $("vcHost").innerHTML = window.CARD_DESIGNS ? CARD_DESIGNS.html(d.design || "d1", d, absUrl) : "";
    var shareText = (d.name || "") + (d.company ? " – " + d.company : "") + "\n" + cardUrl;
    $("pShare").onclick = function (e) { e.preventDefault(); drawQr($("cardQr"), cardUrl); open("shareSheet"); };
    $("waShare").href = "https://wa.me/?text=" + encodeURIComponent(shareText);
    $("copyLink").onclick = function () { copy(cardUrl, "Link copied"); };
    $("downloadQr").onclick = function () {
      var l = document.createElement("a"); l.href = qrPng(d); l.download = slug + "-qr.png";
      document.body.appendChild(l); l.click(); l.remove();
    };
    $("nativeShare").onclick = function () {
      if (navigator.share) navigator.share({ title: d.name, text: shareText, url: cardUrl }).catch(function () {});
      else copy(cardUrl, "Link copied");
    };
    $("loading").classList.add("hidden");
    $("plain").classList.remove("hidden");
  }

  /* ---------- Premium sections (each shows only when filled) ---------- */
  function show(id) { $(id).classList.remove("hidden"); }
  function renderExtras(d) {
    var cta = [];
    if (d.booking) cta.push('<a class="main" href="' + esc(d.booking) + '" target="_blank" rel="noopener">' + icon("calendar") + fmt(d.bookingLabel || "Book an appointment") + "</a>");
    if (d.cta && d.cta.text && d.cta.url) cta.push('<a class="' + (cta.length ? "alt" : "main") + '" href="' + esc(d.cta.url) + '" target="_blank" rel="noopener">' + fmt(d.cta.text) + icon("arrow") + "</a>");
    if (cta.length) { $("ctaRow").innerHTML = cta.join(""); show("ctaRow"); }
    if (d.services && d.services.length) { $("services").innerHTML = d.services.map(function (x) { return "<span>" + fmt(x) + "</span>"; }).join(""); show("servicesBlock"); }
    var yt = /(?:youtu\.be\/|[?&]v=|shorts\/|embed\/|live\/)([\w-]{11})/.exec(d.video || "");
    if (yt) { $("video").innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + yt[1] + '" title="Video" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>'; show("videoBlock"); }
    if (d.showcase && d.showcase.length) {
      $("showcase").innerHTML = d.showcase.map(function (x) {
        return "<figure>" + (x.photo ? '<img loading="lazy" alt="" src="' + esc(absUrl(x.photo)) + '">' : "") +
          "<figcaption>" + (x.title ? "<b>" + esc(x.title) + "</b>" : "") + (x.price ? "<span>" + esc(x.price) + "</span>" : "") + "</figcaption></figure>";
      }).join(""); show("showcaseBlock");
    }
    if (d.testimonials && d.testimonials.length) {
      $("testi").innerHTML = d.testimonials.map(function (t) { return "<blockquote>" + esc(t.text) + (t.name ? "<cite>– " + esc(t.name) + "</cite>" : "") + "</blockquote>"; }).join("");
      show("testiBlock");
    }
    if (d.certificates && d.certificates.length) {
      $("certs").innerHTML = d.certificates.map(function (c) { return "<li>" + icon("award") + "<div>" + esc(c.title) + (c.by ? "<small>" + esc(c.by) + "</small>" : "") + "</div></li>"; }).join("");
      show("certBlock");
    }
    if (d.brochure && d.brochure.url) { $("brochure").href = absUrl(d.brochure.url); $("brochure").innerHTML = icon("file") + "<span>" + fmt(d.brochure.name || "Download brochure (PDF)") + "</span>"; show("brochureBlock"); }
    if (d.enquiry) {
      show("enquiryBlock");
      $("enqForm").onsubmit = function (e) {
        e.preventDefault();
        var f = e.target, btn = f.querySelector("button"), msg = $("enqMsg");
        btn.disabled = true; msg.textContent = "Sending…";
        fetch("/api/enquiry", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug: slug, name: f.elements["name"].value, mobile: f.elements["mobile"].value, message: f.elements["message"].value, website: f.elements["website"].value }) })
          .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Could not send"); }); })
          .then(function () { f.reset(); msg.textContent = "Thank you! Your message has been sent."; })
          .catch(function (er) { msg.textContent = er.message; })
          .then(function () { btn.disabled = false; });
      };
    }
  }

  /* Extra Gallery / Notes sections (as many as the owner added) */
  function extraBlock(sx) {
    var it = sx[4];
    if (sx[3] === "divider") {
      var dv = document.createElement("div"), u = "url('" + PREMIUM.divider(it.design) + "')";
      dv.className = "divider"; dv.setAttribute("aria-hidden", "true");
      dv.style.webkitMaskImage = u; dv.style.maskImage = u;
      return dv;
    }
    var s = document.createElement("section");
    s.className = "block";
    if (sx[3] === "notes") {
      if (!it.text) return null;
      s.innerHTML = "<h2></h2><p></p>"; s.querySelector("p").innerHTML = fmt(it.text);
      return s;
    }
    if (sx[3] !== "group") return null;
    var TT = it.titles || {};
    var gs = (it.galleries || []).filter(function (g) { return (g.photos || []).some(function (p) { return p.url; }); });
    if (!gs.length) return null;
    s.classList.add("gblock");
    s.innerHTML = "<h2></h2>" + gs.map(function (g) {
      var one = g.photos.filter(function (p) { return p.url; }).map(function (p) {
        return "<figure><img loading=\"lazy\" alt=\"\" src=\"" + esc(absUrl(p.url)) + "\"></figure>";
      });
      var half = one.slice(); while (half.length < 4) half = half.concat(one);   // long enough to loop smoothly
      return '<div class="gsub"><h3>' + fmt(TT["g_" + g.id] || "Gallery") + '</h3><div class="gstrip"><div class="gtrack" style="animation-duration:' + (half.length * 4) + 's">' + half.join("") + half.join("") + "</div></div>" + (g.desc ? "<p>" + fmt(g.desc) + "</p>" : "") + "</div>";
    }).join("");
    return s;
  }

  function render(d) {
    var raw = { name: d.name, title: d.title, company: d.company };
    d = Object.assign({}, d, { name: plainTxt(d.name), title: plainTxt(d.title), company: plainTxt(d.company) });
    if (d.plan === "free") return renderPlain(d);
    document.body.setAttribute("data-theme", d.theme || "p1");
    var tpl = window.PREMIUM ? PREMIUM.find(d.theme || "p1") : ["p1", "", "classic", "grid"];
    document.body.classList.add("h-" + tpl[2], "b-" + tpl[3]);
    document.title = d.name + (d.company ? " – " + d.company : "");
    var tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.setAttribute("content", getComputedStyle(document.body).getPropertyValue("--bg").trim());

    if (d.background) {
      document.body.classList.add("has-bg");
      var va = (d.bgVeil == null ? 25 : +d.bgVeil) / 100;   // veil strength from the owner's slider (default 25%)
      var layer = document.createElement("div"); layer.className = "bglayer"; layer.style.setProperty("--veil", "0,0,0");
      layer.style.backgroundImage = "linear-gradient(rgba(var(--veil)," + va + "),rgba(var(--veil)," + va + ")), url('" + absUrl(d.background) + "')";
      document.body.insertBefore(layer, document.body.firstChild);
    }
    if (d.noBoxes) document.body.classList.add("nobox");
    var heroPic = tpl[2] === "overlay" ? (d.photo || d.cover) : d.cover;   // overlay style writes the name over the photo
    if (heroPic) { $("cover").style.backgroundImage = "url('" + absUrl(heroPic) + "')"; $("cover").classList.add("has-img"); }
    if (d.photo) $("avatar").style.backgroundImage = "url('" + absUrl(d.photo) + "')";
    else $("avatar").textContent = String(d.name || "?").trim().split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join("").toUpperCase();
    $("name").innerHTML = fmt(raw.name || "");
    $("role").innerHTML = fmt(raw.title || "");
    $("company").innerHTML = fmt(raw.company || "");

    var acts = [];
    if (d.phone) acts.push(['tel:' + d.phone.replace(/\s/g, ""), "call", "Call", d.phone]);
    if (d.whatsapp) acts.push(["https://wa.me/" + digits(d.whatsapp) + (d.whatsappMessage ? "?text=" + encodeURIComponent(d.whatsappMessage) : ""), "whatsapp", "WhatsApp", "+" + digits(d.whatsapp)]);
    if (d.sms && d.phone) acts.push(["sms:" + d.phone.replace(/\s/g, ""), "sms", "SMS", d.phone]);
    if (d.email) acts.push(["mailto:" + d.email, "email", "Email", d.email]);
    var maps = d.mapsUrl || (d.address ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(d.address) : "");
    if (maps) acts.push([maps, "map", "Directions", d.address || ""]);
    if (d.website) acts.push([d.website, "web", "Website", d.website.replace(/^https?:\/\//, "").replace(/\/$/, "")]);
    if (d.upi && d.upi.id) acts.push(["#pay", "rupee", "UPI", d.upi.id]);
    $("actions").classList.toggle("many", acts.length >= 5);
    $("actions").innerHTML = acts.map(function (a) {
      var ext = /^https?:/.test(a[0]) ? ' target="_blank" rel="noopener"' : (a[0] === "#pay" ? ' id="payTile"' : "");
      return '<a href="' + esc(a[0]) + '"' + ext + ">" + icon(a[1]) + "<span>" + a[2] + (a[3] ? '<small class="val">' + esc(a[3]) + "</small>" : "") + "</span></a>";
    }).join("");

    if (d.about) { $("about").innerHTML = fmt(d.about); $("aboutBlock").classList.remove("hidden"); }
    renderExtras(d);
    if (d.address) { $("address").innerHTML = fmt(d.address); $("addressBlock").classList.remove("hidden"); }

    if (d.hours && d.hours.length) {
      $("hours").innerHTML = d.hours.map(function (h) { return "<li><span>" + esc(h.day) + "</span><span>" + esc(h.time) + "</span></li>"; }).join("");
      $("hoursBlock").classList.remove("hidden");
    }

    var L = d.links || {}, lk = [];
    if (L.googleReview) lk.push([L.googleReview, "star", "Rate us on Google"]);
    var cats = Array.isArray(d.catalogues) ? d.catalogues : (L.catalogue ? [{ name: "", url: L.catalogue }] : []);
    cats.forEach(function (c, i) { if (c && c.url) lk.push([c.url, "bag", c.name || "Catalogue " + (i + 1)]); });
    var linkHtml = lk.map(function (l) {
      return '<a href="' + esc(l[0]) + '" target="_blank" rel="noopener">' + icon(l[1]) + "<span>" + esc(l[2]) + "</span></a>";
    }).join("");
    if (linkHtml) { $("links").innerHTML = linkHtml; $("linksBlock").classList.remove("hidden"); }


    var S = d.social || {};
    var sHtml = window.SOCIAL ? SOCIAL.LIST.filter(function (e) { return S[e[0]]; }).map(function (e) {
      var u = SOCIAL.toUrl(e, S[e[0]]);
      var ic = SOCIAL.iconHtml(e), lbl = ' aria-label="' + esc(e[1]) + '" title="' + esc(e[1]) + '"';
      if (/^(https?|viber):/i.test(u)) return '<a class="ic" href="' + esc(u) + '" target="_blank" rel="noopener"' + lbl + ">" + ic + "</a>";
      return '<a class="ic" href="#" data-copy="' + esc(S[e[0]]) + '"' + lbl + ">" + ic + "</a>";
    }).join("") : "";
    if (sHtml) {
      $("social").innerHTML = sHtml; $("socialBlock").classList.remove("hidden");
      $("social").onclick = function (ev) { var a = ev.target.closest("[data-copy]"); if (a) { ev.preventDefault(); copy(a.getAttribute("data-copy"), a.getAttribute("aria-label") + " ID copied: " + a.getAttribute("data-copy")); } };
    }

    /* Save Contact: server link on Vercel (most reliable on iPhone + Android), browser file as backup */
    var save = $("saveBtn");
    save.href = "/api/vcard?slug=" + encodeURIComponent(slug);
    var localVcf = null;
    photoToB64(absUrl(d.photo)).then(function (b64) {
      localVcf = URL.createObjectURL(new Blob([buildVcard(d, b64)], { type: "text/vcard;charset=utf-8" }));
    });
    save.addEventListener("click", function (e) {
      if (location.protocol === "file:" || window.__NO_API__) {
        e.preventDefault();
        if (!localVcf) return toast("Preparing contact…");
        var a = document.createElement("a"); a.href = localVcf; a.download = (d.name || "contact").replace(/[^\w ]/g, "") + ".vcf";
        document.body.appendChild(a); a.click(); a.remove();
      }
    });

    /* UPI */
    if (d.upi && d.upi.id) {
      var upiLink = "upi://pay?pa=" + d.upi.id.trim() + "&pn=" + encodeURIComponent(d.upi.name || d.company || d.name) + "&cu=INR";
      $("payName").textContent = d.upi.name || d.company || d.name;
      $("upiId").textContent = d.upi.id;
      $("openUpi").href = upiLink;
      $("payTile").onclick = function (e) { e.preventDefault(); drawQr($("payQr"), upiLink); open("paySheet"); };
      $("copyUpi").onclick = function () { copy(d.upi.id, "UPI ID copied"); };
    }

    /* Share */
    var shareText = (d.name || "") + (d.company ? " – " + d.company : "") + "\n" + cardUrl;
    $("shareBtn").onclick = function () { drawQr($("cardQr"), cardUrl); open("shareSheet"); };
    $("copyLink").onclick = function () { copy(cardUrl, "Link copied"); };
    $("waShare").href = "https://wa.me/?text=" + encodeURIComponent(shareText);
    if (d.basic) $("downloadQr").classList.add("hidden");
    $("downloadQr").onclick = function () {
      var a = document.createElement("a"); a.href = qrPng(d); a.download = slug + "-qr.png";
      document.body.appendChild(a); a.click(); a.remove();
    };
    $("nativeShare").onclick = function () {
      if (navigator.share) navigator.share({ title: d.name, text: shareText, url: cardUrl }).catch(function () {});
      else copy(cardUrl, "Link copied");
    };

    /* Owner's section order, headings and text colours */
    if (window.PREMIUM && PREMIUM.ordered) {
      PREMIUM.normalize(d);
      var T = d.titles || {}, sp = document.querySelector("#card .by"), placed = [];
      PREMIUM.ordered(d).forEach(function (sx) {
        var b = sx[1] ? $(sx[1]) : extraBlock(sx);
        if (!b || b.classList.contains("hidden")) return;   // empty sections are not shown
        var h = b.querySelector("h2"); if (h) h.innerHTML = fmt(T[sx[0]] || sx[2]);
        sp.parentNode.insertBefore(b, sp);
        placed.push({ k: sx[0], el: b });
      });
      var gaps = d.sepGaps || {};   // a separator after a section only if the owner chose one there
      placed.forEach(function (p, i) {
        var des = gaps[p.k];
        if (i === placed.length - 1 || !des) return;
        var dv = document.createElement("div");
        dv.className = "divider"; dv.setAttribute("aria-hidden", "true");
        var u = "url('" + PREMIUM.divider(des) + "')"; dv.style.webkitMaskImage = u; dv.style.maskImage = u;
        p.el.parentNode.insertBefore(dv, p.el.nextSibling);
      });
    }

    var C = d.noBoxes ? {} : (d.colors || {});   // No boxes: colours are picked automatically
    if (C.name) $("name").style.setProperty("color", C.name, "important");
    if (C.heading) document.querySelectorAll("#card .block h2").forEach(function (h) { h.style.setProperty("color", C.heading, "important"); });
    if (C.text) { $("card").style.setProperty("--text", C.text); $("card").style.color = C.text; }

    $("loading").classList.add("hidden");
    $("card").classList.remove("hidden");
    $("bottomBar").classList.remove("hidden");
    if (d.noBoxes) autoText(d, false); else if (document.querySelector("#card .divider")) autoText(d, true);
  }

  /* No-boxes mode: pick dark or white text for each part, from how light the photo is behind it */
  function autoText(d, onlyDividers) {
    var parts = [].slice.call(document.querySelectorAll(onlyDividers ? "#card .divider" : "#card .block, #card .actions, #card .cta-row, #card .by, #card .divider"));
    var hero = document.querySelector("#card .hero");
    if (!onlyDividers && !document.body.classList.contains("h-split") && !document.body.classList.contains("h-overlay")) parts.unshift(hero);
    function setL(el, light) { el.classList.toggle("nb-light", light); el.classList.toggle("nb-dark", !light); }
    function lumOf(r, g, b) { return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; }
    if (!d.background) {   // plain style colour behind
      var m = getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [255, 255, 255];
      var light = lumOf(+m[0], +m[1], +m[2]) > 0.55;
      parts.forEach(function (el) { setL(el, light); });
      return;
    }
    parts.forEach(function (el) { setL(el, false); });   // white text until the photo is checked
    var img = new Image(); img.crossOrigin = "anonymous";
    img.onload = function () {
      var cw = 80, ch = Math.max(1, Math.round(80 * img.height / img.width)), c = document.createElement("canvas"), px;
      c.width = cw; c.height = ch;
      try { var x = c.getContext("2d"); x.drawImage(img, 0, 0, cw, ch); px = x.getImageData(0, 0, cw, ch).data; } catch (e) { return; }
      var va = (d.bgVeil == null ? 25 : +d.bgVeil) / 100, totals = [];
      function check() {
        totals = [];
        var vw = innerWidth, vh = innerHeight, s = Math.max(vw / img.width, vh / img.height);
        var ox = (vw - img.width * s) / 2, oy = (vh - img.height * s) / 2, k = cw / img.width;
        parts.forEach(function (el) {
          var r = el.getBoundingClientRect(), t = Math.max(0, r.top), b = Math.min(vh, r.bottom);
          if (b <= t || el.offsetParent === null) return;
          var sum = 0, n = 0;
          for (var i = 0; i < 5; i++) for (var j = 0; j < 4; j++) {
            var vx = r.left + (i + 0.5) * r.width / 5, vy = t + (j + 0.5) * (b - t) / 4;
            var ix = Math.min(cw - 1, Math.max(0, Math.floor((vx - ox) / s * k))), iy = Math.min(ch - 1, Math.max(0, Math.floor((vy - oy) / s * k)));
            var p = (iy * cw + ix) * 4; sum += lumOf(px[p], px[p + 1], px[p + 2]); n++;
          }
          var avg = sum / n * (1 - va);   // brightness under the black veil; the veil itself is black here
          setL(el, avg > 0.5); totals.push(avg);
        });
        if (totals.length) {   // dark text on a light photo gets a white veil, light text a black one
          var mean = totals.reduce(function (a, b) { return a + b; }, 0) / totals.length, lay = document.querySelector(".bglayer");
          if (lay) lay.style.setProperty("--veil", mean > 0.5 ? "255,255,255" : "0,0,0");
        }
      }
      var busy = false;
      function soon() { if (busy) return; busy = true; requestAnimationFrame(function () { busy = false; check(); }); }
      addEventListener("scroll", soon, { passive: true }); addEventListener("resize", soon); check();
    };
    img.src = absUrl(d.background);
  }

  function open(id) { $(id).classList.remove("hidden"); }
  document.addEventListener("click", function (e) {
    if (e.target.matches("[data-close]") || e.target.classList.contains("sheet-bg")) e.target.closest(".sheet-bg").classList.add("hidden");
  });
  function copy(text, msg) {
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast(msg); }, function () { toast(text); });
    else toast(text);
  }

  load().then(render).catch(function (e) {
    $("loading").classList.add("hidden");
    $(e && e.message === "inactive" ? "inactive" : "notfound").classList.remove("hidden");
  });
})();
