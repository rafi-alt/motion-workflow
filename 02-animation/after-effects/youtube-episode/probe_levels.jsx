app.beginSuppressDialogs();
var out = new File("<project>"); out.open("w");
try {
var main=null; for (var i=1;i<=app.project.numItems;i++) if (app.project.item(i).name.indexOf("EP1 — MAIN")==0) main=app.project.item(i);
var g1=null; for (var j=1;j<=main.numLayers;j++) if (main.layer(j).name.indexOf("GRADE 01")==0) g1=main.layer(j);
var lv = g1.property("ADBE Effect Parade").addProperty("ADBE Easy Levels2");
for (var k=1;k<=lv.numProperties;k++){ var p=lv.property(k); var v=""; try{ if (p.propertyValueType!=PropertyValueType.NO_VALUE && p.propertyValueType!=PropertyValueType.CUSTOM_VALUE) v=p.value; }catch(e){v="?"} out.writeln(k+" "+p.name+" ["+p.matchName+"] = "+v); }
lv.remove();
} catch(e){ out.writeln("ERR "+e.line+" "+e); }
out.close(); app.endSuppressDialogs(false);
