app.beginSuppressDialogs();
var out = new File("<project>"); out.open("w");
try {
var P = {ib:0.25,iw:0.79,gm:0.92,l1:{"ADBE Lumetri-0011":0,"ADBE Lumetri-0012":20,"ADBE Lumetri-0013":-14,"ADBE Lumetri-0014":4,"ADBE Lumetri-0015":4,"ADBE Lumetri-0016":-14,"ADBE Lumetri-0020":122},l2:{"ADBE Lumetri-0007":10,"ADBE Lumetri-0008":-5,"ADBE Lumetri-0028":2}};
var main=null; for (var i=1;i<=app.project.numItems;i++) if (app.project.item(i).name.indexOf("EP1 — MAIN")==0) main=app.project.item(i);
var g1=null,g2=null; for (var j=1;j<=main.numLayers;j++){ if (main.layer(j).name.indexOf("GRADE 01")==0) g1=main.layer(j); if (main.layer(j).name.indexOf("GRADE 02")==0) g2=main.layer(j); }
var fx=g1.property("ADBE Effect Parade");
var lv=null; for (var k=1;k<=fx.numProperties;k++) if (fx.property(k).matchName=="ADBE Easy Levels2") lv=fx.property(k);
if (!lv){ lv=fx.addProperty("ADBE Easy Levels2"); lv.name="Log expand (levels)"; lv.moveTo(1); }
lv=null; fx=g1.property("ADBE Effect Parade"); for (var k=1;k<=fx.numProperties;k++) if (fx.property(k).matchName=="ADBE Easy Levels2") lv=fx.property(k);
lv.property("ADBE Easy Levels2-0003").setValue(P.ib); lv.property("ADBE Easy Levels2-0004").setValue(P.iw); lv.property("ADBE Easy Levels2-0005").setValue(P.gm);
var lum=null; for (var k=1;k<=fx.numProperties;k++) if (fx.property(k).matchName=="ADBE Lumetri") lum=fx.property(k);
for (var key in P.l1) lum.property(key).setValue(P.l1[key]);
var fx2=g2.property("ADBE Effect Parade"); var lum2=null; for (var k=1;k<=fx2.numProperties;k++) if (fx2.property(k).matchName=="ADBE Lumetri") lum2=fx2.property(k);
for (var key in P.l2) lum2.property(key).setValue(P.l2[key]);
main.saveFrameToPng(22.5, new File("<project>"));
main.saveFrameToPng(4.6, new File("<project>"));
out.writeln("ok");
} catch(e){ out.writeln("ERR "+e.line+" "+e); }
out.close(); app.endSuppressDialogs(false);
