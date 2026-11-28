// Run once to add a temporary comp holding only the split verse in the plate's colour on black, for comparing with plate frame 248.
// Run again to take it out.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
$.evalFile(new File(S + "arabic_data.jsx"));
try {
  var old = byName("_handover");
  if (old) {
    old.remove();
    for (var j = app.project.numItems; j >= 1; j--) { var it = app.project.item(j); if (it instanceof FootageItem && it.name == "_handover black") it.remove(); }
    log("removed");
  } else {
    var c = mkComp("_handover", 1, app.project.rootFolder, C.black);
    c.layers.addSolid(C.black, "_handover black", W, H, 1, 1);
    var all = ["1:2:m", "1:2:4", "1:2:3", "1:2:2", "1:2:1"];
    for (var i = 0; i < all.length; i++) word(c, all[i], "w" + i, {color: C.platePaper});
    log("added");
  }
  app.project.save();
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
