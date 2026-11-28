"""Work inside ONE Gemini chat that is already open, without taking the screen (see gemini_gen.quiet):
fetch a picture that is already in it, or say something and fetch the picture of the answer.

For when the user has started the chat themselves (25 Nov: they uploaded their spool and asked for a
bitmap effect, then said "tell gemini to apply the bitmap effect that matches with my color pallet").
A follow-up is plain text, so nothing needs the clipboard or the keyboard focus.

Run (from build/):  python gemini_edit.py open "<chat title in the sidebar>"
                    python gemini_edit.py grab <index> <name>          0 = the chat's first picture
                    python gemini_edit.py say <prompt.txt> <name>
Pictures land in assets/raw/<name>.<ext>.
"""
import glob, sys, time

import gemini_gen as g


def state():
    return {k: int(v) for k, v in (kv.split("=") for kv in g.quiet("state").split() if "=" in kv)}


def wait(test, tries=25, pause=3):
    for _ in range(tries):
        time.sleep(pause)
        s = state()
        if test(s):
            return s
    return None


def grab(index, name):
    """Edge lets a page start one download by itself, so: reload (the chat and its pictures stay), then press."""
    g.quiet("reload")
    time.sleep(8)
    if not wait(lambda s: s.get("download", 0) > index and s.get("prompt", 0)):
        return f"FAIL {name}: the pictures did not come back after the reload"
    time.sleep(2)
    before = set(glob.glob(g.DL_GLOB))
    if g.quiet("download", index=index) != "DOWNLOADING":
        return f"FAIL {name}: could not press Download"
    return g.save_pending(name, before)


def say(prompt_file, name, patience=300):
    if g.quiet("show") == "SHOWN":                       # a minimised page takes neither the text nor the Send press
        time.sleep(4)
    s = state()
    if not s.get("prompt"):
        return f"FAIL {name}: prompt field not found ({s})"
    had = s.get("download", 0)
    sent = g.quiet("send", prompt_file)
    if sent != "SENT":
        return f"FAIL {name}: {sent}"
    t0 = time.time()
    while time.time() - t0 < patience:
        time.sleep(6)
        if state().get("download", 0) > had:
            break
        if time.time() - t0 > 25 and g.quiet("limit") == "LIMIT":
            return f"LIMIT {name}: Gemini image limit reached"
    else:
        return f"FAIL {name}: no picture after {patience}s"
    time.sleep(3)
    return grab(had, name)


if __name__ == "__main__":
    what, args = sys.argv[1], sys.argv[2:]
    if what == "open":
        g.log(g.quiet("open", args[0]))
        g.log(wait(lambda s: s.get("prompt", 0), 10, 2))
    elif what == "grab":
        g.log(grab(int(args[0]), args[1]))
    elif what == "say":
        g.log(say(args[0], args[1]))
