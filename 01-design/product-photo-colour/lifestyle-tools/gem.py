# Makes one Bag Brand Volume I frame with Gemini (education account) in the user's Edge window, through
# agent-desktop (UI Automation), then saves it full size to D:.
#   python -I gem.py gen <SHOT-ID> [--rev v2] [--no-send]   new chat, image mode, attach refs, prompt, send, wait, save
#   python -I gem.py save <SHOT-ID> [--rev v2]             save the newest image of the open chat
# Adapted from the Roid deck's gemini_gen.py / gemini_dl.py (Helium). Every action runs once and is checked by
# reading the window again; an action that may have landed is never repeated blindly.
import glob, json, os, re, shutil, subprocess, sys, time

sys.stdout.reconfigure(encoding="utf-8")
AD = r"~\AppData\Roaming\npm\node_modules\agent-desktop\bin\agent-desktop-win32-x64.exe"
HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(HERE)
REFS, GEN = os.path.join(BASE, "refs"), os.path.join(BASE, "generated")
SHOTS = json.load(open(os.path.join(HERE, "shots.json"), encoding="utf-8"))


def ad(*args, timeout=150):
    r = subprocess.run([AD, *args], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout)
    for line in reversed(r.stdout.strip().splitlines()):
        if line.lstrip().startswith("{"):
            return json.loads(line)
    raise RuntimeError("agent-desktop gave no JSON: %s %s" % (r.stdout[-300:], r.stderr[-300:]))


def windows():
    d = ad("list-windows")["data"]
    return d if isinstance(d, list) else d.get("windows", [])


def gemini_window():
    ws = [w for w in windows() if "msedge" in (w.get("app_name") or "") and "Gemini" in (w.get("title") or "")]
    if len(ws) != 1:
        sys.exit("expected one Edge Gemini window, found %d" % len(ws))
    return ws[0]["id"]


def snap(win, depth=50, ms=25000):
    d = ad("snapshot", "--window-id", win, "-i", "--compact", "--max-depth", str(depth), "--timeout-ms", str(ms))
    if not d.get("ok"):
        raise RuntimeError("snapshot failed: %s" % d.get("error"))
    return d["data"]["tree"]


def nodes(tree):
    out = []
    def walk(n, depth):
        if isinstance(n, dict):
            if n.get("ref_id"):
                out.append(dict(n, _depth=depth))
            for c in n.get("children") or []:
                walk(c, depth + 1)
    walk(tree, 0)
    return out


def find(tree, role, name=None, pat=None, visible=True):
    hits = []
    for n in nodes(tree):
        nm = n.get("name") or ""
        if n.get("role") != role or (name is not None and nm != name) or (pat and not re.search(pat, nm, re.I)):
            continue
        if visible and "offscreen" in (n.get("states") or []):
            continue
        hits.append(n)
    return hits


def one(tree, role, name=None, pat=None):
    h = find(tree, role, name, pat)
    if len(h) != 1:
        raise RuntimeError("expected one %s %r %r, found %d" % (role, name, pat, len(h)))
    return h[0]["ref_id"]


def act(*args):
    d = ad(*args)
    e = d.get("error") or {}
    disp = (d.get("data") or {}).get("disposition") or e.get("disposition") or {}
    print("  %-9s %s %s %s" % (args[0], "ok" if d.get("ok") else e.get("code"), disp.get("delivery"), (e.get("message") or "")[:100]))
    return d


def dialog(title):
    return next((w["id"] for w in windows() if (w.get("title") or "") == title), None)


def busy(t):
    return any(re.search(r"stop (response|generating)", n.get("name") or "", re.I) for n in nodes(t))


def download_buttons(t):
    return [n for n in nodes(t) if n.get("role") == "button" and re.match(r"Download full[- ]size", n.get("name") or "", re.I)]


# ---------------------------------------------------------------- prompt
def build_prompt(s):
    bag = SHOTS["bags"][s["code"]]
    still = s["kind"] == "still"
    parts = ["Reproduce this exact handbag from the reference images: same shape and proportions, same colour, same leather "
             "texture, same stitching, same hardware and the same logo in the same place and the same small size. Do not "
             "redesign, simplify, restyle or add details. The references show several views of ONE bag; show only one bag.",
             "The bag: " + bag["spec"]]
    if s.get("strap"):
        parts.append("Strap in this picture: " + s["strap"] + ".")
    parts.append("Images 1, 2 and 3 are real photographs of the bag (front and two angles).")
    if not still:
        parts.append("Image 4 shows our model carrying this bag on a white product-page background: use it for her skin tone, "
                     "build and nails, and for the bag's true size on her body; do not copy its pose, outfit or white background.")
    elif s["code"] == "CB":
        parts.append("Image 4 shows the bag carried by a person, only so you know its true size; this picture has no person in it.")
    if s.get("pose"):
        parts.append("Image 5 is a pose reference from the client: copy only the body position, arm angles and hand placement; "
                     "ignore that person's face, hair, clothes, set and that bag.")
    parts.append("Scene for Bag Brand Volume I, shot %s, %s: %s" % (s["id"], s["title"], s["scene"]))
    if not still:
        parts.append("Her face is not in the picture at all, not even her lips or chin: frame from the shoulders or neck down, "
                     "or she is turned fully away from the camera. Hands are anatomically correct with five fingers.")
    else:
        parts.append("No person in the picture.")
    parts.append("The bag is the hero: clearly visible, sharp, at its true size, its leather colour %s and hardware %s exactly as "
                 "in images 1-3 in any light, and the small logo reads exactly BAG BRAND." % (bag["leather"], bag["hardware"]))
    parts.append("Photography: a real campaign photograph by a professional fashion photographer in a proper studio or on "
                 "location, medium-format digital camera, 80 mm lens, real lights with natural falloff, believable contact "
                 "shadows, real skin texture with pores, natural fabric creases, true-to-life colour. No CGI or plastic look, "
                 "no HDR, no text, no watermark, no extra bags.")
    parts.append("Vertical 3:4 portrait-format image; keep the bag and the subject inside the central 4:5 area.")
    return " ".join(parts)


def refs_for(s):
    d = os.path.join(REFS, s["code"])
    files = [os.path.join(d, f) for f in ("bag-1-front.jpg", "bag-2-angle.jpg", "bag-3-angle.jpg")]
    if s["kind"] != "still" or s["code"] == "CB":
        files.append(os.path.join(d, "model.jpg"))
    if s.get("pose"):
        files.append(os.path.join(REFS, "poses", s["pose"]))
    for f in files:
        if not os.path.exists(f):
            sys.exit("missing reference " + f)
    return [os.path.normpath(f) for f in files]   # the Open dialog refuses forward slashes


# ---------------------------------------------------------------- steps
def image_mode(win, t):
    if find(t, "button", pat=r"^(close|deselect) (images|create image)"):
        return t
    print("image mode")
    act("expand", one(t, "menubutton", pat=r"^Upload (&|and) tools$")); time.sleep(1.2)
    t = snap(win)
    act("check", one(t, "checkbox", "Create image")); time.sleep(1.5)
    t = snap(win)
    if not find(t, "button", pat=r"^(close|deselect) (images|create image)"):
        print("  (no 'close images' chip found; continuing, the prompt asks for an image too)")
    return t


def set_aspect(win, ratio="3:4"):
    # Gemini has no 4:5; 3:4 keeps the full width and is cropped to 4:5 later. The menu's radio items refuse
    # headless clicks, so this one click is physical, at the item's live screen position.
    t = snap(win)
    if find(t, "menubutton", "Aspect ratio, " + ratio):
        return t
    print("aspect", ratio)
    act("expand", one(t, "menubutton", pat=r"^Aspect ratio")); time.sleep(1.2)
    t = snap(win)
    b = ad("get", one(t, "radiobutton", ratio), "--property", "bounds")["data"]["value"]
    act("--headed", "mouse-click", "--xy", "%d,%d" % (b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)); time.sleep(1.5)
    t = snap(win)
    if not find(t, "menubutton", "Aspect ratio, " + ratio):
        print("  (aspect not confirmed; the prompt still asks for a vertical frame)")
    return t


def attach(win, files):
    t = snap(win)
    print("attach", len(files), "files")
    act("expand", one(t, "menubutton", pat=r"^Upload (&|and) tools$")); time.sleep(1.2)
    t = snap(win)
    act("click", one(t, "menuitem", pat=r"^Upload files"))
    dlg = None
    for _ in range(30):
        time.sleep(0.5)
        dlg = dialog("Open")
        if dlg:
            break
    if not dlg:
        sys.exit("the file dialog did not open")
    dt = ad("snapshot", "--window-id", dlg, "-i", "--compact", "--max-depth", "30", "--timeout-ms", "15000")["data"]["tree"]
    folder = os.path.dirname(files[0])
    names = " ".join('"%s"' % f for f in files)
    act("set-value", one(dt, "textfield", "File name:"), names)
    opens = sorted(find(dt, "button", "Open"), key=lambda n: n["_depth"])
    act("click", opens[0]["ref_id"])
    for _ in range(30):
        time.sleep(0.5)
        if not dialog("Open"):
            break
    else:
        sys.exit("the file dialog is still open (it may have refused the file list)")
    time.sleep(2.5 + 1.0 * len(files))   # uploads
    t = snap(win)
    chips = [n for n in nodes(t) if re.search(r"(remove|delete).*(file|image|attachment)|\.jpg", n.get("name") or "", re.I)]
    print("  attachment controls seen:", len(chips))
    return t


def save_image(win, out):
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if glob.glob(os.path.splitext(out)[0] + ".*g"):
        sys.exit("%s exists already" % out)
    t = snap(win)
    t0 = time.time()
    while busy(t) and time.time() - t0 < 300:
        time.sleep(4); t = snap(win)
    if not download_buttons(t):
        sys.exit("no download button: no image in this chat")
    # a page may start one download on its own; leave and come back so this one counts as the first
    # A page load allows one download without the "multiple downloads" prompt: reload the chat so this one is first.
    # (Edge's Home/Back route is unreliable: its New tab page is two history entries.)
    act("click", one(t, "button", "Refresh"))
    time.sleep(5)
    for _ in range(40):
        t = snap(win)
        if download_buttons(t) and not busy(t):
            break
        time.sleep(1.5)
    else:
        sys.exit("the chat did not come back after the reload")
    time.sleep(3)
    t = snap(win)
    if len(download_buttons(t)) == 1:
        act("click", download_buttons(t)[0]["ref_id"])
    else:   # identical twins have no headless ref: click the newest one physically, scrolled into view
        sb = find(t, "button", "Scroll to bottom")
        if sb:
            act("click", sb[0]["ref_id"]); time.sleep(2)
        d = ad("snapshot", "--window-id", win, "-i", "--compact", "--max-depth", "50", "--timeout-ms", "25000", "--include-bounds")
        b = [n for n in nodes(d["data"]["tree"]) if n.get("role") == "button" and re.match(r"Download full[- ]size", n.get("name") or "", re.I)][-1]
        b = b.get("bounds") or {}
        if not (b and 90 < b["y"] < 1000):
            sys.exit("the newest download button is not on screen: %s" % b)
        act("--headed", "mouse-click", "--xy", "%d,%d" % (b["x"] + b["width"] / 2, b["y"] + b["height"] / 2))
    # Edge asks in its downloads flyout ("What do you want to do with <file>?" / Save as / Save), not a dialog.
    name = None
    for _ in range(60):
        time.sleep(0.5)
        t = snap(win)
        q = [n for n in nodes(t) if re.match(r"What do you want to do with (Gemini_Generated_Image_\w+\.\w+)\?", n.get("name") or "")]
        if q:
            name = re.match(r"What do you want to do with (\S+)\?", q[0]["name"]).group(1)
            break
    if not name:
        sys.exit("the downloads flyout did not ask about the file")
    saves = find(t, "button", "Save")
    if len(saves) != 1:
        sys.exit("expected one Save button in the flyout, found %d" % len(saves))
    b = ad("get", saves[0]["ref_id"], "--property", "bounds")["data"]["value"]   # its headless click only focuses it
    act("--headed", "mouse-click", "--xy", "%d,%d" % (b["x"] + b["width"] / 2, b["y"] + b["height"] / 2))
    src = os.path.join("D:\\", name)
    for _ in range(60):
        time.sleep(0.5)
        if os.path.exists(src) and not os.path.exists(src + ".crdownload"):
            break
    else:
        sys.exit("the download did not finish: " + src)
    time.sleep(1)
    out = os.path.splitext(out)[0] + os.path.splitext(name)[1]
    shutil.move(src, out)
    from PIL import Image
    im = Image.open(out); print("saved", out, im.size, os.path.getsize(out))
    return out


def gen(shot_id, rev, no_send):
    s = next((x for x in SHOTS["shots"] if x["id"] == shot_id), None)
    if not s:
        sys.exit("unknown shot " + shot_id)
    win = gemini_window()
    out = os.path.join(GEN, s["code"], "%s_%s.png" % (s["id"], rev))
    if os.path.exists(out):
        sys.exit("%s exists already" % out)
    prompt, files = build_prompt(s), refs_for(s)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(os.path.splitext(out)[0] + ".prompt.txt", "w", encoding="utf-8").write(prompt + "\n\nRefs:\n" + "\n".join(files))
    t = snap(win)
    nc = find(t, "button", pat=r"^New chat$") or find(t, "link", pat=r"^New chat$")
    if nc:
        act("click", nc[0]["ref_id"]); time.sleep(3)
    t = snap(win)
    picker = find(t, "menubutton", pat=r"^Open mode picker")
    print("mode:", picker[0].get("name") if picker else "?")
    t = image_mode(win, t)
    t = set_aspect(win)
    t = attach(win, files)
    act("set-value", one(t, "textfield", "Enter a prompt for Gemini"), prompt)
    time.sleep(1)
    if no_send:
        sys.exit("stopped before sending")
    return send_and_save(win, out)


def send_and_save(win, out):
    t = snap(win)
    send = find(t, "button", "Send message")
    if not send or "disabled" in (send[0].get("states") or []):
        sys.exit("send is not available")
    act("click", send[0]["ref_id"])
    t0 = time.time()
    while time.time() - t0 < 420:
        time.sleep(8)
        t = snap(win)
        if download_buttons(t) and not busy(t):
            print("image ready after %ds" % (time.time() - t0))
            break
        if not busy(t) and time.time() - t0 > 40 and not download_buttons(t):
            sys.exit("Gemini finished without an image (refusal or limit): check the window")
    else:
        sys.exit("no image after 420s")
    return save_image(win, out)


def gen_cdp(shot_id, rev, no_send):
    # The background route: gemcdp.mjs drives the separate Edge profile over DevTools (no mouse, keyboard or screen).
    s = next((x for x in SHOTS["shots"] if x["id"] == shot_id), None)
    if not s:
        sys.exit("unknown shot " + shot_id)
    out = os.path.join(GEN, s["code"], "%s_%s.jpg" % (s["id"], rev))
    if glob.glob(os.path.splitext(out)[0] + ".*g"):
        sys.exit("%s exists already" % out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    prompt, files = build_prompt(s), refs_for(s)
    open(os.path.splitext(out)[0] + ".prompt.txt", "w", encoding="utf-8").write(prompt + "\n\nRefs:\n" + "\n".join(files))
    job = os.path.join(GEN, ".job-%s.json" % s["id"])
    json.dump({"prompt": prompt, "files": files, "out": out, "aspect": "3:4", "noSend": no_send}, open(job, "w", encoding="utf-8"))
    r = subprocess.run(["node", os.path.join(HERE, "gemcdp.mjs"), "gen", job], text=True, encoding="utf-8", errors="replace")
    os.remove(job)
    if r.returncode:
        sys.exit("gemcdp failed for " + shot_id)
    found = glob.glob(os.path.splitext(out)[0] + ".*g")
    if found:
        from PIL import Image
        print("saved", found[0], Image.open(found[0]).size)


if __name__ == "__main__":
    cmd, shot = sys.argv[1], sys.argv[2]
    rev = sys.argv[sys.argv.index("--rev") + 1] if "--rev" in sys.argv else "v1"
    if cmd == "gen":
        gen_cdp(shot, rev, "--no-send" in sys.argv)
    elif cmd == "gen-uia":   # the old on-screen route (needs the window visible and a few physical clicks)
        gen(shot, rev, "--no-send" in sys.argv)
    elif cmd == "send":   # the chat is already filled in (after gen --no-send)
        s = next(x for x in SHOTS["shots"] if x["id"] == shot)
        send_and_save(gemini_window(), os.path.join(GEN, s["code"], "%s_%s.png" % (s["id"], rev)))
    elif cmd == "save":
        s = next(x for x in SHOTS["shots"] if x["id"] == shot)
        save_image(gemini_window(), os.path.join(GEN, s["code"], "%s_%s.png" % (s["id"], rev)))
    elif cmd == "prompt":
        s = next(x for x in SHOTS["shots"] if x["id"] == shot); print(build_prompt(s)); print(refs_for(s))
