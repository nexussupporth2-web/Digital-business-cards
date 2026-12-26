/* List of all "Follow" links – used by the card page, the Edit Card page and the server.
   Each entry: [key, name shown, group, how a username becomes a link]
   "{u}" = the username typed by the owner. null = owner must paste the full link,
   or (for ID-only apps like WeChat) the ID is shown on the card and copied on tap. */
(function (root) {
  var GROUPS = ["Chat apps", "Social media", "Professional & work", "Video, music & podcasts", "Shopping & marketplaces", "Business listings & reviews"];
  var LIST = [
    // Chat apps
    ["telegram", "Telegram", 0, "https://t.me/{u}"],
    ["messenger", "Messenger", 0, "https://m.me/{u}"],
    ["signal", "Signal", 0, "signal"],
    ["viber", "Viber", 0, "viber"],
    ["wechat", "WeChat", 0, null],
    ["line", "LINE", 0, "https://line.me/ti/p/~{u}"],
    ["kakaotalk", "KakaoTalk", 0, null],
    ["zalo", "Zalo", 0, "https://zalo.me/{u}"],
    ["discord", "Discord", 0, "https://discord.gg/{u}"],
    ["whatsappChannel", "WhatsApp Channel", 0, null],
    // Social media
    ["instagram", "Instagram", 1, "https://instagram.com/{u}"],
    ["facebook", "Facebook", 1, "https://facebook.com/{u}"],
    ["x", "X (Twitter)", 1, "https://x.com/{u}"],
    ["threads", "Threads", 1, "https://www.threads.net/@{u}"],
    ["snapchat", "Snapchat", 1, "https://snapchat.com/add/{u}"],
    ["tiktok", "TikTok", 1, "https://www.tiktok.com/@{u}"],
    ["pinterest", "Pinterest", 1, "https://pinterest.com/{u}"],
    ["reddit", "Reddit", 1, "https://www.reddit.com/user/{u}"],
    ["tumblr", "Tumblr", 1, "https://{u}.tumblr.com"],
    ["bluesky", "Bluesky", 1, "https://bsky.app/profile/{u}"],
    ["mastodon", "Mastodon", 1, "mastodon"],
    ["quora", "Quora", 1, "https://www.quora.com/profile/{u}"],
    ["sharechat", "ShareChat", 1, "https://sharechat.com/profile/{u}"],
    ["moj", "Moj", 1, "https://mojapp.in/@{u}"],
    ["josh", "Josh", 1, null],
    ["vk", "VK", 1, "https://vk.com/{u}"],
    ["weibo", "Weibo", 1, "https://weibo.com/{u}"],
    ["xiaohongshu", "Xiaohongshu (RED)", 1, null],
    ["douyin", "Douyin", 1, null],
    // Professional & work
    ["linkedin", "LinkedIn", 2, "https://www.linkedin.com/in/{u}"],
    ["xing", "XING", 2, "https://www.xing.com/profile/{u}"],
    ["github", "GitHub", 2, "https://github.com/{u}"],
    ["behance", "Behance", 2, "https://www.behance.net/{u}"],
    ["dribbble", "Dribbble", 2, "https://dribbble.com/{u}"],
    ["medium", "Medium", 2, "https://medium.com/@{u}"],
    ["substack", "Substack", 2, "https://{u}.substack.com"],
    ["upwork", "Upwork", 2, null],
    ["fiverr", "Fiverr", 2, "https://www.fiverr.com/{u}"],
    ["calendly", "Calendly (book a meeting)", 2, "https://calendly.com/{u}"],
    ["linktree", "Linktree", 2, "https://linktr.ee/{u}"],
    // Video, music & podcasts
    ["youtube", "YouTube", 3, "https://youtube.com/@{u}"],
    ["vimeo", "Vimeo", 3, "https://vimeo.com/{u}"],
    ["twitch", "Twitch", 3, "https://www.twitch.tv/{u}"],
    ["bilibili", "Bilibili", 3, null],
    ["spotify", "Spotify", 3, null],
    ["appleMusic", "Apple Music / Podcasts", 3, null],
    ["soundcloud", "SoundCloud", 3, "https://soundcloud.com/{u}"],
    ["jiosaavn", "JioSaavn", 3, null],
    // Shopping & marketplaces
    ["amazon", "Amazon Store", 4, null],
    ["flipkart", "Flipkart", 4, null],
    ["meesho", "Meesho", 4, null],
    ["etsy", "Etsy", 4, "https://www.etsy.com/shop/{u}"],
    ["ebay", "eBay", 4, "https://www.ebay.com/usr/{u}"],
    ["indiamart", "IndiaMART", 4, null],
    // Business listings & reviews
    ["googleBusiness", "Google Business Profile", 5, null],
    ["justdial", "Justdial", 5, null],
    ["zomato", "Zomato", 5, null],
    ["swiggy", "Swiggy", 5, null],
    ["tripadvisor", "Tripadvisor", 5, null],
    ["yelp", "Yelp", 5, null],
    ["trustpilot", "Trustpilot", 5, "https://www.trustpilot.com/review/{u}"]
  ];
  // Icon colour + Simple Icons name (https://simpleicons.org). If an icon can't load,
  // a coloured circle with the first letter is shown instead.
  var ICON = {
    telegram:["26A5E4","telegram"], messenger:["0866FF","messenger"], signal:["3A76F0","signal"], viber:["7360F2","viber"],
    wechat:["07C160","wechat"], line:["00C300","line"], kakaotalk:["FFCD00","kakaotalk"], zalo:["0068FF","zalo"],
    discord:["5865F2","discord"], whatsappChannel:["25D366","whatsapp"],
    instagram:["E4405F","instagram"], facebook:["0866FF","facebook"], x:["000000","x"], threads:["000000","threads"],
    snapchat:["FFFC00","snapchat"], tiktok:["000000","tiktok"], pinterest:["BD081C","pinterest"], reddit:["FF4500","reddit"],
    tumblr:["36465D","tumblr"], bluesky:["0285FF","bluesky"], mastodon:["6364FF","mastodon"], quora:["B92B27","quora"],
    sharechat:["F5A623","sharechat"], moj:["F5167E","moj"], josh:["FF2D55","josh"], vk:["0077FF","vk"],
    weibo:["E6162D","sinaweibo"], xiaohongshu:["FF2442","xiaohongshu"], douyin:["000000","tiktok"],
    linkedin:["0A66C2","linkedin"], xing:["006567","xing"], github:["181717","github"], behance:["1769FF","behance"],
    dribbble:["EA4C89","dribbble"], medium:["000000","medium"], substack:["FF6719","substack"], upwork:["6FDA44","upwork"],
    fiverr:["1DBF73","fiverr"], calendly:["006BFF","calendly"], linktree:["43E55E","linktree"],
    youtube:["FF0000","youtube"], vimeo:["1AB7EA","vimeo"], twitch:["9146FF","twitch"], bilibili:["00A1D6","bilibili"],
    spotify:["1ED760","spotify"], appleMusic:["FA243C","applemusic"], soundcloud:["FF5500","soundcloud"], jiosaavn:["2BC5B4","jiosaavn"],
    amazon:["FF9900","amazon"], flipkart:["2874F0","flipkart"], meesho:["570A57","meesho"], etsy:["F16521","etsy"],
    ebay:["E53238","ebay"], indiamart:["2E3192","indiamart"],
    googleBusiness:["4285F4","googlemaps"], justdial:["FF6600","justdial"], zomato:["E23744","zomato"], swiggy:["FC8019","swiggy"],
    tripadvisor:["34E0A1","tripadvisor"], yelp:["FF1A1A","yelp"], trustpilot:["00B67A","trustpilot"]
  };
  function isLight(hex) {
    var n = parseInt(hex, 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 170;
  }
  // Round coloured icon. Uses inline icon shapes when window.SI_LIB is present, otherwise loads the icon from the CDN.
  function iconHtml(entry) {
    var ic = ICON[entry[0]] || ["666666", ""], hex = ic[0], light = isLight(hex);
    var letter = entry[1].replace(/[^A-Za-z]/g, "").charAt(0).toUpperCase();
    var cls = "si" + (light ? " lt" : "");
    var style = 'style="background:#' + hex + '" data-m="' + letter + '"';
    var lib = (typeof window !== "undefined") && window.SI_LIB;
    if (lib) {
      var o = lib["si" + ic[1].charAt(0).toUpperCase() + ic[1].slice(1)];
      if (o && o.path) return '<span class="' + cls + '" ' + style + '><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="' + (light ? "#111" : "#fff") + '" d="' + o.path + '"/></svg></span>';
      return '<span class="' + cls + ' mono" ' + style + "></span>";
    }
    if (!ic[1]) return '<span class="' + cls + ' mono" ' + style + "></span>";
    return '<span class="' + cls + '" ' + style + '><img alt="" loading="lazy" src="https://cdn.jsdelivr.net/npm/simple-icons@13/icons/' + ic[1] +
      '.svg" onerror="this.parentNode.classList.add(\'mono\');this.remove()"></span>';
  }

  // Turns what the owner typed into a link. Returns "" when it cannot be a link (ID-only apps).
  function toUrl(entry, value) {
    var v = String(value || "").trim();
    if (!v) return "";
    if (/^https?:\/\//i.test(v)) return v;
    if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(v)) return "https://" + v;
    var rule = entry[3], u = v.replace(/^@/, "");
    if (!rule) return "";
    if (rule === "signal") return /^\+?[\d\s-]{8,}$/.test(v) ? "https://signal.me/#p/+" + v.replace(/\D/g, "") : "";
    if (rule === "viber") return /^\+?[\d\s-]{8,}$/.test(v) ? "viber://chat?number=%2B" + v.replace(/\D/g, "") : "";
    if (rule === "mastodon") { var m = /^@?([^@\s]+)@([^@\s]+)$/.exec(v); return m ? "https://" + m[2] + "/@" + m[1] : ""; }
    if (/\s/.test(u)) return "";
    return rule.replace("{u}", encodeURIComponent(u).replace(/%2F/gi, "/"));
  }

  var api = { GROUPS: GROUPS, LIST: LIST, toUrl: toUrl, iconHtml: iconHtml, ICON: ICON };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SOCIAL = api;
})(this);
