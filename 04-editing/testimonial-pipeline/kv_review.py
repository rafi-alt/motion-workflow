"""Review copy of one video (01 first; 09 since 12 Nov) with two changes, for the client to look at.
The master is not touched.
  1. As the close ends, the KV card (kv_card.py: the 16:9 poster, its parts animated one by one) slides up over his
     last live frames and holds. It does not leave (client note, 12 Nov: no freeze frame of the speaker).
  2. The logo outro ("Primary Logo Outro With Alpha 4K.mov", 8.02 s, no audio) animates in over the KV and replaces
     the end card. The end card's room tone runs under the KV and the outro.
Everything else (cuts, captions, cards, mix, levels) comes from the video's render as it is.
Usage: MHSP_VIDEO=NN python -I kv_review.py   (default 01; needs renders/<video>_video.mp4 and _mix.wav from the
build, and <video>_card.mp4 / _card.json from kv_card.py)
"""
import json, os, re, subprocess, sys
import numpy as np

sys.stdout.reconfigure(encoding="utf-8")
PROJ = r"<project>"
DELIVER = os.path.dirname(PROJ)
R = os.path.join(PROJ, "renders")
REV = os.path.join(PROJ, "review")
FFBIN = r"<scratch>"
FF, FP = os.path.join(FFBIN, "ffmpeg.exe"), os.path.join(FFBIN, "ffprobe.exe")
OUTRO = os.path.join(DELIVER, "Primary Logo Outro With Alpha 4K.mov")
FPS = 60000 / 1001
SR = 48000

VID = os.environ.get("MHSP_VIDEO", "01")
EDL_PATH = (os.path.join(REV, "pilot", "edl_saizuddin.json") if VID == "01"
            else os.path.join(REV, "videos", VID, "edl.json"))
edl = json.load(open(EDL_PATH, encoding="utf-8"))
NAME = edl["video"]
VIDEO_IN = os.path.join(R, f"{NAME}_video.mp4")
MIX_IN = os.path.join(R, f"{NAME}_mix.wav")
CARD_MP4 = os.path.join(R, f"{NAME}_card.mp4")
PICT_OUT = os.path.join(R, f"{NAME}_kv_video.mp4")
# review copies sit together in their own folder next to the masters (since 15 Nov; 01's 12 Nov copy is still in the root)
FINAL_DIR = os.path.join(DELIVER, "KV outro review")
os.makedirs(FINAL_DIR, exist_ok=True)
FINAL = os.path.join(FINAL_DIR, f"{NAME}_project kite_KV outro review.mp4")

END0 = next(e["start"] for e in edl["events"] if e["type"] == "end")  # frame where the end card starts
END0_S = END0 / FPS
card = json.load(open(os.path.join(R, f"{NAME}_card.json"), encoding="utf-8"))
assert card["end0"] == END0, "the card was rendered for another cut of this video: run kv_card.py again"
CARD_IN = card["card_in"]                      # the card starts entering over the close's last frames
OUT0 = CARD_IN + card["outro_at"]              # the outro starts over the card
OUT0_S = OUT0 / FPS
OUTRO_S = float(subprocess.run([FP, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", OUTRO],
                               capture_output=True, text=True).stdout)
TOTAL_S = OUT0_S + OUTRO_S

graph = (
    f"[0:v]trim=end_frame={CARD_IN},setpts=PTS-STARTPTS[a];"
    f"[1:v]setpts=PTS-STARTPTS[c];"
    f"[a][c]concat=n=2:v=1:a=0[p0];"
    f"[p0]tpad=stop_mode=clone:stop_duration={OUTRO_S + 2:.3f}[pic];"
    f"[2:v]format=yuva420p,scale=1920:1080,setpts=PTS-STARTPTS+{OUT0_S:.6f}/TB[outro];"
    f"[pic][outro]overlay=eof_action=pass[v]"
)

# KV_AUDIO_ONLY=1 keeps the picture already rendered (it must be newer than the card and the video) and redoes
# only the audio and the mux
fresh = (os.path.exists(PICT_OUT) and os.path.getmtime(PICT_OUT) > max(os.path.getmtime(CARD_MP4),
                                                                        os.path.getmtime(VIDEO_IN)))
if os.environ.get("KV_AUDIO_ONLY") == "1" and fresh:
    print(f"picture: kept {PICT_OUT}")
else:
    subprocess.run([FF, "-y", "-v", "error", "-i", VIDEO_IN, "-i", CARD_MP4,
                    "-i", OUTRO, "-filter_complex", graph, "-map", "[v]", "-t", f"{TOTAL_S:.4f}",
                    "-c:v", "libx264", "-preset", "slow", "-crf", "10", "-profile:v", "high", "-pix_fmt", "yuv420p",
                    "-r", "60000/1001", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                    "-an", PICT_OUT], check=True)
    print(f"picture: {TOTAL_S:.3f} s (card in at {CARD_IN / FPS:.3f} s, outro at {OUT0_S:.3f} s) -> {PICT_OUT}")

# audio. The mix's end card holds the music's final hit (at END0), its decay, room tone and a 0.5 s fade to silence,
# so it cannot be looped (the hit would repeat every 2.9 s). Instead the music plays on past the end card: the track
# rings out for 7.6 s after its final hit (141.618 s in the track, as in pilot_audio). The mix is kept as it is for
# 2 s after the hit, then crossfades (0.2 s, linear: the two are the same signal) into the track's own ring-out at
# the level fitted from the mix, plus the end card's room tone looped; the last 1 s fades to silence.
mix = subprocess.run([FF, "-v", "error", "-i", MIX_IN, "-f", "f32le", "-ar", str(SR), "-ac", "2", "-"],
                     capture_output=True, check=True).stdout
mix = np.frombuffer(mix, np.float32).reshape(-1, 2)
MUSIC = os.path.join(REV, "music", "jonasblakewood-interview-interview-music-519888.mp3")
HIT_TRACK = 141.618
trk = subprocess.run([FF, "-v", "error", "-i", MUSIC, "-af", "highpass=f=45:poles=2,equalizer=f=2500:t=o:w=1.5:g=-3",
                      "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
trk = np.frombuffer(trk, np.float32).reshape(-1, 2)
n_all = int(round(TOTAL_S * SR))
cut = int(round(END0_S * SR))
D2 = HIT_TRACK - END0_S                              # track time = video time + D2 after the jump (pilot_audio)
# the mix runs a few ms behind that (measured 4.0 ms in 01 and 09: the limiter's look-ahead), and a sample-level fit
# needs it exact, so the lag is measured on the end card: mix 0..+2.3 s from the hit against the track. The window
# starts at the hit, not before it: in 03 his last word runs up to the hit and pulled r down to 0.80 (same lag)
seg = mix[cut:cut + int(2.3 * SR)].mean(1).astype(np.float64)
h0 = int(round(HIT_TRACK * SR))
SEARCH = int(0.03 * SR)
win = trk[h0 - SEARCH:h0 + len(seg) + SEARCH].mean(1).astype(np.float64)
nfft = 1 << int(np.ceil(np.log2(len(win) + len(seg))))
corr = np.fft.irfft(np.fft.rfft(win, nfft) * np.conj(np.fft.rfft(seg, nfft)), nfft)[:2 * SEARCH + 1]
cs = np.concatenate([[0], np.cumsum(win ** 2)])
corr /= np.sqrt(cs[len(seg):len(seg) + len(corr)] - cs[:len(corr)]) * np.sqrt((seg ** 2).sum()) + 1e-12
lag = int(np.argmax(corr)) - SEARCH                  # samples: mix at the hit = track at HIT_TRACK + lag
print(f"music lag: {lag / SR * 1000:+.1f} ms (r {corr[lag + SEARCH]:.3f})")
assert corr[lag + SEARCH] > 0.9, "the end card music does not match the track: check the mix"
idx = np.round((np.arange(cut, n_all) / SR + D2) * SR).astype(np.int64) + lag
mus = np.zeros((n_all - cut, 2), np.float32)
ok = idx < len(trk)
mus[ok] = trk[idx[ok]]

fit0, fit1 = int(0.3 * SR), int(2.3 * SR)            # after the hit's transient, before the end card's fade
m_seg, t_seg = mix[cut + fit0:cut + fit1], mus[fit0:fit1]
a = float((m_seg * t_seg).sum() / (t_seg * t_seg).sum())
room_src = m_seg - a * t_seg                         # what is left is the end card's room tone
db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-12)
print(f"music fit: scale {a:.4f}; mix {db(m_seg):.1f} dBFS, left after the fit {db(room_src):.1f} dBFS")

need = n_all - cut
xr = int(0.2 * SR)
ramp = np.sin(0.5 * np.pi * np.linspace(0, 1, xr, dtype=np.float32))[:, None]   # equal power: unrelated pieces
room = room_src.copy()
while len(room) < need:
    room[-xr:] = room[-xr:] * ramp[::-1] + room_src[:xr] * ramp
    room = np.concatenate([room, room_src[xr:]])
rebuilt = a * mus + room[:need]

J, X = int(2.0 * SR), int(0.2 * SR)                  # keep the mix for 2 s after the hit, then 0.2 s crossfade
tail = rebuilt.copy()
tail[:J] = mix[cut:cut + J]
lin = np.linspace(0, 1, X, dtype=np.float32)[:, None]
tail[J:J + X] = mix[cut + J:cut + J + X] * (1 - lin) + rebuilt[J:J + X] * lin
tail *= np.clip((need - np.arange(need)) / SR, 0, 1).astype(np.float32)[:, None]   # last 1 s fades out
out = np.concatenate([mix[:cut], tail])
print("tail level per second after the hit (dBFS): " +
      ", ".join(f"{db(tail[i:i + SR]):.0f}" for i in range(0, need - SR + 1, SR)))
AUD_RAW = os.path.join(R, f"{NAME}_kv_mix.f32")
out.astype(np.float32).tofile(AUD_RAW)
print(f"audio: {len(out) / SR:.3f} s")

subprocess.run([FF, "-y", "-v", "error", "-i", PICT_OUT, "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", AUD_RAW,
                "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
                "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1"
                          ":video_full_range_flag=0",
                "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-t", f"{TOTAL_S:.4f}",
                "-metadata", f"title={edl.get('title') or edl['end_card']['series']}", "-movflags", "+faststart",
                FINAL], check=True)
os.remove(AUD_RAW)
r = subprocess.run([FF, "-hide_banner", "-nostats", "-i", FINAL, "-map", "0:a", "-af", "ebur128=peak=true",
                    "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8", errors="replace").stderr
summ = r[r.rfind("Summary:"):]
print(f"delivered audio: {re.search(r'I:\s+(-?[\d.]+) LUFS', summ).group(1)} LUFS integrated, "
      f"true peak {re.search(r'Peak:\s+(-?[\d.]+) dBFS', summ).group(1)} dBFS")
print("written:", FINAL)
