# Waits for Gemini's daily image limit to lift, then makes ONE outfit-change sample (the user's rule: one sample, then OK).
#   python -I dress_watch.py <job.json> [--every 10] [--hours 24]
# Checks the second account (personal Gmail) first, then WORK, with gemcdp.mjs canimage (reads the tools menu, starts
# no chat). The first open account runs gemcdp.mjs gen on the job. Log: <job folder>\watch-log.txt.
# The lifestyle watcher (bag-brand-volume-i-lifestyle\tools\resume.py) must not run at the same time: both drive
# the same Edge tab on port 9333.
import json, os, subprocess, sys, time

GEMCDP = r"<project>"
ACCOUNTS = [("gmail", "https://gemini.google.com/u/1/app"), ("work", "https://gemini.google.com/app")]
job_path = sys.argv[1]
arg = lambda k, d: float(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
every, hours = arg("--every", 10), arg("--hours", 24)
LOG = os.path.join(os.path.dirname(os.path.abspath(job_path)), "watch-log.txt")
out = json.load(open(job_path, encoding="utf-8"))["out"]


def log(msg):
    line = time.strftime("%d %b %H:%M ") + msg
    print(line, flush=True)
    open(LOG, "a", encoding="utf-8").write(line + "\n")


end = time.time() + hours * 3600
while time.time() < end:
    if os.path.exists(out):
        log("sample exists: " + out)
        sys.exit(0)
    for name, url in ACCOUNTS:
        env = dict(os.environ, GEM_URL=url)
        r = subprocess.run(["node", GEMCDP, "canimage"], env=env, capture_output=True, text=True, timeout=300)
        state = (r.stdout.strip().splitlines() or ["?"])[-1]
        if state != "open":
            continue
        log("%s open: generating" % name)
        g = subprocess.run(["node", GEMCDP, "gen", job_path], env=env, capture_output=True, text=True, timeout=900)
        for line in (g.stdout + g.stderr).strip().splitlines()[-6:]:
            log("  " + line)
        if os.path.exists(out) or any(os.path.exists(out[:-4] + e) for e in (".png", ".jpeg", ".webp")):
            log("done on " + name)
            sys.exit(0)
        log("%s failed; trying the next account" % name)
    log("both accounts limited; next check in %d min" % every)
    time.sleep(every * 60)
log("gave up after %g h" % hours)
sys.exit(1)
