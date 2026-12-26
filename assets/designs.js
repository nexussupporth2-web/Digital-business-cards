/* Free plan visiting-card designs – used by the card page and the Edit page */
(function (root) {
  "use strict";
  // [id, name, layout, number of decoration shapes, outline icons]
  var DESIGNS = [
    ["d1", "Teal Corner", "split", 4], ["d2", "Red Diagonal", "diag", 4], ["d3", "Blue Wave", "stack", 1], ["d4", "Black & White", "panel", 2],
    ["d5", "Orange Slant", "split", 3], ["d6", "Green Leaf", "split", 3], ["d7", "Purple Gradient", "panel", 1], ["d8", "Minimal Line", "center", 1, 1],
    ["d9", "Maroon Royal", "panel", 2], ["d10", "Sky Circles", "split", 3], ["d11", "Charcoal Stripes", "split", 1], ["d12", "Teal Wave Top", "stack", 1],
    ["d13", "Rose Blush", "center", 2, 1], ["d14", "Triangles", "split", 3], ["d15", "Corporate Blue", "stack", 2], ["d16", "Saffron Sun", "split", 2],
    ["d17", "Mint Fresh", "split", 2], ["d18", "Kraft Paper", "center", 1], ["d19", "Black Red Hex", "split", 1], ["d20", "Golden Cream", "center", 1, 1]
  ];
  var ICONS = {
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    whatsapp: '<path d="M3 21l1.6-4.6A8.5 8.5 0 1 1 8 19.6z"/><path d="M9 9c0 3 3 6 6 6l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z"/>',
    email: '<path d="M3 5h18v14H3z"/><path d="M3 6l9 7 9-7"/>',
    web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    pin: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>'
  };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var digits = function (s) { return String(s || "").replace(/\D/g, ""); };
  function find(id) { for (var i = 0; i < DESIGNS.length; i++) if (DESIGNS[i][0] === id) return DESIGNS[i]; return DESIGNS[0]; }

  // Up to 4 lines, like a printed card: phone, email, website, address (WhatsApp fills a gap)
  function lines(d) {
    var L = [];
    if (d.phone) L.push(["phone", "tel:" + d.phone.replace(/\s/g, ""), d.phone]);
    if (d.email) L.push(["email", "mailto:" + d.email, d.email]);
    if (d.website) L.push(["web", d.website, d.website.replace(/^https?:\/\//, "").replace(/\/$/, "")]);
    if (d.address) L.push(["pin", d.mapsUrl || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(d.address), d.address]);
    if (L.length < 4 && d.whatsapp) L.splice(1, 0, ["whatsapp", "https://wa.me/" + digits(d.whatsapp) + (d.whatsappMessage ? "?text=" + encodeURIComponent(d.whatsappMessage) : ""), "+" + digits(d.whatsapp)]);
    return L.slice(0, 4);
  }
  function logo(d, abs) {
    if (d.photo) return '<div class="logo"><img alt="" src="' + esc(abs ? abs(d.photo) : d.photo) + '"></div>';
    var words = String(d.company || d.name || "").replace(/[^\p{L}\s]/gu, "").trim().split(/\s+/);
    var ini = ((words[0] || "")[0] || "") + ((words[1] || "")[0] || "");
    return '<div class="logo"><svg viewBox="0 0 100 100"><polygon points="50,4 92,27 92,73 50,96 8,73 8,27" fill="none" stroke="currentColor" stroke-width="6"/>' +
      '<text x="50" y="62" text-anchor="middle" font-family="Montserrat,sans-serif" font-weight="800" font-size="32" fill="currentColor">' + esc(ini.toUpperCase()) + "</text></svg></div>";
  }
  // Full card HTML for design id. noLinks = picker thumbnails (no tappable links)
  function html(id, d, abs, noLinks) {
    var D = find(id), shapes = "";
    for (var i = 1; i <= D[3]; i++) shapes += '<div class="s s' + i + '"></div>';
    var ln = lines(d).map(function (l) {
      var ext = /^https?:/.test(l[1]) ? ' target="_blank" rel="noopener"' : "";
      return '<li><span class="ic"><svg viewBox="0 0 24 24">' + ICONS[l[0]] + "</svg></span>" +
        (noLinks ? "<a>" + esc(l[2]) + "</a>" : '<a href="' + esc(l[1]) + '"' + ext + ">" + esc(l[2]) + "</a>") + "</li>";
    }).join("");
    return '<div class="vc ' + D[2] + " " + D[0] + (D[4] ? " outline" : "") + '"><div class="in">' + shapes + logo(d, abs) +
      (d.company ? '<div class="co">' + esc(d.company) + "</div>" : "") +
      '<div class="who"><h2 class="nm">' + esc(d.name) + "</h2>" + (d.title ? '<p class="rl">' + esc(d.title) + "</p>" : "") + "</div>" +
      '<ul class="ln">' + ln + "</ul></div></div>";
  }
  var api = { DESIGNS: DESIGNS, html: html, find: find };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.CARD_DESIGNS = api;
})(this);
