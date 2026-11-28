"""Generic edit-decision-list builder for the manager videos 02-11 (the pilot keeps pilot_edl.py).
Each video's cut lives in scripts/cuts/vNN.py as plain data and calls build(). Writes
review/videos/NN/edl.json (what setup, gfx, build and audio read) and review/videos/NN/paper_edit.md.

Times in the cut files are source seconds, chosen at pauses (pauses.py, words/<clip>.txt). Timeline positions
are derived here in whole frames at 59.94 fps, so picture and sound stay locked. Caption text is my clean draft
from the machine transcripts; a Bangla speaker must check it. Same motion grammar as the approved pilot.
"""
import json
import os
import sys

sys.stdout.reconfigure(encoding="utf-8")
FPS = 60000 / 1001
REV = r"<project>"
OPENER_HOLD, OPENER_OPEN = 2.0, 0.7
GROW, HOLD, OPEN = 0.6, 1.2, 0.5
END_LEAF, END_TEXT, END_HOLD = 0.6, 0.3, 2.0
f = lambda s: int(round(s * FPS))  # seconds -> frames
t = lambda n: n / FPS              # frames -> seconds
tc = lambda fr: f"{int(t(fr) // 60):02d}:{t(fr) % 60:05.2f}"


_SPEECH = {}


def _speech(cid):
    """10 ms speech mask of a clip's 16 kHz WAV: 12 dB over its noise floor (as pauses.py)."""
    if cid not in _SPEECH:
        import wave
        import numpy as np
        with wave.open(os.path.join(r"<scratch>", cid + ".wav"), "rb") as wf:
            sr = wf.getframerate()
            a = np.frombuffer(wf.readframes(wf.getnframes()), np.int16).astype(np.float32) / 32768
        n = len(a) // (sr // 100)
        db = 20 * np.log10(np.sqrt(np.mean(a[:n * (sr // 100)].reshape(n, -1) ** 2, axis=1)) + 1e-9)
        _SPEECH[cid] = db > np.percentile(db, 10) + 12
    return _SPEECH[cid]


def check_joins(shots, ring_after):
    """Warn about cuts the ear will catch: an in/out point within 30 ms of speech (a clipped word), and a straight
    cut whose two sides leave under 200 ms of silence together (two phrases butted together). Continuous joins
    (the next shot starts where this one ends, same clip) are skipped: the sound runs on unbroken."""
    for k, s in enumerate(shots):
        m = _speech(s["clip"])
        prev = shots[k - 1] if k else None
        cont_in = prev and prev["clip"] == s["clip"] and abs(prev["src_out"] - s["src_in"]) < 0.02
        nxt = shots[k + 1] if k + 1 < len(shots) else None
        cont_out = nxt and nxt["clip"] == s["clip"] and abs(nxt["src_in"] - s["src_out"]) < 0.02
        for edge, t, cont in (("in", s["src_in"], cont_in), ("out", s["src_out"], cont_out)):
            i = int(round(t * 100))
            if not cont and m[max(0, i - 3):i + 3].any():
                print(f"  WARNING cut in speech: {s['id']} {edge} {t:.2f}")
        if nxt and not cont_out and s["id"] not in ring_after:
            i, pre = int(round(s["src_out"] * 100)), 0
            while i - 1 - pre >= 0 and not m[i - 1 - pre]:
                pre += 1
            mn, j, post = _speech(nxt["clip"]), int(round(nxt["src_in"] * 100)), 0
            while j + post < len(mn) and not mn[j + post]:
                post += 1
            if (pre + post) * 10 < 200:
                print(f"  WARNING tight join {s['id']}|{nxt['id']}: {pre * 10}+{post * 10} ms of air")


def build(cfg):
    vid = cfg["VID"]
    out = os.path.join(REV, "videos", vid)
    os.makedirs(out, exist_ok=True)
    SHOTS, RINGS = cfg["SHOTS"], cfg.get("RINGS", {})

    shots, events, captions = [], [], []
    n = f(OPENER_HOLD)
    events.append(dict(type="opener", start=0, hold_end=n, open_end=n + f(OPENER_OPEN), open_shot=SHOTS[0]["id"]))
    for i, s in enumerate(SHOTS):
        s_in, s_out = f(s["src_in"]), f(s["src_out"])
        length = s_out - s_in
        tail = f(s.get("tail", 0.60 if s["id"] in RINGS else 0.0))
        shot = dict(id=s["id"], clip=s["clip"], size=s["size"], src_in_frame=s_in, frames=length, tail_frames=tail,
                    tl_in=n, tl_out=n + length, src_in=round(t(s_in), 4), src_out=round(t(s_out), 4))
        shots.append(shot)
        off = n - s_in  # timeline frame = source frame + off
        for a, b, text in s["captions"]:
            assert s["src_in"] - 0.05 <= a < b <= s["src_out"] + 0.05, (s["id"], a, b, text)
            captions.append(dict(shot=s["id"], src=[a, b], start=f(a) + off, speech_end=f(b) + off, text=text))
        n += length
        if s["id"] in RINGS:
            bn, en = RINGS[s["id"]]
            g0 = n
            events.append(dict(type="ring", title_bn=bn, title_en=en, start=g0, grow_end=g0 + f(GROW),
                               open_start=g0 + f(GROW) + f(HOLD), open_end=g0 + f(GROW) + f(HOLD) + f(OPEN),
                               grow_shot=s["id"], open_shot=SHOTS[i + 1]["id"]))
            n = g0 + f(GROW) + f(HOLD)  # next shot starts under the ring, as it opens
    end0 = n
    events.append(dict(type="end", start=end0, leaf_end=end0 + f(END_LEAF), text_end=end0 + f(END_LEAF) + f(END_TEXT),
                       end=end0 + f(END_LEAF) + f(END_TEXT) + f(END_HOLD)))
    total = events[-1]["end"]

    # caption display: on at speech start, off 0.4 s after speech ends or when the next starts; gaps under 0.6 s
    # are bridged; never across a shot's out point; a change within 6 frames of a cut snaps to the cut.
    cuts = [s["tl_in"] for s in shots]
    for i, c in enumerate(captions):
        sh = next(s for s in shots if s["id"] == c["shot"])
        end = c["speech_end"] + f(0.4)
        nxt = captions[i + 1] if i + 1 < len(captions) else None
        if nxt and nxt["shot"] == c["shot"]:
            end = nxt["start"] if nxt["start"] - c["speech_end"] < f(0.6) else min(end, nxt["start"])
        end = min(end, sh["tl_out"])
        if nxt and nxt["shot"] != c["shot"] and nxt["start"] - sh["tl_out"] <= 6:
            nxt["start"] = sh["tl_out"]
        for k in cuts:
            if 0 < c["start"] - k <= 6:
                c["start"] = k
        c["end"] = end
        c["dur_s"] = round(t(end - c["start"]), 2)

    def tl(ref):
        """(shot, src_s[, delta_s]) | (shot, 'in'|'out'[, delta_s]) -> timeline frame."""
        if ref is None or isinstance(ref, int):
            return ref
        sid, v = ref[0], ref[1]
        d = f(ref[2]) if len(ref) > 2 else 0
        sh = next(s for s in shots if s["id"] == sid)
        if v == "in":
            return sh["tl_in"] + d
        if v == "out":
            return sh["tl_out"] + d
        return sh["tl_in"] + f(v) - sh["src_in_frame"] + d

    rings = [e for e in events if e["type"] == "ring"]
    cards = []
    for c in cfg.get("CARDS", []):
        c = dict(c)
        for k in ("start", "number_at", "total_at"):
            if k in c:
                c[k] = tl(c[k])
        if "steps_at" in c:
            c["steps_at"] = [tl(x) for x in c["steps_at"]]
        if c.get("end") is not None:
            c["end"] = tl(c["end"])
        elif not any(e["start"] > c["start"] for e in rings):  # no ring after it: leave at its shot's out point
            c["end"] = next(s for s in shots if s["id"] == c["shot"])["tl_out"]
        else:
            c["end"] = None  # stays until the next ring covers it
        cards.append(c)

    # SUPER=None while the speaker's name isn't known: no name super (never a made-up name); the opener then
    # carries the topic (WHO, OPENER_ROLE) and the end card the LABEL
    # SUPER["at"] = (shot, source s): the super lands as the speaker says his own name in his intro, and its exit
    # ends 3 frames before that shot's out point if the shot ends sooner (an exit cut by a straight cut leaves a sliver)
    sup = cfg.get("SUPER")
    if sup and sup.get("at"):
        st, at_sh = tl(sup["at"]), next(x for x in shots if x["id"] == sup["at"][0])
        supers = [dict(id="super", name=sup["name"], role=sup["role"], start=st,
                       end=min(st + f(0.4 + 3.5), at_sh["tl_out"] - f(0.05)))]
    else:
        supers = [dict(id="super", name=sup["name"], role=sup["role"],
                       start=f(OPENER_HOLD + 0.55), end=f(OPENER_HOLD + 0.55 + 0.4 + 3.5))] if sup else []
    label = sup["name"] if sup else cfg.get("LABEL", cfg["WHO"])
    # the film: one super per speaker (SUPERS), on that speaker's first shot, 0.55 s in (under a ring or the opener
    # as it opens, like the single super); it ends 0.25 s before that shot's out point if the shot is short
    for k, s in enumerate(cfg.get("SUPERS", [])):
        sh = next(x for x in shots if x["id"] == s["shot"])
        st = sh["tl_in"] + f(0.55)
        supers.append(dict(id="super" if not supers else f"super{len(supers) + 1}", name=s["name"], role=s["role"],
                           start=st, end=min(st + f(0.4 + 3.5), sh["tl_out"] - f(0.25))))

    # fixtures: located by find_fixtures.py (review/fixtures.json), plus any burned-in watermark (EXTRA_BOXES)
    fx_all = json.load(open(os.path.join(REV, "fixtures.json")))
    fixtures = {}
    for cid in dict.fromkeys(s["clip"] for s in shots):
        boxes = [list(b) for b in fx_all[cid]["boxes"]] if cid in fx_all and cid not in cfg.get("NO_FIXTURES", []) else []
        if cid.startswith("Nov03") and boxes:
            boxes[0][0] -= 12  # Nov 3: the plate shows a few px further left than the matched box (seen on the check)
        fixtures[cid] = boxes + [list(b) for b in cfg.get("EXTRA_BOXES", {}).get(cid, [])]

    edl = dict(video=cfg["VIDEO"], fps="60000/1001", total_frames=total, total_s=round(t(total), 3),
               shots=shots, events=events, captions=captions, cards=cards, supers=supers,
               fixtures=fixtures, ring_centre=cfg.get("RING_CENTRE", {}), tones=cfg.get("TONES", {}),
               grade=cfg.get("GRADE", {}), framing=cfg.get("FRAMING", {}),  # per-setup overrides: {clip: {"level": 0.94}}, {clip: {"W": 0.86}}
               opener=dict(series=cfg.get("OPENER_SERIES", "Manager Impressions · Insurer Health Savings Plan"), who=cfg["WHO"],
                           role=sup["role"] if sup else cfg.get("OPENER_ROLE", "")),
               end_card=dict(bn="বীমা হেলথ\nসেভিংস প্ল্যান", en="Insurer Health Savings Plan",
                             series=cfg.get("END_SERIES", f"Manager Impressions · {vid} {label}")),
               title=f"Manager Impressions {vid} · {label}")
    json.dump(edl, open(os.path.join(out, "edl.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    # readable paper edit
    L = [f"# Paper edit: {vid} {label}", "",
         f"Running time {tc(total)} ({total} frames at 59.94 fps). Source times are seconds into each clip.",
         "Caption text is my draft from the machine transcripts: **a Bangla speaker needs to check every line.**", "",
         "| Timeline | What | Source | Size | Captions (Bangla) |", "|---|---|---|---|---|",
         f"| {tc(0)}–{tc(events[0]['open_end'])} | Opener: ring with name, holds 2.0 s, opens 0.7 s | room tone | | |"]
    ring_after = {e["grow_shot"]: e for e in rings}
    for s in shots:
        caps = " / ".join(c["text"].replace("\n", " ") for c in captions if c["shot"] == s["id"])
        L.append(f"| {tc(s['tl_in'])}–{tc(s['tl_out'])} | {s['id']} | {s['clip'][:5]} {s['clip'][6:10]} "
                 f"{s['src_in']:.2f}–{s['src_out']:.2f} | {s['size']} | {caps} |")
        if s["id"] in ring_after:
            e = ring_after[s["id"]]
            L.append(f"| {tc(e['start'])}–{tc(e['open_end'])} | Ring: **{e['title_bn'].replace(chr(10), ' / ')}** ({e['title_en']}) "
                     f"grow 0.6 / hold 1.2 / open 0.5 | room tone | | |")
    L.append(f"| {tc(events[-1]['start'])}–{tc(total)} | End card: leaf 0.6 s, text 0.3 s, hold 2.0 s | | | |")
    L += ["", "## Cards (figures need Insurer approval)", ""]
    for c in cards:
        L.append(f"- **{c['eyebrow']} / {c['big']} / {c['unit']}** at {tc(c['start'])}, over {c['shot']}. "
                 f"Claim: {c['approval']}.")
    if not cards:
        L.append("- none")
    L += ["", "## Captions with timeline in/out", "", "| # | In | Out | s | Text |", "|---|---|---|---|---|"]
    for i, c in enumerate(captions, 1):
        L.append(f"| {i} | {tc(c['start'])} | {tc(c['end'])} | {c['dur_s']} | {c['text'].replace(chr(10), ' / ')} |")
    L += ["", "## Cut from the takes", ""] + [f"- {x}" for x in cfg.get("CUT_NOTES", [])]
    open(os.path.join(out, "paper_edit.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")
    print(vid, "total", tc(total), total, "frames;", len(captions), "captions;", len(cards), "cards")
    check_joins(shots, {e["grow_shot"] for e in rings})
    for c in captions:
        if c["dur_s"] < 1.5:
            print("  short caption", c["dur_s"], c["text"][:40])
        if max(len(x) for x in c["text"].split("\n")) > 46:
            print("  long line", c["text"][:50])
    return edl
