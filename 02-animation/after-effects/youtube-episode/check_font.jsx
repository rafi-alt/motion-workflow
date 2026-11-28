var f=new File("<project>");f.open("w");
var n=["HelveticaNowDisplay-Black","HelveticaNowDisplay-ExtBlk","HelveticaNowDisplay-ExtraBold"];
for(var i=0;i<n.length;i++){var r=app.fonts.getFontsByPostScriptName(n[i]);f.writeln(n[i]+" "+(r&&r.length?"OK":"MISSING"));}
f.writeln("dirty "+app.project.dirty+" file "+(app.project.file?app.project.file.name:"none"));f.close();
