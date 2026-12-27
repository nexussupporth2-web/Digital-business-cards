/* Master Admin page */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var KEY = "dc_admin_token";
  var token = "";
  try { token = localStorage.getItem(KEY) || ""; } catch (e) {}

  function toast(m) { var t = $("toast"); t.textContent = m; t.classList.remove("hidden"); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.add("hidden"); }, 2400); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmtDate(iso) { return iso ? new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : ""; }
  function fmtCode(c) { return c.replace(/(.{4})(.{4})(.{4})/, "$1-$2-$3"); }
  function copy(text, msg) {
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast(msg || "Copied"); }, function () { prompt("Copy this:", text); });
    else prompt("Copy this:", text);
  }

  function api(action, data) {
    return fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(Object.assign({ action: action }, data || {}))
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401 && action !== "login") { logout(); throw new Error("Please log in again"); }
        if (!r.ok) throw new Error(j.error || "Something went wrong");
        return j;
      });
    });
  }

  /* ---------- Login ---------- */
  function showMain() { $("loginView").classList.add("hidden"); $("mainView").classList.remove("hidden"); loadCards(); }
  function logout() { token = ""; try { localStorage.removeItem(KEY); } catch (e) {} $("mainView").classList.add("hidden"); $("loginView").classList.remove("hidden"); }
  $("loginBtn").onclick = function () {
    $("loginErr").textContent = "";
    api("login", { id: $("aid").value.trim(), password: $("pw").value }).then(function (j) {
      token = j.token; try { localStorage.setItem(KEY, token); } catch (e) {}
      $("pw").value = ""; showMain();
    }).catch(function (e) { $("loginErr").textContent = e.message; });
  };
  $("pw").addEventListener("keydown", function (e) { if (e.key === "Enter") $("loginBtn").click(); });
  $("logoutBtn").onclick = logout;

  /* ---------- Tabs ---------- */
  document.querySelectorAll(".tabs:not(#codeFilter) button").forEach(function (b) {
    b.onclick = function () {
      document.querySelectorAll(".tabs:not(#codeFilter) button").forEach(function (x) { x.classList.toggle("on", x === b); });
      ["cards", "codes", "settings"].forEach(function (t) { $("tab-" + t).classList.toggle("hidden", t !== b.dataset.tab); });
      if (b.dataset.tab === "cards") loadCards();
      if (b.dataset.tab === "codes") loadCodes();
      if (b.dataset.tab === "settings") loadSettings();
    };
  });

  /* ---------- Cards ---------- */
  var cards = [], searchT = null;
  $("search").oninput = function () { clearTimeout(searchT); searchT = setTimeout(loadCards, 350); };

  function loginText(c) {
    return "Your digital visiting card – " + c.name + "\n" +
      "Card: " + location.origin + "/c/" + c.slug + "\n" +
      "Edit your card: " + location.origin + "/edit\n" +
      "Card ID: " + c.slug + " (or your mobile number)\nPIN: " + c.pin;
  }
  function planBadge(c) {
    if (c.plan === "premium") return '<span class="badge life">Premium</span>';
    if (c.plan === "free") return '<span class="badge ' + (c.daysLeft <= 30 ? "warn" : "ok") + '">Free · ' + c.daysLeft + " days left (till " + fmtDate(c.freeUntil) + ")</span>";
    return '<span class="badge bad">Free year ended – inactive</span>';
  }
  function nfcBox(c, i) {
    if (c.plan !== "premium") return "";
    if (!c.nfcId) return '<div class="nfc">NFC: no card linked <button class="btn small" data-a="nfcAssign" data-i="' + i + '">Link NFC card</button></div>';
    var link = location.origin + "/n/" + c.nfcId;
    return '<div class="nfc">NFC link: <b>' + esc(link) + "</b><br>" +
      (c.nfcActive ? '<span class="badge ok">Active till ' + fmtDate(c.nfcUntil) + "</span>" : '<span class="badge bad">Expired ' + fmtDate(c.nfcUntil) + "</span>") +
      '<div class="acts"><button class="btn small" data-a="nfcCopy" data-i="' + i + '">Copy NFC link</button>' +
      '<button class="btn small" data-a="nfcRenew" data-i="' + i + '">Renew +1 year</button>' +
      '<button class="btn small danger" data-a="nfcRemove" data-i="' + i + '">Unlink</button></div></div>';
  }
  function loadCards() {
    $("cardList").innerHTML = '<p class="hint">Loading cards…</p>';
    api("listCards", { q: $("search").value }).then(function (j) {
      cards = j.cards;
      $("counts").textContent = j.total + " cards · " + j.premium + " Premium" + ($("search").value ? " · " + cards.length + " found" : "");
      if (!cards.length) { $("cardList").innerHTML = '<p class="hint">No cards found.</p>'; return; }
      $("cardList").innerHTML = cards.map(function (c, i) {
        return '<div class="item"><div class="t">' + esc(c.name) + (c.company ? ' <span class="s">· ' + esc(c.company) + "</span>" : "") + "</div>" +
          '<div class="s">' + esc(c.mobile) + " · " + esc(c.email) + '</div><div class="s">/c/' + esc(c.slug) + " · PIN " + esc(c.pin) + " · " + (c.views || 0) + " visits</div>" +
          '<div style="margin-top:6px;display:flex;align-items:center;gap:12px;flex-wrap:wrap">' + planBadge(c) +
          '<label class="switch"><input type="checkbox" data-a="premium" data-i="' + i + '"' + (c.plan === "premium" ? " checked" : "") + ">Premium</label></div>" +
          nfcBox(c, i) +
          '<div class="acts"><a class="btn small" href="/c/' + encodeURIComponent(c.slug) + '" target="_blank">Open</a>' +
          '<a class="btn small" href="/edit?c=' + encodeURIComponent(c.slug) + '">Edit</a>' +
          (c.plan !== "premium" ? '<button class="btn small" data-a="extend" data-i="' + i + '">+1 free year</button>' : "") +
          '<button class="btn small" data-a="copy" data-i="' + i + '">Copy login</button>' +
          '<button class="btn small" data-a="pin" data-i="' + i + '">New PIN</button>' +
          '<button class="btn small danger" data-a="del" data-i="' + i + '">Delete</button></div></div>';
      }).join("");
    }).catch(function (e) { $("cardList").innerHTML = '<p class="hint">' + esc(e.message) + "</p>"; });
  }
  function run(p, msg) { return p.then(function (j) { if (msg) toast(typeof msg === "function" ? msg(j) : msg); loadCards(); }).catch(function (er) { toast(er.message); loadCards(); }); }
  $("cardList").onchange = function (e) {
    var el = e.target; if (el.dataset.a !== "premium") return;
    var c = cards[+el.dataset.i];
    run(api("setPremium", { slug: c.slug, on: el.checked }), el.checked ? "Premium switched ON" : "Premium switched OFF");
  };
  $("cardList").onclick = function (e) {
    var b = e.target.closest("button[data-a]"); if (!b) return;
    var c = cards[+b.dataset.i], a = b.dataset.a;
    if (a === "copy") copy(loginText(c), "Login details copied");
    if (a === "extend") run(api("extendFree", { slug: c.slug }), "1 free year added");
    if (a === "nfcAssign") run(api("nfcAssign", { slug: c.slug }), function (j) { return "NFC linked: /n/" + j.nfcId; });
    if (a === "nfcCopy") copy(location.origin + "/n/" + c.nfcId, "NFC link copied – write it on the NFC card");
    if (a === "nfcRenew") run(api("nfcRenew", { slug: c.slug }), "NFC renewed for 1 year");
    if (a === "nfcRemove" && confirm("Unlink the NFC card from " + c.name + "? That NFC card will stop opening this profile."))
      run(api("nfcRemove", { slug: c.slug }), "NFC card unlinked");
    if (a === "pin" && confirm("Make a new PIN for " + c.name + "? The old PIN will stop working."))
      run(api("resetPin", { slug: c.slug }), function (j) { return "New PIN: " + j.pin; });
    if (a === "del" && confirm("Delete the card of " + c.name + "?\nThis cannot be undone. Its link and QR code will stop working."))
      run(api("deleteCard", { slug: c.slug }), "Card deleted");
  };

  /* ---------- Codes ---------- */
  var codes = [], filter = "unused";
  $("renumBtn").onclick = function () {
    if (!confirm("Give every existing card a new 6-digit link and QR code? Their old name links will stop working.")) return;
    var total = 0;
    (function step() {
      api("renumber").then(function (j) {
        total += j.done;
        if (j.done > 0) return step();
        toast(total + " cards given new links"); loadCards();
      }).catch(function (e) { toast(e.message); });
    })();
  };
  $("gcBtn").onclick = function () {
    var btn = this; btn.disabled = true;
    api("genCodes", { type: $("gcPlan").value, count: $("gcCount").value }).then(function (j) {
      toast(j.codes.length + " code" + (j.codes.length > 1 ? "s" : "") + " made"); loadCodes();
    }).catch(function (e) { toast(e.message); }).then(function () { btn.disabled = false; });
  };
  document.querySelectorAll("#codeFilter button").forEach(function (b) {
    b.onclick = function () { filter = b.dataset.f; document.querySelectorAll("#codeFilter button").forEach(function (x) { x.classList.toggle("on", x === b); }); drawCodes(); };
  });
  function loadCodes() {
    $("codeList").innerHTML = '<p class="hint">Loading codes…</p>';
    api("listCodes").then(function (j) { codes = j.codes; drawCodes(); }).catch(function (e) { $("codeList").innerHTML = '<p class="hint">' + esc(e.message) + "</p>"; });
  }
  function drawCodes() {
    var list = codes.filter(function (c) { return filter === "all" || (filter === "used" ? c.used_by : !c.used_by); });
    if (!list.length) { $("codeList").innerHTML = '<p class="hint">No codes here.</p>'; return; }
    $("codeList").innerHTML = list.map(function (c) {
      var type = c.type === "nfc" ? '<span class="badge">NFC · 1 year</span>' : '<span class="badge life">Premium</span>';
      var st = c.used_by ? '<div class="s">Used by /c/' + esc(c.used_by) + " on " + fmtDate(c.used_at) + "</div>" : '<div class="s">Unused · made ' + fmtDate(c.created_at) + "</div>";
      var acts = c.used_by ? "" : '<div class="acts"><button class="btn small" data-a="copy" data-c="' + esc(c.code) + '">Copy</button>' +
        '<button class="btn small danger" data-a="del" data-c="' + esc(c.code) + '">Delete</button></div>';
      return '<div class="item"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="code">' + fmtCode(c.code) + "</span>" + type + "</div>" + st + acts + "</div>";
    }).join("");
  }
  $("codeList").onclick = function (e) {
    var b = e.target.closest("button[data-a]"); if (!b) return;
    if (b.dataset.a === "copy") copy(fmtCode(b.dataset.c), "Code copied");
    if (b.dataset.a === "del" && confirm("Delete code " + fmtCode(b.dataset.c) + "?"))
      api("deleteCode", { code: b.dataset.c }).then(function () { toast("Code deleted"); loadCodes(); }).catch(function (er) { toast(er.message); });
  };

  /* ---------- Settings ---------- */
  function loadSettings() {
    api("getSettings").then(function (j) {
      var s = j.settings || {};
      $("stUpi").value = s.upi || ""; $("stMobile").value = s.mobile || "";
      $("stPrem").value = s.price_premium; $("stNfc").value = s.price_nfc; $("stFree").value = s.free_days;
    }).catch(function (e) { toast(e.message); });
  }
  $("stBtn").onclick = function () {
    api("saveSettings", { upi: $("stUpi").value, mobile: $("stMobile").value, price_premium: $("stPrem").value, price_nfc: $("stNfc").value, free_days: $("stFree").value })
      .then(function () { toast("Settings saved"); }).catch(function (e) { toast(e.message); });
  };

  if (token) showMain(); else $("loginView").classList.remove("hidden");
})();
