# Edit Team Settings — grouped to your annotation

Folder names map to the colours you drew. Every file is a full 1440 × 3120
canvas — import all, set every layer to 0,0.

| your colour | folder | what's in it |
|---|---|---|
| red | `red-text/` | title, close X, both labels, field text, helper text |
| yellow | `yellow-field/` | the field container |
| white | `white-swatches/` | the whole swatch grid as one unit |
| purple | `purple-cancel/` | Cancel |
| green | `green-save/` | Save Changes |
| — | `base/` | scrim + plate (you didn't group these, so they stayed loose) |

## Stack order, bottom to top

```
base/scrim
base/plate
yellow-field/field
red-text/text-*
white-swatches/swatches-*
purple-cancel/cancel-*
green-save/save-*
```

**Field goes under text, not over.** The container has a solid fill, so if the
red group sits below it the field text disappears. That's the only order that
matters — everything else is non-overlapping.

## Variants

**`red-text/`** — Team A and Team B titles, each with placeholder or a typed
value. The caret is separate (it has to blink on its own): `caret-start` and
`caret-after-sunam-fire`.

**`yellow-field/`** — `field` is the measured resting state. `field-focused`
swaps the border to cyan; that one is invented, since no screenshot shows a
focused field. Drop it if the client says the border doesn't change.

**`white-swatches/`** — nine files. `swatches-rest` is all eight at 60%, then
one complete state per colour with that swatch at full opacity and ringed. One
file is one whole selection state, so the pick beat is a cross-dissolve between
two files rather than moving parts. `swatches-04-green-selected` and
`swatches-01-pink-selected` are the two your build ships as defaults.

**`purple-cancel/`** and **`green-save/`** — idle and pressed each.

## One thing to check

I read the yellow arrow as pointing at the field container — so the box is
yellow and the text inside it is red. If you meant the field and its text
together as one yellow group, say so and I'll merge them; it's a one-line
change.
