/* Create your free card */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  function toast(m) { var t = $("toast"); t.textContent = m; t.classList.remove("hidden"); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.add("hidden"); }, 2200); }
  $("rBtn").onclick = function () {
    var btn = this; $("rErr").textContent = ""; btn.disabled = true; btn.textContent = "Creating…";
    fetch("/api/register", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: $("rName").value, mobile: $("rMobile").value, email: $("rEmail").value })
    }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Something went wrong"); return j; }); })
      .then(function (j) {
        try { localStorage.setItem("dc_card", JSON.stringify({ slug: j.slug, token: j.token })); } catch (e) {}
        var link = location.origin + "/c/" + j.slug;
        $("dLink").textContent = link; $("dSlug").textContent = j.slug; $("dPin").textContent = j.pin;
        $("dOpen").href = "/c/" + j.slug;
        var editLink = location.origin + "/edit?c=" + encodeURIComponent(j.slug);
        $("dEdit").href = editLink;
        $("dCopy").onclick = function () {
          var t = "My digital card\nCard ID: " + j.slug + "\nPIN: " + j.pin + "\n\n1. Edit card: " + editLink + "\n2. Share card: " + link;
          (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Copied"); }, function () { prompt("Copy this:", t); });
        };
        $("formView").classList.add("hidden"); $("doneView").classList.remove("hidden");
      })
      .catch(function (e) { $("rErr").textContent = e.message; })
      .then(function () { btn.disabled = false; btn.textContent = "Create my free card"; });
  };
})();
