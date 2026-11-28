import sys, numpy as np
src = open(r"<scratch>", encoding="utf8").read()
cut = src.index("# ---------------------------------------------------------------- print")
sys.argv = ["x", "diag"]; g = {"__name__": "diag"}
exec(compile(src[:cut], "build_head", "exec"), g)
SR, S, k_weight, undb, OFF = g["SR"], g["S"], g["k_weight"], g["undb"], g["OFFSET_DB"]
for bd in g["beds"]:
    x = bd["x"] * undb(OFF); a = bd["a"]; vals = []
    for f in range(int(a), int(bd["b"]) - 12, 6):
        seg = x[S(f) - S(a): S(f) - S(a) + int(0.4 * SR)]; k = k_weight(seg, SR)
        vals.append((f, 10 * np.log10(np.mean(np.sum(k * k, axis=1)) + 1e-20) - 0.691))
    v = np.array([q[1] for q in vals]); i = int(np.argmax(v))
    print("%-24s %4d-%4d  median %6.1f  max %6.1f at %d" % (bd["tag"], bd["a"], bd["b"], np.median(v[v > -70]), v[i], vals[i][0]))
    if bd["tag"].startswith("the deep") or bd["tag"] == "dark air":
        print("   " + "  ".join("%d:%.0f" % q for q in vals if 924 <= q[0] <= 1116))
