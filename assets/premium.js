/* 25 Premium card styles: [id, name, top layout, buttons] */
(function (root) {
  var LIST = [
    ["p1", "Sunset Retail", "classic", "grid"],
    ["p2", "Corporate Navy", "classic", "grid"],
    ["p3", "Midnight Gold", "classic", "grid"],
    ["p4", "Fashion Founder", "overlay", "pills"],
    ["p5", "Designer Portfolio", "portrait", "list"],
    ["p6", "Bold Producer", "overlay", "grid"],
    ["p7", "Creative Mono", "left", "pills"],
    ["p8", "Attorney", "split", "list"],
    ["p9", "Physician", "left", "list"],
    ["p10", "Calm Therapist", "portrait", "pills"],
    ["p11", "Real Estate Agent", "overlay", "list"],
    ["p12", "Uni-colour CEO", "split", "grid"],
    ["p13", "Financial Advisor", "classic", "list"],
    ["p14", "Educator", "left", "grid"],
    ["p15", "Restaurant Owner", "overlay", "pills"],
    ["p16", "Fitness Coach", "portrait", "grid"],
    ["p17", "Sales Director", "split", "pills"],
    ["p18", "Tech & IT", "left", "list"],
    ["p19", "Photographer", "overlay", "grid"],
    ["p20", "Salon & Beauty", "portrait", "pills"],
    ["p21", "Event Planner", "classic", "pills"],
    ["p22", "Consultant", "split", "list"],
    ["p23", "Architect", "left", "grid"],
    ["p24", "Jeweller", "portrait", "list"],
    ["p25", "Wedding Planner", "overlay", "pills"]
  ];
  var OLD = { retail: "p1", corporate: "p2", creative: "p3" };
  function find(id) { id = OLD[id] || id; for (var i = 0; i < LIST.length; i++) if (LIST[i][0] === id) return LIST[i]; return LIST[0]; }
  /* Card sections the owner can move up/down and rename: [key, block id, default heading] */
  var SECTIONS = [
    ["about", "aboutBlock", "About"], ["services", "servicesBlock", "Services"], ["address", "addressBlock", "Address"],
    ["hours", "hoursBlock", "Store Hours"], ["links", "linksBlock", "Quick Links"], ["video", "videoBlock", "Video"],
    ["showcase", "showcaseBlock", "Showcase"], ["gallery", "galleryBlock", "Gallery"], ["testi", "testiBlock", "What customers say"],
    ["cert", "certBlock", "Certificates & Awards"], ["brochure", "brochureBlock", "Brochure"], ["enquiry", "enquiryBlock", "Send an enquiry"],
    ["notes", "notesBlock", "Notes"], ["social", "socialBlock", "Follow"]
  ];
  /* Older cards had one gallery (list of photos) and one notes text – turn them into the new lists */
  function normalize(d) {
    d = d || {};
    if (!Array.isArray(d.galleries)) d.galleries = (d.gallery && d.gallery.length) ? [{ id: "main", photos: d.gallery.map(function (u) { return { url: u, text: "" }; }) }] : [];
    if (!Array.isArray(d.notesList)) d.notesList = d.notes ? [{ id: "main", text: d.notes }] : [];
    if (!Array.isArray(d.dividers)) d.dividers = [];
    var T = d.titles = d.titles || {}, map = { gallery: "g_main", notes: "n_main" };
    Object.keys(map).forEach(function (k) { if (T[k] && !T[map[k]]) T[map[k]] = T[k]; delete T[k]; });
    if (Array.isArray(d.order)) d.order = d.order.map(function (k) { return map[k] || k; });
    delete d.gallery; delete d.notes;
    return d;
  }
  // Every section of this card in default order: [key, block id or "", default heading, kind]
  function allSections(d) {
    var out = [];
    SECTIONS.forEach(function (x) {
      if (x[0] === "gallery") (d.galleries || []).forEach(function (g, i) { out.push(["g_" + g.id, "", "Gallery" + (i ? " " + (i + 1) : ""), "gallery", g]); });
      else if (x[0] === "notes") (d.notesList || []).forEach(function (n, i) { out.push(["n_" + n.id, "", "Notes" + (i ? " " + (i + 1) : ""), "notes", n]); });
      else out.push([x[0], x[1], x[2], "fixed"]);
    });
    (d.dividers || []).forEach(function (v) { out.push(["d_" + v.id, "", "Separator", "divider", v]); });
    return out;
  }
  function ordered(d) {   // saved order first; anything new goes in next to its normal neighbour
    var all = allSections(d), keys = all.map(function (x) { return x[0]; }), out = [];
    (d.order || []).forEach(function (k) { if (keys.indexOf(k) >= 0 && out.indexOf(k) < 0) out.push(k); });
    keys.forEach(function (k, i) {
      if (out.indexOf(k) >= 0) return;
      var at = 0;
      for (var j = i - 1; j >= 0; j--) { var p = out.indexOf(keys[j]); if (p >= 0) { at = p + 1; break; } }
      out.splice(at, 0, k);
    });
    return out.map(function (k) { return all[keys.indexOf(k)]; });
  }
  var api = { LIST: LIST, find: find, SECTIONS: SECTIONS, normalize: normalize, ordered: ordered };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PREMIUM = api;
})(this);
