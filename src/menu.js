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
