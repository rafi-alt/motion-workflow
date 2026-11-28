var lf=new File("<project>");lf.open("w");lf.writeln("start "+new Date());lf.close();
try { $.evalFile(new File("<project>")); }
catch(e){ lf.open("a"); lf.writeln("ERR "+e.line+" "+e+" "+(e.fileName||"")); lf.close(); }
lf.open("a"); lf.writeln("end "+new Date()); lf.close();
