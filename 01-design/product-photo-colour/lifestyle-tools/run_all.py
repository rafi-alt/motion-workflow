# Runs gem.py gen over the Volume I shots in plan order, one at a time, and logs each result to generated\run-log.jsonl.
#   python -I run_all.py [--rev v1] [--only 90T-01,90K-03] [--skip MR-01,NO-01]
# Stops after 3 failures in a row (a daily image limit or a stuck window), so nothing loops overnight.
import glob, json, os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
GEN = os.path.join(os.path.dirname(HERE), "generated")
SHOTS = json.load(open(os.path.join(HERE, "shots.json"), encoding="utf-8"))["shots"]
arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
rev = arg("--rev", "v1")
only = [x for x in (arg("--only") or "").split(",") if x]
skip = [x for x in (arg("--skip") or "").split(",") if x]
order = only or [s["id"] for s in SHOTS]
log = os.path.join(GEN, "run-log.jsonl")
os.makedirs(GEN, exist_ok=True)
fails = 0
for i, sid in enumerate(order):
    s = next(x for x in SHOTS if x["id"] == sid)
    if sid in skip or glob.glob(os.path.join(GEN, s["code"], "%s_%s.*g" % (sid, rev))):
        continue
    t0 = time.time()
    r = subprocess.run([sys.executable, "-I", os.path.join(HERE, "gem.py"), "gen", sid, "--rev", rev],
                       capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=900)
    tail = (r.stdout + r.stderr).strip().splitlines()[-3:]
    ok = r.returncode == 0
    rec = {"id": sid, "rev": rev, "ok": ok, "secs": round(time.time() - t0), "at": time.strftime("%H:%M:%S"), "tail": tail}
    open(log, "a", encoding="utf-8").write(json.dumps(rec, ensure_ascii=False) + "\n")
    print("%s %-7s %s %3ds  %s" % (rec["at"], sid, "OK  " if ok else "FAIL", rec["secs"], tail[-1] if tail else ""), flush=True)
    fails = 0 if ok else fails + 1
    if fails >= 3:
        print("3 failures in a row: stopping", flush=True)
        sys.exit(2)
    time.sleep(4)
print("done", flush=True)
