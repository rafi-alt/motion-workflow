"""Write the pilot's captions as .srt and .ass (timeline timing) for the Bangla speaker's check.
The burned-in captions are rendered from the same EDL text, so a fix here means a fix in the EDL.
Usage: python -I pilot_captions.py
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilot_lib import EDL_PATH, PILOT, FPS

edl = json.load(open(EDL_PATH, encoding="utf-8"))
caps = edl["captions"]


def ts(frame, sep=",", cs=False):
    t = frame / FPS
    h, m, s = int(t // 3600), int(t % 3600 // 60), t % 60
    if cs:
        return f"{h}:{m:02d}:{s:05.2f}"
    return f"{h:02d}:{m:02d}:{int(s):02d}{sep}{int(round((s % 1) * 1000)):03d}"


base = os.path.join(PILOT, f'captions_{edl["video"]}')
with open(base + ".srt", "w", encoding="utf-8-sig", newline="\r\n") as f:
    for k, c in enumerate(caps, 1):
        f.write(f"{k}\n{ts(c['start'])} --> {ts(c['end'])}\n{c['text']}\n\n")
with open(base + ".ass", "w", encoding="utf-8-sig", newline="\r\n") as f:
    f.write("[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\nWrapStyle: 2\n\n"
            "[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, "
            "Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, "
            "Alignment, MarginL, MarginR, MarginV, Encoding\n"
            "Style: Caption,Anek Bangla Medium,54,&H00FFFFFF,&H00FFFFFF,&H26333333,&H26333333,0,0,0,0,100,100,0,0,3,14,0,2,96,96,64,1\n\n"
            "[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n")
    for c in caps:
        f.write(f"Dialogue: 0,{ts(c['start'], cs=True)},{ts(c['end'], cs=True)},Caption,{c['shot']},0,0,0,,"
                + c["text"].replace("\n", r"\N") + "\n")
print("wrote", base + ".srt", "and .ass,", len(caps), "captions")
