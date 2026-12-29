// --- Studio Branding (@handle & Default Category) ---
function loadBrandCfg() {
  var snapshot=busy&&job?readJson(job+"/brand.snapshot.json",null):null; if(snapshot)return snapshot;
  var def = { handle: "", default_category: "BREAKING" };
  if (files.exists(BRAND_CFG)) {
    try {
      var saved = JSON.parse(files.read(BRAND_CFG));
      if (saved && typeof saved === "object") {
        if (typeof saved.handle === "string") def.handle = saved.handle;
        if (typeof saved.default_category === "string") def.default_category = saved.default_category;
      }
    } catch (e) {}
  }
  return def;
}
function saveBrandCfg(cfg) {
  files.ensureDir(C.root + "/assets/");
  save(BRAND_CFG, JSON.stringify(cfg, null, 2));
}
function brandSettingsMenu() {
  var cfg = loadBrandCfg();
  var hHint = cfg.handle ? cfg.handle : "OFF";
  var c = sheet("Studio Branding (" + hHint + ")", [
    "Set Channel @handle Watermark [" + hHint + "]",
    "Clear @handle Watermark",
    "Default Category Badge [" + cfg.default_category + "]"
  ]);
  if (c === 0) {
    var h = dialogs.rawInput("Enter @handle (e.g. @YourChannel). Note: assets/logo.png overrides text handle.", cfg.handle || "@");
    if (h !== null) {
      cfg.handle = h.trim();
      saveBrandCfg(cfg);
      toast(cfg.handle ? ("Handle set: " + cfg.handle) : "Handle cleared");
    }
  } else if (c === 1) {
    cfg.handle = "";
    saveBrandCfg(cfg);
    toast("Watermark handle cleared");
  } else if (c === 2) {
    var cat = dialogs.rawInput("Default Category Tag (e.g. BREAKING, EXPOSED, TECH, UPDATE)", cfg.default_category || "BREAKING");
    if (cat !== null && cat.trim()) {
      cfg.default_category = cat.trim().toUpperCase().slice(0, 16);
      saveBrandCfg(cfg);
      toast("Default Category: " + cfg.default_category);
    }
  }
}

// --- Voice Settings (Sarvam AI / ElevenLabs / Edge TTS / Native TTS) ---
function loadVoiceCfg() {
  var snapshot=busy&&job?readJson(job+"/voice.snapshot.json",null):null; if(snapshot)return snapshot;
  var def = {
    engine: "sarvam",
    voice_speed: 1.12,
    sarvam_key: "",
    sarvam_model: "bulbul:v3",
    sarvam_speaker: "shubh",
    sarvam_pace: 1.12,
    elevenlabs_key: "",
    elevenlabs_voice: "pNInz6obpgDQGcFmaJgB",
    elevenlabs_model: "eleven_multilingual_v2",
    edge_voice: "hi-IN-MadhurNeural",
    edge_rate: "+12%"
  };
  if (files.exists(VOICE_CFG)) {
    try {
      var saved = JSON.parse(files.read(VOICE_CFG));
      for (var k in saved) def[k] = saved[k];
    } catch (e) {}
  }
  return def;
}
function saveVoiceCfg(cfg) {
  files.ensureDir(C.root + "/assets/");
  save(VOICE_CFG, JSON.stringify(cfg, null, 2));
}
function applySpeedToCfg(cfg, val) {
  var sp = Math.max(0.75, Math.min(1.45, Number(val) || 1.12));
  sp = Math.round(sp * 100) / 100;
  cfg.voice_speed = sp;
  cfg.sarvam_pace = sp;
  var pct = Math.round((sp - 1) * 100);
  cfg.edge_rate = (pct >= 0 ? "+" : "") + pct + "%";
  saveVoiceCfg(cfg);
  toast("Voice Speed set to " + sp.toFixed(2) + "x (" + cfg.edge_rate + ")");
}
function voiceSpeedMenu() {
  var cfg = loadVoiceCfg();
  var cur = Number(cfg.voice_speed || 1.12).toFixed(2) + "x";
  var s = sheet("Voiceover Speed (Current: " + cur + ")", [
    "0.90x — Slow / Deep Storytelling",
    "1.00x — Normal Natural Pace",
    "1.12x — Crisp Viral Reel (Default)",
    "1.20x — Fast High-Energy",
    "1.30x — Super Fast Shorts",
    "Custom Speed (0.75 to 1.45)"
  ]);
  if (s === 0) applySpeedToCfg(cfg, 0.90);
  else if (s === 1) applySpeedToCfg(cfg, 1.00);
  else if (s === 2) applySpeedToCfg(cfg, 1.12);
  else if (s === 3) applySpeedToCfg(cfg, 1.20);
  else if (s === 4) applySpeedToCfg(cfg, 1.30);
  else if (s === 5) {
    var raw = dialogs.rawInput("Enter voice speed (e.g. 0.95, 1.05, 1.15, 1.25)", String(cfg.voice_speed || 1.12));
    if (raw !== null && raw.trim()) {
      var parsed = parseFloat(raw.trim());
      if (isNaN(parsed) || parsed < 0.75 || parsed > 1.45) {
        toast("Please enter a number between 0.75 and 1.45");
      } else {
        applySpeedToCfg(cfg, parsed);
      }
    }
  }
}
function voiceSettingsMenu() {
  var cfg = loadVoiceCfg();
  var sHint = cfg.sarvam_key ? ("..." + cfg.sarvam_key.slice(-5)) : "NOT SET";
  var eHint = cfg.elevenlabs_key ? ("..." + cfg.elevenlabs_key.slice(-5)) : "NOT SET";
  var spHint = Number(cfg.voice_speed || 1.12).toFixed(2) + "x";
  var c = sheet("Voice Engine (" + cfg.engine.toUpperCase() + " · " + spHint + ")", [
    "Voiceover Speed [" + spHint + "]",
    "Sarvam AI — Shubh (Male Hindi, auto-fallback Edge)",
    "Sarvam AI — Priya (Female Hindi, auto-fallback Edge)",
    "ElevenLabs API (Auto-fallback to Edge TTS)",
    "Edge TTS — Madhur (Male News Anchor, Free)",
    "Edge TTS — Swara (Female News Anchor, Free)",
    "Native Android TTS (Offline Backup)",
    "Change Sarvam AI API Key [" + sHint + "]",
    "Change Sarvam AI Speaker [" + cfg.sarvam_speaker + "]",
    "Change ElevenLabs API Key [" + eHint + "]",
    "Change ElevenLabs Voice ID"
  ]);
  if (c === 0) {
    voiceSpeedMenu();
  } else if (c === 1) {
    cfg.engine = "sarvam";
    cfg.sarvam_model = "bulbul:v3";
    cfg.sarvam_speaker = "shubh";
    saveVoiceCfg(cfg);
    toast("Voice: Sarvam AI Shubh (Male)");
  } else if (c === 2) {
    cfg.engine = "sarvam";
    cfg.sarvam_model = "bulbul:v3";
    cfg.sarvam_speaker = "priya";
    saveVoiceCfg(cfg);
    toast("Voice: Sarvam AI Priya (Female)");
  } else if (c === 3) {
    cfg.engine = "elevenlabs";
    saveVoiceCfg(cfg);
    toast("Voice: ElevenLabs (auto-fallback Edge)");
  } else if (c === 4) {
    cfg.engine = "edge";
    cfg.edge_voice = "hi-IN-MadhurNeural";
    saveVoiceCfg(cfg);
    toast("Voice: Edge Madhur (Male)");
  } else if (c === 5) {
    cfg.engine = "edge";
    cfg.edge_voice = "hi-IN-SwaraNeural";
    saveVoiceCfg(cfg);
    toast("Voice: Edge Swara (Female)");
  } else if (c === 6) {
    cfg.engine = "native";
    saveVoiceCfg(cfg);
    toast("Voice: Native Android TTS");
  } else if (c === 7) {
    var sk = dialogs.rawInput("Paste Sarvam AI API Key (api-subscription-key)", cfg.sarvam_key || "");
    if (sk !== null && sk.trim()) {
      cfg.sarvam_key = sk.trim();
      cfg.engine = "sarvam";
      saveVoiceCfg(cfg);
      toast("Sarvam AI API Key save ho gayi!");
    }
  } else if (c === 8) {
    var sp = dialogs.rawInput("Sarvam Speaker (bulbul:v3: shubh, priya, aditya, ritu, rohan, simran, kabir)", cfg.sarvam_speaker || "shubh");
    if (sp !== null && sp.trim()) {
      cfg.sarvam_speaker = sp.trim().toLowerCase();
      cfg.sarvam_model = cfg.sarvam_speaker.indexOf("_") >= 0 ? "bulbul:v4-flash" : "bulbul:v3";
      saveVoiceCfg(cfg);
      toast("Sarvam Speaker: " + cfg.sarvam_speaker + " (" + cfg.sarvam_model + ")");
    }
  } else if (c === 9) {
    var ek = dialogs.rawInput("Paste new ElevenLabs API Key", cfg.elevenlabs_key || "");
    if (ek !== null && ek.trim()) {
      cfg.elevenlabs_key = ek.trim();
      cfg.engine = "elevenlabs";
      saveVoiceCfg(cfg);
      toast("Nayi ElevenLabs API Key save ho gayi!");
    }
  } else if (c === 10) {
    var ev = dialogs.rawInput("Paste ElevenLabs Voice ID", cfg.elevenlabs_voice || "");
    if (ev !== null && ev.trim()) {
      cfg.elevenlabs_voice = ev.trim();
      saveVoiceCfg(cfg);
      toast("ElevenLabs Voice ID updated!");
    }
  }
}

// --- Image Mode Settings (Real Web / Hybrid / AI Only) ---
function loadImgCfg() {
  var snapshot=busy&&job?readJson(job+"/image.snapshot.json",null):null; if(snapshot)return snapshot;
  var def = { mode: "web" };
  if (files.exists(IMG_CFG)) {
    try {
      var saved = JSON.parse(files.read(IMG_CFG));
      for (var k in saved) def[k] = saved[k];
    } catch (e) {}
  }
  return def;
}
function saveImgCfg(cfg) {
  files.ensureDir(C.root + "/assets/");
  save(IMG_CFG, JSON.stringify(cfg, null, 2));
}
function imageModeMenu() {
  var cfg = loadImgCfg();
  var c = sheet("Image Source Mode (" + cfg.mode.toUpperCase() + ")", [
    "Licensed Web Photos (fallback AI)",
    "Hybrid Mode (Scenes 1-2 Real Web + rest AI Cinematic)",
    "AI Cinematic Only (Gemini / ChatGPT)",
    "Pexels API Key [" + (cfg.pexels_key ? "SET" : "NOT SET") + "]",
    "Pixabay API Key [" + (cfg.pixabay_key ? "SET" : "NOT SET") + "]"
  ]);
  if (c === 0) { cfg.mode = "web"; saveImgCfg(cfg); toast("Images: Real Web"); }
  if (c === 1) { cfg.mode = "hybrid"; saveImgCfg(cfg); toast("Images: Hybrid (Web + AI)"); }
  if (c === 2) { cfg.mode = "ai"; saveImgCfg(cfg); toast("Images: AI Cinematic Only"); }
  if (c === 3 || c === 4) {
    var name = c === 3 ? "pexels_key" : "pixabay_key";
    var key = dialogs.rawInput("API key paste karo (khali = hata do)", cfg[name] || "");
    if (key !== null) { cfg[name] = String(key).trim(); saveImgCfg(cfg); toast("Key saved"); }
  }
}

function configureNewJob(){
  var last=readJson(C.root+"/assets/last_job.json",{}), cfg={length:LENGTHS[last.length_index==null?1:last.length_index]||LENGTHS[1],provider:PROVIDERS[last.provider]?last.provider:"chatgpt",reference_mode:readJson(C.root+"/assets/reference_mode.json",{mode:"auto"}).mode,provider_window:last.provider_window==="full"?"full":"floating"};
  while(true){
    var voice=loadVoiceCfg(), image=loadImgCfg();
    var c=sheet("New reel — review settings",["Duration: ~"+cfg.length.sec+"s / "+cfg.length.scenes+" scenes","Provider: "+PROVIDERS[cfg.provider].name,"Images: "+image.mode,"Voice: "+voice.engine+" · "+(voice.engine==="sarvam"?voice.sarvam_speaker:voice.engine==="edge"?voice.edge_voice:voice.engine==="elevenlabs"?voice.elevenlabs_voice:"Android Hindi")+" · "+voice.voice_speed+"×","Reference: "+cfg.reference_mode,"Provider window: "+(cfg.provider_window==="floating"?"Automatic floating":"Normal/full screen"),"Start with these settings"]);
    if(c<0)return null;
    if(c===0){var i=sheet("Target duration",LENGTHS.map(function(l){return "~"+l.sec+"s · "+l.scenes+" scenes";}));if(i>=0)cfg.length=LENGTHS[i];}
    if(c===1){var p=sheet("Provider",["ChatGPT","Gemini"]);if(p>=0)cfg.provider=p===0?"chatgpt":"gemini";}
    if(c===2)imageModeMenu();
    if(c===3)voiceSettingsMenu();
    if(c===4){var r=sheet("Reference mode",["Automatic discovery","Manual selection only","Off"]);if(r>=0)cfg.reference_mode=["auto","manual","off"][r];}
    if(c===5){var mode=sheet("Provider window",["Automatic native floating (recommended)","Normal/full screen"]);if(mode>=0)cfg.provider_window=mode===0?"floating":"full";}
    if(c===6){save(C.root+"/assets/last_job.json",JSON.stringify({length_index:LENGTHS.indexOf(cfg.length),provider:cfg.provider,provider_window:cfg.provider_window}));return cfg;}
  }
}
function snapshotJob(cfg){
  var v=loadVoiceCfg(),i=loadImgCfg(),b=loadBrandCfg();
  save(job+"/length.json",JSON.stringify(cfg.length));
  save(job+"/provider.txt",cfg.provider);
  save(job+"/voice.snapshot.json",JSON.stringify(v));
  save(job+"/image.snapshot.json",JSON.stringify(i));
  save(job+"/brand.snapshot.json",JSON.stringify(b));
  if(files.isFile(C.root+"/assets/logo.png"))files.copy(C.root+"/assets/logo.png",job+"/logo.snapshot.png");
  save(job+"/job_settings.json",JSON.stringify(cfg,null,2));
}
