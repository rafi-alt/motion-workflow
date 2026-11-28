// Builds both LED-wall versions into Mirabai_Reel.aep (run with AfterFX.exe -r).
var FMT_W = 4490, FMT_H = 1920;
$.evalFile(new File("<project>"));
FMT_W = 7040; FMT_H = 1920;
$.evalFile(new File("<project>"));
FMT_W = 1350; FMT_H = 1080;   // leave the default (5:4) for any later plain run
