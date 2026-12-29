// Regression tests for InfoReel 4.8 stability fixes (Node VM with mocks).
const fs = require("fs"), vm = require("vm"), assert = require("assert"), path = require("path");
const root = path.resolve(__dirname, "..");
const srcDir = path.join(root, "src");

function load(names, extra = {}) {
  const data = new Map(), toasts = [], calls = [];
  const mockSave = (p, v) => data.set(p, String(v));
  const mockPhase = () => {};
  const ctx = Object.assign({
    data, toasts, calls, job: "/job", PANEL: null, started: Date.now(),
    C: { root: "/root", home: "/termux" },
    VOICE_CFG: "/root/assets/voice.json",
    IMG_CFG: "/root/assets/image_mode.json",
    active: { key: "chatgpt", pkg: "com.openai.chatgpt", pkgs: ["com.openai.chatgpt"], name: "ChatGPT", save: /^(download|save)$/i },
    device: { width: 1080, height: 2400 },
    Date, Math, JSON, RegExp, Object, Array, String, Number, isFinite,
    files: {
      isFile: p => data.has(p), exists: p => data.has(p),
      read: p => data.get(p), write: (p, v) => data.set(p, String(v)),
      append: (p, v) => data.set(p, (data.get(p) || "") + String(v)),
      remove: p => data.delete(p), isDir: () => true, listDir: () => [],
      ensureDir: () => {}, getName: p => p.split("/").pop(), removeDir: () => true,
    },
    save: mockSave,
    readJson: (p, d) => data.has(p) ? JSON.parse(data.get(p)) : d,
    checkpoint: () => {}, phase: mockPhase, setBadge: () => {},
    toast: s => toasts.push(String(s)), log: () => {},
    fail: s => { throw Error(s); }, sleep: () => {},
    dialogs: { rawInput: () => null, confirm: () => true, alert: () => {} },
    storages: { create: () => ({ get: () => "", put: () => {}, remove: () => {} }) },
  }, extra);
  vm.createContext(ctx);
  for (const n of names) vm.runInContext(fs.readFileSync(path.join(srcDir, n + ".js"), "utf8"), ctx);
  // src/utils.js defines save()/phase() using Android java.io.File; restore VM mocks after loading.
  if (!extra.save) ctx.save = mockSave;
  if (!extra.phase) ctx.phase = mockPhase;
  return ctx;
}

function check(name, fn) { fn(); console.log("PASS", name); }

check("rebuildSceneSlots regenerates sibling sXX and sXXr slots for edited scene", () => {
  const c = load(["utils", "pipeline"]);
  const rebuilt = [];
  c.makeImage = (p, t) => rebuilt.push(t.prefix);
  c.slotSignature = (p, t) => "sig:" + t.prefix;
  const plan = { category: "NEWS", scenes: [{ line: "एक" }, { line: "दो" }] };
  const slots = [
    { i: 0, prefix: "/job/s01", panel: null },
    { i: 0, prefix: "/job/s01r", panel: { width: 1080, height: 600 } },
    { i: 1, prefix: "/job/s02", panel: null },
  ];
  c.rebuildSceneSlots(plan, slots, 0, slots[0], "job");
  assert.deepEqual(rebuilt, ["/job/s01", "/job/s01r"]);
  assert.equal(c.data.get("/job/s01.image.sig"), "sig:/job/s01");
  assert.equal(c.data.get("/job/s01r.image.sig"), "sig:/job/s01r");
});

check("editScene shows toast when narration lacks Devanagari or prompt too short", () => {
  const c = load(["utils", "pipeline"]);
  const plan = { scenes: [{ line: "यह हिंदी लाइन है", visual: "A detailed visual prompt", search_query: "test" }] };
  c.dialogs.rawInput = () => "Only English narration";
  assert.equal(c.editScene(plan, 0, true), false);
  assert.equal(plan.scenes[0].line, "यह हिंदी लाइन है");
  assert.match(c.toasts[0], /Devanagari/);

  const inputs = ["short", "test"];
  c.dialogs.rawInput = () => inputs.shift();
  assert.equal(c.editScene(plan, 0, false), false);
  assert.match(c.toasts[1], /12 characters/);
});

check("isCompletedTempFile cleans hash-named raw clips and metadata while keeping outputs", () => {
  const c = load(["menu"]);
  for (const name of [
    "ref_raw_abcdef123456.mp4", "ref_raw_123456abcdef.webm", "s01.tts.err",
    "s01.generated.json", "s01.frame.cfg.json", "s01.frame.result.json",
    "s01.image.sig", "s01.voice.sig", "s01.credit.txt", "s01.ocr.json",
    "encoding_ref.mp4", "ref_draft.json", "ref_probe.json", "ref_verify.json",
    ".download_menu_12345.png", "ocr.txt", "photo_ocr.txt", "s01.png", "s01.mp3",
  ]) assert.equal(c.isCompletedTempFile(name), true, "expected temp: " + name);
  for (const keep of [
    "final.mp4", "cover.jpg", "caption.txt", "youtube.txt", "instagram.txt",
    "facebook.txt", "plan.json", "article.txt", "source_url.txt", "reference.json",
    "progress.log", "cover_error.log",
  ]) assert.equal(c.isCompletedTempFile(keep), false, "must keep: " + keep);
});

check("parseDownloadMenuTsv handles extended labels and original", () => {
  const c = load(["floating", "utils", "capture"]);
  const hdr = "level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext";
  const rows = [
    hdr,
    "5\t1\t1\t1\t1\t1\t20\t40\t80\t20\t92\tDownload",
    "5\t1\t1\t1\t1\t2\t105\t40\t60\t20\t91\toriginal",
    "5\t1\t1\t1\t2\t1\t20\t70\t50\t20\t93\tCopy",
    "5\t1\t1\t1\t2\t2\t75\t70\t40\t20\t94\tlink",
  ].join("\n");
  const hit = c.parseDownloadMenuTsv(rows);
  assert(hit && hit.x === 92.5 && hit.y === 50);
});

check("triggerImageDownload dismisses open same-provider popup before fallback", () => {
  const rect = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b });
  const makeRect = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b, width: () => r - l, height: () => b - t, centerX: () => Math.round((l + r) / 2), centerY: () => Math.round((t + b) / 2) });
  const base = { pkg: "com.openai.chatgpt", bounds: rect(500, 400, 1030, 1600), id: 1, layer: 1, focused: false, active: false, type: 1, root: {} };
  const popup = { pkg: "com.openai.chatgpt", bounds: rect(700, 500, 1000, 800), id: 2, layer: 5, focused: true, active: true, type: 1, root: {} };
  let wins = [base];
  const c = load(["utils", "floating", "capture"], {
    currentPackage: () => "com.other",
    back: () => { c.calls.push("popup-back"); wins = [base]; return true; },
  });
  c.interactiveWindows = () => wins;
  c.editor = () => true;
  c.isViewerScreen = () => false;
  c.downloadMenuOCR = () => false;
  const more = { text: () => "", desc: () => "More options", id: () => "", bounds: () => makeRect(950, 420, 1010, 480), clickable: () => true };
  c.nodes = () => [more];
  c.tap = n => { if (n === more) { c.calls.push("open-menu"); wins = [base, popup]; return true; } return false; };
  c.waitDownloadAction = () => null;
  const res = c.triggerImageDownload({ x: 520, y: 420, w: 480, h: 500 }, false);
  assert.equal(res, false);
  assert.deepEqual(c.calls, ["open-menu", "popup-back"]);
});

check("analyzePhotoProvider reads scrolled/hidden provider nodes", () => {
  const c = load(["utils", "source"]);
  c.sharePhoto = () => true;
  let sentTag = "";
  c.send = msg => {
    const m = /request_id "([^"]+)"/.exec(msg);
    sentTag = m ? m[1] : "";
  };
  c.providerPollReady = () => true;
  c.providerNodes = includeHidden => includeHidden
    ? [{ desc: () => JSON.stringify({ request_id: sentTag, photo_type: "news", text: "Headline", seen: "Poster" }), text: () => "" }]
    : [];
  const res = c.analyzePhotoProvider();
  assert(res && res.photo_type === "news" && res.text === "Headline");
});

check("applyNarrationReferenceTiming guards null end_time and toasts on overflow option 0", () => {
  const picks = [0, -1];
  const c = load(["utils", "reference"], {
    sheet: () => picks.shift(),
  });
  c.data.set("/job/reference.json", JSON.stringify({ approved: true, selected_duration: 12, reel_start: null, timing_mode: "narration", approved_config: { input: "/v.mp4", start_time: 1, end_time: null } }));
  c.runHelper = () => ({ fps: 25, total: 10, scenes: [{ start: 0 }] });
  const plan = { scenes: [{ line: "परीक्षण" }] };
  assert.throws(() => c.applyNarrationReferenceTiming(plan), /Paused/);
  assert.match(c.toasts[0], /correction options/);

  const picks2 = [2, 0];
  let captured = null;
  const c2 = load(["utils", "reference"], { sheet: () => picks2.shift() });
  c2.data.set("/job/reference.json", JSON.stringify({ approved: true, selected_duration: 12, reel_start: null, timing_mode: "narration", approved_config: { input: "/v.mp4", start_time: 1, end_time: null } }));
  c2.runHelper = () => ({ fps: 25, total: 10, scenes: [{ start: 0 }] });
  c2.invalidateReferenceImages = () => {};
  c2.previewReference = cfg => {
    captured = cfg;
    c2.data.set("/job/reference.json", JSON.stringify({ approved: true, selected_duration: 10, reel_start: 0, timing_mode: "manual", approved_config: cfg }));
    return "approved";
  };
  c2.applyNarrationReferenceTiming(plan);
  assert(captured && captured.end_time > 1 && captured.end_time <= 11.1, "bad end_time: " + JSON.stringify(captured));
});

check("sanitizeLog redacts keys, bearer tokens, and URL queries", () => {
  const c = load(["utils"]);
  c.data.set("/root/assets/voice.json", JSON.stringify({ sarvam_key: "secret-abc-123" }));
  const out = c.sanitizeLog("Err secret-abc-123 Bearer tok999 https://example.com/a?key=xyz#frag");
  assert(!out.includes("secret-abc-123"));
  assert(!out.includes("tok999"));
  assert(!out.includes("key=xyz"));
  assert(out.includes("[REDACTED]"));
});

check("main.js matches build.py concatenation order", () => {
  const order = "config ui sheet floating utils settings images source provider reference plan capture voice pipeline menu boot".split(" ");
  const expected = order.map(n => fs.readFileSync(path.join(srcDir, n + ".js"), "utf8")).join("");
  const actual = fs.readFileSync(path.join(root, "main.js"), "utf8");
  assert.equal(actual, expected, "main.js is out of sync with src/ — run: python build.py");
});
