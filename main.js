// InfoReel 4.8 Studio Pro Edition · AutoJs6 6.8.0 · POCO M6 5G / Android 15
// Tap Pill = ALWAYS start a NEW cinematic reel from current article/post.
// Hold & release Pill = Studio Menu (Resume, Image Source, Voice Settings, Studio Branding, Edit line, Switch AI, Retry scene, Cleanup, Close).
// Retained features:
// - Polling Throttle (900ms in AI image wait loop) for lower RAM/battery & zero thermal lag.
// - Broadened TTS auto-fallback (any network/4xx/5xx error falls back to Edge TTS).
// - Mood-based BGM + Category Badge fields in LLM plan JSON.
// - Studio Branding menu (@handle watermark & default category tag).
var C = {
  root: "/sdcard/Movies/NewsReel",
  term: "com.termux",
  bin: "/data/data/com.termux/files/usr/bin/",
  home: "/data/data/com.termux/files/home",
  imageWait: 110000,
  renderWait: 1200000,
  articleTop: 0.45,
  articleBottom: 0.706,
  ttsRate: 1.12
};

var VOICE_CFG = C.root + "/assets/voice.json";
var IMG_CFG = C.root + "/assets/image_mode.json";
var BRAND_CFG = C.root + "/assets/brand.json";

var PROVIDERS = {
  chatgpt: {
    key: "chatgpt",
    name: "ChatGPT",
    pkg: "com.openai.chatgpt",
    pkgs: ["com.openai.chatgpt"],
    newChat: /^(new chat|start new chat|नई चैट)$/i,
    menu: /^(open sidebar|open navigation menu|open menu|navigation menu|साइडबार खोलें)$/i,
    idle: /^(what can i help with\??|how can i help you today\??|मैं क्या मदद कर सकता हूँ\??)$/i,
    send: /^(send|send message|send prompt|भेजें|संदेश भेजें)$/i,
    image: /^(generated image|image generated|created image|जेनरेट की गई इमेज|बनाई गई इमेज)(\b|\s|:|$)/i,
    save: /^(save|save image|download|download image|इमेज सेव करें|डाउनलोड करें|सेव करें)$/i,
    working: /generating image|creating image|creating your image|बना रहा|इमेज बनाई जा रही/i,
    stop: /^(stop generating|stop response|stop streaming)$/i,
    done: /^(copy response|copy text|copy|good response|bad response|like response|dislike response|read aloud|thumbs up|thumbs down|जवाब कॉपी करें|अच्छा जवाब|खराब जवाब)$/i,
    viewer: /^(save image|download image|save|edit image|close image|close viewer|close|इमेज सेव करें|बंद करें)$/i,
    viewerMore: /^(more options|more|options|\.\.\.)$/i,
    closeViewer: /^(close image|close viewer|close|बंद करें)$/i,
    viewerEditHint: /^$/
  },
  gemini: {
    key: "gemini",
    name: "Google Gemini",
    pkg: "com.google.android.apps.bard",
    pkgs: ["com.google.android.apps.bard", "com.google.android.googlequicksearchbox"],
    newChat: /^(new chat|start a new chat|start new chat|नई चैट)$/i,
    menu: /^(open navigation drawer|open menu|menu|show menu|navigation menu|साइडबार खोलें|मेनू)$/i,
    idle: /^(hello|hi|ask gemini|where should we start|how can i help|मैं आपकी क्या मदद कर सकता हूँ)/i,
    send: /^(send|send message|submit|भेजें|संदेश भेजें)$/i,
    image: /^(generated image|image generated|created image|image created|gemini image|जेनरेट की गई इमेज|बनाई गई इमेज)(\b|\s|:|$)/i,
    save: /^((download|save)( full[- ]size)?( image)?|डाउनलोड करें|इमेज सेव करें|सेव करें)$/i,
    working: /generating image|creating image|creating your image|loading your image|बना रहा|इमेज बनाई जा रही/i,
    stop: /^(stop|stop generating|stop response|stop streaming)$/i,
    done: /^(copy|copy response|good response|bad response|share|export|listen|read aloud|modify response|drafts|show drafts|regenerate|try again|more options|जवाब कॉपी करें|अच्छा जवाब|खराब जवाब)$/i,
    viewer: /^(save|save image|download|download full size|download image|share|close|back|navigate up|describe|restyle|select|resize|erase|undo|redo|describe an edit|इमेज सेव करें|डाउनलोड करें|बंद करें)$/i,
    viewerMore: /^(more options|more|options|menu|\.\.\.)$/i,
    closeViewer: /^(close|back|navigate up|close viewer|बंद करें)$/i,
    viewerEditHint: /describe an edit/i
  }
};

var REFUSAL_RX = /(?:I (?:cannot|can.t|am unable to) (?:help|generate|create|produce|make)|I.m not able to (?:generate|create|make)|can.t generate images?|can.t (?:create|generate) (?:images|pictures) of|not (?:able|allowed) to generate|can.t depict|image generation (?:is unavailable|failed)|इस तरह की इमेज नहीं|मैं ऐसा नहीं कर सकता)|इमेज (जनरेट|बना|तैयार) नहीं कर सकत|guidelines का उल्लंघन|दिशा-?निर्देशों का उल्लंघन|i can'?t (generate|create|make) (that|this) (image|picture)|can'?t depict some public figures|can'?t generate images of|unable to generate (an |that )?image|against my (safety )?guidelines|do you have anyone else in mind|i can'?t create (images|pictures) of (real|public|famous)|सार्वजनिक हस्तियों|इमेज नहीं बना सकता|तस्वीर नहीं बना सकता|दिशानिर्देशों के खिलाफ|माफ़ करें.*इमेज/i;
var UI_JUNK_RX = /swipe up or down with two fingers|scroll between feeds|tap to read more|short by |recap\s*'?\d* tab|daily ritual|more options button|^shortest/i;
var DOWNLOAD_DIRS = [
  "/sdcard/Download",
  "/sdcard/Downloads",
  "/sdcard/Pictures/Gemini",
  "/sdcard/Pictures",
  "/sdcard/DCIM/Camera",
  "/sdcard/DCIM/ChatGPT"
];

var active = PROVIDERS.chatgpt;
var busy = false, bar = null, speech = null, job = "", started = 0;

function fail(s) { throw Error(s); }
// --- Modern Floating Pill UI Helpers ---
function makePillDrawable(bgHex, strokeHex, strokeDp, radiusDp) {
  var gd = new android.graphics.drawable.GradientDrawable();
  gd.setShape(android.graphics.drawable.GradientDrawable.RECTANGLE);
  gd.setColors([android.graphics.Color.parseColor(bgHex), android.graphics.Color.parseColor("#F505070B")]);
  gd.setCornerRadius(radiusDp * density);
  if (strokeHex && strokeDp > 0) {
    gd.setStroke(Math.max(1, Math.round(strokeDp * density)), android.graphics.Color.parseColor(strokeHex));
  }
  return gd;
}

function makeDotDrawable(colorHex) {
  var gd = new android.graphics.drawable.GradientDrawable();
  gd.setShape(android.graphics.drawable.GradientDrawable.OVAL);
  gd.setColor(android.graphics.Color.parseColor(colorHex));
  return gd;
}

function stylePill(state, text) {
  if (!bar) return;
  var palette = {
    idle:    { bg: "#EB12161F", stroke: "#FFD726", dot: "#FFD726", txt: "#FFFFFF" },
    read:    { bg: "#EB121A26", stroke: "#38BDF8", dot: "#38BDF8", txt: "#E0F2FE" },
    ref:     { bg: "#EB1A1826", stroke: "#A78BFA", dot: "#A78BFA", txt: "#EDE9FE" },
    dl:      { bg: "#EB18201F", stroke: "#2DD4BF", dot: "#2DD4BF", txt: "#CCFBF1" },
    plan:    { bg: "#EB1A1429", stroke: "#C084FC", dot: "#C084FC", txt: "#F3E8FF" },
    tts:     { bg: "#EB10221C", stroke: "#34D399", dot: "#34D399", txt: "#D1FAE5" },
    time:    { bg: "#EB1A1A22", stroke: "#818CF8", dot: "#818CF8", txt: "#E0E7FF" },
    img:     { bg: "#EB261910", stroke: "#FB923C", dot: "#FB923C", txt: "#FFEDD5" },
    mp4:     { bg: "#EB26121A", stroke: "#F43F5E", dot: "#F43F5E", txt: "#FFE4E6" },
    done:    { bg: "#EB0F2418", stroke: "#4ADE80", dot: "#4ADE80", txt: "#DCFCE7" },
    pause:   { bg: "#EB221C10", stroke: "#FBBF24", dot: "#FBBF24", txt: "#FEF3C7" },
    error:   { bg: "#EB2A1215", stroke: "#F87171", dot: "#F87171", txt: "#FEE2E2" }
  };
  var p = palette[state] || palette.idle;
  ui.run(function() {
    try {
      bar.pill.setBackgroundDrawable(makePillDrawable(p.bg, p.stroke, 1.5, 22));
      bar.dot.setBackgroundDrawable(makeDotDrawable(p.dot));
      bar.label.setText(text);
      bar.label.setTextColor(android.graphics.Color.parseColor(p.txt));
    } catch (e) {}
  });
}

/** Map processing phase text to color-coded pill states. Never show unknown phases as idle REEL. */
function setBadge(txt) {
  var raw = String(txt || "REEL");
  var upper = raw.toUpperCase();
  var st = "idle";
  var label = upper.length > 14 ? upper.slice(0, 13) + "…" : upper;
  if (/^REEL$|^IDLE$/i.test(raw.trim())) { st = "idle"; label = "REEL"; }
  else if (/PAUSE|PAUSED|WAIT/i.test(upper)) { st = "pause"; label = "PAUSED"; }
  else if (/DOWNLOAD|YT-?DLP|FETCH/i.test(upper)) { st = "dl"; label = "DOWNLOAD"; }
  else if (/TIMELINE|TIMING|ANCHOR|LAYOUT/i.test(upper)) { st = "time"; label = "TIMING"; }
  else if (/READ|ARTICLE|OCR|SOURCE/i.test(upper)) { st = "read"; label = upper.indexOf("READ") === 0 ? upper : "READING"; }
  else if (/FIND.*REF|REFERENCE|CANDIDATE|PREVIEW/i.test(upper)) { st = "ref"; label = /PREVIEW/i.test(upper) ? "PREVIEW" : "FIND REF"; }
  else if (/SCRIPT|PLAN|LLM|GPT|GEMINI/i.test(upper) && !/TIMELINE|TIME|IMG|IMAGE|VISUAL|CARD|VOICE|TTS/i.test(upper)) { st = "plan"; label = /SCRIPT/i.test(upper) ? "SCRIPT" : "PLAN"; }
  else if (/TTS|VOX|VOICE|VOICEOVER|SARVAM|ELEVEN/i.test(upper)) { st = "tts"; label = upper.match(/VO[A-Z]*\s*\d/i) ? upper.slice(0, 12) : "VOICE"; }
  else if (/IMG|IMAGE|WEB|VISUAL|CARD/i.test(upper)) { st = "img"; label = /WEB/i.test(upper) ? "WEB IMG" : "IMAGES"; }
  else if (/RENDER|MP4|FFMPEG|ENCODE/i.test(upper)) { st = "mp4"; label = "RENDER"; }
  else if (/DONE|COMPLETE|READY|FINAL/i.test(upper)) { st = "done"; label = "DONE"; }
  else if (/ERROR|FAIL|RETRY/i.test(upper)) { st = "error"; label = /RETRY/i.test(upper) ? "RETRY" : "ERROR"; }
  else { st = "plan"; label = label || "…"; }
  stylePill(st, label);
}

function hideOverlay() {
  if (!bar) return;
  ui.run(function() { try { bar.pill.setAlpha(0); bar.setTouchable(false); } catch (e) {} });
  sleep(200);
}
function showOverlay() {
  if (!bar) return;
  ui.run(function() { try { bar.pill.setAlpha(busy ? 0.82 : 0.96); bar.setTouchable(true); } catch (e) {} });
}
function safeCaptureScreen() {
  hideOverlay();
  try { return captureScreen(); } finally { showOverlay(); }
}

// Preserve the user's badge access, but never cover a compact provider window.
function avoidProviderBadge(){
  try{
    if(!bar||!busy||(typeof gesture!=="undefined"&&gesture))return;
    var w=providerWindow();if(!w||!isFloatingState(w.state))return;
    var r=w.bounds,x=Number(bar.getX()),y=Number(bar.getY()),bw=Math.max(Number(bar.pill.getWidth())||0,Math.ceil(100*density)),bh=Math.max(Number(bar.pill.getHeight())||0,Math.ceil(42*density)),pad=Math.ceil(12*density);
    var current={left:x,top:y,right:x+bw,bottom:y+bh};
    if(!areaOf(intersectRect(current,r)))return;
    var spots=[[r.left-bw-pad,y],[r.right+pad,y],[x,r.bottom+pad],[x,r.top-bh-pad]];
    for(var i=0;i<spots.length;i++){
      var xx=Math.max(0,Math.min(device.width-bw,spots[i][0])),yy=Math.max(pad,Math.min(device.height-bh-pad,spots[i][1]));
      if(!areaOf(intersectRect({left:xx,top:yy,right:xx+bw,bottom:yy+bh},r))){
        positionButton(xx,yy);return;
      }
    }
  }catch(e){}
}
// --- Premium bottom sheet (same contract as dialogs.select) ---
var LENGTHS = [
  { sec: 15, scenes: 5, words: "8 to 9" }, { sec: 30, scenes: 6, words: "14 to 15" },
  { sec: 45, scenes: 8, words: "16 to 18" }, { sec: 60, scenes: 11, words: "16 to 18" }
];
function buzz(ms) { try { device.vibrate(ms || 18); } catch (e) {} }
function lengthCfg() {
  var f = job + "/length.json";
  try { if (job && files.exists(f)) return JSON.parse(files.read(f)); } catch (e) {}
  return null;
}
function box(colors, radius, stroke) {
  var g = new android.graphics.drawable.GradientDrawable();
  g.setColors([android.graphics.Color.parseColor(colors[0]), android.graphics.Color.parseColor(colors[1])]);
  g.setCornerRadius(radius * density);
  if (stroke) g.setStroke(Math.round(density), android.graphics.Color.parseColor(stroke));
  return g;
}
function sheet(title, items) {
  var result = threads.disposable(), done = false;
  var w = floaty.rawWindow(<frame id="root" bg="#B3000000"/>);
  w.setSize(-1, -1);
  function dp(n) { return Math.round(n * density); }
  function pick(i) {
    if (done) return;
    done = true; buzz(14); result.setAndNotify(i);
  }
  function text(s, size, color, bold) {
    var t = new android.widget.TextView(context);
    t.setText(String(s)); t.setTextSize(size);
    t.setTextColor(android.graphics.Color.parseColor(color));
    if (bold) t.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
    return t;
  }
  function click(v, i) { v.setOnClickListener(new android.view.View.OnClickListener({ onClick: function() { pick(i); } })); }
  ui.run(function() {
    var list = new android.widget.LinearLayout(context);
    list.setOrientation(1); list.setPadding(dp(18), dp(14), dp(18), dp(36));
    list.setClickable(true);
    var head = text("INFOREEL STUDIO", 10, "#FFD726", true); head.setLetterSpacing(0.2); list.addView(head);
    var h = text(title, 19, "#FFFFFF", true); h.setPadding(0, dp(4), 0, dp(8)); list.addView(h);
    items.concat(["Cancel"]).forEach(function(item, i) {
      var cancel = i === items.length;
      var data = typeof item === "object" ? item : {text:item};
      var row = new android.widget.LinearLayout(context); row.setGravity(16);
      var thumb = null;
      try {
        if (data.thumbnail && files.isFile(data.thumbnail)) {
          var opt=new android.graphics.BitmapFactory.Options();opt.inJustDecodeBounds=true;
          android.graphics.BitmapFactory.decodeFile(data.thumbnail,opt);opt.inSampleSize=Math.max(1,Math.floor(Math.max(opt.outWidth,opt.outHeight)/240));opt.inJustDecodeBounds=false;
          thumb=android.graphics.BitmapFactory.decodeFile(data.thumbnail,opt);
        } else if(data.uri && android.os.Build.VERSION.SDK_INT>=29) thumb=context.getContentResolver().loadThumbnail(data.uri,new android.util.Size(160,100),null);
      } catch(e) {}
      if(thumb){var iv=new android.widget.ImageView(context);iv.setImageBitmap(thumb);iv.setScaleType(android.widget.ImageView.ScaleType.CENTER_CROP);row.addView(iv,new android.widget.LinearLayout.LayoutParams(dp(64),dp(54))); }
      var label=text(cancel ? data.text : data.text + "   ›",14.5,cancel?"#94A3B8":"#F1F5F9",!cancel);
      label.setPadding(dp(8),0,0,0);row.addView(label,new android.widget.LinearLayout.LayoutParams(0,-2,1));
      row.setPadding(dp(16), dp(13), dp(16), dp(13));
      if (cancel) label.setGravity(17);
      else row.setBackground(box(["#232B3B", "#1A2130"], 16, "#33415C"));
      var lp = new android.widget.LinearLayout.LayoutParams(-1, -2); lp.topMargin = dp(8);
      click(row, cancel ? -1 : i); list.addView(row, lp);
    });
    var scroll = new android.widget.ScrollView(context);
    scroll.setBackground(box(["#FA151B28", "#FA0B0E16"], 26, "#55FFD726"));
    scroll.addView(list);
    var p = new android.widget.FrameLayout.LayoutParams(-1, Math.min(dp(650), Math.floor(device.height*0.83)), 80); p.topMargin = dp(60);
    w.root.addView(scroll, p);
    click(w.root, -1);
    scroll.setTranslationY(dp(240)); scroll.animate().translationY(0).setDuration(220).start();
  });
  var value = result.blockedGet();
  w.close(); sleep(350);
  return value;
}

// Native Android sliders in the overlay, with a scrollable layout.
function sliderSheet(title,specs){
  var result=threads.disposable(), values=[], done=false;
  var w=floaty.rawWindow(<frame id="root" bg="#B3000000"/>);w.setSize(-1,-1);
  function finish(v){if(!done){done=true;result.setAndNotify(v);}}
  ui.run(function(){
    var scroll=new android.widget.ScrollView(context), list=new android.widget.LinearLayout(context);
    list.setOrientation(1);list.setPadding(24,24,24,24);list.setBackgroundColor(android.graphics.Color.parseColor("#151B28"));
    function titleText(t){var v=new android.widget.TextView(context);v.setText(t);v.setTextColor(-1);v.setTextSize(16);list.addView(v);return v;}
    titleText(title);
    specs.forEach(function(s,i){
      var label=titleText(""), seek=new android.widget.SeekBar(context), steps=Math.max(1,Math.ceil((s.max-s.min)/s.step));
      seek.setMax(steps);function update(n){values[i]=Math.min(s.max,Math.round((s.min+s.step*n)*1000)/1000);label.setText(s.label+": "+values[i]);}
      seek.setProgress(Math.max(0,Math.min(steps,Math.round((s.value-s.min)/s.step))));update(seek.getProgress());
      seek.setOnSeekBarChangeListener(new android.widget.SeekBar.OnSeekBarChangeListener({onProgressChanged:function(b,n,user){update(n);},onStartTrackingTouch:function(){},onStopTrackingTouch:function(){}}));
      list.addView(seek,new android.widget.LinearLayout.LayoutParams(-1,-2));
    });
    ["Apply","Cancel"].forEach(function(name,i){var b=new android.widget.Button(context);b.setText(name);b.setOnClickListener(new android.view.View.OnClickListener({onClick:function(){finish(i===0?values:null);}}));list.addView(b);});
    scroll.addView(list);w.root.addView(scroll,new android.widget.FrameLayout.LayoutParams(-1,Math.floor(device.height*.8),80));
    w.root.setOnClickListener(new android.view.View.OnClickListener({onClick:function(){finish(null);}}));
  });
  try{return result.blockedGet();}finally{w.close();}
}

// MediaStore gallery — content URIs are copied into the job, rather than relying on deprecated real paths.
function pickGallery(kind,dest){
  var resolver=context.getContentResolver(), media=android.provider.MediaStore, uri=kind==="video"?media.Video.Media.EXTERNAL_CONTENT_URI:media.Images.Media.EXTERNAL_CONTENT_URI;
  var fields=kind==="video"?["_id","_display_name","duration"]:["_id","_display_name"];
  var cols=java.lang.reflect.Array.newInstance(java.lang.Class.forName("java.lang.String"),fields.length);
  fields.forEach(function(v,i){cols[i]=v;});
  var list=[], cursor=null;
  try{
    cursor=resolver.query(uri,cols,null,null,"date_added DESC");
    while(cursor&&cursor.moveToNext()){
      var id=cursor.getLong(0), name=String(cursor.getString(1)||"Media");
      var item={text:name+(kind==="video"?" · "+Math.round(cursor.getLong(2)/1000)+"s":""),uri:android.content.ContentUris.withAppendedId(uri,id)};
      list.push(item);
    }
  }catch(e){dialogs.alert("Gallery unavailable","Grant Photos and Videos / storage permission, or use manual path.");return null;}
  finally{if(cursor)cursor.close();}
  if(!list.length){toast("No accessible media — check permissions");return null;}
  var page=0;
  while(true){
    var rows=list.slice(page*20,page*20+20), n=rows.length;
    if(page>0)rows.push({text:"Previous page",nav:-1});
    if((page+1)*20<list.length)rows.push({text:"Next page",nav:1});
    var pick=sheet("Gallery · "+kind,rows);
    if(pick<0)return null;
    if(rows[pick].nav){page+=rows[pick].nav;continue;}
    var input=null, out=null;
    try{
      input=resolver.openInputStream(rows[pick].uri);out=new java.io.FileOutputStream(dest+".tmp");
      var buf=java.lang.reflect.Array.newInstance(java.lang.Byte.TYPE,65536), k;
      while((k=input.read(buf))!==-1)out.write(buf,0,k);
      out.close();out=null;android.system.Os.rename(dest+".tmp",dest);return dest;
    }catch(e){toast("Cannot copy selected media");files.remove(dest+".tmp");return null;}
    finally{if(input)input.close();if(out)out.close();}
  }
}

// A small return control keeps the external player unobstructed by the next full-screen sheet.
function viewMedia(path,label){
  if(!path||!files.isFile(path)){toast("Media unavailable");return;}
  var result=threads.disposable(),done=false;
  var w=floaty.rawWindow(<frame id="root" bg="#00000000"/>);
  try{
    ui.run(function(){
      var button=new android.widget.Button(context);button.setText(label||"Return to InfoReel");
      button.setOnClickListener(new android.view.View.OnClickListener({onClick:function(){if(!done){done=true;result.setAndNotify(true);}}}));
      w.root.addView(button);w.setSize(Math.round(200*density),Math.round(58*density));w.setPosition(Math.round(12*density),Math.round(70*density));
    });
    if(app.viewFile(path)===false){toast("No compatible external player");return;}
    result.blockedGet();
  }catch(e){dialogs.alert("Open media manually",path);}
  finally{w.close();}
}
// InfoReel native provider window controller. No root or Shizuku required for the
// accessibility path. All launches are verified from Android's window bounds.
var FLOAT_CONTROLLER_VERSION="4.8-floating-controller";
var windowSession={owner:"",fallback:false,missingAt:0,recoveries:0,openedByUs:false};

function getProviderWindowMode(){
  var cfg=job?readJson(job+"/job_settings.json",{}):{};
  var last=readJson(C.root+"/assets/last_job.json",{});
  return (cfg.provider_window||last.provider_window)==="full"?"full":"floating";
}
function resetProviderWindowSession(){
  windowSession={owner:active.key,fallback:false,missingAt:0,recoveries:0,openedByUs:false};
}
function rectFromNative(r){return {left:Number(r.left),top:Number(r.top),right:Number(r.right),bottom:Number(r.bottom)};}
function rectWidth(r){return r.right-r.left;}
function rectHeight(r){return r.bottom-r.top;}
function areaOf(r){return Math.max(0,rectWidth(r))*Math.max(0,rectHeight(r));}
function pointInside(r,x,y){return r&&x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom;}
function intersectRect(a,b){return {left:Math.max(a.left,b.left),top:Math.max(a.top,b.top),right:Math.min(a.right,b.right),bottom:Math.min(a.bottom,b.bottom)};}
function screenRect(){return {left:0,top:0,right:device.width,bottom:device.height};}
function classifyProviderRect(r,w,h){
  var rw=rectWidth(r),rh=rectHeight(r);
  if(rw<=0||rh<=0)return "absent";
  // Full width with IME/keyboard showing is not a floating window.
  if(rw>=w*.92||rh>=h*.96)return "full";
  if(rw<Math.max(90,w*.12)||rh<Math.max(140,h*.12))return "mini";
  if(rw<w*.30||rh<h*.24)return "compact";
  return "floating";
}
function enableInteractiveWindows(){
  try{
    var service=auto.service,info=service.getServiceInfo();
    var flag=android.accessibilityservice.AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS;
    if((Number(info.flags)&flag)===0){info.flags=Number(info.flags)|flag;service.setServiceInfo(info);}
    return true;
  }catch(e){return false;}
}
function interactiveWindows(){
  try{
    enableInteractiveWindows();
    var arr=auto.service.getWindows(),out=[];
    if(!arr)return out;
    for(var i=0;i<arr.size();i++){
      var w=arr.get(i),root=w.getRoot();if(!root)continue;
      var p=String(root.getPackageName()||""),r=new android.graphics.Rect();w.getBoundsInScreen(r);
      var bounds=intersectRect(rectFromNative(r),screenRect());
      if(areaOf(bounds)>0)out.push({pkg:p,root:root,bounds:bounds,id:Number(w.getId()),type:Number(w.getType()),layer:Number(w.getLayer()),focused:!!w.isFocused(),active:!!w.isActive()});
    }
    return out;
  }catch(e){return [];}
}
function selectProviderWindow(list,pkgs,w,h){
  var selected=null,best=-1;
  list.forEach(function(x){
    if(x.type!==1||pkgs.indexOf(x.pkg)<0)return;
    var score=areaOf(x.bounds)+(x.pkg===pkgs[0]?w*h*2:0);
    if(score>best){best=score;selected=x;}
  });
  if(!selected)return null;
  selected.state=classifyProviderRect(selected.bounds,w,h);
  return selected;
}
function isFloatingState(state){return state==="floating"||state==="compact";}
function providerWindow(){return selectProviderWindow(interactiveWindows(),active.pkgs,device.width,device.height);}
function providerAvailable(){
  var w=providerWindow();
  if(w&&isFloatingState(w.state))return true;
  if(w&&w.state==="full")return w.focused||w.active||isProviderPkg(currentPackage());
  if(w&&w.state==="mini")return false;
  return isProviderPkg(currentPackage());
}
function providerRect(){
  var w=providerWindow();
  if(w&&w.state!=="mini"&&providerAvailable())return w.bounds;
  if(!w&&isProviderPkg(currentPackage()))return screenRect();
  return null;
}
// Native AccessibilityNodeInfo adapter, with the same small interface used by
// the existing selectors. It scopes actions to the selected application's window.
function NativeNode(raw,win){this.raw=raw;this.win=win;}
NativeNode.prototype.text=function(){return String(this.raw.getText()||"");};
NativeNode.prototype.desc=function(){return String(this.raw.getContentDescription()||"");};
NativeNode.prototype.className=function(){return String(this.raw.getClassName()||"");};
NativeNode.prototype.id=function(){return String(this.raw.getViewIdResourceName()||"");};
NativeNode.prototype.bounds=function(){var r=new android.graphics.Rect();this.raw.getBoundsInScreen(r);return r;};
NativeNode.prototype.parent=function(){var p=this.raw.getParent();return p?new NativeNode(p,this.win):null;};
NativeNode.prototype.clickable=function(){return !!this.raw.isClickable();};
NativeNode.prototype.click=function(){return !!this.raw.performAction(android.view.accessibility.AccessibilityNodeInfo.ACTION_CLICK);};
NativeNode.prototype.longClick=function(){return !!this.raw.performAction(android.view.accessibility.AccessibilityNodeInfo.ACTION_LONG_CLICK);};
NativeNode.prototype.setText=function(s){
  var b=new android.os.Bundle();b.putCharSequence(android.view.accessibility.AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,String(s));
  return !!this.raw.performAction(android.view.accessibility.AccessibilityNodeInfo.ACTION_SET_TEXT,b);
};
function flattenNative(root,win,includeHidden){
  var stack=[root],out=[],count=0;
  while(stack.length&&count++<3000){
    var n=stack.pop();if(!n)continue;
    try{
      if((includeHidden||n.isVisibleToUser())&&String(n.getPackageName()||"")===win.pkg)out.push(new NativeNode(n,win));
      for(var i=n.getChildCount()-1;i>=0;i--){var c=n.getChild(i);if(c)stack.push(c);}
    }catch(e){}
  }
  return out;
}
function providerWindowsForActions(all,w){
  if(!w)return [];
  // Android's image overflow can be a separate, smaller accessibility window.
  return all.filter(function(a){return a.type===1&&a.pkg===w.pkg&&(a.id===w.id||(a.layer>=w.layer&&areaOf(intersectRect(a.bounds,w.bounds))>0));}).sort(function(a,b){return a.layer-b.layer;});
}
function providerNodes(includeHidden){
  var all=interactiveWindows(),w=selectProviderWindow(all,active.pkgs,device.width,device.height);
  if(w){
    if(w.state==="mini"||!providerAvailable())return [];
    var list=[];
    providerWindowsForActions(all,w).forEach(function(a){list=list.concat(flattenNative(a.root,a,!!includeHidden));});
    if(list.length||isFloatingState(w.state))return list;
  }
  // Never read other apps or the wallpaper as provider output.
  var pkg=currentPackage();if(!isProviderPkg(pkg))return [];
  var q=packageName(pkg);if(!includeHidden)q=q.visibleToUser(true);
  return collection(q);
}
function providerPointAllowed(x,y,allowMini){
  var all=interactiveWindows(),w=selectProviderWindow(all,active.pkgs,device.width,device.height);
  if(!w)return isProviderPkg(currentPackage())&&pointInside(screenRect(),x,y);
  if(w.state==="mini"&&!allowMini)return false;
  var own=providerWindowsForActions(all,w),top=null;
  own.forEach(function(a){if(pointInside(a.bounds,x,y)&&(!top||a.layer>top.layer))top=a;});
  if(!top)return false;
  // Only tap verified provider surfaces; respect other apps and the keyboard.
  return !all.some(function(a){return a.id!==top.id&&a.layer>top.layer&&(a.type===1||a.type===2)&&pointInside(a.bounds,x,y);});
}
function providerClick(x,y){
  if(!providerPointAllowed(x,y))return false;
  if(typeof avoidProviderBadge==="function")avoidProviderBadge();
  // The badge can still overlap in full-screen mode; hide it for the actual tap.
  if(typeof hideOverlay==="function"){
    hideOverlay();
    try{return providerPointAllowed(x,y)&&click(Math.round(x),Math.round(y));}
    finally{showOverlay();}
  }
  return click(Math.round(x),Math.round(y));
}
function providerFrameSafe(){
  var all=interactiveWindows(),w=selectProviderWindow(all,active.pkgs,device.width,device.height);
  if(!w)return isProviderPkg(currentPackage());
  if(w.state==="mini")return false;
  if(w.state==="full"&&!w.focused&&!w.active&&!isProviderPkg(currentPackage()))return false;
  return !all.some(function(a){return a.id!==w.id&&a.layer>w.layer&&(a.type===1||a.type===2)&&areaOf(intersectRect(a.bounds,w.bounds))>0;});
}
function providerRelativeClick(rx,ry){var r=providerRect();return r?providerClick(r.left+rectWidth(r)*rx,r.top+rectHeight(r)*ry):false;}
function providerBack(){
  var all=interactiveWindows(),w=selectProviderWindow(all,active.pkgs,device.width,device.height);
  var focusedOwn=w&&providerWindowsForActions(all,w).some(function(a){return a.focused;});
  if(isProviderPkg(currentPackage())||focusedOwn){back();return true;}
  return false; // Never send global Back to the user's other app.
}
function providerBoundsMatch(r,a,minWidth,minHeight){
  var visible=intersectRect(r,a);
  return rectWidth(visible)>=rectWidth(a)*minWidth&&rectHeight(visible)>=rectHeight(a)*minHeight&&areaOf(visible)>=areaOf(r)*.84;
}
function systemWindowPackages(){
  var out=["com.miui.home","com.mi.android.globallauncher","com.android.systemui","com.android.launcher3"];
  try{
    var intent=new android.content.Intent(android.content.Intent.ACTION_MAIN);intent.addCategory(android.content.Intent.CATEGORY_HOME);
    var resolved=context.getPackageManager().resolveActivity(intent,android.content.pm.PackageManager.MATCH_DEFAULT_ONLY);
    var p=resolved?String(resolved.activityInfo.packageName):"";
    if(p&&out.indexOf(p)<0)out.push(p);
  }catch(e){}
  return out;
}
function systemWindowNodes(){
  var allowed=systemWindowPackages(),out=[];
  interactiveWindows().forEach(function(w){if(allowed.indexOf(w.pkg)>=0)out=out.concat(flattenNative(w.root,w,false));});
  if(out.length)return out;
  var p=currentPackage();return allowed.indexOf(p)>=0?collection(packageName(p).visibleToUser(true)):[];
}
function nodeId(n){try{return String(n.id()||"");}catch(e){return "";}}
function nodeWords(n){try{return [String(n.text()||""),String(n.desc()||"")];}catch(e){return [];}}
function providerAppLabels(){
  var arr=active.key==="gemini"?["gemini","google gemini"]:["chatgpt","chat gpt"];
  try{
    var pm=context.getPackageManager(),info=pm.getApplicationInfo(active.pkg,0);
    var name=String(pm.getApplicationLabel(info)).trim().toLowerCase();
    if(name&&name!=="google"&&arr.indexOf(name)<0)arr.push(name);
  }catch(e){}
  return arr;
}
function findProviderRecentsNode(list){
  var names=providerAppLabels(),best=null,score=-1;
  list.forEach(function(n){
    var vals=nodeWords(n).map(function(v){return v.trim().toLowerCase();});
    var named=vals.some(function(v){return names.indexOf(v)>=0||names.some(function(a){return v===a+" app"||v===a+", app";});});
    if(!named)return;
    var id=nodeId(n),s=/icon|thumbnail|task|title/i.test(id)?3:1;
    if(n.clickable())s+=2;
    if(s>score){best=n;score=s;}
  });
  return best;
}
function findSystemFloatAction(list,globalOnly){
  for(var i=list.length-1;i>=0;i--){
    var n=list[i],words=nodeWords(n).join(" "),id=nodeId(n);
    if(globalOnly){if(/^(floating windows|फ्लोटिंग विंडोज|浮窗应用|应用浮窗)\s*$/i.test(words.trim())||/floating_window_apps|floating_apps/i.test(id))return n;}
    else if(/\b(open (?:in|as) (?:a )?floating window|floating window|freeform|small window|mini window|pop[- ]up view)\b|फ्लोटिंग विंडो|浮窗|小窗/i.test(words)||
            /(?:^|\/)(?:floating_window|small_window|mini_window|freeform)(?:_?button|_?btn|_?icon|_?action)?$/i.test(id))return n;
  }
  return null;
}
function clickSystemNode(n,longPress){
  if(!n)return false;
  var a=n;
  for(var i=0;a&&i<4;i++,a=a.parent()){
    try{if(longPress&&a.longClick&&a.longClick())return true;if(!longPress&&a.clickable()&&a.click())return true;}catch(e){}
  }
  // Coordinates only from a named system node, and only while launcher/system UI is active.
  if(systemWindowPackages().indexOf(currentPackage())<0)return false;
  var r=n.bounds();return longPress?longClick(r.centerX(),r.centerY()):click(r.centerX(),r.centerY());
}
function waitForWindowState(state,ms){
  var until=Date.now()+ms;
  do{var w=providerWindow();if(w&&(w.state===state||(state==="floating"&&isFloatingState(w.state))))return w;sleep(350);}while(Date.now()<until);
  return null;
}
function nativeFreeformLaunch(){
  // No root request. This standard Android command may be denied/ignored by OEM.
  try{
    var result=shell("/system/bin/am start --windowingMode 5 -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -p "+active.pkg,false);
    return !!waitForWindowState("floating",2600);
  }catch(e){return false;}
}
function tryRecentsFloating(){
  // Prefer the named native system control. No hard-coded icon position.
  try{
    recents();sleep(650);
    var list=systemWindowNodes(),global=findSystemFloatAction(list,true);
    if(global&&clickSystemNode(global,false)){
      sleep(600);var appNode=findProviderRecentsNode(systemWindowNodes());
      if(appNode&&clickSystemNode(appNode,false)&&waitForWindowState("floating",2200))return true;
      // Reopen the selected app before retrying its individual recent card.
      app.launchPackage(active.pkg);sleep(600);recents();sleep(600);
    }
    for(var mode=0;mode<2;mode++){
      var target=findProviderRecentsNode(systemWindowNodes());
      if(!target)break;
      if(clickSystemNode(target,mode===1)){
        sleep(650);
        var action=findSystemFloatAction(systemWindowNodes(),false);
        if(action&&clickSystemNode(action,false)&&waitForWindowState("floating",2600))return true;
      }
      if(mode===0){app.launchPackage(active.pkg);sleep(500);recents();sleep(550);}
    }
  }catch(e){log("Native floating action unavailable: "+sanitizeLog(e));}
  return false;
}
function recordProviderWindow(state){
  if(job)try{save(job+"/provider_window.json",JSON.stringify({requested:getProviderWindowMode(),actual:state,provider:active.key}));}catch(e){}
}
function ensureProviderWindow(){
  if(windowSession.owner!==active.key)resetProviderWindowSession();
  checkpoint();enableInteractiveWindows();
  var want=getProviderWindowMode(),w=providerWindow();
  if(want==="full"&&w&&isFloatingState(w.state)&&!windowSession.fallback){
    windowSession.fallback=true;
    try{shell("/system/bin/am start --windowingMode 1 -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -p "+active.pkg,false);}catch(e){}
    waitForWindowState("full",1800);
  }
  if(want==="floating"&&!windowSession.fallback){
    if(w&&w.state==="mini"){
      // A genuinely collapsed preview has no usable content. Only restore a
      // verified provider window, never send a tap to an unknown launcher icon.
      var x=w.bounds.left+rectWidth(w.bounds)/2,y=w.bounds.top+rectHeight(w.bounds)/2;
      if(providerPointAllowed(x,y,true)){
        hideOverlay();try{if(providerPointAllowed(x,y,true))click(Math.round(x),Math.round(y));}finally{showOverlay();}
        sleep(650);w=providerWindow();
      }
    }
    if(w&&isFloatingState(w.state)){recordProviderWindow(w.state);if(typeof avoidProviderBadge==="function")avoidProviderBadge();return true;}
    var hadVisible=!!w||isProviderPkg(currentPackage());
    if(nativeFreeformLaunch()){
      windowSession.openedByUs=!hadVisible;recordProviderWindow("floating");return true;
    }
    // Launch/reuse the task, then invoke its native Recents floating control.
    try{app.launchPackage(active.pkg);}catch(e){}
    sleep(700);
    w=providerWindow();
    if(w&&isFloatingState(w.state)){recordProviderWindow(w.state);if(typeof avoidProviderBadge==="function")avoidProviderBadge();return true;}
    if(tryRecentsFloating()){windowSession.openedByUs=!hadVisible;recordProviderWindow("floating");return true;}
    windowSession.fallback=true;
    phase(active.name+": native floating launch unavailable — continuing in normal window");
  }
  if(!providerAvailable()){
    if(!app.launchPackage(active.pkg))fail(active.name+" app unavailable");
    sleep(750);
  }
  waitFor(function(){return providerAvailable();},15000,active.name+" window unavailable");
  w=providerWindow();recordProviderWindow(w&&isFloatingState(w.state)?w.state:"normal");if(typeof avoidProviderBadge==="function")avoidProviderBadge();
  return true;
}
function providerPollReady(){
  checkpoint();
  if(providerAvailable()){windowSession.missingAt=0;if(typeof avoidProviderBadge==="function")avoidProviderBadge();return true;}
  if(!windowSession.missingAt)windowSession.missingAt=Date.now();
  if(Date.now()-windowSession.missingAt>4500&&windowSession.recoveries<2){
    windowSession.recoveries++;windowSession.missingAt=Date.now();
    try{ensureProviderWindow();}catch(e){checkpoint();}
  }
  return providerAvailable();
}
function resetWindowPolling(){windowSession.missingAt=0;windowSession.recoveries=0;}
function waitFor(fn, ms, message, intervalMs) {
  var step = Math.max(200, Number(intervalMs) || 400);
  var end = Date.now() + ms;
  while (Date.now() < end) {
    if (Date.now() - started > 3600000) fail("Session time limit; use Resume.");
    var result = fn();
    if (result) return result;
    sleep(step);
  }
  fail(message);
}
function save(p, s) {
  var f = new java.io.File(p + ".tmp");
  files.write(String(f), String(s));
  android.system.Os.rename(String(f), p);
}
function phase(s) {
  s=sanitizeLog(s); log(s); toast(s);
  if(!pauseRequested)setBadge(s);
  if(job)save(job+"/stage.txt",s);
  if (job) files.append(job + "/progress.log", new Date().toISOString() + " " + s + "\n");
}
function isProviderPkg(pkg) {
  if (!pkg) return false;
  for (var i = 0; i < active.pkgs.length; i++) if (pkg === active.pkgs[i]) return true;
  return false;
}
function collection(q) {
  var a = [], l = q.find();
  for (var i = 0; i < l.size(); i++) a.push(l.get(i));
  return a;
}
function nodes() { return providerNodes(false); }
function label(n) { return String(n.desc() || n.text() || "").trim(); }
function match(rx) {
  var list = nodes();
  for (var i = list.length - 1; i >= 0; i--) if (rx.test(label(list[i]))) return list[i];
  return null;
}
function tap(n) {
  if(!n)return false;
  if(typeof avoidProviderBadge==="function")avoidProviderBadge();
  var original = n;
  for (var i = 0; n && i < 4; i++, n = n.parent()) if (n.clickable() && n.click()) return true;
  var r = original.bounds();
  return providerClick(r.centerX(), r.centerY());
}
function invoke(exe, args) {
  var intent = new android.content.Intent("com.termux.RUN_COMMAND");
  intent.setClassName(C.term, "com.termux.app.RunCommandService");
  var a = java.lang.reflect.Array.newInstance(java.lang.Class.forName("java.lang.String"), args.length);
  for (var i = 0; i < args.length; i++) a[i] = String(args[i]);
  var k = "com.termux.RUN_COMMAND_";
  intent.putExtra(k + "PATH", C.bin + exe);
  intent.putExtra(k + "ARGUMENTS", a);
  intent.putExtra(k + "WORKDIR", C.home);
  intent.putExtra(k + "BACKGROUND", true);
  if (!context.startService(intent)) fail("Termux RunCommandService unavailable");
}
function sceneImagePath(prefix) {
  var exts = [".png", ".jpg", ".jpeg", ".webp", ".img"];
  for (var i = 0; i < exts.length; i++) {
    if (files.exists(prefix + exts[i])) return prefix + exts[i];
  }
  return null;
}
function sceneAudioPath(prefix) {
  if (files.exists(prefix + ".mp3")) return prefix + ".mp3";
  if (files.exists(prefix + ".wav")) return prefix + ".wav";
  return null;
}
function freeStorageBytes() {
  try {
    if (typeof java === "undefined" || !C || !C.root) return -1;
    var f = new java.io.File(C.root);
    return Number(f.getUsableSpace());
  } catch (e) { return -1; }
}
function confirmFreeSpace(minBytes, actionLabel) {
  var free = freeStorageBytes();
  if (free < 0 || free >= minBytes) return true;
  var mb = Math.round(free / (1024 * 1024));
  var needMb = Math.round(minBytes / (1024 * 1024));
  return dialogs.confirm("Low storage (" + mb + " MB free)", (actionLabel || "This step") + " recommends at least " + needMb + " MB free. Continue anyway?");
}

function readJson(p, def){try{if(p&&files.exists(p))return JSON.parse(files.read(p));}catch(e){}return def;}
var pauseRequested=false;
function checkpoint(){if(pauseRequested)fail("Paused at safe checkpoint — Resume to continue");}
function sanitizeLog(s,dir){
  dir=dir||job;
  s=String(s).replace(/https?:\/\/[^\s]+/gi,function(u){return u.split("?")[0].split("#")[0];}).replace(/(?:Bearer\s+|(?:api[_ -]?key|token|authorization|xi-api-key|subscription-key)\s*[:=]\s*)[^\s,;]+/gi,"[REDACTED]");
  [VOICE_CFG,IMG_CFG,dir+"/voice.snapshot.json",dir+"/image.snapshot.json"].forEach(function(p){var c=readJson(p,{});Object.keys(c).forEach(function(k){if(/key|token|secret/i.test(k)&&c[k])s=s.split(String(c[k])).join("[REDACTED]");});});return s;
}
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
function fetchWebImage(scene, index, prefix) {
  var q = String(scene.search_query || scene.caption_en || scene.visual || "").trim();
  if (!q) return false;
  var qFile = prefix + ".q.txt";
  var outJpg = prefix + ".jpg";
  var usedFile = job + "/used_urls.json";
  var statusFile = prefix + ".img.status";
  if (files.exists(statusFile)) files.remove(statusFile);
  // Layout-aware preferred orientation for web/hybrid: match panel aspect instead of always portrait.
  var orient = "portrait";
  if (PANEL && PANEL.width && PANEL.height) {
    var ar = PANEL.width / PANEL.height;
    if (ar > 1.2) orient = "landscape";
    else if (ar > 0.85) orient = "square";
    else orient = "portrait";
  }
  save(qFile, q.replace(/\n/g, " ") + "\n" + String(scene.subject || "").replace(/\n/g, " ").trim() + "\n" + String(scene.subject_type || "") + "\n" + String(scene.app || "").replace(/\n/g, " ") + "\n" + orient + "\n" + (PANEL ? (PANEL.width + "x" + PANEL.height) : "1080x1920"));
  files.remove(prefix + ".credit.txt");
  phase("Scene " + (index + 1) + ": fetching real web image (" + orient + ")...");
  invoke("python", [C.home + "/.newsreel/imgsearch.py", qFile, outJpg, usedFile, statusFile]);
  try {
    var st = waitFor(function() {
      return files.exists(statusFile) ? files.read(statusFile).trim() : false;
    }, 75000, "Web image search timed out", 600);
    if (st.indexOf("OK:web:") === 0 && files.exists(outJpg)) {
      phase("Scene " + (index + 1) + " real web image cleaned & saved!");
      return true;
    }
    log(sanitizeLog("Web image failed (" + st + "), falling back to AI"));
  } catch (e) {
    log(sanitizeLog(String(e) + " — falling back to AI"));
  }
  return false;
}

function chooseProvider(existingJob) {
  var pFile = existingJob ? existingJob + "/provider.txt" : "";
  if (pFile && files.exists(pFile)) {
    var saved = String(files.read(pFile)).trim();
    if (PROVIDERS[saved]) return PROVIDERS[saved];
  }
  var choice = sheet("Choose AI Engine", ["ChatGPT", "Google Gemini"]);
  if (choice < 0) fail("Cancelled by user.");
  return choice === 1 ? PROVIDERS.gemini : PROVIDERS.chatgpt;
}
function listImages() {
  var out = [];
  function walk(dir, depth) {
    if (!files.isDir(dir)) return;
    var items = files.listDir(dir);
    for (var j = 0; j < items.length; j++) {
      var name = items[j], full = dir + "/" + name;
      if (/\.(png|jpe?g|webp)$/i.test(name)) out.push(full);
      else if (depth < 2 && name.charAt(0) !== "." && files.isDir(full)) walk(full, depth + 1);
    }
  }
  ["/sdcard/Download", "/sdcard/Downloads", "/sdcard/Pictures", "/sdcard/DCIM", "/sdcard/Movies/Gemini"].forEach(function(d) { walk(d, 0); });
  return out;
}
function snapshotRecentDownloads() {
  var snap = {};
  listImages().forEach(function(p) { var f=new java.io.File(p);snap[p]=String(f.lastModified())+":"+String(f.length()); });
  return snap;
}
function findNewDownloadedImage(beforeSnap, minTimeMs) {
  var newestPath = null, newestTime = 0;
  listImages().forEach(function(full) {
    var f = new java.io.File(full), m = Number(f.lastModified());
    if (beforeSnap[full]===String(f.lastModified())+":"+String(f.length())) return;
    if (f.length() > 15000 && m >= newestTime && m >= (minTimeMs || 0)) { newestTime = m; newestPath = full; }
  });
  if (!newestPath) return null;
  var size = new java.io.File(newestPath).length();
  sleep(700);
  return new java.io.File(newestPath).length() === size ? newestPath : null;
}
function tryDirectDownloadFromViewer(prefix) {
  return fastDirectDownload(prefix,findImageNode(nodes()));
}

// Generated images have an explicit provenance record and a preserved original.
// Reframe only the Gemini-generated copy. Existing web/gallery logos are untouched.
function generatedMeta(prefix){return readJson(prefix+".generated.json",null);}
function generatedOriginal(prefix,meta){
  return job+"/originals/"+files.getName(prefix)+"."+meta.extension;
}
function reframeGenerated(prefix,meta,bottom,right){
  var src=generatedOriginal(prefix,meta);
  if(!files.isFile(src))fail("Original generated image is missing");
  var dest=prefix+".png",cfgPath=prefix+".frame.cfg.json",resultPath=prefix+".frame.result.json";
  save(cfgPath,JSON.stringify({input:src,output:dest,bottom_percent:bottom,right_percent:right}));
  var result=runHelper("image_frame.py",[cfgPath,resultPath],resultPath,75000);
  if(!result||result.status!=="OK"||!files.isFile(dest))fail("Reframe failed: "+String(result&&result.error||"unknown"));
  [".jpg",".jpeg",".webp",".img"].forEach(function(ext){files.remove(prefix+ext);});
  meta.bottom_percent=bottom;meta.right_percent=right;meta.framed=true;
  save(prefix+".generated.json",JSON.stringify(meta));
  return true;
}
function finalizeGeneratedImage(path,prefix,provider,symbolic){
  var ext=String(path).match(/\.(png|jpe?g|webp)$/i);
  if(!ext)fail("Unsupported downloaded image");
  // Verify that the downloaded file really decodes before keeping it.
  var photo=images.read(path);
  if(!photo)fail("Downloaded image is unreadable");
  try{if(photo.getWidth()<64||photo.getHeight()<64)fail("Downloaded image too small");}
  finally{photo.recycle();}
  var meta={provider:provider,extension:ext[1].toLowerCase(),symbolic:!!symbolic,bottom_percent:0,right_percent:0,framed:false};
  files.ensureDir(job+"/originals/");
  var original=generatedOriginal(prefix,meta);
  var origTemp=original+".part";files.remove(origTemp);files.copy(path,origTemp);if(!files.isFile(origTemp))fail("Cannot preserve original generated image");android.system.Os.rename(origTemp,original);
  save(prefix+".generated.json",JSON.stringify(meta));
  // Gemini usually places a visible corner mark near the bottom-right.
  // Frame a conservative bottom margin; never silently alter original source.
  if(provider==="gemini"){
    try{reframeGenerated(prefix,meta,8,0);}
    catch(e){checkpoint();phase("Gemini margin not applied; original retained — adjust during scene review");}
  }
  if(symbolic)save(prefix+".fallback","symbolic");
}
function editGeneratedFrame(prefix){
  var meta=generatedMeta(prefix);
  if(!meta){
    var existing=sceneImagePath(prefix);
    if(!existing||files.exists(prefix+".credit.txt")||files.exists(prefix+".card")){toast("This is not a recorded generated image");return;}
    if(!dialogs.confirm("Older scene image","Only continue if this image was generated by Gemini for your reel. Preserve the original, then adjust its edge framing?"))return;
    var ext=existing.match(/\.(png|jpe?g|webp)$/i);if(!ext){toast("Unsupported image format");return;}
    meta={provider:"gemini",extension:ext[1].toLowerCase(),symbolic:files.exists(prefix+".fallback"),bottom_percent:0,right_percent:0,framed:false};
    files.ensureDir(job+"/originals/");
    var original=generatedOriginal(prefix,meta);files.copy(existing,original);
    if(!files.isFile(original)){toast("Cannot preserve original");return;}
    save(prefix+".generated.json",JSON.stringify(meta));
  }
  while(true){
    var c=sheet("Generated image framing",["Adjust bottom/right margin · "+meta.bottom_percent+"% / "+meta.right_percent+"%","View original image","View current scene image","Restore original framing","Back"]);
    if(c<0||c===4)return;
    if(c===1)viewMedia(generatedOriginal(prefix,meta),"Return to framing");
    if(c===2)viewMedia(sceneImagePath(prefix),"Return to framing");
    if(c===0){
      var values=sliderSheet("Crop visible edge margin",[{label:"Bottom (%)",min:0,max:20,step:1,value:meta.bottom_percent},{label:"Right (%)",min:0,max:15,step:1,value:meta.right_percent}]);
      if(values)try{reframeGenerated(prefix,meta,values[0],values[1]);toast("Framing updated");}catch(e){checkpoint();dialogs.alert("Reframe failed",sanitizeLog(e));}
    }
    if(c===3){
      var original=generatedOriginal(prefix,meta);
      if(files.isFile(original)){
        var target=prefix+"."+meta.extension;
        var temp=target+".restore";
        files.copy(original,temp);if(!files.isFile(temp)){toast("Cannot restore original");continue;}
        android.system.Os.rename(temp,target);
        [".png",".jpg",".jpeg",".webp",".img"].forEach(function(ext){if(prefix+ext!==target)files.remove(prefix+ext);});
        meta.bottom_percent=0;meta.right_percent=0;meta.framed=false;save(prefix+".generated.json",JSON.stringify(meta));
      }
    }
  }
}
function runOcrTxt(imgPath, outBase, timeoutMs) {
  var txt = outBase + ".txt", stFile = outBase + ".ocr.json";
  files.remove(txt); files.remove(stFile);
  invoke("python", [C.home + "/.newsreel/studio.py", "--ocr", imgPath, outBase, stFile, "hin+eng", "6", "txt"]);
  var st = waitFor(function() {
    if (!files.isFile(stFile)) return false;
    return readJson(stFile, false);
  }, timeoutMs || 60000, "OCR timed out", 600);
  files.remove(stFile);
  if (!st || st.status !== "OK" || !files.isFile(txt)) {
    fail("OCR failed: " + String(st && st.error || "no output"));
  }
  return String(files.read(txt)).trim();
}
function ocrCurrentScreen(topRatio, bottomRatio) {
  ensureProjection();
  var shot = safeCaptureScreen(), crop = null;
  var base = job + "/ocr";
  try {
    var top = Math.floor(shot.height * topRatio);
    var bottom = Math.floor(shot.height * bottomRatio);
    crop = images.clip(shot, 0, top, shot.width, Math.max(100, bottom - top));
    images.save(crop, base + ".png");
  } finally {
    try { if (crop) crop.recycle(); } catch (e) {}
    try { if (shot) shot.recycle(); } catch (e) {}
  }
  return runOcrTxt(base + ".png", base, 45000);
}
function source() {
  var pkg = currentPackage(), ins = /inshorts|newsinshorts/i.test(pkg), seen = {}, chunks = [];
  if (pkg === "com.openai.chatgpt" || pkg === "com.google.android.apps.bard" ||
      pkg === context.getPackageName() || /launcher|systemui/i.test(pkg))
    fail("पहले koi bhi article, post ya image खोलें, फिर Reel दबाएँ।");
  var isMediaOrSocial = /instagram|gallery|photos|miui\.gallery|facebook|katana|twitter|android\.x|whatsapp|telegram|reddit/i.test(pkg);
  function collect() {
    var all = collection(packageName(pkg).visibleToUser(true));
    all.forEach(function(n) {
      var s = String(n.text() || n.desc() || "").trim(), y = n.bounds().centerY() / device.height;
      if (s.length >= 18 && !seen[s] && !UI_JUNK_RX.test(s) && (!ins || (y >= C.articleTop && y < C.articleBottom))) {
        seen[s] = true;
        chunks.push(s);
      }
    });
  }
  collect();
  if (!ins && /chrome|firefox|browser|edge|brave/i.test(pkg)) {
    for (var i = 0; i < 7; i++) {
      var before = chunks.length;
      swipe(device.width * 0.44, device.height * 0.77, device.width * 0.44, device.height * 0.34, 450);
      sleep(550);
      if (currentPackage() !== pkg) break;
      collect();
      if (chunks.length === before) break;
    }
  }
  save(job + "/source-label.txt", ins ? "Inshorts" : "");
  var body = chunks.join("\n").slice(0, 8000);
  // InShorts: capture publisher / share / original links visible on screen for reference discovery
  if (ins) {
    try {
      var pubLinks = [];
      var nodes = collection(packageName(pkg).visibleToUser(true));
      nodes.forEach(function(n) {
        var t = String(n.text() || n.desc() || "").trim();
        if (/^https?:\/\//i.test(t) && !/inshorts\.com\/(?:app)?$/i.test(t)) {
          pubLinks.push(t);
        }
        try {
          var href = n.attr ? String(n.attr("href") || "") : "";
          if (/^https?:\/\//i.test(href)) pubLinks.push(href);
        } catch (e2) {}
      });
      if (pubLinks.length) {
        var uniq = [];
        var seenL = {};
        pubLinks.forEach(function(u) { if (!seenL[u]) { seenL[u] = 1; uniq.push(u); } });
        save(job + "/publisher_links.json", JSON.stringify({ links: uniq.slice(0, 8) }, null, 2));
        // Prefer non-inshorts publisher as page to fetch for video candidates
        var best = null;
        for (var pi = 0; pi < uniq.length; pi++) {
          if (!/inshorts/i.test(uniq[pi])) { best = uniq[pi]; break; }
        }
        if (best) {
          try {
            phase("Fetching publisher page for reference...");
            var pubText = linkText(best);
            if (pubText && pubText.length > 80) {
              // Keep original Inshorts body; append publisher text for richer context
              body = body + "\n\n[Publisher]\n" + pubText.slice(0, 8000);
            }
          } catch (fe) {
            log("Publisher fetch soft-fail: " + fe);
            // Do not fail the whole job — offer manual fallback later in reference flow
            save(job + "/publisher_fetch_error.txt", String(fe));
          }
        }
      }
    } catch (e) { log("Inshorts publisher scan: " + e); }
  }

  // Auto-OCR: runs on Inshorts if short, on gallery/media posts if text is scarce, or any screen with < 120 chars
  var isGallery = /gallery|photos|miui\.gallery/i.test(pkg);
  if ((ins && body.length < 100) || isGallery || (isMediaOrSocial && body.trim().length < 220) || body.trim().length < 110) {
    try {
      phase("Reading text from post/image (OCR)...");
      var ocrText = ins ? ocrCurrentScreen(C.articleTop, C.articleBottom) : ocrCurrentScreen(0.06, 0.90);
      if (ocrText && ocrText.length > 25) {
        if (!body || body.length < 60) body = ocrText;
        else if (body.toLowerCase().indexOf(ocrText.slice(0, 40).toLowerCase()) < 0) body = ocrText + "\n\n" + body;
      }
    } catch (e) { log("OCR fallback error: " + String(e)); }
  }
  body = body.trim().slice(0, 16000);
  if (body.length < 45) fail("Post/Image text insufficient. Open a clearer post or article.");
  return body;
}

function linkText(url) {
  // Canonical metadata contract: article.txt + article.meta.json
  var out = job + "/article_fetch.txt", st = job + "/article.status";
  files.remove(st);
  if (files.exists(job + "/article.meta.json")) files.remove(job + "/article.meta.json");
  files.remove(out); files.remove(out.replace(/\.txt$/, ".meta.json"));
  invoke("python", [C.home + "/.newsreel/fetch.py", url, out, st]);
  var s = waitFor(function() { return files.exists(st) ? files.read(st) : false; }, 45000, "Link fetch timed out", 700);
  if (s !== "OK") fail(s);
  // Also persist original requested URL if meta missing page_url
  try {
    var metaF = job + "/article.meta.json";
    var fetchedMeta=out.replace(/\.txt$/, ".meta.json");
    if(files.exists(fetchedMeta))save(metaF,files.read(fetchedMeta));
    if (files.exists(metaF)) {
      var m = JSON.parse(files.read(metaF));
      if (!m.original_url) m.original_url = url;
      save(metaF, JSON.stringify(m, null, 2));
    } else {
      save(metaF, JSON.stringify({ original_url: url, page_url: url, videos: [] }, null, 2));
    }
  } catch (e) { log("meta persist: " + e); }
  return files.read(out);
}
function savePhotoImage(img) {
  if(!img)fail("Selected photo could not be decoded");
  var dest=job+"/photo.png",tmp=job+"/photo.part.png";
  try {
    if(img.getWidth()<32||img.getHeight()<32)fail("Photo is too small or damaged");
    images.save(img,tmp,"png",100);
    if(!files.isFile(tmp))fail("Photo could not be saved");
    android.system.Os.rename(tmp,dest);
  }finally{img.recycle();}
  return dest;
}
function capturePhoto() {
  while(true){
    checkpoint();
    var recent=listImages().filter(function(p){return p.indexOf("/NewsReel/")<0;}).sort(function(a,b){return new java.io.File(b).lastModified()-new java.io.File(a).lastModified();}).slice(0,6);
    var rows=["Use photo currently open on screen","Choose photo from Android gallery","Manual file path"].concat(recent.map(function(p){return {text:files.getName(p),thumbnail:p};}));
    var pick=sheet("Photo input — select source",rows);
    if(pick<0)fail("Photo selection cancelled — Resume to choose again.");
    try{
      if(pick===0){
        ensureProjection();sleep(350);
        var shot=safeCaptureScreen(),w=shot.getWidth(),h=shot.getHeight();
        var crop=null;
        try{crop=images.clip(shot,0,Math.floor(h*.06),w,Math.floor(h*.84));}
        finally{try{shot.recycle();}catch(e){}}
        savePhotoImage(crop);return;
      }
      var path=null,temp=null;
      if(pick===1){temp=job+"/photo_gallery.img";path=pickGallery("image",temp);}
      else if(pick===2)path=dialogs.rawInput("Photo file path","/sdcard/Pictures/");
      else path=recent[pick-3];
      if(!path||!files.isFile(path)){toast("No valid photo selected — try again");continue;}
      try{savePhotoImage(images.read(path));return;}finally{if(temp)files.remove(temp);}
    }catch(e){checkpoint();dialogs.alert("Photo input",sanitizeLog(e)+"\nChoose a different source or cancel to pause.");}
  }
}
function ensurePhotoArticle(){
  checkpoint();
  if(!files.isFile(job+"/photo.png"))capturePhoto();
  if(!files.isFile(job+"/photo.png"))fail("Photo was not saved; Resume to select again.");
  // Both fresh capture and resumed capture must enter the same analysis stage.
  if(!files.isFile(job+"/article.txt"))readPhoto();
  if(!files.isFile(job+"/article.txt"))fail("Photo analysis not approved — Resume.");
}
function attachmentVisible(){
  try{return nodes().some(function(n){return /remove (?:attachment|image|photo)|attached (?:photo|image|file)|photo\.png|हटाएं.*(?:फ़ोटो|इमेज|अटैच)|attachment preview/i.test(label(n));});}catch(e){return false;}
}
function sharePhoto() {
  var shared=false;
  try {
    freshChat();
    var I=android.content.Intent,intent=new I(I.ACTION_SEND),uri=app.getUriForFile(job+"/photo.png");
    intent.setType("image/png");intent.putExtra(I.EXTRA_STREAM,uri);intent.setClipData(android.content.ClipData.newRawUri("InfoReel photo",uri));
    intent.setPackage(active.pkg);intent.addFlags(I.FLAG_GRANT_READ_URI_PERMISSION|I.FLAG_ACTIVITY_NEW_TASK);
    context.startActivity(intent);
    waitFor(function(){return providerAvailable()&&editor();},20000,"Provider photo composer unavailable");
    sleep(1000);shared=true;
    if(attachmentVisible())return true;
  }catch(e){checkpoint();phase("Photo sharing unavailable: "+sanitizeLog(e).slice(0,160));}
  var action=sheet("Photo attachment · "+active.name,[(shared?"Photo is attached — analyze now":"Open provider and attach manually"),"Attach manually (if preview is missing)","Use offline OCR / manual description"]);
  if(action<0)fail("Photo analysis cancelled — Resume.");
  if(action===2)return false;
  if(!shared||action===1){
    try{freshChat();}catch(e){checkpoint();dialogs.alert("Provider unavailable","Use offline OCR or write the photo description.");return false;}
    dialogs.alert("Attach photo",active.name+" chat mein + dabakar photo attach karo: "+job+"/photo.png. Attachment visible hone ke baad OK dabao.");
    waitFor(function(){return providerAvailable()&&editor();},120000,"Provider input unavailable");
    if(!attachmentVisible()&&!dialogs.confirm("Confirm attachment","Kya photo actually composer mein attached hai?"))return false;
  }
  return true;
}
function photoResponse(raw,tag){
  var str=String(raw||"");
  // Scan each object, tolerate JSON rendered inside markdown and split nodes.
  for(var i=0;i<str.length;i++){
    if(str.charAt(i)!=="{")continue;
    var depth=0,quoted=false,escaped=false;
    for(var j=i;j<str.length;j++){
      var c=str.charAt(j);
      if(quoted){if(escaped)escaped=false;else if(c==="\\")escaped=true;else if(c==='"')quoted=false;}
      else if(c==='"')quoted=true;
      else if(c==="{")depth++;
      else if(c==="}"&&--depth===0){
        try{var result=JSON.parse(str.slice(i,j+1));if(result&&String(result.request_id)===String(tag)&&typeof result.photo_type==="string"&&(typeof result.text==="string"||typeof result.seen==="string"))return result;}catch(e){}
        break;
      }
    }
  }
  return null;
}
function analyzePhotoProvider(){
  if(!sharePhoto())return null;
  var tag=files.getName(job)+"-photo-"+Date.now();
  send("Analyze ONLY the actually attached photo, never invent an image. Ignore phone UI, status bar, buttons, menus, usernames and like counts. "+
    "Return JSON with request_id "+JSON.stringify(tag)+", photo_type (quote, news, product, place, meme, private, or missing), text (exact readable words), seen (one sentence describing the photo), look (only medium and palette). "+
    "If no photo is attached, use missing. If it is a private chat, ID, bank screen or personal document use private and do not copy any personal information. Do not identify people from their faces.");
  return waitFor(function(){
    if(!providerPollReady())return false;
    var arr=providerNodes(true).map(label);
    for(var i=arr.length-1;i>=0;i--){var r=photoResponse(arr[i],tag);if(r)return r;}
    return photoResponse(arr.join("\n"),tag)||photoResponse(arr.join(" "),tag)||false;
  },120000,"Photo analysis response missing or unreadable",900);
}
function analyzePhotoOffline(){
  return cleanPhotoText(runOcrTxt(job+"/photo.png",job+"/photo_ocr",60000));
}
function manualPhotoResult(ocr){
  if(!dialogs.confirm("Photo privacy","Use only a public/authorized photo. Do not create a reel from private chats, IDs, bank or personal documents."))fail("Photo privacy not approved");
  var types=["news","quote","product","place","meme"],pick=sheet("Photo type",types);
  if(pick<0)fail("Photo analysis cancelled — Resume.");
  var description=dialogs.rawInput("Describe the photo / correct extracted text",ocr||"");
  if(description===null||!String(description).trim())fail("Photo description required — Resume.");
  return {photo_type:types[pick],text:String(description).trim(),seen:"User-reviewed photo description",look:"",manual:true};
}
function readPhoto(){
  var r=readJson(job+"/photo_analysis.json",null);
  if(!r){
    while(true){
      checkpoint();setBadge("READ");phase("Reading saved source photo");
      var choice=sheet("Read photo",["Analyze using "+active.name,"Offline Hindi/English OCR","Enter description manually","Choose a different photo"]);
      if(choice<0)fail("Photo analysis cancelled — Resume.");
      if(choice===0){
        try{r=analyzePhotoProvider();}
        catch(e){checkpoint();if(/cancelled|privacy|session time limit/i.test(String(e)))throw e;dialogs.alert("Photo analysis failed",sanitizeLog(e)+"\nRetry, use OCR or enter description.");}
        if(r&&String(r.photo_type)==="missing"){r=null;toast("Provider did not receive photo — attach again or use OCR.");}
      }else if(choice===1){
        var text="";
        try{text=analyzePhotoOffline();}catch(e){checkpoint();dialogs.alert("OCR unavailable",sanitizeLog(e)+"\nYou can type the description.");}
        r=manualPhotoResult(text);
      }else if(choice===2)r=manualPhotoResult("");
      else if(choice===3){capturePhoto();files.remove(job+"/photo_analysis.json");continue;}
      if(r){save(job+"/photo_analysis.json",JSON.stringify(r,null,2));break;}
    }
  }
  reviewPhotoResult(r);
}
function reviewPhotoResult(r){
  r.text=cleanPhotoText(r.text);
  r.look=String(r.look||"").split(/[,;.]/).filter(function(x){return !/\b(bar|bars|interface|ui|frame|framed|screenshot|button|icon)s?\b/i.test(x);}).join(",");
  var types=["quote","news","product","place","meme"];
  var kind=String(r.photo_type||"").toLowerCase(),note=String(r.note||"");
  if(kind==="private")fail("Private photo/document detected. Choose a different authorized public image in a new job.");
  if(types.indexOf(kind)<0)kind="news";
  while(true){
    checkpoint();
    var c=sheet("Photo · "+kind+" · "+String(r.text||r.seen||"").slice(0,140),["Approve photo and create script","Change type","Add instructions","Correct photo text","Review full extracted text"]);
    if(c<0)fail("Photo review cancelled — Resume.");
    if(c===0){if(!String(r.text||"").trim()&&!String(r.seen||"").trim()){toast("Provide photo description first");continue;}break;}
    if(c===1){var t=sheet("Photo type",types);if(t>=0)kind=types[t];}
    if(c===2){var x=dialogs.rawInput("What should this reel explain?",note);if(x!==null)note=String(x).trim();}
    if(c===3){var e=dialogs.rawInput("Photo text / description",String(r.text||""));if(e!==null)r.text=String(e);}
    if(c===4)dialogs.alert("Extracted photo text",String(r.text||"")+"\n\nVisible: "+String(r.seen||""));
    r.photo_type=kind;r.note=note;save(job+"/photo_analysis.json",JSON.stringify(r,null,2));
  }
  save(job+"/photo.json",JSON.stringify({kind:kind,text:String(r.text||""),look:String(r.look||""),seen:String(r.seen||""),note:note}));
  save(job+"/article.txt","Source is a photo ("+kind+").\nWritten in it: "+String(r.text||"")+"\nVisible: "+String(r.seen||"")+(note?"\nUser request: "+note:""));
  save(job+"/source-label.txt","Photo");
}
function cleanPhotoText(t) {
  return String(t || "").split("\n").filter(function(l) {
    var x = l.trim();
    return x && !/^\d{1,2}[:.]\d{2}(\s*[AP]M)?$/i.test(x) && !/^\d+\s*%$/.test(x) &&
      !/^((january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(,?\s*\d{4})?|\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4})$/i.test(x);
  }).join("\n");
}
function photoStyle() {
  var f = job + "/photo.json";
  if (!files.exists(f)) return "";
  var p = JSON.parse(files.read(f));
  var styles = {
    quote: " PHOTO MODE QUOTE (overrides the news storytelling arc): tell a short emotional story that leads to this quote; the last lines say the quote faithfully; category QUOTE; mood calm; no news facts.",
    news: " PHOTO MODE NEWS: say only what the photo itself shows or states.",
    product: " PHOTO MODE PRODUCT: explain the product and its features; no invented claims.",
    place: " PHOTO MODE PLACE: a did-you-know style reel using only facts you are sure of.",
    meme: " PHOTO MODE MEME: light and funny, kind to any person shown."
  };
  return (styles[p.kind] || "") + " REFERENCE PHOTO RULE: the photo is only a mood reference, not a template. Borrow just this medium and palette: " + p.look +
    ". Each scene visual must show what ITS OWN line says, with its own subject, action, place, camera angle and lighting. Do not repeat the photo's objects or layout unless that line talks about them, and no two scenes may share the same main object or setting.";
}
function isViewerScreen(list) {
  list = list || nodes();
  return list.some(function(n) {
    var s = label(n);
    if (active.key === "gemini") return /^(describe an edit|describe|restyle|select|resize|erase)$/i.test(s);
    return active.viewer.test(s);
  });
}
function editor() {
  var list=providerNodes(false);
  for(var i=0;i<list.length;i++){
    var e=list[i];if(!/EditText$/.test(String(e.className()||"")))continue;
    if(active.key==="gemini"&&active.viewerEditHint.test(label(e)))continue;
    return e;
  }
  return null;
}
function closeImageViewer() {
  for (var attempt = 0; attempt < 5; attempt++) {
    var list = nodes();
    if (!isViewerScreen(list) && editor()) return true;
    var closeBtn = match(active.closeViewer);
    if (closeBtn) {
      tap(closeBtn);
      sleep(700);
      if (!isViewerScreen(nodes()) && editor()) return true;
    }
    if(!providerBack())break;
    sleep(900);
    if (!isViewerScreen(nodes()) && editor()) return true;
  }
  return Boolean(editor());
}
// Chupchap nayi chat: button mile to tap, na mile to bina ruke aage badho
function freshChat() {
  ensureProviderWindow();
  sleep(1200);
  if (isViewerScreen(nodes())) closeImageViewer();
  var fresh = match(active.newChat);
  if (!fresh) {
    var menu = match(active.menu);
    if (menu) {
      tap(menu); sleep(900); fresh = match(active.newChat);
      if (!fresh) { providerBack(); sleep(700); }
    }
  }
  if (fresh) { tap(fresh); sleep(900); }
  if (!editor()) {
    var box = match(/^(ask gemini|ask chatgpt|message chatgpt)$/i);
    if (box) tap(box);
  }
  waitFor(editor, 20000, active.name + " input field unavailable");
}
function send(s) {
  resetWindowPolling(); if(!providerAvailable()||!editor())ensureProviderWindow();
  var e = waitFor(editor, 20000, "Message field unavailable");
  if (!e.setText(s)) fail(active.name + " input rejected text.");
  var b = waitFor(function() { return match(active.send); }, 9000, "Send button unavailable in " + active.name);
  if (!tap(b)) fail("Send failed");
}
// --- Reference clip: automatic detection + local/manual fallback + narration timing ---
var PANEL = null; // AI panel size while a reference-window image is being made
function loadRefMeta() {
  var f = job + "/reference.json";
  try { if (job && files.exists(f)) return JSON.parse(files.read(f)); } catch (e) {}
  return null;
}
function runHelper(script, args, outJson, timeoutMs) {
  checkpoint();
  if (files.exists(outJson)) files.remove(outJson);
  invoke("python", [C.home + "/.newsreel/" + script].concat(args));
  return waitFor(function() {
    if (!files.exists(outJson)) return false;
    try { return JSON.parse(files.read(outJson)); } catch (e) { return false; }
  }, timeoutMs, "Termux step timed out: " + script, 800);
}
function ask(label, value) {
  var v = dialogs.rawInput(label, String(value));
  if (v === null) return value;
  return String(v).trim();
}
function isHttpUrl(s) {
  return /^https?:\/\/[^\s/?#]+(?:[/?#][^\s]*)?$/i.test(String(s || "").trim());
}
function looksLikeVideoUrl(s) {
  s = String(s || "").trim();
  if (!s) return false;
  if (/\.(mp4|webm|m3u8|mov)(\?|$)/i.test(s)) return true;
  if (/youtube\.com|youtu\.be|vimeo\.com|twitter\.com|x\.com|instagram\.com|fb\.watch|facebook\.com\/.*\/videos/i.test(s)) return true;
  return false;
}
/** Collect candidate reference URLs from article text, OCR, publisher HTML, OG/JSON-LD, and screen nodes. */
function detectReferenceCandidates() {
  var found = [], seen = {};
  function add(u, kind, meta) {
    u = String(u || "").trim();
    if (!u) return;
    if (seen[u]) { if (meta) ["title","thumbnail","duration","source"].forEach(function(k){ if(meta[k]) seen[u][k]=meta[k]; }); return; }
    if (!isHttpUrl(u) && !files.isFile(u)) return;
    var c = { url: u, kind: kind || "url" };
    if (meta) ["title","thumbnail","duration","source"].forEach(function(k){ if(meta[k]) c[k]=meta[k]; });
    seen[u] = c; found.push(c);
  }
  // Article body / topic text (also contains URLs appended by fetch.py video hunter)
  try {
    var body = files.exists(job + "/article.txt") ? files.read(job + "/article.txt") : "";
    var urlRx = /https?:\/\/[^\s<>"')\]]+/gi, m;
    while ((m = urlRx.exec(body))) {
      var u = m[0].replace(/[.,;:!?)]+$/, "");
      if (looksLikeVideoUrl(u) || /inshorts|news|article|story/i.test(u)) add(u, "article");
    }
  } catch (e) {}
  // Canonical article.meta.json from fetch.py (OG video, JSON-LD, source tags, publisher links)
  // Also accept legacy article.txt.meta.json / link.txt.meta.json for upgrade compatibility
  try {
    var metaCandidates = [
      job + "/article.meta.json",
      job + "/article.txt.meta.json",
      job + "/link.txt.meta.json"
    ];
    for (var mi = 0; mi < metaCandidates.length; mi++) {
      var metaF = metaCandidates[mi];
      if (!files.exists(metaF)) continue;
      var meta = JSON.parse(files.read(metaF));
      if (meta.page_url) add(meta.page_url, "publisher_page");
      if (meta.resolved_url && meta.resolved_url !== meta.page_url) add(meta.resolved_url, "publisher_page");
      if (meta.original_url) add(meta.original_url, "original_link");
      (meta.videos || []).forEach(function(v) {
        if (v && v.url) add(v.url, v.kind || "html_video", v);
      });
      break;
    }
  } catch (e) {}
  // Saved publisher links from Inshorts scan
  try {
    var plF = job + "/publisher_links.json";
    if (files.exists(plF)) {
      var pl = JSON.parse(files.read(plF));
      (pl.links || []).forEach(function(u) { if (u) add(u, "inshorts_publisher"); });
    }
  } catch (e) {}
  // Inshorts / news publisher original link from on-screen nodes (skip unrelated apps/overlays)
  try {
    var pkg = currentPackage();
    var ownPkg = (typeof context !== "undefined" && context.getPackageName) ? context.getPackageName() : "";
    if (pkg && pkg !== ownPkg && !/chatgpt|apps\.bard|launcher|systemui|termux/i.test(pkg)) {
      var nodes = collection(packageName(pkg).visibleToUser(true));
      nodes.forEach(function(n) {
        var t = String(n.text() || n.desc() || "").trim();
        if (isHttpUrl(t)) add(t, "screen");
        try {
          var href = n.attr ? String(n.attr("href") || "") : "";
          if (isHttpUrl(href)) add(href, "href");
        } catch (e2) {}
      });
    }
  } catch (e) {}
  // Relevance: prefer direct video and publisher pages over random links
  found.sort(function(a, b) {
    function score(c) {
      var s = 0;
      if (/\.(mp4|webm|m3u8)(\?|$)/i.test(c.url)) s += 5;
      if (/og_video|jsonld|source_tag|video_src|html_video/i.test(c.kind)) s += 4;
      if (/iframe|youtube|vimeo/i.test(c.url + c.kind)) s += 3;
      if (/publisher/i.test(c.kind)) s += 2;
      return -s;
    }
    return score(a) - score(b);
  });
  return found;
}
/** Try to resolve a playable local file from URL via Termux helper (yt-dlp / direct). */
function tryDownloadReference(url) {
  phase("Reference video download: " + String(url).slice(0, 60));
  save(job + "/ref_download.json", JSON.stringify({ url: url }));
  var meta = runHelper("ref_video.py", ["--download", job, job + "/ref_download.json", job + "/ref_dl_meta.json"],
    job + "/ref_dl_meta.json", 300000);
  if (meta && meta.status === "OK" && meta.local_path && files.isFile(meta.local_path)) return meta.local_path;
  if (meta && meta.error) toast("Download fail: " + sanitizeLog(meta.error).slice(0, 80));
  return null;
}
function getReferenceMode() {
  var cfg = readJson(job ? job + "/job_settings.json" : "", {});
  var global = readJson(C.root + "/assets/reference_mode.json", {mode:"auto"});
  return /^(auto|manual|off)$/.test(cfg.reference_mode) ? cfg.reference_mode : (/^(auto|manual|off)$/.test(global.mode) ? global.mode : "auto");
}
function skipReference(reason) {
  save(job + "/reference.json", JSON.stringify({ skipped:true, reason:reason }));
  files.remove(job + "/ref_draft.json");
}
function pauseReference(message) { fail("Paused: " + message + " — Resume to continue."); }
function probeReference(cfg) {
  save(job + "/ref_cfg.json", JSON.stringify(cfg));
  return runHelper("ref_video.py", ["--probe", job, job + "/ref_cfg.json", job + "/ref_probe.json"],job + "/ref_probe.json",120000);
}
function processReference(cfg) {
  checkpoint(); phase("Reference preview");
  save(job + "/ref_draft.json", JSON.stringify(cfg));
  save(job + "/ref_cfg.json", JSON.stringify(cfg));
  return runHelper("ref_video.py", [job,job + "/ref_cfg.json",job + "/ref_meta.json"],job + "/ref_meta.json",600000);
}
function refDefaults(path) { return {input:path,start_time:0,end_time:null,crop:[0,0,100,100],panel_scale:1,blur:true,blur_strength:28,fit_mode:"fill",reel_start:null}; }
function approveReference(meta,cfg) {
  cfg.start_time=meta.start_time; cfg.end_time=meta.end_time;
  meta.approved=true; meta.approved_config=cfg;
  meta.reel_start=cfg.reel_start == null ? null : Number(cfg.reel_start);
  meta.timing_mode=meta.reel_start == null ? "narration" : "manual";
  save(job + "/reference.json",JSON.stringify(meta,null,2));
  files.remove(job + "/ref_draft.json");
  return meta;
}
function previewReference(cfg) {
  var meta = null, probe = probeReference(cfg);
  if (!probe || probe.status !== "OK") { dialogs.alert("Cannot open clip",String(probe && probe.error || "Invalid video"));files.remove(job+"/ref_draft.json"); return "replace"; }
  while (true) {
    checkpoint();
    if (!meta) {
      meta=processReference(cfg);
      if (meta.status !== "OK") { dialogs.alert("Preview failed",String(meta.error)); meta=null; }
    }
    var c=sheet("Reference preview · "+(meta ? meta.selected_duration+"s · "+meta.orientation : "adjust clip"),[
      "Play processed preview (external player)", "Approve exact preview", "Trim start / end", "Crop: "+cfg.crop.join(","),
      "Panel size: "+cfg.panel_scale+"×", "Fit / Fill: "+cfg.fit_mode, "Blur: "+(cfg.blur ? cfg.blur_strength : "OFF"),
      "Narration anchor / manual reel start", "Describe footage", "Reset editing", "Replace source", "Explicitly skip reference"]);
    if (c<0) { save(job+"/ref_draft.json",JSON.stringify(cfg)); pauseReference("Reference approval cancelled"); }
    if (c===0 && meta) { try { viewMedia(meta.preview_video,"Return to preview editor"); } catch(e) { dialogs.alert("Play preview",meta.preview_video); } }
    if (c===1 && meta) { approveReference(meta,cfg); return "approved"; }
    if (c===2) {
      var trim=sliderSheet("Trim · maximum 20 seconds",[{label:"Start (s)",min:0,max:probe.duration,step:.04,value:cfg.start_time},{label:"End (s)",min:0,max:probe.duration,step:.04,value:cfg.end_time==null?Math.min(probe.duration,cfg.start_time+20):cfg.end_time}]);
      if(trim){ if(trim[1]<=trim[0] || trim[1]-trim[0]>20.001) toast("Choose a positive clip up to 20s"); else {cfg.start_time=trim[0];cfg.end_time=trim[1];meta=null;} }
    }
    if(c===3) {
      var crop=sliderSheet("Crop percentages",["Left","Top","Width","Height"].map(function(k,i){return {label:k,min:i<2?0:10,max:i<2?90:100,step:1,value:cfg.crop[i]};}));
      if(crop){if(crop[0]+crop[2]>100||crop[1]+crop[3]>100)toast("Crop must stay within video");else{cfg.crop=crop;meta=null;}}
    }
    if(c===4){var size=sliderSheet("Panel size",[{label:"Scale",min:.75,max:1.25,step:.05,value:cfg.panel_scale}]);if(size){cfg.panel_scale=size[0];meta=null;}}
    if(c===5){var f=sheet("Reference framing",["Fit — show entire crop","Fill — cover panel"]);if(f>=0){cfg.fit_mode=f===0?"fit":"fill";meta=null;}}
    if(c===6){var blur=sheet("Privacy blur",["Enable / adjust strength","Disable blur"]);if(blur===0){var v=sliderSheet("Blur",[{label:"Strength",min:6,max:50,step:2,value:cfg.blur_strength}]);if(v){cfg.blur=true;cfg.blur_strength=v[0];meta=null;}}else if(blur===1&&dialogs.confirm("Disable blur?","Only if safe and permitted to show identifiable people.")){cfg.blur=false;meta=null;}}
    if(c===7){var rs=dialogs.rawInput("Reel start (seconds); blank = narration auto",cfg.reel_start==null?"":String(cfg.reel_start));if(rs!==null){if(!rs.trim())cfg.reel_start=null;else if(isFinite(Number(rs))&&Number(rs)>=0)cfg.reel_start=Number(rs);else toast("Invalid start");}}
    if(c===8){var d=dialogs.rawInput("Footage description",cfg.description||"");if(d!==null){cfg.description=d;meta=null;}}
    if(c===9){var reset=refDefaults(cfg.input);["source_url","source_title","source_publisher","description"].forEach(function(k){reset[k]=cfg[k];});cfg=reset;meta=null;}
    if(c===10){files.remove(job+"/ref_draft.json");return "replace";}
    if(c===11){skipReference("explicit_skip");return "skipped";}
    save(job+"/ref_draft.json",JSON.stringify(cfg));
  }
}
function candidateThumbnail(c){
  if(!c.thumbnail||!isHttpUrl(c.thumbnail))return null;
  var key=String(c.thumbnail).split("").reduce(function(a,b){return ((a*31+b.charCodeAt(0))|0);},0);
  var dest=job+"/candidate_"+key+".jpg";
  if(files.isFile(dest))return dest;
  try{var r=http.get(c.thumbnail,{headers:{"User-Agent":"InfoReel"},timeout:5000});if(r.statusCode===200){var b=r.body.bytes();if(b.length<2000000){files.writeBytes(dest,b);return dest;}}}catch(e){}
  return null;
}
function handleReferenceFlow() {
  var done=loadRefMeta(), mode=getReferenceMode();
  if (mode==="off") { if(!done||!done.skipped)skipReference("mode_off"); return; }
  if(done&&(done.approved||done.skipped))return;
  var draft=readJson(job+"/ref_draft.json",null), candidates=[], count=5;
  if(draft&&files.isFile(draft.input)){
    var resumeChoice=sheet("Unapproved reference draft",["Continue editing","Select another source"]);
    if(resumeChoice<0)pauseReference("Draft retained");
    if(resumeChoice===0&&previewReference(draft)!=="replace")return;
  }
  if(mode==="auto")candidates=detectReferenceCandidates();
  while(true){
    checkpoint();
    var rows=[], actions=[];
    function add(label,type,meta){rows.push(label);actions.push({type:type,meta:meta});}
    candidates.slice(0,count).forEach(function(c){add({text:(c.title||c.kind)+" · "+(c.source||c.url)+(c.duration?" · "+c.duration+(typeof c.duration==="number"?"s":""):""),thumbnail: candidateThumbnail(c)},"url",c);});
    if(count<candidates.length)add("Show more candidates","more");
    if(mode==="auto")add("Retry discovery","retry");
    add("Manual video URL","manual"); add("Gallery — select video","gallery"); add("Local file path (fallback)","local"); add("Explicitly skip — normal reel","skip");
    var i=sheet("Reference footage · "+mode,rows);
    if(i<0)pauseReference("Reference selection cancelled");
    var action=actions[i], path=null, url=null, c=action.meta||{};
    if(action.type==="more"){count+=5;continue;}
    if(action.type==="retry"){
      var sources=detectReferenceCandidates(), refreshed=[];
      for(var j=0;j<sources.length&&j<8;j++){
        var item=sources[j];if(!/publisher|original_link|article/.test(item.kind)||looksLikeVideoUrl(item.url))continue;
        try{var res=runHelper("fetch.py",["--videos",item.url,job+"/ref_retry.json",job+"/ref_retry.status"],job+"/ref_retry.json",45000);if(res.status==="OK")refreshed=refreshed.concat(res.videos||[]);}catch(e){checkpoint();}
      }
      var byUrl={};candidates=[];
      refreshed.concat(sources).forEach(function(v){if(!byUrl[v.url]){byUrl[v.url]=1;candidates.push(v);}});
      count=5;continue;
    }
    if(action.type==="skip"){skipReference("explicit_skip");return;}
    if(action.type==="url"||action.type==="manual"){
      url=action.type==="url"?c.url:dialogs.rawInput("Authorized video / public page URL","");
      if(url===null)continue;
      if(!isHttpUrl(url)||!/^https?:\/\/[^\s/]+/i.test(url)){toast("Invalid URL — choose again");continue;}
      if(!dialogs.confirm("Use this footage?","Only select media you own or have permission to use. "+url))continue;
      path=tryDownloadReference(url); if(!path){toast("Download failed — retry or choose local");continue;}
    }
    if(action.type==="gallery")path=pickGallery("video",job+"/ref_gallery_"+Date.now()+".mp4");
    if(action.type==="local")path=dialogs.rawInput("Local video path","/sdcard/Download/");
    if(!path||!files.isFile(path)){toast("No valid file selected — choose again");continue;}
    var cfg=refDefaults(path);
    if(url){cfg.source_url=url;cfg.source_title=c.title;cfg.source_publisher=c.source;}
    if(previewReference(cfg)!=="replace")return;
  }
}
function recoverReference() {
  var old=loadRefMeta();
  if(!old||!old.approved)return;
  if(files.exists(job+"/ref_processed.mp4")&&old.approved_config&&old.processed_hash){
    var verify=runHelper("ref_video.py",["--verify",job,job+"/reference.json",job+"/ref_verify.json"],job+"/ref_verify.json",120000);
    if(verify.status==="OK"&&verify.match)return;
  }
  var cfg=old.approved_config||readJson(job+"/ref_cfg.json",null)||refDefaults(old.input_path);
  ["crop","start_time","end_time","panel_scale","blur","blur_strength","fit_mode","source_url","source_title","source_publisher","description"].forEach(function(k){if(old[k]!=null)cfg[k]=old[k];});
  cfg.reel_start=old.timing_mode==="manual"?old.reel_start:null;
  if(!files.isFile(cfg.input)&&old.source_url)cfg.input=tryDownloadReference(old.source_url);
  if(!cfg.input||!files.isFile(cfg.input)){
    old.approved=false;save(job+"/reference.json",JSON.stringify(old));invalidateReferenceImages();handleReferenceFlow();return;
  }
  // Revoke approval before changing media; a crash can never approve a replaced clip.
  old.approved=false;save(job+"/reference.json",JSON.stringify(old));
  var meta=processReference(cfg);
  if(meta.status==="OK"&&old.source_hash&&old.source_hash===meta.source_hash&&JSON.stringify(old.layout)===JSON.stringify(meta.layout)&&old.selected_duration===meta.selected_duration&&
      ["crop","panel_scale","blur","blur_strength","fit_mode","start_time","end_time"].every(function(k){return JSON.stringify(old[k])===JSON.stringify(meta[k]);})){
    meta=approveReference(meta,cfg);meta.reel_start=old.reel_start;meta.timing_mode=old.timing_mode;meta.timing_signature=old.timing_signature;save(job+"/reference.json",JSON.stringify(meta));return;
  }
  invalidateReferenceImages();
  dialogs.alert("Reference changed","Source or layout needs new approval.");
  if(previewReference(cfg)==="replace")handleReferenceFlow();
}
function frame(sec){return Math.round(Number(sec)*25);}
function applyNarrationReferenceTiming(plan) {
  var ref=loadRefMeta();if(!ref||!ref.approved)return;
  phase("Reference timing");
  var t=runHelper("render.py",["--timeline",job,"--audio-only"],job+"/timeline.json",300000);
  if(!t||t.error||!t.scenes||!t.scenes.length||t.fps!==25)pauseReference("Audio timeline unavailable; retry, no duration estimate");
  var total=frame(t.total), len=frame(ref.selected_duration), idx=pickNarrationAnchor(plan,ref);
  var manual=ref.timing_mode==="manual", start=manual?frame(ref.reel_start):(idx>=0?frame(t.scenes[idx].start):null);
  var signature=JSON.stringify([t.scenes,plan.scenes.map(function(s){return s.line;}),len,ref.source_hash]);
  if(ref.timing_signature===signature&&ref.reel_start!=null&&frame(ref.reel_start)>=0&&frame(ref.reel_start)+len<=total)return;
  while(true){
    var valid=start!==null&&isFinite(start)&&start>=0&&start+len<=total;
    var title="Placement · "+(start===null?"choose anchor":(start/25).toFixed(2)+"–"+((start+len)/25).toFixed(2)+"s")+" / "+t.total+"s";
    var opts=valid?["Approve shown placement"]:["Overflow / no anchor — select a correction"];
    opts=opts.concat(["Choose another narration line","Trim clip to available frames","Approve adjusted placement (end-align)","Manual start","Explicitly skip reference"]);
    var c=sheet(title,opts);
    if(c<0)pauseReference("Timing not approved");
    if(c===0){
      if(!valid){toast("Choose one of the correction options below");continue;}
      ref.reel_start=start/25;ref.timing_mode=manual?"manual":"narration";ref.narration_scene=idx>=0?idx+1:null;ref.narration_line=idx>=0?plan.scenes[idx].line:"";ref.timing_signature=signature;save(job+"/reference.json",JSON.stringify(ref,null,2));return;
    }
    if(c===1){var picked=sheet("Choose narration anchor",plan.scenes.map(function(s,i){return (t.scenes[i].start)+"s · "+s.line;}));if(picked>=0){idx=picked;start=frame(t.scenes[idx].start);manual=false;}}
    if(c===2){
      var available=total-(start===null?0:start);
      if(available<1){toast("Choose an earlier anchor first");continue;}
      var cfg=ref.approved_config||readJson(job+"/ref_cfg.json",null);
      if(!cfg){pauseReference("Missing approved trim configuration");}
      var startSec=Number(cfg.start_time||0);
      var curEnd=(cfg.end_time!=null&&isFinite(Number(cfg.end_time)))?Number(cfg.end_time):(startSec+len/25);
      cfg.end_time=Math.min(curEnd,startSec+Math.min(available,len)/25);cfg.reel_start=start===null?0:start/25;
      ref.approved=false;save(job+"/reference.json",JSON.stringify(ref));invalidateReferenceImages();
      var result=previewReference(cfg);
      if(result==="replace"){handleReferenceFlow();return applyNarrationReferenceTiming(plan);}
      return applyNarrationReferenceTiming(plan);
    }
    if(c===3){if(len>total){toast("Clip is longer than reel — trim first");continue;}start=total-len;manual=true;idx=-1;}
    if(c===4){var raw=dialogs.rawInput("Manual start seconds",start===null?"":String(start/25));if(raw!==null&&raw.trim()&&isFinite(Number(raw))&&Number(raw)>=0){start=frame(raw);manual=true;idx=-1;}}
    if(c===5){skipReference("timing_explicit_skip");invalidateReferenceImages();return;}
  }
}
/** Score scenes for reference footage narration (Hindi + English). Returns index or -1 if uncertain. */
function pickNarrationAnchor(plan, ref) {
  if (plan.reference_anchor != null) {
    var a = Number(plan.reference_anchor);
    if (a >= 1 && a <= plan.scenes.length && Math.floor(a)===a) return a - 1;
  }
  // Explicit per-scene flag from script planner
  for (var i = 0; i < plan.scenes.length; i++) {
    if (plan.scenes[i].is_reference_anchor || plan.scenes[i].reference_anchor) return i;
  }
  var en = /video|clip|footage|camera|cctv|recording|reel|shot|viral|watch|visual|screen|caught|captured/i;
  var hi = /वीडियो|क्लिप|फुटेज|कैमरा|सीसीटीवी|रिकॉर्ड|शॉट|वायरल|देखो|दिखा|दृश्य|फिल्मा|पकड़|कैद/;
  var desc = String((ref && (ref.description || ref.source_url || ref.input_path)) || "").toLowerCase();
  var scores = plan.scenes.map(function(s, idx) {
    var blob = [s.line, s.visual, s.search_query, s.caption_en, s.label, s.icon].join(" ");
    var score = 0;
    if (en.test(blob)) score += 3;
    if (hi.test(blob)) score += 4;
    if (s.type === "event") score += 1;
    if (desc && blob.toLowerCase().indexOf(desc.slice(0, 12)) >= 0) score += 2;
    // Prefer body scenes over pure hook/outro
    if (idx === 0) score -= 1;
    if (idx === plan.scenes.length - 1) score -= 1;
    return score;
  });
  var best = -1, bestScore = 0;
  for (var j = 0; j < scores.length; j++) {
    if (scores[j] > bestScore) { bestScore = scores[j]; best = j; }
  }
  // Uncertain if no strong signal
  if (bestScore < 3) return -1;
  return best;
}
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
function distance(a, b) {
  return Math.max(Math.abs(((a >> 16) & 255) - ((b >> 16) & 255)),
    Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)), Math.abs((a & 255) - (b & 255)));
}
function findArtwork(grid, w, h) {
  var panels = [], group = null;
  function finish() {
    if (group && group.count >= 20) {
      var left = group.left.sort(function(a, b) { return a - b; });
      var right = group.right.sort(function(a, b) { return a - b; });
      var middle = Math.floor(left.length / 2);
      var r = { x: left[middle], y: group.start, right: right[middle] + 1, bottom: group.last + 1 };
      var width = r.right - r.x, height = r.bottom - r.y;
      var aspect = width / height;
      // Layout-aware: allow wider landscape panels (up to ~2.4) and shorter min height for AI strip panels
      var maxAspect = PANEL ? 2.6 : 2.2;
      var minAspect = PANEL ? 0.35 : 0.40;
      var minH = PANEL ? h * 0.08 : h * 0.12;
      if (width >= w * 0.28 && aspect >= minAspect && aspect <= maxAspect && height >= minH &&
          r.y >= Math.floor(h * 0.05) && r.bottom <= Math.ceil(h * 0.96) && group.count / height > 0.75 &&
          right[Math.floor(middle * 1.4)] - right[Math.floor(middle * 0.6)] < w * 0.10 &&
          left[Math.floor(middle * 1.4)] - left[Math.floor(middle * 0.6)] < w * 0.10 &&
          actualArt(grid, w, r)) panels.push(r);
    }
    group = null;
  }
  for (var y = Math.floor(h * 0.07); y < h * 0.94; y++) {
    var offset = y * w, bg = grid[offset + 1], first = -1, last = -1, count = 0, best = null;
    function span() {
      if (count && last - first + 1 > w * 0.30 && count / (last - first + 1) > 0.72 && (!best || last - first > best[1] - best[0])) best = [first, last];
      first = -1; last = -1; count = 0;
    }
    for (var x = 2; x < w - 2; x++) {
      if (distance(grid[offset + x], bg) > 23) {
        if (first < 0) first = x;
        last = x; count++;
      } else if (last >= 0 && x - last > 3) span();
    }
    span();
    if (best) {
      if (group && (Math.abs(best[0] - group.left[group.count - 1]) > w * 0.19 ||
          Math.abs(best[1] - group.right[group.count - 1]) > w * 0.19)) finish();
      if (!group) group = { start: y, last: y, count: 0, left: [], right: [] };
      group.last = y; group.count++; group.left.push(best[0]); group.right.push(best[1]);
    } else if (group && y - group.last > 2) finish();
  }
  finish();
  panels.sort(function(a, b) { return (b.right - b.x) * (b.bottom - b.y) - (a.right - a.x) * (a.bottom - a.y); });
  return panels[0] || null;
}
function actualArt(grid, w, r) {
  var bins = {}, values = 0, edges = 0, n = 0;
  for (var y = r.y + 2; y < r.bottom - 2; y += 2) {
    for (var x = r.x + 2; x < r.right - 2; x += 2) {
      var c = grid[y * w + x], bin = ((c >> 18) & 63) * 4096 + ((c >> 10) & 63) * 64 + ((c >> 2) & 63);
      if (!bins[bin]) { bins[bin] = 1; values++; }
      if (distance(c, grid[y * w + x + 1]) > 9) edges++;
      n++;
    }
  }
  return values > 34 && edges > n * 0.035;
}
function signature(grid, w, r) {
  var values = [];
  for (var y = 1; y <= 12; y++) for (var x = 1; x <= 12; x++) {
    var px = r.x + Math.floor((r.right - r.x) * x / 13), py = r.y + Math.floor((r.bottom - r.y) * y / 13);
    values.push(Number(grid[py * w + px]));
  }
  return values;
}
function alike(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  var sum = 0;
  for (var i = 0; i < a.length; i++) sum += distance(a[i], b[i]);
  return sum / a.length < 4;
}
var projection = false;
function ensureProjection() {
  if (projection) return;
  if (!requestScreenCapture(false)) fail("Android screen capture permission required.");
  projection = true;
}
function viewerBounds(pixels, w, h, preview) {
  var best = null, lowest = Infinity, matches = 0, aspect = preview.w / preview.h;
  function score(width, top, shift) {
    var height = Math.round(width / aspect), left = Math.round((w - width) / 2) + shift;
    if (left < 0 || left + width > w || top < 0 || top + height > h) return;
    var sum = 0, good = 0, k = 0;
    for (var y = 1; y <= 12; y++) {
      var row = (top + Math.floor(height * y / 13)) * w + left;
      for (var x = 1; x <= 12; x++) {
        var d = distance(preview.sig[k++], pixels[row + Math.floor(width * x / 13)]);
        sum += Math.min(d, 100);
        if (d < 37) good++;
      }
    }
    var error = sum / 144;
    if (error < lowest) {
      lowest = error; matches = good; best = { x: left, y: top, right: left + width, bottom: top + height };
    }
  }
  for (var width = w; width >= Math.ceil(w * 0.76); width -= 2) {
    var height = Math.round(width / aspect);
    for (var top = 0; top <= h - height; top += 3) score(width, top, 0);
  }
  if (best) {
    var bw = best.right - best.x, bt = best.y;
    for (var dw = -2; dw <= 2; dw++) for (var dy = -3; dy <= 3; dy++) for (var dx = -1; dx <= 1; dx++) {
      if (bw + dw <= w) score(bw + dw, bt + dy, dx);
    }
  }
  return lowest < 29 && matches >= 98 ? best : null;
}
function findImageNode(list) {
  list = list || nodes();
  var areaRect=providerRect();if(!areaRect)return null;
  var best = null, bestArea = 0;
  for (var i = list.length - 1; i >= 0; i--) {
    var n = list[i], b = n.bounds();
    var bw = b.width(), bh = b.height();
    if (!providerBoundsMatch(rectFromNative(b),areaRect,.28,.14)) continue;
    var lbl = label(n), cls = String(n.className() || "");
    var isLabeledImg = active.image.test(lbl);
    var isImgView = /ImageView$/i.test(cls);
    if (!isLabeledImg && !isImgView) continue;
    var ratio = bw / Math.max(1, bh);
    // Accept landscape AI panels used for reference upper strip (up to ~2.5)
    if (ratio < 0.35 || ratio > 2.5) continue;
    var area = bw * bh;
    if (isLabeledImg) return { node: n, x: b.left, y: b.top, w: bw, h: bh, labeled: true };
    if (area > bestArea) { bestArea = area; best = { node: n, x: b.left, y: b.top, w: bw, h: bh, labeled: false }; }
  }
  return best;
}

// Match the actual action, not only a single English content description.
function downloadActionScore(n){
  var words=nodeWords(n).map(function(s){return s.trim().replace(/[_–—-]+/g," ").replace(/,?\s+button$/i,"").replace(/\s+/g," ");});
  var id=nodeId(n);
  if(words.some(function(v){return /^(?:download|save)(?: (?:the|this|generated|original|full size|full resolution|high resolution|image|picture|photo|to device|to gallery|button|file|as))+(?:[.!])?$/i.test(v);}))return 5;
  if(/(?:^|[\/_])(?:download|save)(?:_?(?:generated_?)?image|_?full_?size|_?original|_?photo)(?:_?(?:button|icon|action|btn))?$/i.test(id))return 4;
  if(words.some(function(v){return active.save.test(v)||/^(?:डाउनलोड|इमेज सेव|तस्वीर सेव)(?: करें)?$/i.test(v);}))return 3;
  return 0;
}
function findDownloadAction(list){
  var best=null,score=0;
  (list||nodes()).forEach(function(n){
    var s=downloadActionScore(n);
    if(s&&s>=score){best=n;score=s;}
  });
  return best;
}
function imageTargetRect(target){
  var a=providerRect();if(!a||!target)return null;
  var r={left:target.x,top:target.y,right:target.x+target.w,bottom:target.y+target.h};
  return providerBoundsMatch(r,a,.24,.10)?intersectRect(a,r):null;
}
function imageMenuAction(list,target,viewer){
  var a=providerRect(),r=imageTargetRect(target),best=null,score=-1;if(!a)return null;
  // In Gemini's compact chat the image ellipsis is on the image itself,
  // not the top-right corner of the whole application.
  list.forEach(function(n){
    var words=nodeWords(n),id=nodeId(n);
    if(!words.some(function(v){return /^(?:(?:image|photo|picture) (?:more )?options|more (?:image |photo )?options|more|options|overflow menu|\.\.\.|⋯)$/i.test(v.trim());})&&!/image.*(?:overflow|more|menu)|(?:overflow|more).*image/i.test(id))return;
    var b=rectFromNative(n.bounds()),x=(b.left+b.right)/2,y=(b.top+b.bottom)/2;
    var inImage=r&&x>=r.left+rectWidth(r)*.68&&x<=r.right+rectWidth(r)*.08&&y>=r.top-rectHeight(r)*.10&&y<=r.top+rectHeight(r)*.30;
    var inViewer=viewer&&x>a.left+rectWidth(a)*.68&&y<a.top+rectHeight(a)*.24;
    if(!inImage&&!inViewer)return;
    var v=(inImage?3:1)+(n.clickable()?1:0);
    if(v>=score){best=n;score=v;}
  });
  return best;
}
function waitDownloadAction(ms){
  var end=Date.now()+ms;
  do{checkpoint();var n=findDownloadAction(nodes());if(n)return n;sleep(250);}while(Date.now()<end);
  return null;
}
// Menu OCR is local (the already-installed Termux Tesseract). Only read
// the provider window or its own floating popup, never another app.
function parseDownloadMenuTsv(tsv){
  var rows=String(tsv||"").split(/\r?\n/),lines={};
  for(var i=1;i<rows.length;i++){
    var c=rows[i].split("\t");if(c.length<12||c[0]!=="5")continue;
    var word=c.slice(11).join(" ").trim(),conf=Number(c[10]),x=Number(c[6]),y=Number(c[7]),w=Number(c[8]),h=Number(c[9]);
    if(!word||conf<55||![x,y,w,h].every(function(v){return isFinite(v);})||w<=0||h<=0)continue;
    var key=c.slice(1,5).join(":"),line=lines[key]||{parts:[],conf:0};
    line.parts.push({word:word,x:x,y:y,w:w,h:h,conf:conf});line.conf+=conf;lines[key]=line;
  }
  var dlTargetRx=/^(?:download|save)(?: (?:image|full size|original|photo|picture|full resolution|high resolution|to device|to gallery|generated|the|this|file|as))*[.!]?$/i;
  var menuItemRx=/^(?:share(?: image| photo| link)?|copy(?: image| link| text)?|edit(?: image)?|report(?: image)?|open(?: image| in)?|save(?: image)?|download)$/i;
  var best=null,menuWords=0;
  Object.keys(lines).forEach(function(k){
    lines[k].parts.sort(function(x,y){return x.x-y.x;});
    var phrase=lines[k].parts.map(function(v){return v.word;}).join(" ").replace(/[-–—]+/g," ").replace(/\s+/g," ").trim();
    if(dlTargetRx.test(phrase)||menuItemRx.test(phrase))menuWords++;
  });
  Object.keys(lines).forEach(function(k){
    var a=lines[k];
    var text=a.parts.map(function(v){return v.word;}).join(" ").replace(/[-–—]+/g," ").replace(/\s+/g," ").trim();
    if(!dlTargetRx.test(text))return;
    var first=a.parts[0],avg=a.conf/a.parts.length;if(avg<70||first.conf<70)return;
    var minX=first.x,maxX=first.x+first.w,minY=first.y,maxY=first.y+first.h;
    a.parts.forEach(function(p){
      if(p.x<minX)minX=p.x;
      if(p.x+p.w>maxX)maxX=p.x+p.w;
      if(p.y<minY)minY=p.y;
      if(p.y+p.h>maxY)maxY=p.y+p.h;
    });
    var score=a.parts.length*5+avg;
    if(!best||score>best.score)best={x:(minX+maxX)/2,y:(minY+maxY)/2,score:score};
  });
  return best&&menuWords>=2?best:null;
}
function menuCaptureRect(){
  var all=interactiveWindows(),w=selectProviderWindow(all,active.pkgs,device.width,device.height);
  if(!w||w.state==="mini")return null;
  var own=providerWindowsForActions(all,w),chosen=own[own.length-1]||w;
  if(all.some(function(a){return a.id!==chosen.id&&a.layer>chosen.layer&&(a.type===1||a.type===2)&&areaOf(intersectRect(a.bounds,chosen.bounds))>0;}))return null;
  return chosen.bounds;
}
function equalMenuRect(a,b){return a&&b&&Math.abs(a.left-b.left)<=3&&Math.abs(a.top-b.top)<=3&&Math.abs(a.right-b.right)<=3&&Math.abs(a.bottom-b.bottom)<=3;}
function downloadMenuOCR(){
  var r=menuCaptureRect();if(!r||!job||!projection)return false;
  var key=job+"/.download_menu_"+Date.now(),png=key+".png",tsv=key+".tsv",stFile=key+".ocr.json",shot=null,crop=null,scaled=null;
  try{
    shot=safeCaptureScreen();
    if(!equalMenuRect(r,menuCaptureRect()))return false;
    var sx=shot.getWidth()/device.width,sy=shot.getHeight()/device.height;
    var l=Math.floor(r.left*sx),t=Math.floor(r.top*sy),w=Math.min(shot.getWidth()-l,Math.floor(rectWidth(r)*sx)),h=Math.min(shot.getHeight()-t,Math.floor(rectHeight(r)*sy));
    if(w<50||h<50)return false;
    crop=images.clip(shot,l,t,w,h);
    var scale=Math.max(1,Math.min(3,1100/w,1800/h)),sw=Math.round(w*scale),sh=Math.round(h*scale);
    scaled=images.resize(crop,[sw,sh]);
    images.save(scaled,png,"png",100);
    files.remove(tsv);files.remove(stFile);
    invoke("python",[C.home+"/.newsreel/studio.py","--ocr",png,key,stFile,"eng","11","tsv"]);
    var end=Date.now()+12000,raw="",done=false;
    while(Date.now()<end){
      checkpoint();sleep(250);
      if(!files.isFile(stFile))continue;
      var st=readJson(stFile,null);
      if(!st)continue;
      if(st.status!=="OK")return false;
      done=true;break;
    }
    if(!done||!files.isFile(tsv))return false;
    raw=String(files.read(tsv));
    var hit=parseDownloadMenuTsv(raw);
    if(!hit||!equalMenuRect(r,menuCaptureRect()))return false;
    // Confirm the same menu location in screen coordinates after OCR.
    var x=(l+hit.x*w/sw)/sx,y=(t+hit.y*h/sh)/sy;
    if(providerClick(x,y)){log("Image download: local menu OCR");return true;}
  }catch(e){checkpoint();log("Compact menu OCR unavailable: "+sanitizeLog(e).slice(0,100));}
  finally{
    try{if(scaled)scaled.recycle();}catch(e){}
    try{if(crop)crop.recycle();}catch(e){}
    try{if(shot)shot.recycle();}catch(e){}
    try{files.remove(png);files.remove(tsv);files.remove(stFile);}catch(e){}
  }
  return false;
}
function dismissProviderPopup(){
  try{
    var all=interactiveWindows(),w=selectProviderWindow(all,active.pkgs,device.width,device.height);
    if(!w)return false;
    var own=providerWindowsForActions(all,w);
    if(own.length>1&&providerBack()){sleep(350);return true;}
  }catch(e){}
  return false;
}
function triggerImageDownload(target,allowViewer){
  var list=nodes(),button=findDownloadAction(list);
  if(button&&tap(button)){log("Image download: accessible action");return true;}
  var viewer=isViewerScreen(list)||(!editor()&&!!target);
  var menu=imageMenuAction(list,target,viewer);
  if(menu&&tap(menu)){
    button=waitDownloadAction(1800);
    if(button&&tap(button)){log("Image download: image menu");return true;}
    if(downloadMenuOCR())return true;
    // Close the provider's own popup menu or viewer before attempting fallback.
    if(!dismissProviderPopup()&&!editor()&&isViewerScreen(nodes()))closeImageViewer();
  }
  var r=imageTargetRect(target);
  if(r&&active.key==="gemini"&&!viewer&&providerFrameSafe()){
    // Fallback for an unlabeled three-dot image control in compact Gemini.
    // The click is anchored to the detected current artwork, and only a
    // subsequently verified Save/Download action can initiate the download.
    if(providerClick(r.left+rectWidth(r)*.94,r.top+rectHeight(r)*.055)){
      button=waitDownloadAction(2000);
      if(button&&tap(button)){log("Image download: compact artwork menu");return true;}
      if(downloadMenuOCR())return true;
      if(!dismissProviderPopup()&&!editor()&&isViewerScreen(nodes()))closeImageViewer();
    }
  }
  if(!allowViewer)return false;
  // Refresh the target in case the user moved/resized the floating window.
  var fresh=findImageNode(nodes())||frameCandidate(nodes(),null,false)||target;
  if(!viewer&&fresh)openViewerInstant(fresh);
  button=waitDownloadAction(2200);
  if(button&&tap(button)){log("Image download: viewer action");return true;}
  list=nodes();viewer=isViewerScreen(list)||(!editor()&&!!fresh);
  if(!viewer)return false;
  menu=imageMenuAction(list,null,true);
  if(menu){if(!tap(menu))return false;}
  else if(!providerRelativeClick(.91,.075))return false;
  button=waitDownloadAction(2100);
  if(button&&tap(button)){log("Image download: viewer menu");return true;}
  return downloadMenuOCR();
}
function copyNewImageDownload(prefix,before,startedAt){
  var downloaded=findNewDownloadedImage(before,startedAt);
  if(!downloaded)return null;
  var ext=downloaded.match(/\.(png|jpe?g|webp)$/i);if(!ext)return null;
  var destPath=prefix+ext[0].toLowerCase();files.copy(downloaded,destPath);return destPath;
}
function fastDirectDownload(prefix,target,before,startedAt) {
  before=before||snapshotRecentDownloads();startedAt=startedAt||Date.now()-2500;
  var prior=copyNewImageDownload(prefix,before,startedAt);if(prior)return prior;
  if(typeof avoidProviderBadge==="function")avoidProviderBadge();
  if(!triggerImageDownload(target,true)){log("Download button nahi mila");return null;}
  var deadline=Date.now()+40000;
  while(Date.now()<deadline){
    checkpoint();sleep(350);
    var downloaded=copyNewImageDownload(prefix,before,startedAt);
    if(downloaded)return downloaded;
  }
  log("Download dabaya, par nayi file nahi mili");return null;
}

function openViewerInstant(target) {
  if(!target)return false;
  var cx = Math.round(target.x + target.w / 2);
  var cy = Math.round(target.y + target.h / 2);
  if (target.node) {
    if (!tap(target.node)&&!providerClick(cx,cy))return false;
  } else {
    if(!providerClick(cx,cy))return false;
  }
  sleep(650);
  var deadline = Date.now() + 6500;
  while (Date.now() < deadline) {
    if (providerAvailable()) {
      var list = nodes();
      if (isViewerScreen(list) || match(active.save) || (!editor() && list.some(function(n) { return active.viewer.test(label(n)); }))) {
        return true;
      }
    }
    sleep(350);
  }
  return false;
}

function saveCleanCrop(prefix, box, sig) {
  var pngPath = prefix + ".png";
  var cleanShot = safeCaptureScreen();
  var sw = cleanShot.getWidth(), sh = cleanShot.getHeight();
  var x = Math.max(0, Math.min(sw - 10, Math.round(box.x)));
  var y = Math.max(0, Math.min(sh - 10, Math.round(box.y)));
  var w = Math.max(10, Math.min(sw - x, Math.round(box.w)));
  var h = Math.max(10, Math.min(sh - y, Math.round(box.h)));
  var crop = images.clip(cleanShot, x, y, w, h);
  var tmp = pngPath + ".part.png";
  try { images.save(crop, tmp, "png", 100); } finally { crop.recycle(); cleanShot.recycle(); }
  if (Array.isArray(sig) && sig.length > 0) save(prefix + ".sig", JSON.stringify(sig));
  android.system.Os.rename(tmp, pngPath);
  return { w: w, h: h };
}

function frameCandidate(list, preview, hideBadge) {
  var areaRect=providerRect();
  if(!areaRect||!providerFrameSafe())return null;
  // Scan only the verified provider window, never the wallpaper or other app.
  var shot=safeCaptureScreen(),crop=null,small=null;
  try{
    var sw=shot.getWidth(),sh=shot.getHeight(),sx=sw/device.width,sy=sh/device.height;
    var left=Math.max(0,Math.floor(areaRect.left*sx)),top=Math.max(0,Math.floor(areaRect.top*sy));
    var cw=Math.min(sw-left,Math.floor(rectWidth(areaRect)*sx)),ch=Math.min(sh-top,Math.floor(rectHeight(areaRect)*sy));
    if(cw<100||ch<100)return null;
    var after=providerRect();
    if(!after||Math.abs(after.left-areaRect.left)>3||Math.abs(after.top-areaRect.top)>3||Math.abs(after.right-areaRect.right)>3||Math.abs(after.bottom-areaRect.bottom)>3||!providerFrameSafe())return null;
    crop=images.clip(shot,left,top,cw,ch);
    var w=Math.min(224,Math.max(120,cw)),h=Math.round(ch*w/cw);
    small=android.graphics.Bitmap.createScaledBitmap(crop.getBitmap(),w,h,true);
    var pixels=java.lang.reflect.Array.newInstance(java.lang.Integer.TYPE,w*h);
    small.getPixels(pixels,0,w,0,0,w,h);
    var r=preview?viewerBounds(pixels,w,h,preview):findArtwork(pixels,w,h);
    if(!r&&preview)r=findArtwork(pixels,w,h);
    if(!r&&!preview){
      var node=findImageNode(list);
      if(node)r={x:Math.max(0,Math.ceil((node.x*sx-left)*w/cw)),right:Math.min(w,Math.floor(((node.x+node.w)*sx-left)*w/cw)),y:Math.max(0,Math.ceil((node.y*sy-top)*h/ch)),bottom:Math.min(h,Math.floor(((node.y+node.h)*sy-top)*h/ch))};
    }
    if(!r)return null;
    var x=(left+Math.ceil((r.x+1)*cw/w))/sx,y=(top+Math.ceil((r.y+1)*ch/h))/sy;
    var width=(left+Math.floor((r.right-1)*cw/w))/sx-x,height=(top+Math.floor((r.bottom-1)*ch/h))/sy-y;
    if(preview){var trim=Math.round(height*.025);y+=trim;height-=trim;}
    if(width<Math.min(220,rectWidth(areaRect)*.28)||height<Math.min(PANEL?120:220,rectHeight(areaRect)*.14))return null;
    return {x:x,y:y,w:width,h:height,sig:signature(pixels,w,r)};
  }finally{
    try{if(small)small.recycle();}catch(e){}
    try{if(crop)crop.recycle();}catch(e){}
    try{shot.recycle();}catch(e){}
  }
}

function finishedControls(list) {
  return list.some(function(n) { return active.done.test(label(n)); });
}

function pictureAttempt(scene, index, prefix, tag, isFallback, attemptNum, planObj) {
  attemptNum = attemptNum || 1;
  ensureProjection();
  freshChat();
  waitFor(function() {
    return editor() && !finishedControls(nodes()) && !match(active.image);
  }, 12000, "A blank " + active.name + " chat could not be verified.");
  var marker = "NR" + tag + "SC" + (index + 1) + (isFallback ? "FB" : "") + "A" + attemptNum;
  var receipt = "DONE" + marker;
  phase("Scene " + (index + 1) + (isFallback ? " (symbolic)" : "") + ": generating in " + active.name);

  var brand = String(scene.brand || "");
  var hasStats = scene.type === "data" && scene.stats && scene.stats.length;
  var looks = {
    product: " Show the product itself: its screen, logo, brand colours and the feature.",
    event: " Realistic editorial illustration of the place and action. Accused, victims and real people only from behind or with faces blurred. No invented shop names, addresses or number plates.",
    data: hasStats ? " Clean background of the related objects with an empty middle area; no numbers, charts, captions or words at all." : " Complete detailed infographic with real month names and numbers taken from the line.",
    idea: " One clear object or action that explains the idea."
  };
  var imgCaption = (hasStats || index === 0) ? "" : String(scene.label || scene.caption_en || "");
  var logos = [].concat(scene.logos || [], brand ? [brand] : []).filter(function(x, i, a) { return x && a.indexOf(x) === i; });
  var must = " Context only, do not write this sentence in the image: \"" + scene.line + "\"." +
    (looks[scene.type] || "") +
    (imgCaption ? " Include one elegant, correctly spelled English caption \"" + imgCaption + "\" once only, in one compact line at 25 percent from the top, centred, using at most 70 percent of the width. No other headline anywhere." : "") +
    (logos.length ? " Include accurate logos of: " + logos.join(", ") + "." : "") +
    " No other text. Include small relevant icons only where they explain the line." +
    " Premium cinematic editorial look, rich depth and lighting, one clear hero subject, complete and detailed with nothing blank or half-made. Indian context. No seasonal decoration unless the story is about it." +
    " Keep the bottom third calm for subtitles and keep everything important away from the edges." +
    (scene.last ? " Keep the lower middle plain." : "");
  var layoutHint = "";
  var promptText = "Generate ONE ultra-crisp 9:16 vertical image (strictly 9:16 portrait, full-bleed, high production value). " +
    (isFallback ? "" : "Scene idea: " + scene.visual + ". ") + must +
    " These text and logo rules override anything in the scene idea that says no text or no logos." +
    layoutHint +
    " After generating, reply on a separate line with only this receipt: " + receipt;

  if (PANEL) {
    var r = PANEL.width / PANEL.height;
    var shape = r > 1.55 ? "16:9" : r > 1.15 ? "4:3" : r < 0.75 ? "9:16" : "1:1";
    var idea = String(scene.visual || scene.caption_en || "").replace(/9\s*:\s*16|vertical|portrait|full[- ]bleed/gi, "");
    promptText = "Generate ONE image. Preferred aspect ratio " + shape +
      " (panel is about " + PANEL.width + "x" + PANEL.height + "). " +
      "Use the closest supported aspect ratio and keep the main subject centered with safe margins. " +
      "No text, letters or captions. Real people only from behind. Scene idea: " + idea +
      ". After generating, reply on a separate line with only this receipt: " + receipt;
  }
  var geminiHint = active.key === "gemini" ? " Keep the bottom 12 percent as expendable background and keep all important artwork above it for reel framing." : "";
  if (isFallback) promptText = symbolicImagePrompt(scene, planObj, index, PANEL, receipt, geminiHint);
  else if (geminiHint) {
    var afterIdx = promptText.lastIndexOf(" After generating,");
    promptText = afterIdx >= 0 ? promptText.slice(0, afterIdx) + geminiHint + promptText.slice(afterIdx) : promptText + geminiHint;
  }
  send(promptText);
  var stable = null, since = 0, scrolled = 0, began = Date.now(), replyDone = false, refused = false;
  var detectedTarget = null;
  var result = null;
  try {
    // Fast Accessibility-first detection + 900ms throttled polling
    result = waitFor(function() {
      if (!providerPollReady()) return false;
      var list = nodes(), generating = false, complete = false;
      list.forEach(function(n) {
        var s = label(n);
        if (active.working.test(s) || active.stop.test(s)) generating = true;
        if (s.indexOf(receipt) >= 0) complete = true;
        if (REFUSAL_RX.test(s)) refused = true;
      });
      if (refused && !generating) return "REFUSED";
      if (complete || (!generating && finishedControls(list))) replyDone = true;
      if (generating) { stable = null; since = 0; return false; }

      if (!replyDone && Date.now() - began < 5000) return false;

      // 1) Instant UI-node check (works even on dark-on-dark images!)
      var nodeImg = findImageNode(list);
      if(!nodeImg&&replyDone&&findDownloadAction(list)) {detectedTarget=null;return "READY";}
      if (nodeImg) {
        if (!since) { since = Date.now(); return false; }
        var nodeHold = (replyDone || nodeImg.labeled) ? 300 : 1200;
        if (Date.now() - since < nodeHold) return false;
        detectedTarget = nodeImg;
        return "READY";
      }

      // 2) Fallback pixel-grid check
      var f = frameCandidate(list, null, false);
      if (!f) {
        stable = null; since = 0;
        return false;
      }
      if (!stable || !alike(stable, f.sig)) { stable = f.sig; since = Date.now(); return false; }
      var holdMs = replyDone ? 300 : 1200;
      if (Date.now() - since < holdMs) return false;
      detectedTarget = f;
      return "READY";
    }, C.imageWait, "Scene " + (index + 1) + " timed out.", 900);
  } catch (err) { throw err; }

  if(result==="REFUSED")fail("Provider refused the image request.");

  // Image is ready: full file download only, never a screen capture
  var baseline = snapshotRecentDownloads(), since = Date.now() - 2500, got = null;
  for (var t = 1; t <= 2 && !got; t++) {
    checkpoint();
    var currentTarget=findImageNode(nodes())||frameCandidate(nodes(),null,false)||detectedTarget;
    got=fastDirectDownload(prefix,currentTarget,baseline,since);
    if (!got && t < 2) {
      log("Download try " + t + " fail, dobara");
      if (isViewerScreen(nodes())) closeImageViewer();
      sleep(1200);
    }
  }
  if (!got) {
    device.vibrate(600);
    toast("Image ka Download button khud dabao. 30 second baad next fallback try hoga.");
    phase("Scene " + (index + 1) + ": Download dabao");
    var until = Date.now() + 30000;
    while (!got && Date.now() < until) {
      sleep(800);
      var file = findNewDownloadedImage(baseline, since);
      if (file) {
        got = prefix + file.match(/\.(png|jpe?g|webp)$/i)[0].toLowerCase();
        files.copy(file, got);
      }
    }
  }
  if (!got) fail("Scene " + (index + 1) + " download nahi hui. Resume dabao.");
  if (isFallback) files.write(prefix + ".fallback", "symbolic");
  else files.remove(prefix + ".fallback");
  if (Array.isArray(stable) && stable.length > 0) save(prefix + ".sig", JSON.stringify(stable));
  phase("Scene " + (index + 1) + " FULL-RES downloaded!");
  try { closeImageViewer(); } catch(e) { log("Viewer close skipped after download"); }
  return got;
}

// Convert the scene to a safe, original visual concept without reusing refused names,
// likenesses, protected characters, exact prompts, logos or search queries.
function symbolicSceneConcept(scene,plan,index){
  var text=[scene.line,scene.visual,scene.search_query,scene.caption_en,scene.label,scene.icon,plan&&plan.category].join(" ").toLowerCase();
  var options=[
    [/cricket|cricketer|wicket|bowler|batsman|batting|\bipl\b|क्रिकेट|बल्लेबाज|बल्लेबाज़|विकेट|गेंदबाज|आईपीएल/,["cricket","an empty cricket pitch with an unbranded bat and ball","a plain scoreboard-inspired composition with cricket equipment, without digits","a close-up of a ball on a grassy cricket field under stadium lighting"]],
    [/football|sports|athlete|tennis|basketball|खेल|खिलाड़ी|फुटबॉल|स्पोर्ट/,["sport","an empty sports arena with generic equipment","a track with training cones and anonymous sports gear","a trophy-like generic object beside a sports field"]],
    [/bollywood|celebrity|actor|actress|film|cinema|movie|entertainment|singer|बॉलीवुड|अभिनेता|अभिनेत्री|फिल्म|सिनेमा|सेलिब्रिटी|गायक/,["entertainment","an empty movie studio with a generic clapperboard and soft lighting","a cinema auditorium with empty seats and a projection glow","a generic microphone and studio lights on an empty stage"]],
    [/bank|finance|stock|invest|money|market|price|credit|loan|बैंक|पैसे|रुपये|शेयर|कर्ज|निवेश|महंगाई/,["finance","a generic calculator, plain coins and a neutral desk","abstract unlabeled economic bars and coins","a paper ledger with no visible text beside a calculator"]],
    [/phone|app|digital|computer|tech|software|internet|\bai\b|मोबाइल|फोन|ऐप|टेक|इंटरनेट|कंप्यूटर/,["technology","a generic unbranded phone on a desk with an abstract screen","a circuit-board inspired still life and a plain device","an abstract network visualization behind an everyday device"]],
    [/school|exam|education|study|student|स्कूल|परीक्षा|पढ़ाई|छात्र/,["education","an empty classroom with a desk and blank notebooks","an unmarked pencil and open notebook on a study desk","an empty library with generic shelves"]],
    [/health|doctor|hospital|medical|medicine|स्वास्थ्य|अस्पताल|डॉक्टर|दवा/,["health","a neutral clinic desk with a generic stethoscope","a calm empty hospital waiting room","a medical still life with plain unlabelled supplies"]],
    [/train|car|traffic|bus|road|travel|रेल|ट्रेन|बस|सड़क|गाड़ी/,["transport","an empty road with a generic unbranded vehicle","an empty transit platform with environmental lighting","a generic route illustration with no place names"]],
    [/law|court|legal|policy|police|government|न्याय|अदालत|कानून|पुलिस|सरकार/,["news","a generic stack of plain legal papers on a desk","an anonymous public-building exterior","a neutral editorial desk with unmarked folders"]],
    [/weather|rain|climate|environment|मौसम|बारिश|पर्यावरण|गर्मी/,["weather","a landscape with clouds and changing light","a rain-soaked empty street","a generic natural landscape with atmospheric depth"]]
  ];
  for(var i=0;i<options.length;i++)if(options[i][0].test(text)){
    var a=options[i][1];return {kind:a[0],description:a[1+(index%3)]};
  }
  return {kind:"general",description:["a neutral editorial tabletop with an unmarked notebook and directional light","an abstract photographic still life of simple objects representing a news update","a softly lit empty urban setting with neutral editorial composition"][index%3]};
}
function symbolicImagePrompt(scene,plan,index,panel,receipt,extraHint){
  var concept=symbolicSceneConcept(scene,plan,index), ar=panel?panel.width/panel.height:9/16;
  var shape=ar>1.55?"16:9":ar>1.15?"4:3":ar<.75?"9:16":"1:1";
  return "Create ONE original, generic editorial illustration, aspect ratio "+shape+". Subject: "+concept.description+
    ". It is only a symbolic illustration, not a documentary depiction. No identifiable people, faces, real brands, characters, copyrighted artwork, logos, flags, violence, or text. No letters or numbers. Keep important content centered and the lower margin clear. Separate factual captions will be placed by the reel editor."+(extraHint||"")+" After generating, reply separately with "+receipt+".";
}

// Exactly two normal technical attempts at most; an explicit refusal skips the
// second similar request. Third is a distinct safe illustration. A failure here
// is handled by makeImage's local card, not by closing the job.
function picture(scene,index,prefix,tag,isFallback,attemptNum,planObj){
  var refused=false,lastError=null;
  for(var n=1;n<=3;n++){
    checkpoint();
    if(n===2&&refused)continue;
    var symbolic=n===3;
    if(symbolic)phase("Scene "+(index+1)+": attempt 3 — generic editorial illustration");
    try{
      var got=pictureAttempt(scene,index,prefix,tag,symbolic,n,planObj);
      if(!got||!files.isFile(got))fail("No usable image download");
      finalizeGeneratedImage(got,prefix,active.key,symbolic);
      return true;
    }catch(e){
      checkpoint();
      var message=String(e);
      if(/session time limit|screen capture permission required|paused at safe checkpoint|cancelled by user/i.test(message))throw e;
      lastError=e;refused=refused||/refus|guideline|policy/i.test(message);
      phase("Scene "+(index+1)+": image attempt "+n+" failed — "+sanitizeLog(message).slice(0,160));
      clearImage(prefix);
      if(n===3)break;
      try{closeImageViewer();}catch(ignored){}
    }
  }
  return false;
}
function setupVoice() {
  var T = android.speech.tts.TextToSpeech;
  var ready = new java.util.concurrent.atomic.AtomicInteger(-99);
  speech = new T(context, new T.OnInitListener({ onInit: function(status) { ready.set(status); } }));
  waitFor(function() { return ready.get() !== -99; }, 12000, "TTS initialization timed out");
  if (ready.get() !== T.SUCCESS || speech.setLanguage(new java.util.Locale("hi", "IN")) < 0)
    fail("Install Hindi (India) voice data in Android TTS settings.");
  speech.setSpeechRate(Number(loadVoiceCfg().voice_speed || C.ttsRate));
}
function narrateNative(line, path, id) {
  var state = new java.util.concurrent.atomic.AtomicInteger(0);
  var listener = new JavaAdapter(android.speech.tts.UtteranceProgressListener, {
    onStart: function() {},
    onDone: function(key) { if (String(key) === id) state.set(1); },
    onError: function(key) { if (String(key) === id) state.set(-1); }
  });
  speech.setOnUtteranceProgressListener(listener);
  var tmp = path + ".part";
  if (speech.synthesizeToFile(line, new android.os.Bundle(), new java.io.File(tmp), id) !== 0)
    fail("TTS engine rejected scene");
  waitFor(function() { return state.get() !== 0; }, 45000, "TTS timed out");
  if (state.get() < 0 || new java.io.File(tmp).length() <= 44) fail("No valid Hindi audio");
  android.system.Os.rename(tmp, path);
}
function narrateSmart(line, prefix, id) {
  var cfg = loadVoiceCfg();
  if (cfg.engine !== "native") {
    var txtFile = prefix + ".tts.txt";
    var outMp3 = prefix + ".mp3";
    var statusFile = prefix + ".tts.status";
    if (files.exists(statusFile)) files.remove(statusFile);
    save(txtFile, line);
    invoke("python", [C.home + "/.newsreel/tts.py", txtFile, outMp3, statusFile]);
    try {
      var st = waitFor(function() {
        return files.exists(statusFile) ? files.read(statusFile).trim() : false;
      }, 130000, "Termux TTS timed out", 600);
      if (st.indexOf("OK:") === 0 && files.exists(outMp3)) {
        if (st === "OK:edge_fallback_sarvam") {
          toast("Sarvam AI error/timeout! Edge TTS auto-fallback use hua.");
          if (files.exists(prefix + ".tts.err")) log(sanitizeLog("Sarvam: " + files.read(prefix + ".tts.err")));
        } else if (st === "OK:edge_fallback_elevenlabs") {
          toast("ElevenLabs error/timeout! Edge TTS auto-fallback use hua.");
        }
        return;
      }
      log(sanitizeLog("Termux TTS failed (" + st + "), falling back to Native TTS"));
    } catch (e) {
      log(sanitizeLog(String(e) + " — falling back to Native TTS"));
    }
  }
  if (!speech) setupVoice();
  narrateNative(line, prefix + ".wav", id);
}
// Finished reel: number folder -> title folder. Only after render, because plan.json is checked against the number.
function titleFolder(dir) {
  try {
    var title = String(JSON.parse(files.read(dir + "/plan.json")).title_en || "");
    var name = title.replace(/[^A-Za-z0-9\u0900-\u097f]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
    var id = Number(files.getName(dir));
    if (!name || !id) return dir;
    var stamp = String(new java.text.SimpleDateFormat("ddMMM_HHmm", java.util.Locale.US).format(new java.util.Date(id)));
    var base = C.root + "/" + name + "_" + stamp, dest = base;
    for (var i = 2; files.exists(dest); i++) dest = base + "_" + i;
    return new java.io.File(dir).renameTo(new java.io.File(dest)) ? dest : dir;
  } catch (e) { log("Folder rename skipped: " + e); return dir; }
}
function renderStatusOf(dir) {
  var p = dir + "/render.status";
  return files.exists(p) ? String(files.read(p)).trim() : "";
}
function render() {
  var status = job + "/render.status", out = job + "/final.mp4";
  var curStatus = renderStatusOf(job);
  if (!(files.exists(out) && curStatus === "OK")) {
    if (curStatus !== "RUNNING" && typeof confirmFreeSpace === "function" && !confirmFreeSpace(1536 * 1024 * 1024, "Video render")) {
      fail("Paused — free storage space and Resume.");
    }
    if (curStatus && curStatus !== "RUNNING") files.remove(status);
    invoke("python", [C.home + "/.newsreel/render.py", job]);
    var lastBeat = Date.now(), warned = false;
    waitFor(function() {
      if (!files.exists(status)) return false;
      var s = renderStatusOf(job);
      if (s.indexOf("ERROR") === 0) fail(s);
      if (s === "RUNNING" && !warned && Date.now() - lastBeat > 240000) {
        toast("Render still running in Termux..."); warned = true;
      }
      return s === "OK" && files.exists(out);
    }, C.renderWait, "Termux render pending. Check render.status; Resume safely.", 1200);
  }
  job = titleFolder(job);
  out = job + "/final.mp4";
  storages.create("newsreel-v1").remove("pending");
  media.scanFile(out);
  phase("Final MP4 + cover.jpg + caption.txt तैयार!");
  setBadge("DONE"); completedActions(job);
}
function pipeline(resume, topic) {
  started = Date.now(); job = "";
  if (!files.exists(C.root + "/.ready")) fail("Run the Termux installer first.");
  var prefs = storages.create("newsreel-v1"), pending = prefs.get("pending", "");
  if(resume){
    if(!pending||!files.isDir(pending)||files.exists(pending+"/discarded"))fail("No pending job");
    job=pending;active=chooseProvider(job);
    if(!files.exists(job+"/job_settings.json"))snapshotJob({length:lengthCfg()||LENGTHS[1],provider:active.key,reference_mode:getReferenceMode()});
  }else{
    var config=configureNewJob(); if(!config)fail("Cancelled — no job created");
    active=PROVIDERS[config.provider];job=C.root+"/"+Date.now();files.ensureDir(job+"/");
    save(job+"/input.json",JSON.stringify(topic||{article:true}));
    snapshotJob(config);
    prefs.put("pending",job);
    if(topic&&topic.url)save(job+"/source_url.txt",topic.url);
    if(typeof topic==="string"){save(job+"/topic.txt",topic);save(job+"/article.txt",topic);}
  }
  resetProviderWindowSession();
  if(["RUNNING","OK"].indexOf(renderStatusOf(job))>=0){render();return;}
  checkpoint();
  var sourcePath = job + "/article.txt", planPath = job + "/plan.json", tag = files.getName(job);
  if (!files.exists(sourcePath)) {
    setBadge("READ");
    var input=readJson(job+"/input.json",{});
    if(input.photo||files.exists(job+"/photo.png"))ensurePhotoArticle();
    else if(input.url)save(sourcePath,linkText(input.url));
    else if(typeof input==="string")save(sourcePath,input);
    else save(sourcePath,source());
  }
  handleReferenceFlow();
  checkpoint();
  if (!files.exists(planPath)) {
    setBadge("PLAN"); phase("Cinema script & captions (" + active.name + ")");
    freshChat();
    save(planPath, JSON.stringify(makePlan(files.read(sourcePath), tag), null, 2));
  }
  var p = valid(files.read(planPath), tag);
  if (!p) fail("Invalid plan.json; check job ID and scene fields.");
  save(job + "/script.txt", p.scenes.map(function(s) { return s.line; }).join("\n\n"));
  reviewScript(p,sourcePath);
  save(planPath,JSON.stringify(p,null,2));
  save(job+"/script.txt",p.scenes.map(function(s){return s.line;}).join("\n\n"));
  // 1) every voiceover first, 2) narration-based reference timing, 3) timeline, 4) images per layout
  for (var i = 0; i < p.scenes.length; i++) {
    checkpoint(); var prefix = sceneBase(i);
    p.scenes[i].last = i === p.scenes.length - 1;
    var voiceSig=JSON.stringify([p.scenes[i].line,voiceIdentity(loadVoiceCfg())]);
    if(sceneAudioPath(prefix)&&(!files.exists(prefix+".voice.sig")||files.read(prefix+".voice.sig")!==voiceSig))clearVoice(prefix);
    if (!sceneAudioPath(prefix)) {
      setBadge("VOX " + (i + 1)); phase("Voice " + (i + 1) + "/" + p.scenes.length);
      narrateSmart(p.scenes[i].line, prefix, tag + "-" + i);
      save(prefix+".voice.sig",voiceSig);
    }
  }
  recoverReference();
  checkpoint();
  // Primary: set reel_start from narration timestamps after full VO (manual override preserved)
  // Uses --audio-only timeline first so reel_start=null never hits float(None)
  applyNarrationReferenceTiming(p);
  var slots = imageSlots(p);
  for(var k=0;k<slots.length;k++){
    checkpoint();var slot=slots[k],sig=slotSignature(p,slot);
    if(sceneImagePath(slot.prefix)&&(!files.exists(slot.prefix+".image.sig")||files.read(slot.prefix+".image.sig")!==sig))clearImage(slot.prefix);
    if(!sceneImagePath(slot.prefix))makeImage(p,slot,tag,1);
    save(slot.prefix+".image.sig",sig);
  }
  previewImages(p, slots, tag);
  if (files.exists(job + "/photo.json")) {
    var shot = JSON.parse(files.read(job + "/photo.json"));
    if (shot.kind === "quote") { p.category = "QUOTE"; p.quote = shot.text; save(planPath, JSON.stringify(p, null, 2)); }
  }
  checkpoint(); setBadge("MP4"); phase("Final Studio MP4 export");
  render(); prefs.remove("pending");
}
function sceneBase(i) { return job + "/s" + ("0" + (i + 1)).slice(-2); }
function imageSlots(p) {
  var ref = loadRefMeta(), slots = [];
  if (!ref || !ref.approved) return p.scenes.map(function(s, i) { return { i: i, prefix: sceneBase(i), panel: null }; });
  phase("Narration se timeline ban rahi hai...");
  var t = runHelper("render.py", ["--timeline", job], job + "/timeline.json", 300000);
  if (t.error) fail(t.error);
  t.scenes.forEach(function(x, i) {
    if (x.normal) slots.push({ i: i, prefix: sceneBase(i), panel: null });
    if (x.ref) slots.push({ i: i, prefix: sceneBase(i) + "r", panel: ref.layout.ai_panel });
  });
  return slots;
}
function makeImage(p, slot, tag, attempt) {
  var i = slot.i, prefix = slot.prefix, scene = p.scenes[i], mode = loadImgCfg().mode;
  PANEL = slot.panel;
  try {
    checkpoint(); files.remove(prefix + ".card"); files.remove(prefix + ".fallback");
    if (attempt === 1 && (mode === "web" || (mode === "hybrid" && i < 2))) {
      setBadge("WEB " + (i + 1));
      try{if(fetchWebImage(scene,i,prefix))return;}
      catch(e){checkpoint();phase("Web image stage unavailable; continuing with AI — "+sanitizeLog(e).slice(0,120));}
    }
    setBadge("IMG " + (i + 1)); phase("AI Image scene " + (i + 1) + (slot.panel ? " (clip panel)" : "") + " (" + active.name + ")");
    var generated=picture(scene,i,prefix,tag,false,attempt,p);
    if(!generated){
      checkpoint();clearImage(prefix);
      phase("Scene "+(i+1)+": provider unavailable — use local editorial card");
      textCard(scene,p.category,prefix);
      save(prefix+".fallback","local_card");
      if(!sceneImagePath(prefix))fail("Local card could not be saved; check storage.");
    }
  } finally { PANEL = null; }
}
function cardMetrics(W,H){
  var margin=Math.max(24,Math.round(Math.min(W,H)*.06));
  return {margin:margin,textWidth:Math.max(120,W-margin*2),fontSize:Math.max(28,Math.min(92,Math.round(Math.min(W,H)*.08)))};
}
// Headline card. Dynamic canvas: font, wrap, accent and margins scale with panel size (no cut-off).
function textCard(scene, category, prefix) {
  var G = android.graphics, W = PANEL ? PANEL.width : 1080, H = PANEL ? PANEL.height : 1920;
  var bmp = G.Bitmap.createBitmap(W, H, G.Bitmap.Config.ARGB_8888), c = new G.Canvas(bmp);
  var bg = new G.Paint();
  bg.setShader(new G.LinearGradient(0, 0, W, H, G.Color.parseColor("#1B2438"), G.Color.parseColor("#05070B"), G.Shader.TileMode.CLAMP));
  c.drawRect(0, 0, W, H, bg);
  var metrics=cardMetrics(W,H), margin=metrics.margin, textWidth=metrics.textWidth, fontSize=metrics.fontSize;
  var accent = new G.Paint(1); accent.setColor(G.Color.parseColor("#FFD726"));
  var barW = Math.min(220, Math.round(W * 0.24)), barH = Math.max(6, Math.round(H * 0.012));
  try{drawEditorialSymbol(c,G,W,H,symbolicSceneConcept(scene,{category:category},0).kind);}catch(e){log("Local card symbol unavailable; keeping headline card");}
  var barY = Math.round(H * 0.28);
  c.drawRect((W - barW) / 2, barY, (W + barW) / 2, barY + barH, accent);
  var tp = new android.text.TextPaint(1);
  tp.setColor(G.Color.WHITE); tp.setTypeface(G.Typeface.DEFAULT_BOLD);
  var headline = String(scene.label || scene.caption_en || category || "UPDATE").toUpperCase();
  var layout, tries = 0;
  do {
    tp.setTextSize(fontSize);
    layout = new android.text.StaticLayout(headline, tp, textWidth, android.text.Layout.Alignment.ALIGN_CENTER, 1.12, 0, false);
    if (layout.getHeight() <= H * 0.45) break;
    fontSize = Math.max(22, fontSize - 4);
    tries++;
  } while (tries < 14);
  var textY = barY + barH + Math.round(H * 0.04);
  if (textY + layout.getHeight() > H - margin) textY = Math.max(margin, H - margin - layout.getHeight());
  c.save(); c.translate(margin, textY); layout.draw(c); c.restore();
  var out = new java.io.FileOutputStream(prefix + ".png");
  try { bmp.compress(G.Bitmap.CompressFormat.PNG, 100, out); } finally { out.close(); bmp.recycle(); }
  files.write(prefix + ".card", "1");
}
function rebuildSceneSlots(p, slots, sceneIdx, fallbackSlot, tag) {
  var targets = slots.filter(function(x) { return x.i === sceneIdx; });
  if (!targets.length) targets = [fallbackSlot];
  targets.forEach(function(t) {
    checkpoint();
    makeImage(p, t, tag, 1);
    save(t.prefix + ".image.sig", slotSignature(p, t));
  });
}
function previewImages(p,slots,tag){
  while(true){
    checkpoint();
    var items=["Approve all scenes and render"].concat(slots.map(function(x){return {text:"Scene "+(x.i+1)+(x.panel?" · reference panel":" · normal")+(files.exists(x.prefix+".fallback")?" · "+(String(files.read(x.prefix+".fallback")).trim()==="local_card"?"Local fallback":"Symbolic illustration"):"")+" — "+p.scenes[x.i].line,thumbnail:sceneImagePath(x.prefix)};}));
    var c=sheet("Scene-wise review",items);if(c===0)return;if(c<0)pauseReference("Scene review cancelled");
    var slot=slots[c-1], i=slot.i, prefix=slot.prefix;
    var a=sheet("Scene "+(i+1),["View image","Play individual narration","Regenerate selected image (AI)","Replace from gallery","Edit visual prompt / search query","Edit narration line","Adjust generated image framing / original","Back"]);
    if(a===0)viewMedia(sceneImagePath(prefix),"Return to scene review");
    if(a===1){var audio=sceneAudioPath(sceneBase(i));if(audio)viewMedia(audio,"Return to scene review");else toast("Audio not yet available");}
    if(a===2){clearImage(prefix);makeImage(p,slot,tag,2);save(prefix+".image.sig",slotSignature(p,slot));}
    if(a===3){
      var dest=job+"/gallery_"+Date.now()+".img", picked=pickGallery("image",dest);
      if(picked){var img=images.read(picked);if(img){var temp=prefix+".replacement.png";images.save(img,temp,"png",100);img.recycle();if(new java.io.File(temp).length()>1000){clearImage(prefix);android.system.Os.rename(temp,prefix+".png");save(prefix+".image.sig",slotSignature(p,slot));}else{files.remove(temp);toast("Selected image too small");}}else toast("Invalid image");files.remove(dest);}
    }
    if(a===6)editGeneratedFrame(prefix);
    if(a===4||a===5){
      if(editScene(p,i,a===5)){
        save(job+"/plan.json",JSON.stringify(p,null,2));
        if(a===5)pauseReference("Narration changed; resume to rebuild timings and affected assets");
        else rebuildSceneSlots(p,slots,i,slot,tag);
      }
    }
  }
}
function voiceIdentity(c){return [c.engine,c.voice_speed,c.sarvam_model,c.sarvam_speaker,c.sarvam_pace,c.elevenlabs_voice,c.elevenlabs_model,c.edge_voice,c.edge_rate];}
function clearVoice(prefix){[".mp3",".wav",".tts.status",".words.json",".voice.sig",".tts.txt",".tts.err"].forEach(function(x){files.remove(prefix+x);});}
function clearImage(prefix){[".png",".jpg",".jpeg",".webp",".img",".sig",".image.sig",".credit.txt",".fallback",".card",".q.txt",".generated.json",".frame.cfg.json",".frame.result.json"].forEach(function(x){files.remove(prefix+x);});}
function invalidateReferenceImages(){(files.listDir(job)||[]).forEach(function(n){if(/^s\d+r\./.test(n))files.remove(job+"/"+n);});files.remove(job+"/timeline.json");}
function slotSignature(p,slot){var ref=slot.panel?loadRefMeta():null;return JSON.stringify([p.scenes[slot.i],p.category,active.key,loadImgCfg().mode,slot.panel,ref?ref.source_hash:null,ref?ref.crop:null]);}
function editScene(p,i,line){
  var s=p.scenes[i],base=sceneBase(i),changed=false;
  if(line){
    var value=dialogs.rawInput("Hindi narration",s.line);
    if(value!==null){
      var trimmedLine=String(value).trim();
      if(trimmedLine!==s.line){
        if(!/[\u0900-\u097f]/.test(trimmedLine)||trimmedLine.length>300)toast("Hindi (Devanagari) text needed, max 300 chars");
        else{s.line=trimmedLine;clearVoice(base);changed=true;}
      }
    }
  }else{
    var prompt=dialogs.rawInput("Visual prompt",s.visual);
    if(prompt!==null){
      var trimmedPrompt=String(prompt).trim();
      if(trimmedPrompt!==s.visual){
        if(trimmedPrompt.length<12)toast("Visual prompt must be at least 12 characters");
        else{s.visual=trimmedPrompt;changed=true;}
      }
    }
    var q=dialogs.rawInput("Web search query",s.search_query||"");
    if(q!==null&&String(q).trim()!==String(s.search_query||"")){s.search_query=String(q).trim();changed=true;}
  }
  if(changed){clearImage(base);clearImage(base+"r");files.remove(job+"/timeline.json");files.remove(job+"/script_approved.json");files.remove(job+"/render.status");}
  return changed;
}
function reviewScript(p,sourcePath){
  function sig(){return JSON.stringify(p.scenes.map(function(s){return [s.line,s.visual,s.search_query];}));}
  if(readJson(job+"/script_approved.json",{}).signature===sig())return;
  while(true){
    checkpoint();
    var c=sheet("Review script",["Approve script","Read source"].concat(p.scenes.map(function(s,i){return "Scene "+(i+1)+" · "+s.line;})));
    if(c===0){save(job+"/script_approved.json",JSON.stringify({signature:sig()}));return;}
    if(c<0)pauseReference("Script not approved");
    if(c===1){dialogs.alert("Source",files.read(sourcePath).slice(0,3000));continue;}
    var a=sheet("Edit scene "+(c-1),["Edit narration","Edit visual / search prompt"]);
    if(a>=0&&editScene(p,c-2,a===0))save(job+"/plan.json",JSON.stringify(p,null,2));
  }
}
function cleanup() {
  if (speech) { speech.stop(); speech.shutdown(); speech = null; }
  device.cancelKeepingAwake();
}
function runJob(resume, topic) {
  if (busy) return; busy = true; pauseRequested=false;
  threads.start(function() {
    try {
      ui.run(function() { bar.setTouchable(true); bar.pill.setAlpha(0.82); });
      device.keepScreenOn(3600000); sleep(450); pipeline(resume, topic);
    } catch (e) {
      var safe=sanitizeLog(e);setBadge("PAUSED");log(safe); if(job)files.append(job+"/progress.log",safe+"\n");
      dialogs.alert("InfoReel paused",safe+"\n"+job);
      if(job&&files.isDir(job)&&!files.exists(job+"/final.mp4")&&renderStatusOf(job)!=="RUNNING"){
        var stopChoice=sheet("Job safely stopped",["Keep pending / resume later","Cancel job (keep files)"]);
        if(stopChoice===1&&dialogs.confirm("Cancel this job?","Files are preserved; job is removed from pending queue.")){
          save(job+"/discarded","1");storages.create("newsreel-v1").remove("pending");
        }
      }
    } finally {
      cleanup(); ui.run(function() { bar.pill.setAlpha(0.96); bar.setTouchable(true); }); busy = false; pauseRequested=false;
    }
  });
}

function drawEditorialSymbol(canvas,G,W,H,kind){
  var scale=Math.min(W,H)*.20,x=W*.5,y=H*.15;
  var paint=new G.Paint(3);paint.setColor(G.Color.parseColor("#55FFD726"));paint.setStrokeWidth(Math.max(3,scale*.065));paint.setStrokeCap(G.Paint.Cap.ROUND);paint.setStyle(G.Paint.Style.STROKE);
  canvas.save();canvas.translate(x,y);
  if(kind==="cricket"){
    canvas.drawRoundRect(-scale*.48,-scale*.23,scale*.18,scale*.10,scale*.07,scale*.07,paint);
    canvas.drawLine(scale*.18,-scale*.065,scale*.48,-scale*.065,paint);
    canvas.drawCircle(scale*.29,scale*.27,scale*.12,paint);
  }else if(kind==="entertainment"){
    canvas.drawRoundRect(-scale*.48,-scale*.28,scale*.48,scale*.28,scale*.06,scale*.06,paint);
    var path=new G.Path();path.moveTo(-scale*.13,-scale*.17);path.lineTo(scale*.19,0);path.lineTo(-scale*.13,scale*.17);path.close();canvas.drawPath(path,paint);
  }else if(kind==="finance"){
    canvas.drawLine(-scale*.45,scale*.35,scale*.45,scale*.35,paint);
    [-.30,0,.30].forEach(function(v,i){canvas.drawLine(scale*v,scale*.25,scale*v,scale*(.05-i*.18),paint);});
  }else if(kind==="technology"){
    canvas.drawRoundRect(-scale*.33,-scale*.47,scale*.33,scale*.47,scale*.08,scale*.08,paint);canvas.drawLine(-scale*.12,scale*.34,scale*.12,scale*.34,paint);
  }else{
    canvas.drawRoundRect(-scale*.40,-scale*.33,scale*.40,scale*.33,scale*.06,scale*.06,paint);
    for(var n=0;n<3;n++)canvas.drawLine(-scale*.26,scale*(-.16+n*.16),scale*.26,scale*(-.16+n*.16),paint);
  }
  canvas.restore();
}
function renderStatusTrim(dir) {
  var p = dir + "/render.status";
  return files.exists(p) ? String(files.read(p)).trim() : "";
}
function editPendingScriptLine() {
  var prefs = storages.create("newsreel-v1"), pending = prefs.get("pending", "");
  if (!pending || !files.exists(pending + "/plan.json")) { toast("No pending plan.json found."); return; }
  if (renderStatusTrim(pending) === "RUNNING") { toast("Render in progress; resume first"); return; }
  var plan = JSON.parse(files.read(pending + "/plan.json"));
  var idx=sheet("Edit scene",plan.scenes.map(function(s,i){return "Scene "+(i+1)+" · "+s.line;}));
  if(idx<0)return;
  var c=sheet("Edit scene",["Narration line","Visual prompt / search query"]);
  if(c<0)return;
  var prev=job;job=pending;
  try{if(editScene(plan,idx,c===0)){save(pending+"/plan.json",JSON.stringify(plan,null,2));toast("Updated — Resume to rebuild affected assets");}}finally{job=prev;}
}
function isCompletedTempFile(name) {
  if (name === "cover.jpg" || name === "final.mp4") return false;
  if (/\.(png|jpe?g|webp|img|wav|mp3|sig|tmp|part|status|fallback|err)$/i.test(name)) return true;
  if (/(\.tts\.txt|\.q\.txt|\.words\.json|\.generated\.json|\.frame\.cfg\.json|\.frame\.result\.json|\.image\.sig|\.voice\.sig|\.credit\.txt|\.ocr\.json|_clean\.tmp\.png)$/i.test(name)) return true;
  if (/^ref_(raw(?:_[a-z0-9]+)?\.(?:mp4|webm|mkv|mov)|processed\.mp4|preview\.mp4|preview_layout\.png|detect\.json|download\.json|cfg\.json|meta\.json|dl_meta\.json|sample\.ass|draft\.json|probe\.json|verify\.json|retry\.json)$/i.test(name)) return true;
  if (/^\.download_menu_/i.test(name)) return true;
  if (name === "encoding.mp4" || name === "encoding_ref.mp4" || name === "ref_preview.mp4" || name === "timeline.json" || name === "ocr.txt" || name === "photo_ocr.txt") return true;
  return false;
}
function cleanOldTempFiles() {
  var dirs = files.listDir(C.root), removed = 0;
  var prefs = storages.create("newsreel-v1"), pending = prefs.get("pending", "");
  for (var i = 0; i < dirs.length; i++) {
    var d = C.root + "/" + dirs[i];
    if (!files.isDir(d) || dirs[i] === "assets" || dirs[i] === "backups") continue;
    // Never delete files required by an active pending job
    if (pending && d === pending) continue;
    if (!files.exists(d + "/final.mp4")) continue;
    var items = files.listDir(d);
    for (var j = 0; j < items.length; j++) {
      var name = items[j], full = d + "/" + name;
      if (name === "originals" && files.isDir(full)) {
        if (files.removeDir(full)) removed++;
        continue;
      }
      if (isCompletedTempFile(name)) {
        files.remove(full); removed++;
      }
    }
  }
  toast("Cleaned " + removed + " temp files/folders.");
}
function dirSizeBytes(dir, depth) {
  if (depth > 4 || typeof java === "undefined") return 0;
  var total = 0;
  try {
    var list = new java.io.File(dir).listFiles();
    if (!list) return 0;
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      total += f.isDirectory() ? dirSizeBytes(String(f.getAbsolutePath()), depth + 1) : Number(f.length());
    }
  } catch (e) {}
  return total;
}
function cleanStaleJobFolders() {
  var prefs = storages.create("newsreel-v1"), pending = prefs.get("pending", "");
  var entries = (files.listDir(C.root) || []).filter(function(n) {
    var d = C.root + "/" + n;
    if (!files.isDir(d) || n === "assets" || n === "backups") return false;
    if (pending && d === pending) return false;
    if (files.exists(d + "/final.mp4")) return false;
    return files.exists(d + "/discarded") || /^\d{10,}$/.test(n);
  }).sort();
  if (!entries.length) { toast("No old/discarded folders found"); return; }
  var discarded = entries.filter(function(n) { return files.exists(C.root + "/" + n + "/discarded"); });
  var rows = [];
  if (discarded.length) rows.push("Delete ALL discarded folders (" + discarded.length + ")");
  entries.forEach(function(n) {
    var d = C.root + "/" + n;
    var mb = (dirSizeBytes(d, 0) / (1024 * 1024)).toFixed(1);
    var tag = files.exists(d + "/discarded") ? "discarded" : (files.exists(d + "/stage.txt") ? String(files.read(d + "/stage.txt")).trim().slice(0, 28) : "unfinished");
    rows.push(n + " · " + mb + " MB · " + tag);
  });
  var pick = sheet("Clean old / discarded folders", rows);
  if (pick < 0) return;
  if (discarded.length && pick === 0) {
    if (!dialogs.confirm("Delete discarded folders?", "Permanently remove " + discarded.length + " discarded folder(s)? Completed reels and active pending job are untouched.")) return;
    var count = 0;
    discarded.forEach(function(n) { if (files.removeDir(C.root + "/" + n)) count++; });
    toast("Deleted " + count + " discarded folder(s).");
    return;
  }
  var idx = discarded.length ? pick - 1 : pick;
  var name = entries[idx], full = C.root + "/" + name;
  if (dialogs.confirm("Delete folder?", "Permanently delete " + name + " and all files inside it?")) {
    toast(files.removeDir(full) ? ("Deleted " + name) : ("Failed to delete " + name));
  }
}

/** Independent regeneration: normal scene images and reference-panel images (s01r, s02r, …). */
function regenerateImagesMenu() {
  var prefs = storages.create("newsreel-v1"), pending = prefs.get("pending", "");
  if (!pending || !files.exists(pending + "/plan.json")) { toast("No pending plan."); return; }
  if (renderStatusTrim(pending) === "RUNNING") { toast("Render in progress; resume first"); return; }
  var plan = JSON.parse(files.read(pending + "/plan.json"));
  var slots=[];
  plan.scenes.forEach(function(s,i){var base=pending+"/s"+("0"+(i+1)).slice(-2);[base,base+"r"].forEach(function(p){if(sceneImagePath(p))slots.push({prefix:p,text:"Scene "+(i+1)+(p===base?" normal":" reference panel"),thumbnail:sceneImagePath(p)});});});
  var c=sheet("Regenerate selected asset",slots);
  if(c>=0){clearImage(slots[c].prefix);toast("Selected image cleared; Resume to regenerate");}
}

function pendingJobs(){
  return (files.listDir(C.root)||[]).filter(function(n){var d=C.root+"/"+n;return files.isDir(d)&&!files.exists(d+"/final.mp4")&&!files.exists(d+"/discarded")&&(files.exists(d+"/input.json")||files.exists(d+"/job_settings.json")||files.exists(d+"/article.txt")||files.exists(d+"/plan.json"));}).map(function(n){return C.root+"/"+n;}).sort().reverse();
}
function selectPending(){
  var all=pendingJobs();if(!all.length){toast("No pending jobs");return null;}
  var pick=sheet("Pending jobs",all.map(function(d){var p=readJson(d+"/plan.json",{}),cfg=readJson(d+"/job_settings.json",{});return (p.title_en||files.getName(d))+" · "+(cfg.length?cfg.length.sec+"s · ":"")+(files.exists(d+"/stage.txt")?files.read(d+"/stage.txt").slice(0,90):"saved");}));
  if(pick<0)return null;storages.create("newsreel-v1").put("pending",all[pick]);return all[pick];
}
function managePending(){
  var selected=selectPending();if(!selected)return;
  if(renderStatusTrim(selected)==="RUNNING"){if(dialogs.confirm("Render in progress","Resume/wait for export?"))runJob(true);return;}
  var c=sheet("Pending job · "+files.getName(selected),["Resume","Review saved settings","Edit script / visual","Regenerate selected image","Change reference mode / reselect","Discard (keep files)"]);
  if(c===0)runJob(true);
  if(c===1){
    var cfg=readJson(selected+"/job_settings.json",{}),v=readJson(selected+"/voice.snapshot.json",{}),im=readJson(selected+"/image.snapshot.json",{});
    dialogs.alert("Saved job settings",JSON.stringify({duration:cfg.length,provider:cfg.provider,image_mode:im.mode,voice:v.engine,voice_speed:v.voice_speed,reference_mode:cfg.reference_mode},null,2));
  }
  if(c===2)editPendingScriptLine();
  if(c===3)regenerateImagesMenu();
  if(c===4){
    var cfg=readJson(selected+"/job_settings.json",null);
    if(!cfg){toast("Resume legacy job once to migrate settings");return;}
    var mode=sheet("Reference mode for this job",["Auto","Manual","Off"]);
    if(mode>=0&&dialogs.confirm("Reconfigure reference?","Current selection/approval will be cleared; normal images and narration are retained.")){
      cfg.reference_mode=["auto","manual","off"][mode];save(selected+"/job_settings.json",JSON.stringify(cfg,null,2));
      files.remove(selected+"/reference.json");files.remove(selected+"/ref_draft.json");files.remove(selected+"/ref_processed.mp4");
      var prev=job;job=selected;try{invalidateReferenceImages();}finally{job=prev;}
      toast("Saved. Resume to select / approve reference.");
    }
  }
  if(c===5&&dialogs.confirm("Discard?","Job is hidden from pending list; files are retained.")){save(selected+"/discarded","1");storages.create("newsreel-v1").remove("pending");}
}
function shareReel(path){
  try{
    var I=android.content.Intent, intent=new I(I.ACTION_SEND), uri=app.getUriForFile(path);
    intent.setType("video/mp4");intent.putExtra(I.EXTRA_STREAM,uri);intent.addFlags(I.FLAG_GRANT_READ_URI_PERMISSION);
    var chooser=I.createChooser(intent,"Share reel");chooser.addFlags(I.FLAG_ACTIVITY_NEW_TASK);context.startActivity(chooser);
  }catch(e){dialogs.alert("Sharing unavailable","Open "+path+" in Gallery / Files and share from there.");}
}
function openReelFolder(dir){
  try{
    var relative=dir.replace(/^\/sdcard\//,""), uri=android.provider.DocumentsContract.buildDocumentUri("com.android.externalstorage.documents","primary:"+relative);
    var intent=new android.content.Intent(android.content.Intent.ACTION_VIEW);
    intent.setDataAndType(uri,"vnd.android.document/directory");intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK|android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION);context.startActivity(intent);
  }catch(e){setClip(dir);dialogs.alert("Folder path copied",dir+"\nOpen in your file manager.");}
}
function completedActions(dir){
  while(true){
    var c=sheet("Completed · "+files.getName(dir),["Play final MP4","Share MP4","View cover","Copy caption (with credits)","Open folder"]);
    if(c<0)return;
    if(c===0)viewMedia(dir+"/final.mp4","Return to completed reel");
    if(c===1)shareReel(dir+"/final.mp4");
    if(c===2){if(files.isFile(dir+"/cover.jpg"))viewMedia(dir+"/cover.jpg","Return to completed reel");else toast("Cover not generated; check cover_error.log");}
    if(c===3){if(files.isFile(dir+"/caption.txt")){setClip(files.read(dir+"/caption.txt"));toast("Caption copied");}else toast("Caption missing");}
    if(c===4)openReelFolder(dir);
  }
}
function completedMenu(){
  var all=(files.listDir(C.root)||[]).filter(function(n){return files.isFile(C.root+"/"+n+"/final.mp4");});
  all.sort(function(a,b){return Number(new java.io.File(C.root+"/"+b+"/final.mp4").lastModified())-Number(new java.io.File(C.root+"/"+a+"/final.mp4").lastModified());});
  if(!all.length){toast("No completed reels");return;}
  var c=sheet("Completed reels",all.map(function(n){return {text:n,thumbnail:C.root+"/"+n+"/cover.jpg"};}));if(c>=0)completedActions(C.root+"/"+all[c]);
}
function diagnosticsMenu(){
  started=Date.now();
  var rows=["AutoJs6 accessibility: "+(auto.service?"OK":"MISSING"),"Overlay: "+(floaty.checkPermission()?"OK":"MISSING")];
  try{var data=runHelper("studio.py",["--health",C.root,C.root+"/health.json"],C.root+"/health.json",45000);Object.keys(data).forEach(function(k){rows.push(k+": "+data[k]);});}
  catch(e){rows.push("Termux command round trip FAILED: "+sanitizeLog(e));}
  var c=sheet("Diagnostics",[{text:rows.join("\n")},"View sanitized pending log","Copy diagnostics"]);
  if(c===1){var path=selectPending();if(path){var logs=[];(files.listDir(path)||[]).filter(function(n){return n==="progress.log"||n==="render.status"||/\.tts\.err$|error\.log$/.test(n);}).forEach(function(n){logs.push(n+"\n"+sanitizeLog(files.read(path+"/"+n),path).slice(-4000));});dialogs.alert("Sanitized logs",logs.join("\n\n").slice(-12000)||"No log");}}
  if(c===2){setClip(rows.join("\n"));toast("Copied");}
}
function backupMenu(){
  var c=sheet("Backup and cleanup",["Backup settings and pending jobs (private ZIP)","Clean temporary assets of completed reels","Clean old/discarded unfinished folders"]);
  if(c===1)cleanOldTempFiles();
  if(c===2)cleanStaleJobFolders();
  if(c===0&&confirmFreeSpace(1024*1024*1024,"Backup ZIP")&&dialogs.confirm("Backup contains private files","Includes API settings and pending job media. Store securely; do not share the ZIP.")){
    started=Date.now();
    try{var info=runHelper("studio.py",["--backup",C.root,C.root+"/backup_result.json"],C.root+"/backup_result.json",1200000);dialogs.alert("Backup",info.status==="OK"?info.path:String(info.error));}
    catch(e){dialogs.alert("Backup failed",sanitizeLog(e));}
  }
}
// --- Boot & Modern Floating Capsule ---
if (!auto.service) { toast("Enable AutoJs6 Accessibility and run again."); exit(); }
if (!floaty.checkPermission()) { floaty.requestPermission(); toast("Allow overlay and run again."); exit(); }
var lock = new java.io.RandomAccessFile(new java.io.File(context.getFilesDir(), "newsreel.lock"), "rw");
var held = null;
try { held = lock.getChannel().tryLock(); } catch (e) {}
if (!held) { toast("InfoReel already open"); exit(); }
events.on("exit", function() { cleanup(); if (bar) bar.close(); held.release(); lock.close(); });

var density = context.getResources().getDisplayMetrics().density;
bar = floaty.rawWindow(
  <frame padding="3">
    <horizontal id="pill" gravity="center" paddingLeft="13" paddingRight="14" paddingTop="9" paddingBottom="9" alpha="0.96">
      <frame id="dot" w="9" h="9" marginRight="8"/>
      <text id="label" text="REEL" textSize="12sp" textStyle="bold" textColor="#FFFFFF" letterSpacing="0.08"/>
    </horizontal>
  </frame>
);
ui.run(function() {
  try {
    bar.pill.setElevation(8 * density);
    stylePill("idle", "REEL");
  } catch (e) {}
});

var positionPrefs = storages.create("newsreel-toolbar");
var viewConfig = android.view.ViewConfiguration.get(context);
var dragSlop = Number(viewConfig.getScaledTouchSlop());
var holdMillis = Number(android.view.ViewConfiguration.getLongPressTimeout());

function constrain(v, m) { return Math.round(Math.max(0, Math.min(v, Math.max(0, m)))); }
function positionButton(x, y) {
  var w = bar.pill.getWidth() || Math.ceil(92 * density), h = bar.pill.getHeight() || Math.ceil(42 * density);
  bar.setPosition(constrain(x, device.width - w), constrain(y, device.height - h));
}
positionButton(positionPrefs.get("x", 12), positionPrefs.get("y", Math.floor(device.height * 0.25)));

var menuOpen=false;
function inputMenu() {
  if(menuOpen||busy)return;menuOpen=true;
  threads.start(function() {try{
    var c = sheet("Reel kisse banani hai?", ["📄  Full article (khula page)", "🖼  Photo (screen par khuli)", "✍  Topic likho", "🔗  Web link", "▶  Resume pending reel"]);
    if (c === 0) runJob(false);
    if (c === 1) runJob(false, { photo: true });
    if (c === 2 || c === 3) {
      var t = dialogs.rawInput(c === 2 ? "Reel ka topic likho" : "Link paste karo", "");
      if (t !== null && String(t).trim()) runJob(false, c === 2 ? String(t).trim() : { url: String(t).trim() });
    }
    if(c===4){if(selectPending())runJob(true);}
  }finally{menuOpen=false;}});
}
function toolbarMenu() {
  if(menuOpen||busy)return;menuOpen=true;
  threads.start(function() {var createAfter=false;try{
    var prefs = storages.create("newsreel-v1"), pending = prefs.get("pending", "");
    var stage = "";
    try {
      if (pending && files.exists(pending + "/stage.txt")) stage = files.read(pending + "/stage.txt").trim();
      else if (pending && files.exists(pending + "/final.mp4")) stage = "done";
      else if (pending && files.exists(pending + "/plan.json")) stage = "scripted";
      else if (pending) stage = "started";
    } catch (e) {}
    var pendingLabel = pending
      ? ("Resume · " + files.getName(pending) + (stage ? " · " + stage : ""))
      : "Resume / manage pending (none)";
    // Stable action IDs — never rely on fragile index offsets alone
    var items = [
      { id: "create", label: "Create new reel" },
      { id: "resume", label: pendingLabel },
      { id: "ref_settings", label: "Reference settings" },
      { id: "provider", label: "AI provider (ChatGPT / Gemini)" },
      { id: "images", label: "Image source settings" },
      { id: "voice", label: "Voice settings" },
      { id: "brand", label: "Branding and captions" },
      { id: "edit_script", label: "Edit pending script" },
      { id: "regen", label: "Regenerate selected assets" },
      { id: "completed", label: "Completed reels" },
      { id: "diagnostics", label: "Diagnostics and logs" },
      { id: "cleanup", label: "Backup and cleanup" },
      { id: "discard", label: "Discard pending job" },
      { id: "close", label: "Close toolbar" }
    ];
    var choice = sheet("Studio", items.map(function(it) { return it.label; }));
    if (choice < 0) return;
    var action = items[choice] ? items[choice].id : "";
    if (action === "create" && !busy) createAfter=true;
    else if(action==="resume"&&!busy)managePending();
    else if (action === "ref_settings" && !busy) {
      var rs = sheet("Reference mode", ["Automatic (default)", "Manual only", "Off (no reference)"]);
      if (rs >= 0) {
        var rcfg = { mode: rs === 0 ? "auto" : (rs === 1 ? "manual" : "off") };
        files.ensureDir(C.root + "/assets/");
        save(C.root + "/assets/reference_mode.json", JSON.stringify(rcfg, null, 2));
        toast("Reference: " + rcfg.mode);
      }
    }
    else if (action === "provider" && !busy) {
      pending=selectPending();if(!pending)return;
      var c=sheet("Switch AI Engine",["ChatGPT","Google Gemini"]);
      if(c>=0){var key=c===1?"gemini":"chatgpt";save(pending+"/provider.txt",key);var cfg=readJson(pending+"/job_settings.json",null);if(cfg){cfg.provider=key;save(pending+"/job_settings.json",JSON.stringify(cfg));}toast("Switched; affected images checked on Resume");}
    }
    else if (action === "images" && !busy) imageModeMenu();
    else if (action === "voice" && !busy) voiceSettingsMenu();
    else if (action === "brand" && !busy) brandSettingsMenu();
    else if (action === "edit_script" && !busy) {if(selectPending())editPendingScriptLine();}
    else if (action === "regen" && !busy) {if(selectPending())regenerateImagesMenu();}
    else if(action==="completed"&&!busy)completedMenu();
    else if(action==="diagnostics"&&!busy)diagnosticsMenu();
    else if(action==="cleanup"&&!busy)backupMenu();
    else if(action==="discard"&&!busy){var d=selectPending();if(d&&dialogs.confirm("Discard job?","Keep files but hide from pending list.")){save(d+"/discarded","1");prefs.remove("pending");}}
    else if (action === "close") exit();
  }finally{menuOpen=false;if(createAfter)inputMenu();}});
}

var gesture = null;
var holdBuzz = new java.lang.Runnable({ run: function() { if (gesture && !gesture.drag) buzz(45); } });
bar.pill.setOnTouchListener(new android.view.View.OnTouchListener({
  onTouch: function(view, event) {
    var action = event.getActionMasked(), x = event.getRawX(), y = event.getRawY();
    if (action === 0) {
      gesture = { x: x, y: y, originX: bar.getX(), originY: bar.getY(), time: event.getEventTime(), drag: false };
      ui.run(function() { try { bar.pill.setScaleX(0.94); bar.pill.setScaleY(0.94); } catch (e) {} });
      buzz(18); view.postDelayed(holdBuzz, holdMillis);
      return true;
    }
    if (!gesture) return true;
    var dx = x - gesture.x, dy = y - gesture.y;
    if (action === 2 || action === 1) {
      if (dx * dx + dy * dy > dragSlop * dragSlop) gesture.drag = true;
      if (gesture.drag) positionButton(gesture.originX + dx, gesture.originY + dy);
    }
    if (gesture.drag || action === 1 || action === 3) view.removeCallbacks(holdBuzz);
    if (action === 1) {
      var ended = gesture; gesture = null;
      ui.run(function() { try { bar.pill.setScaleX(1); bar.pill.setScaleY(1); } catch (e) {} });
      if (ended.drag) { positionPrefs.put("x", bar.getX()); positionPrefs.put("y", bar.getY()); }
      else if (event.getEventTime() - ended.time >= holdMillis) {if(busy){pauseRequested=true;setBadge("PAUSE WAIT");toast("Pausing after current safe step");}else toolbarMenu();}
      else if (!busy) inputMenu();
    } else if (action === 3 || action === 5) {
      gesture = null;
      ui.run(function() { try { bar.pill.setScaleX(1); bar.pill.setScaleY(1); } catch (e) {} });
    }
    return true;
  }
}));
var lastVol = 0;
try { events.observeKey(); events.onKeyDown("volume_down", function() { var t = Date.now(); if (busy && t - lastVol < 700) {pauseRequested=true;setBadge("PAUSE WAIT");toast("Pausing after current safe step");} lastVol = t; }); } catch (e) { log("Use AutoJs6 Stop to interrupt"); }
setInterval(function() {}, 1000);
