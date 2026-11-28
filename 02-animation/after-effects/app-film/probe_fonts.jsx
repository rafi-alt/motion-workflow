// Read-only: can After Effects see these fonts, and do they carry the script's transliteration marks? Saves nothing.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
var names = ["BriosoPro-Disp", "BriosoPro-ItDisp", "BriosoPro-Italic", "Lora-Regular", "Inter24pt-Bold"];
for (var i = 0; i < names.length; i++) {
  var f = app.fonts.getFontsByPostScriptName(names[i]);
  log(names[i] + ": " + f.length + (f.length ? " | " + f[0].familyName + " / " + f[0].styleName + " | " + f[0].location : ""));
}
log("all fonts " + app.fonts.allFonts.length);
flushLog();
