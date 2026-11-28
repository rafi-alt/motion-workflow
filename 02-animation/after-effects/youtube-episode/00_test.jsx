app.preferences.savePrefAsLong("Main Pref Section v2", "Pref_SCRIPTING_FILE_NETWORK_SECURITY", 1, PREFType.PREF_Type_MACHINE_INDEPENDENT);
app.preferences.saveToDisk(); app.preferences.reload();
var f = new File("<project>");
f.open("w");
f.writeln("version " + app.version); f.writeln("items in open project: " + app.project.numItems + " dirty: " + app.project.dirty);
var names = ["HelveticaNowDisplay-Medium","HelveticaNowDisplay-Regular","HelveticaNowDisplay-Bold","HelveticaNowDisplay-Light","AzeretMono-Regular","AzeretMono-Light","AzeretMono-Medium","HelveticaNeue-Medium"];
for (var i=0;i<names.length;i++){ var r = app.fonts ? app.fonts.getFontsByPostScriptName(names[i]) : null; f.writeln(names[i]+" -> "+(r && r.length ? r[0].familyName+" / "+r[0].styleName : "MISSING")); }
f.close();
