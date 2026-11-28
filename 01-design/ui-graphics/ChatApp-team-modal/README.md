# Edit Team Settings — colour selection panel

Rebuilt 1:1 from your screenshots. Registered elements on a full 1440 × 3120
canvas — import all, set every layer to 0,0.

Your screenshots are 720 × 1560, exactly half of 1440 × 3120, so every measured
value doubles with no rounding.

---

## The palette is eight stock Tailwind 500s

| # | name | swatch | + button gradient |
|---|---|---|---|
| 1 | pink | `#F6339A` | `#F6339A → #E60076` |
| 2 | indigo | `#615FFF` | `#615FFF → #4F39F6` |
| 3 | cyan | `#00D3F2` | `#00D3F2 → #00B8DB` |
| 4 | green | `#00C950` | `#00C950 → #00A63E` |
| 5 | yellow | `#F0B100` | `#F0B100 → #D08700` |
| 6 | orange | `#FF6900` | `#FF6900 → #F54A00` |
| 7 | purple | `#AD46FF` | `#AD46FF → #9810FA` |
| 8 | red | `#FB2C36` | `#FB2C36 → #E7000B` |

Seven are Tailwind 500. **Cyan is 400** — one step lighter than the rest,
presumably because cyan-500 reads dull against the ground.

**The rule the app follows: swatch is the 500, the + button renders it as
500 → 600, top to bottom.** I verified this against both defaults — green
measured `#00C950 → #00A63E` and pink `#F6339A → #E60076` on the live scoring
screen, which is exactly 500 → 600. `derived-plus-buttons/` has all eight
generated from that rule, registered at the scoring screen's + positions.

---

## Unselected swatches sit at 60% opacity

That's why the same colour looked different across your two screenshots — cyan
appeared bright in the Team A shot and dull teal in the Team B shot. It isn't
two colours, it's one colour at two opacities. Selection is the only thing
driving it.

So the pick animation is two moves: fade the swatch `0.60 → 1.0` and slide the
ring. `swatch-grid-rest` is all eight at 60%; `swatch-active-NN` is that one at
full, laid over the top.

---

## Files

**`colour-panel/`** — the label, the eight-swatch grid at rest, eight
full-opacity actives, eight ring positions.

**`modal/`** — scrim, plate, both titles, close, name label, field in empty /
"Sunam Fire" / "Team B", carets, helper text, Cancel, Save idle and pressed.

**`derived-plus-buttons/`** — all eight team colours as + buttons for both
sides, positioned on the scoring screen.

---

## Measured geometry

```
modal        x 56  y 778   1328 × 1564   r52
header rule  y 992          footer rule  y 2056
swatches     d128  pitch 154  first left edge x128
             row 1 centre y1740   row 2 centre y1894
             7 in row one, red alone in row two
ring         r80  stroke 7  white
save button  x740 y2114  584 × 168  r30
```

---

## Three things worth knowing

**The Save Changes gradient runs left to right** (`#00B8DB → #155DFC`). The
colour system doc states all six gradients run top-to-bottom with no angle
changes — this one breaks that rule. Either the doc needs a seventh entry or
the button needs rotating.

**The modal has its own surface colours**, not the white-over-ground alphas the
doc describes: plate `#0F2034`, footer band `#1B2A3F`, field `#0E1A30`, divider
`#303F54`. Four values that aren't in the token list.

**Name and colour are one dialog, not two.** The script's "type team names →
pick colours" is a single modal, opened twice — once per team. That's simpler
to shoot than the two-step I'd guessed, and it means the badges-update-live
beat happens inside the same sheet the name was just typed into.

Also: the helper text documents a real product rule — names are truncated to
12 characters on the scoreboard. That's what produces "Adelaide T-B…" in the
broadcast view. Worth keeping any team name you put on screen under 12
characters, or letting the truncation show deliberately.
