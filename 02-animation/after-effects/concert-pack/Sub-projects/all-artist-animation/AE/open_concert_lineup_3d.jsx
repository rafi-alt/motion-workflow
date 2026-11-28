/*
    Opens "CONCERT - ALL ARTISTS LINEUP 3D.aep" in this After Effects and shows the main comp.
    If the project that is open right now has unsaved changes, nothing is closed: you get a
    message instead, so no work is ever lost.
*/
(function () {
    var here = new File($.fileName).parent.fsName;
    var aep = new File(here + "/CONCERT - ALL ARTISTS LINEUP 3D.aep");
    var status = new File(here + "/review/open_status.txt");
    function report(msg) { try { status.open("w"); status.write(msg); status.close(); } catch (e) {} }
    if (!aep.exists) { report("missing " + aep.fsName); return; }
    var cur = app.project;
    if (cur && cur.dirty) {
        report("not opened: current project has unsaved changes (" + (cur.file ? cur.file.fsName : "untitled") + ")");
        alert("CONCERT All Artists Lineup 3D is ready:\n" + aep.fsName +
              "\n\nYour current project has unsaved changes, so it was left open.\nSave it, then open the file above (File > Open Project).");
        return;
    }
    var p = app.open(aep);
    var comp = null;
    for (var i = 1; i <= p.numItems; i++) {
        var it = p.item(i);
        if (it instanceof CompItem && it.name === "CONCERT - ALL ARTISTS LINEUP 3D") comp = it;
    }
    if (comp) {
        comp.openInViewer();
        comp.time = 0;
    }
    report("opened " + aep.fsName + (comp ? " (comp in viewer)" : " (comp not found)"));
})();
