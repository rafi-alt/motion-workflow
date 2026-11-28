// Read-only: proves there's no motion blur anywhere: every comp switch, every layer switch, every motion-type blur effect, and every remaining effect with "blur" in its name, so anything keyed can be checked by eye.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
try {
  var comps = 0, layers = 0, compOn = [], layerOn = [], motion = [], kept = {}, keyed = [];
  var MOTION = /motion|directional|radial|OFMotion|Pixel Motion|Force Motion|Time Blend|Echo/i;
  for (var i = 1; i <= app.project.numItems; i++) {
    var c = app.project.item(i);
    if (!(c instanceof CompItem)) continue;
    comps++;
    if (c.motionBlur) compOn.push(c.name);
    for (var k = 1; k <= c.numLayers; k++) {
      var l = c.layer(k);
      layers++;
      try { if (l.motionBlur) layerOn.push(c.name + " > " + l.name); } catch (e0) {}
      var fx = l.property("ADBE Effect Parade");
      if (!fx) continue;
      for (var j = 1; j <= fx.numProperties; j++) {
        var f = fx.property(j);
        if (MOTION.test(f.matchName) || MOTION.test(f.name)) motion.push(c.name + " > " + l.name + " > " + f.name + " [" + f.matchName + "]");
        if (/blur/i.test(f.matchName)) {
          kept[f.matchName] = (kept[f.matchName] || 0) + 1;
          var r = f.property(1);
          if (r && r.numKeys > 0) keyed.push(c.name + " > " + l.name);
        }
      }
    }
  }
  log(comps + " comps, " + layers + " layers");
  log("comps with the switch on: " + compOn.length + " " + compOn.join(" ; "));
  log("layers with the switch on: " + layerOn.length + " " + layerOn.join(" ; "));
  log("motion-type effects: " + motion.length + " " + motion.join(" ; "));
  var s = []; for (var n in kept) s.push(n + " x" + kept[n]);
  log("other blur effects (glows and the out-of-focus meadow): " + s.join(", "));
  log("of those, keyed: " + keyed.join(" ; "));
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
