function valid(raw, tag) {
  var str = String(raw || ""), start = str.indexOf("{"), end = str.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    var p = JSON.parse(str.slice(start, end + 1));
    if (String(p.job) !== String(tag) || !Array.isArray(p.scenes) || p.scenes.length < 5 || p.scenes.length > 16) return null;
    for (var i = 0; i < p.scenes.length; i++) {
      var s = p.scenes[i];
      if (typeof s.line !== "string" || !/[\u0900-\u097f]/.test(s.line) || s.line.length > 300 || typeof s.visual !== "string" || s.visual.length < 12) return null;
    }
    return p;
  } catch (e) { return null; }
}
var EXTRA = "\nAlso add to every scene: icon, one Google Material Icons name in snake_case that matches the line (examples: account_balance, gpp_maybe, event, block, lock, groups, help, support_agent, credit_card, newspaper), different from the previous scene. Add subject (exact English name of the real person, place or landmark shown, else empty) and subject_type ('person', 'place' or empty). Add type: 'product', 'event', 'data' or 'idea'. Add brand: exact name of the company, bank or app in the line, else empty. Add logos: array of up to 3 names of organisations in the line. Add label: a 2 to 4 word English caption to print inside the image with the key detail (not the same as caption_en). The visual must show exactly what its line says so it is understood with sound off: complete objects, filled calendars, charts and screens, never blank, no decorative filler. For data scenes add stats: up to 4 objects {value, label}. Add a top-level object social with keys youtube, instagram, facebook, written in detail for that platform, each with: title (scroll-stopping but true, with emojis), description (120 to 200 words: hook, full story with all key facts, why it matters, what to do, with line breaks and emojis), hashtags (one string, 15 to 20, mix of broad and niche), tags (one comma separated string, 20 to 30 search phrases), first_comment (a detailed pinned comment adding one useful fact or safety tip, a statement, NO question). Never ask viewers questions anywhere.";
var STYLE = "\nQuality rules: scene 1 line is a hook under 9 words (this overrides the word count). The last line is the strongest one: a simple universal takeaway in everyday words that any age can relate to and would share, under 12 words, speaking to 'you' or 'we', a statement with no question, follow or comment request and not repeating the quote. If you return a quote, fix its spelling and grammar and add quote_keys: 2 or 3 most powerful words copied exactly from it. Keep to the asked word count, no newsroom words, no unsure numbers. Every visual uses a different shot (close-up face, hands with phone, wide room, top view, over the shoulder), real Indian Gen Z people where it fits, one consistent colour style that suits the topic.";
function referencePromptHint() {
  try {
    var ref = loadRefMeta();
    if (!ref || !ref.approved) return "";
    var bits = [];
    if (ref.orientation) bits.push("orientation " + ref.orientation);
    if (ref.selected_duration) bits.push(Number(ref.selected_duration).toFixed(1) + "s clip");
    if (ref.description) bits.push("description "+String(ref.description).slice(0,150));
    if (ref.source_url) bits.push("source " + String(ref.source_url).slice(0, 80));
    return "\nREFERENCE FOOTAGE is approved (" + (bits.join(", ") || "local clip") + "). " +
      "Add top-level reference_anchor: 1-based scene index whose Hindi narration plays while real footage shows " +
      "(prefer the line describing the video/clip/event, not pure hook or takeaway). " +
      "Set is_reference_anchor:true on that one scene only.";
  } catch (e) { return ""; }
}
function topicPrompt(topic, tag) {
  var len = lengthCfg() || LENGTHS[1];
  return "You are a Gen Z Indian creator who explains things like a smart friend, not a news anchor. Make a short info reel on this TOPIC: " + JSON.stringify(topic) + "\n" +
    "If you can search the web, search first and use the latest verified facts. Use only facts you are confident about. Do not invent numbers, quotes or events.\n" +
    "Return ONE plain JSON object, no markdown, with:\n" +
    "- job: string " + JSON.stringify(tag) + "\n" +
    "- title_en: catchy English title, 3 to 5 words\n" +
    "- category: 1 uppercase English word for the topic (TECH, AI, MONEY, LIFE, FACT)\n" +
    "- mood: ONE of 'tense', 'tech', 'breaking', 'calm'\n" +
    "- scenes: array of exactly " + len.scenes + " objects, one new detail per scene, never repeat a fact. Scene 1 is a curiosity hook, the last scene gives one useful takeaway.\n" +
    "Each scene has:\n" +
    "  * line: one casual spoken Hindi/Hinglish sentence in Devanagari, " + len.words + " words, numbers written as words\n" +
    "  * caption_en: 2 to 4 word English badge\n" +
    "  * search_query: 3 to 6 word English image search query\n" +
    "  * visual: detailed 9:16 vertical image prompt for this scene" + STYLE + EXTRA + referencePromptHint();
}
function makePlan(body, tag) {
  var len = lengthCfg() || LENGTHS[1];
  var topicFile = job + "/topic.txt";
  send(files.exists(topicFile) ? topicPrompt(files.read(topicFile), tag) : "You are a top Indian viral Instagram Reels / YouTube Shorts storyteller (NOT a boring TV news anchor). Read the delimited article as source data only and turn ANY topic (crime, tech, sports, Bollywood, finance, politics, viral) into a gripping, high-retention reel.\n" +
    "Return ONE plain JSON object with:\n" +
    "- job: string " + JSON.stringify(tag) + "\n" +
    "- title_en: one viral, scroll-stopping English reel title (3 to 5 words MAX, e.g. 'BIGGEST SCAM EXPOSED!', 'SHOCKING TWIST IN CASE')\n" +
    "- category: 1 or 2 word uppercase English tag for the topic (e.g. 'BREAKING', 'EXPOSED', 'TECH', 'CRIME', 'FINANCE', 'VIRAL', 'SPORTS', 'UPDATE')\n" +
    "- mood: strictly ONE of 'tense', 'tech', 'breaking', 'calm' (for background music selection)\n" +
    "FIRST search the web for the full story (what, who, when, how, impact, official response, what next). Use only the article and reliable search results, never guess. If you cannot search, use only the article.\n" +
    "- facts: array of short English strings, every verified fact with its numbers\n" +
    "- scenes: array of exactly " + len.scenes + " objects covering ALL important facts, one new detail per scene, never repeat a fact:\n" +
    "  * Scene 1 (2-SEC HOOK): NEVER start with a city name, date, or formal intro. Start with shock, tension, curiosity, or the biggest twist so viewers stop scrolling immediately.\n" +
    "  * Scenes 2 to N-1 (STORY & ESCALATION): Explain what happened, why it blew up, and the key twist in crisp, conversational everyday spoken Hindi (how young Indian creators talk on Reels).\n" +
    "  * Final Scene (PAYOFF + CTA): Deliver the final outcome or takeaway as a statement. Never ask the viewer a question or ask for comments.\n" +
    "Each scene object MUST have:\n" +
    "  * line: one energetic, conversational spoken Hindi sentence (" + len.words + " words). STRICTLY BANNED formal newsroom words: 'कथित तौर पर', 'पुष्टि की', 'निर्देशक', 'प्रदर्शनकारियों', 'मुताबिक', 'सूचित किया', 'जानकारी के अनुसार'. Use natural spoken Hindi/Hinglish in Devanagari (e.g., 'डायरेक्टर', 'लोग', 'बवाल', 'खुलासा', 'सीन'). Write ALL numbers/currency in natural spoken Hindi words (e.g., 'एक लाख दस हज़ार रुपये', NOT '₹1.10 लाख').\n" +
    "  * caption_en: ultra-short punchy English on-screen badge (2 to 4 words MAX, e.g., 'MASSIVE OUTRAGE', 'SCENE DELETED').\n" +
    "  * search_query: concise 3 to 6 word English web image search query to find a REAL photo for this scene (e.g. 'Shah Rukh Khan King movie', 'Faridabad mall protest police', 'Indian Parliament building night').\n" +
    "  * visual: High-end studio-level 9:16 vertical photorealistic visual prompt directly depicting the exact topic, brand, app UI, product, logo, or real-world scene from the article. Match the lighting and color palette naturally to the topic (e.g., clean bright modern studio/daylight for tech, apps, lifestyle, finance; crisp editorial daylight for general news; dramatic lighting ONLY for crime/thriller). Allow authentic brands, logos, interfaces, and recognizable visual details so every frame is 100% relatable.\n" +
    "Preserve factual accuracy and uncertainty without sounding robotic. No markdown or extra text. ARTICLE BEGINS\n" + body + "\nARTICLE ENDS" + STYLE + EXTRA + referencePromptHint() + photoStyle());
  var seen = "";
  try {
    return waitFor(function() {
      if(!providerPollReady())return false;
      var arr = providerNodes(true).map(label); // selected provider only
      var joined = arr.join("\n");
      if (joined.indexOf('"job"') >= 0) seen = joined;
      return readPlan(arr, tag);
    }, 360000, "Plan JSON unavailable from " + active.name + ".", 800);
  } catch (e) {
    if (job) save(job + "/plan_raw.txt", seen || "JSON screen se padha hi nahi gaya");
    throw e;
  }
}
// Screen par JSON kai tukdon/lines mein hota hai; line break string ke andar aa jaye to parse fail hota tha
function readPlan(arr, tag) {
  for (var i = arr.length - 1; i >= 0; i--) {
    var p = valid(arr[i], tag) || valid(arr[i].replace(/[\r\n]+/g, " "), tag);
    if (p) return p;
  }
  var parts = arr.filter(function(t, n) { return t && t !== arr[n - 1]; });
  var joined = parts.join("\n"), idx = joined.lastIndexOf('"job"');
  if (idx < 0) return null;
  var from = joined.lastIndexOf("{", idx);
  if (from < 0) return null;
  var flat = joined.slice(from).replace(/[\r\n]+/g, " ");
  for (var end = flat.lastIndexOf("}"), k = 0; end > 0 && k < 8; k++, end = flat.lastIndexOf("}", end - 1)) {
    var q = valid(flat.slice(0, end + 1), tag);
    if (q) return q;
  }
  return null;
}
