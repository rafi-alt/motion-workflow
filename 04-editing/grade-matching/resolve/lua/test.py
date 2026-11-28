import sys, os
p = r"<project>"
with open(p, "w", encoding="utf-8") as f:
    f.write("python ok %s\n" % sys.version.replace("\n", " "))
    f.write("globals: %s\n" % sorted(k for k in globals().keys() if not k.startswith("__")))
    try:
        f.write("resolve global: %s\n" % resolve.GetVersionString())
    except Exception as e:
        f.write("no resolve global: %r\n" % e)
        try:
            r = bmd.scriptapp("Resolve")
            f.write("bmd.scriptapp: %r\n" % (r.GetVersionString() if r else None))
        except Exception as e2:
            f.write("bmd.scriptapp failed: %r\n" % e2)
