# Waits out Gemini's daily image limit and finishes the Volume I batch.
#   python -I resume.py [--every 20] [--hours 24]
# Every --every minutes it asks each signed-in account in the background Edge whether image creation is open
# (gemcdp.mjs canimage: reads the tools menu, starts no chat). The first open account runs run_all.py, which
# skips finished frames and stops by itself when the limit closes again. Ends when every shot has a v1 file,
# or after --hours. Progress goes to generated\resume-log.txt.
import glob, json, os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
GEN = os.path.join(os.path.dirname(HERE), "generated")
SHOTS = json.load(open(os.path.join(HERE, "shots.json"), encoding="utf-8"))["shots"]
SKIP = {"MR-01", "NO-01"}   # kept from Higgsfield
ACCOUNTS = [("work", "https://gemini.google.com/app"), ("gmail", "https://gemini.google.com/u/1/app")]
arg = lambda k, d: float(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
every, hours = arg("--every", 20), arg("--hours", 24)
LOG = os.path.join(GEN, "resume-log.txt")


def log(msg):
    line = time.strftime("%d %b %H:%M ") + msg
    print(line, flush=True)
    open(LOG, "a", encoding="utf-8").write(line + "\n")


def missing():
    return [s["id"] for s in SHOTS if s["id"] not in SKIP and not glob.glob(os.path.join(GEN, s["code"], s["id"] + "_v1.*g"))]


end = time.time() + hours * 3600
while time.time() < end:
    left = missing()
    if not left:
        log("all frames made")
        sys.exit(0)
    ran = False
    for name, url in ACCOUNTS:
        env = dict(os.environ, GEM_URL=url)
        r = subprocess.run(["node", os.path.join(HERE, "gemcdp.mjs"), "canimage"], env=env, capture_output=True, text=True, timeout=300)
        state = (r.stdout.strip().splitlines() or ["?"])[-1]
        if state != "open":
            continue
        log("%s open, %d frames left: running" % (name, len(left)))
        subprocess.run([sys.executable, "-I", os.path.join(HERE, "run_all.py"), "--skip", ",".join(sorted(SKIP))], env=env, timeout=4 * 3600)
        log("%s stopped, %d frames left" % (name, len(missing())))
        ran = True
    if not ran:
        log("both accounts limited, %d frames left; next check in %d min" % (len(left), every))
    time.sleep(every * 60)
log("gave up after %g h, %d frames left" % (hours, len(missing())))
sys.exit(1)
