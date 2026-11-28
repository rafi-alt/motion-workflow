// The film's sound: ambience and effects, no music, printed by build_moonapp_sound.py into AE/audio as two stems that add up to the mix.
// They sit at the bottom of the master from frame 0 at 0 dB. A newer print replaces the old one in place, so a level the user has set on a layer stays.
var R3_SOUND_VER = "v2";
var R3_SOUND = [
  {layer: "sound: ambience", file: "ambience"},
  {layer: "sound: effects", file: "effects"}
];
function r3Sound(m) {
  var dir = ROOT + "AE/audio/", folder = null, i, k, it;
  for (i = 1; i <= app.project.numItems; i++) { it = app.project.item(i); if (it instanceof FolderItem && it.name == "Sound") folder = it; }
  if (!folder) folder = app.project.items.addFolder("Sound");
  for (i = 0; i < R3_SOUND.length; i++) {
    var s = R3_SOUND[i], f = new File(dir + "moonapp_sound_" + R3_SOUND_VER + "_" + s.file + ".wav"), foot = null, l = null;
    if (!f.exists) throw new Error("no sound file at " + f.fsName);
    for (k = 1; k <= app.project.numItems; k++) { it = app.project.item(k); if (it instanceof FootageItem && it.file && it.file.fsName == f.fsName) foot = it; }
    if (foot) foot.mainSource.reload();
    else { foot = app.project.importFile(new ImportOptions(f)); foot.parentFolder = folder; }
    for (k = 1; k <= m.numLayers; k++) if (m.layer(k).name == s.layer) l = m.layer(k);
    if (!l) { l = m.layers.add(foot); l.name = s.layer; l.moveToEnd(); }
    else if (l.source.id != foot.id) l.replaceSource(foot, false);
    log(s.layer + ": " + foot.name + ", " + (foot.duration * FPS).toFixed(1) + " frames, audio " + foot.hasAudio + ", layer " + l.index + " of " + m.numLayers + ", starts " + l.startTime + ", levels " + l.property("ADBE Audio Group").property("ADBE Audio Levels").value.join(" / ") + " dB");
  }
}
