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
  function ordered(order) {   // saved order first, then any missing sections in default order
    var keys = SECTIONS.map(function (x) { return x[0]; }), out = [];
    (order || []).forEach(function (k) { if (keys.indexOf(k) >= 0 && out.indexOf(k) < 0) out.push(k); });
    keys.forEach(function (k) { if (out.indexOf(k) < 0) out.push(k); });
    return out.map(function (k) { return SECTIONS[keys.indexOf(k)]; });
  }
  var api = { LIST: LIST, find: find, SECTIONS: SECTIONS, ordered: ordered };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PREMIUM = api;
})(this);
