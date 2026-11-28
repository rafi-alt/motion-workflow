// Lists the render and output module templates this After Effects has. Changes nothing (the project isn't saved).
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
try {
  var item = app.project.renderQueue.items.add(byName("MOONAPP Film restyle3"));
  log("render settings: " + item.templates.join(" | "));
  log("output modules: " + item.outputModule(1).templates.join(" | "));
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
