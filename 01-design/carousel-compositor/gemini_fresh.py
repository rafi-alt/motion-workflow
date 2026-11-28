"""Make each named asset in a chat of its own, without taking the screen (see gemini_gen.make_quiet).
Scenes that have nothing to do with each other should not share a chat: the model treats a second
prompt as a change to its first picture.

Run:  python build/gemini_fresh.py <name> [<name> ...]
"""
import sys, time

import gemini_gen as g

for name in sys.argv[1:]:
    res = ""
    for attempt in (1, 2, 3):
        if int(dict(kv.split("=") for kv in g.quiet("state").split() if "=" in kv).get("download", 0)):
            g.quiet("newchat")
            for _ in range(15):
                time.sleep(2.5)
                state = g.quiet("state")
                if "download=0" in state and "prompt=1" in state:
                    break
        try:
            res = g.make_quiet(name)
        except Exception as e:
            res = f"FAIL {name}: {e!r}"
        g.log(res)
        if res.startswith(("ok", "LIMIT")):
            break
    if res.startswith("LIMIT"):
        break
g.log("done")
