"""Generate the carousel's paper assets with Nano Banana, through the signed-in
Gemini tab in Edge (driven with agent-desktop). Edge must stay in front.

Per image: new chat -> (paste reference) -> paste prompt -> wait -> full-size
download -> copy the bytes into assets/raw/<name>.<ext>.
Usage: python gemini_gen.py [name ...]     (default: every asset still missing)
"""
import glob, json, os, shutil, subprocess, sys, time
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "raw")
REFS = os.path.join(ROOT, "assets", "refs")
APP = "msedge.exe"
DL_GLOB = "D:/Gemini_Generated_Image_*"
NEW_CHAT = "https://gemini.google.com/u/2/app"
PROMPT_FIELD = "Enter a prompt for Gemini"
DL_BUTTON = "Download full-sized image"
AD = r"~\AppData\Roaming\npm\node_modules\agent-desktop\bin\agent-desktop-win32-x64.exe"

PHOTO = (
    " This is a real photograph, not an illustration and not a 3D render."
    " Shot straight down from directly overhead as a flat lay, camera parallel to the surface, no perspective."
    " One soft window light from the top-left, so every shadow falls toward the bottom-right; shadows are short and soft-edged."
    " Matte materials, natural and slightly imperfect. No gloss, no glow, no lens blur, no vignette."
    " No text, no logos, no hands, no tools, no other objects."
)

KITE_REF = (
    "The attached picture is only a reference for the subject and the idea: a yellow-green paper kite that has"
    " crashed nose-first through dark plum paper. Do not copy its text, lettering or logo. Make a new photograph"
    " of the same idea, but far more brutal and far more real. "
)
KITE_WRECK = (
    "A large sheet of deep plum-brown uncoated paper, aubergine colour, hex #351E28, fills the entire frame edge to"
    " edge. On it lies a wrecked handmade diamond fighter kite, the traditional South Asian kind: thin matte wasabi"
    " yellow-green tissue paper, hex #E9F056, slightly translucent, glued over a frame of split bamboo, one straight"
    " spine and one bowed cross-spar tied together with thread. The kite has hit the paper nose-first at speed and"
    " looks miserable and beaten. Its nose has punched through the plum sheet, leaving a ragged torn hole with curled"
    " torn flaps that show the paler mauve underside of the paper and a dark gap beneath. Around the nose the tissue"
    " is crushed into hard crumpled creases. The tissue is ripped open in two long tears with flaps hanging, and one"
    " panel is torn half off the frame. The bamboo spine is snapped in two with a splintered break, so the tail end"
    " of the kite is bent at an angle. One end of the bowed spar has broken loose and sticks out past the tissue."
    " Two long tail ribbons of the same tissue are creased, limp and twisted. A thin white cotton kite string is"
    " tangled across the kite and trails away across the paper. A few small torn scraps of the tissue lie near it."
)
KITE_LAYOUT = (
    " Layout: the kite is large and fills the upper two thirds of the frame, tilted so that its nose points down and"
    " to the left, with the torn hole left of centre; the tail ribbons trail off the top right edge of the frame."
    " The lower third of the frame is empty plum paper with nothing on it."
)

# Slide 01, v5: the wreck the user picked (kite_crash_b), remade as a more real photograph
# under a stage spotlight from above (lighting style 34, theatrical, from the top: one hard
# pool about 60 % of the frame wide, no fill, surround 3-4 stops down but still plum).
SPOT_REF = (
    "The attached picture shows the scene to recreate. Keep the same wrecked kite, the same pieces in the same"
    " places and the same framing. Remake it as a genuine photograph of real objects. "
)
SPOT_WRECK = (
    "A large sheet of deep plum-brown uncoated paper, aubergine colour, hex #351E28, fills the entire frame edge to"
    " edge. On it lies a wrecked handmade diamond fighter kite, the traditional South Asian kind, torn to pieces by a"
    " crash. Real materials, seen close. The kite tissue is thin wasabi yellow-green paper, hex #E9F056, slightly"
    " translucent and uneven in tone, with visible fibres, glue marks where it was pasted to the bamboo, soft"
    " wrinkles, hard creases and fibrous, irregular torn edges. The frame is hand-split bamboo of uneven thickness,"
    " with visible nodes and knife marks: one straight spine and one bowed cross-spar, bound with hand-wound thread"
    " that has frayed. Where the bamboo broke it has splintered into long fibres. The tissue has ripped apart into"
    " several pieces; one large piece is crumpled and torn away from the frame, and the frame lies bare in places."
    " The nose of the kite has punched through the plum sheet: a ragged hole, torn flaps bent upward showing the"
    " paler mauve underside and the fibrous torn edge, darkness beneath. A thin white cotton kite string, slightly"
    " fuzzy and kinked, is tangled across the wreck. One creased tissue tail ribbon trails off the top right edge."
    " Small torn scraps and bamboo splinters lie around. The plum sheet shows faint scuffs and dust."
    " Layout: the wreck is large and fills the upper two thirds of the frame; the torn hole is at the left, below"
    " the middle of the wreck. The lower third of the frame is empty plum paper."
)
SPOT_LIGHT = (
    " Lighting: the room is dark. One hard theatrical spotlight hangs directly above the kite and points straight"
    " down at it, tilted very slightly from the top of the frame. It throws one round pool of neutral white light,"
    " about 60 percent of the frame wide, centred on the kite, with a fairly hard edge. Inside the pool the tissue"
    " glows, every wrinkle, tear and bamboo fibre is crisp, and the pieces cast short, hard, dark shadows. Outside"
    " the pool the plum paper falls quickly into deep shadow: the corners and the lower third of the frame are very"
    " dark but still plum, not black. No fill light."
)
SPOT_DIGITAL = (
    " This is a real photograph, not an illustration and not a 3D render: shot from directly overhead on a"
    " medium-format digital camera with a 90mm lens at f/8, everything in focus, natural micro-contrast, no"
    " retouching, no gloss, no glow, no lens flare. No text, no logos, no hands, no tools."
)
SPOT_FILM = (
    " This is a real photograph, not an illustration and not a 3D render: shot from directly overhead on 35mm colour"
    " negative film, Kodak Portra 400, with fine visible grain and slightly soft, organic detail, no retouching, no"
    " gloss, no glow, no lens flare. No text, no logos, no hands, no tools."
)

# Slide 01, v6: the user's two corrections to kite_spot_c, made as an edit of that exact photo.
EDIT_KEEP = (
    "Edit the attached photograph. Keep everything exactly as it is: the same kite, the same pieces in the same"
    " positions, the same framing, the same spotlight, the same colours, the same plum paper. Change only these"
    " two things. "
)
EDIT_SPINE = (
    "First: the straight bamboo spine of the kite, the long diagonal stick, is far too thick for a kite that could"
    " fly. Make it a slender split-bamboo stick about half as thick as it is now, the same thickness as the thin"
    " bowed spar, in the same position and at the same angle, still with its small nodes and its thread bindings."
    " Where the stick becomes thinner, show the yellow-green tissue that lies under it. "
)
EDIT_TEAR = (
    "Second: at the lower left, the nose of the kite meets a torn hole in the plum paper, and the torn paper there"
    " looks as if it were part of the kite. The torn paper must clearly belong to the plum sheet, not to the kite."
    " Make it a ragged hole torn in the plum sheet itself, with torn flaps of the same plum paper bent upward around"
    " it, their underside only slightly paler than the sheet, and darkness in the hole. Keep the hole and its flaps"
    " clearly separate from the kite's yellow-green tissue, with a strip of flat plum paper visible between the"
    " tissue and the tear. Only the thin tip of the spine reaches across that gap and goes down into the hole. "
)
EDIT_END = "Do not change anything else. No text, no logos."

# Slides 02 and 03. The slide-01 photo is attached only so the paper, the kite's build and the
# materials match. Each slide gets its own light: 02 hard afternoon sun (style 12, high and
# clear, kites floating over their shadows), 03 flat on-camera flash (style 27, deadpan, an
# evidence photo), against 01's theatrical spot.
SAME_KITE = (
    "The attached picture is a reference for materials only: use the same deep plum-brown uncoated paper sheet,"
    " hex #351E28, and the same kind of handmade South Asian fighter kite: thin matte wasabi yellow-green tissue,"
    " hex #E9F056, slightly translucent with visible fibres and a few glue marks, a slender straight split-bamboo"
    " spine, a thin bowed split-bamboo cross-spar, hand-wound thread bindings, white cotton string. Do not copy its"
    " composition or its lighting. Make a new photograph, shot straight down from directly overhead. The plum sheet"
    " fills the entire frame edge to edge. "
)
S02_SCENE = (
    "Exactly eight of these kites, intact and new, in flight. Each kite is a diamond, flown point-up, its tissue"
    " taut, with a short tissue tail at its lower point. The eight kites climb in a loose rising flock from the"
    " lower middle of the frame to the upper right corner, each tilted a little to the right, at slightly different"
    " angles and spacings, two or three overlapping a little; not a neat row. Every kite floats a few centimetres"
    " above the paper on a hidden support, so each one casts its own clean, separate shadow on the plum sheet,"
    " displaced down and to the right; the kites nearer the upper right float higher and their shadows fall"
    " further away. From each kite a short length of thin white cotton string hangs down, slack and loose, held by"
    " nobody, its end free. Count the kites: there are eight."
    " Layout: the upper left third of the frame is empty plum paper, and so is a strip along the whole bottom edge."
)
S02_LIGHT = (
    " Lighting: bright clear afternoon sun, one hard light from the upper left and high, crisp-edged shadows, open"
    " and cheerful, evenly bright across the whole frame, no vignette, no spotlight, neutral white light."
)
S03_SCENE = (
    "Exactly eight of these kites after they have all crashed: one heap of eight wrecked kites lying in the lower"
    " half of the frame. Crumpled and torn tissue, snapped and splintered bamboo spines and bowed spars sticking out"
    " at angles, limp creased tails, and all eight white cotton strings tangled together into one knot that trails"
    " across the paper. Torn scraps of tissue and bamboo splinters lie around the heap. Parts of at least five"
    " separate kites can be told apart in the pile. The heap is about two thirds of the frame wide."
    " Layout: the upper 42 percent of the frame is empty plum paper, and so is a strip along the whole bottom edge."
)
S03_LIGHT = (
    " Lighting: this is an evidence photograph. One hard flash on the camera fires straight down from the camera"
    " position: flat, frontal, harsh and unflattering, every object outlined by a thin hard shadow hugging its edge,"
    " slightly brighter in the centre with a little fall-off toward the corners, neutral colourless light, no mood,"
    " no atmosphere."
)

# Slide 02, sky version (the user's note of 24 Nov): blue paper for the sky over the burgundy
# ground, and eight kites that each look like a different brand, wandering with no direction.
SKY_REF = (
    "The attached picture is a reference for how the kites are built: handmade South Asian fighter kites, tissue"
    " paper over a slender straight bamboo spine and a thin bowed bamboo spar, a short tissue tail, thin white cotton"
    " string. It also shows how they float a few centimetres above the paper, each casting its own hard shadow. Do"
    " not copy its layout or its colours. Make a new photograph, shot straight down from directly overhead. "
)
SKY_SCENE = (
    "Two sheets of uncoated matte paper. The lower sheet is deep plum-brown, hex #351E28, and fills the entire frame"
    " edge to edge. On top of it lies a sheet of pale cool blue paper, hex #D7EFFF, that covers the upper 55 percent"
    " of the frame from the left edge to the right edge. Its lower edge has been torn by hand, roughly straight and"
    " level across the frame, leaving a rough, fibrous white torn edge, and it casts a thin soft shadow on the plum"
    " sheet below. The pale blue sheet is the sky. The plum sheet below it is the ground and is completely empty."
    " Over the blue sheet float exactly eight kites, each of a different design, like eight different brands:"
    " one plain wasabi yellow-green, hex #E9F056; one persimmon orange-red, hex #FF5C34, with a single white"
    " diagonal band; one jade grey-green, hex #AEB8A0, with a darker green diamond in its middle; one white with a"
    " persimmon orange-red border; one deep plum with two wasabi yellow-green quarter panels; one split down its"
    " spine, half wasabi yellow-green and half persimmon orange-red; one white with plum polka dots; one in jade"
    " grey-green and white stripes. No lettering and no logos on any kite. The kites are slightly different sizes."
    " They wander aimlessly: scattered unevenly across the whole blue sheet, each pointing in a different direction,"
    " some sideways, one nearly upside down; none in a row, none in a flock, none following another. Two of them"
    " are partly cut off by the frame edges. A thin white cotton string trails loosely from each kite in its own"
    " direction, held by nobody. All eight kites and their shadows stay on the blue sheet. Keep the top left corner"
    " of the blue sheet empty. Count the kites: there are eight, and no two look alike."
)

# The eight kites as a catalogue sheet, for cutting out: laid apart on a blue that none of them
# wears, in shadowless light. The slide's sky, torn edge, shadows and scatter are made in code.
KITE_SHEET = (
    "Shot straight down from directly overhead. A sheet of plain saturated blue paper, hex #2E63F5, fills the"
    " entire frame edge to edge. On it lie exactly eight handmade South Asian fighter kites, laid out neatly and"
    " well apart in two rows of four, like a product catalogue: none touching, none overlapping, every kite"
    " completely inside the frame with clear blue paper all around it. Each kite is a diamond with its point up:"
    " thin matte tissue paper over a slender straight bamboo spine and a thin bowed bamboo spar, a short tissue"
    " tail at its lower point, and a short length of thin white cotton string curling loosely from its centre."
    " All eight are the same size. Each has a different design, like eight different brands:"
    " one plain wasabi yellow-green, hex #E9F056; one persimmon orange-red, hex #FF5C34, with a single white"
    " diagonal band; one jade grey-green, hex #AEB8A0, with a darker green diamond in its middle; one white with a"
    " persimmon orange-red border; one deep plum, hex #351E28, with two wasabi yellow-green quarter panels; one"
    " split down its spine, half wasabi yellow-green and half persimmon orange-red; one white with plum polka"
    " dots; one in jade grey-green and white stripes. No lettering and no logos on any kite. Count the kites:"
    " there are eight, and no two look alike."
    " Lighting: soft, even, shadowless studio light from all sides, like a flatbed scan; the kites cast almost no"
    " shadow on the blue paper. This is a real photograph, not an illustration and not a 3D render: natural paper"
    " fibre, slight wrinkles, real bamboo. No text, no hands, no tools."
)

# Slide 03 after slide 02 was approved with eight different kites: the heap must be those eight.
# Shot in soft even light on plain plum so it can be cut out; the slide's light is added in code.
HEAP8 = (
    "The attached picture shows eight handmade fighter kites of eight different designs. Make a new photograph of"
    " the same eight kites after they have all crashed, shot straight down from directly overhead. A sheet of deep"
    " plum-brown uncoated paper, hex #351E28, fills the entire frame edge to edge; there is no blue paper and"
    " nothing else in the picture. All eight kites lie wrecked in one heap in the middle of the frame: crumpled and"
    " torn tissue in their eight designs (plain wasabi yellow-green; persimmon orange-red with a white band; jade"
    " grey-green with a dark green diamond; white with a persimmon orange-red border; deep plum with wasabi"
    " yellow-green panels; half wasabi yellow-green and half persimmon orange-red; white with plum polka dots;"
    " jade grey-green and white stripes), snapped and splintered thin bamboo spines and bowed spars sticking out at"
    " angles, limp creased tails, and all their white cotton strings tangled together in one knot. Torn scraps of"
    " the coloured tissue and bamboo splinters lie around the heap. Every one of the eight designs can be seen"
    " somewhere in the pile. The heap is about two thirds of the frame wide, with empty plum paper on all sides."
    " Lighting: soft, even studio light from directly above; gentle shadows only where pieces overlap or touch the"
    " paper; no spotlight, no vignette. This is a real photograph, not an illustration and not a 3D render: natural"
    " paper fibre, real bamboo, nothing styled. No text, no logos, no hands, no tools."
)

# Slide 04, "Today someone picked up my string": only the string on the ground and one new hand.
# Hard light from the upper left, as on slide 02, so the hand and the lifted string throw real
# shadows; it is cut out and laid on the slide's own plum sheet.
STRING_HAND = (
    "Shot straight down from directly overhead. A sheet of deep plum-brown uncoated paper, hex #351E28, fills the"
    " entire frame edge to edge. A long, thin, white cotton kite string lies on the paper in loose, lazy curves,"
    " running from the left edge of the frame across to the right. In the right third of the frame a single hand"
    " reaches in from the right edge: its thumb and forefinger pinch the string and lift it a few centimetres off"
    " the paper, so the string rises from the paper up to the fingertips and its shadow separates from it. Only the"
    " hand and a little of the wrist are in the frame. It is an adult South Asian hand with natural brown skin, short"
    " clean nails, no rings, no bracelet, no sleeve, relaxed and gentle, with five natural fingers. Nothing else is"
    " in the picture: no kite, no spool, no other objects. Keep the top fifth and the bottom fifth of the frame empty"
    " paper. Lighting: bright hard light from the upper left, crisp dark shadows of the hand and of the lifted string"
    " on the paper, evenly bright across the frame, no vignette. This is a real photograph, not an illustration and"
    " not a 3D render: natural skin, real cotton fibre, slight paper grain. No text, no logos."
)

# Slide 04, second direction (the client's sketch): the string crosses sheets of paper that change
# colour, and the hand lands on the widest one. The attached mock (build/compose_pinch.py mock) fixes
# the layout; Nano Banana re-shoots it as one photograph.
_SHEET = {
    "persimmon": "a vivid orange-red sheet (hex #FF5C34)",
    "jade": "a pale sage grey-green sheet (hex #AEB8A0)",
    "cloud": "an off-white sheet (hex #F8F9F3)",
}


def strips(order):
    a, b, c = (_SHEET[n] for n in order)
    return (
        "The attached picture is a rough paste-up: a cut-out hand and string laid on four flat bands of colour."
        " Re-shoot it as one real photograph, taken straight down from directly overhead. Keep the layout exactly:"
        " the same framing, the same hand in the same place and pose, the string along the same curves, the same four"
        " vertical bands at the same widths and in the same order. "
        "The background is four separate sheets of matte uncoated paper lying side by side on a table. Every sheet runs"
        " from the top edge of the frame to the bottom edge. From left to right: " + a + ", narrow; " + b + ", a"
        " little wider; " + c + ", a little wider again; and a wide sheet of deep plum-brown paper (hex #351E28) that"
        " fills the right half of the frame. Each sheet lies a few millimetres over the edge of the sheet to its right,"
        " so its clean cut edge shows and throws a thin shadow onto the next sheet. The edges are almost parallel but"
        " not perfectly, as if laid by hand. Every sheet is flat: no folds, no creases, only fine paper grain. Keep"
        " each paper's colour exactly as given. "
        "A thin white cotton kite string lies across all four sheets in loose, lazy curves, from the left edge of the"
        " frame to the hand. On the plum sheet a single hand reaches in from the right edge: its thumb and forefinger"
        " pinch the string and lift it a few centimetres off the paper, so the string rises to the fingertips and its"
        " shadow separates from it. It is an adult South Asian hand with natural brown skin, short clean nails, no"
        " rings, no bracelet, no sleeve, relaxed and gentle, with five natural fingers. Only the hand and a little of"
        " the wrist are in the frame. "
        "Nothing else is in the picture. The top third and the bottom fifth of the frame are empty paper: only the"
        " four sheets. Lighting: bright hard light from the upper left; crisp shadows of the hand and of the lifted"
        " string fall toward the lower right, across the sheets. The string and its thin shadow stay clearly visible"
        " on every sheet, the off-white one included. Evenly bright across the frame, no vignette. This is a real"
        " photograph, not an illustration and not a 3D render: natural skin, real cotton fibre, real paper. No text,"
        " no logos."
    )


# Slide 05: one kite, high, on one taut line. The attached mock (build/compose_rise.py mock) fixes the layout.
RISE = (
    "The attached picture is a rough paste-up. Re-shoot it as one real photograph, taken straight down from directly"
    " overhead. Keep the layout exactly: the same framing, the kite in the same place at the same size and angle, the"
    " string along exactly the same straight line, the torn paper edge at the same height. "
    "A large sheet of pale sky-blue uncoated paper (hex #D7EFFF) fills the frame. Near the bottom its edge is torn by"
    " hand, straight across, showing a thin white torn core, and below it a strip of deep plum-brown paper (hex"
    " #351E28) is visible, about one eighth of the frame high. In the upper right lies one small diamond-shaped"
    " fighter kite made of matte yellow-green tissue paper (hex #E9F056) on a thin split-bamboo spine and a bowed"
    " bamboo spar, with a small paper tail piece. Its tissue is slightly creased, as if it has been through"
    " something, but the kite is whole. The kite is held a few centimetres above the paper, so its shadow falls"
    " clearly to the lower right, separate from the kite. "
    "One thin white cotton kite string runs from the centre of the kite to the bottom-left corner of the frame in a"
    " single perfectly straight, taut line, with no slack and no curve. At the bottom-left the string touches the"
    " paper; toward the kite it rises off the paper, so its shadow starts under the string and gradually moves away"
    " from it, down and to the right. "
    "Nothing else is in the picture: no hands, no spool, no other kites, no other objects. The rest of the blue sheet"
    " is empty, flat paper with fine grain. Lighting: bright hard light from the upper left, crisp shadows, evenly"
    " bright across the frame, no vignette. This is a real photograph, not an illustration and not a 3D render: real"
    " tissue paper, real bamboo, real cotton fibre, real paper. No text, no logos."
)

# Slide 06: the same kite twice; the only difference is a hand. The attached mock (build/compose_held.py mock) fixes the layout.
HELD = (
    "The attached picture is a rough paste-up. Re-shoot it as one real photograph, taken straight down from directly"
    " overhead. Keep the layout exactly: the same framing, both kites in the same places at the same size and angle,"
    " the strings along the same lines, the hand in the same place, the torn paper edge in the same position. "
    "Two sheets of matte uncoated paper. A sheet of deep plum-brown paper (hex #351E28) covers the left 38 percent"
    " of the frame; its right edge is torn by hand from top to bottom, showing a thin pale torn core. It lies on top"
    " of a large sheet of pale sky-blue paper (hex #D7EFFF) that fills the rest of the frame, and its torn edge"
    " throws a thin shadow onto the blue. "
    "On each sheet there is the same small diamond-shaped fighter kite of matte yellow-green tissue paper (hex"
    " #E9F056) on a thin split-bamboo spine and a bowed bamboo spar, with a small paper tail piece. The two kites"
    " are identical in every detail, one kite photographed twice: the same size, the same angle, the same creases"
    " in the tissue. They sit at exactly the same height in the frame. The left kite lies flat on the plum paper"
    " with only a tight contact shadow; its thin white cotton string is loose and lies in lazy curls below it on"
    " the plum sheet, held by nobody. The right kite is held a few centimetres above the blue paper, so its soft"
    " shadow falls clearly to the lower right; its string runs straight down from it, perfectly straight and"
    " taut, into a hand. "
    "The hand reaches in from the right edge of the frame, below the right kite. It is an adult South Asian hand"
    " with natural brown skin, short clean nails, no rings, no bracelet, no sleeve, with five natural fingers. It"
    " grips the string firmly: the string is wrapped twice around the forefinger and pinned under the thumb, pulled"
    " tight. Only the hand and a little of the wrist are in the frame. "
    "Nothing else is in the picture. The bottom fifth of the frame is empty paper on both sheets. Lighting: bright"
    " hard light from the upper left, crisp shadows falling toward the lower right, evenly bright across the frame,"
    " no vignette. This is a real photograph, not an illustration and not a 3D render: natural skin, real tissue"
    " paper, real bamboo, real cotton fibre, real paper. No text, no logos."
)

# Slide 06, second concept (the first, HELD above, was rejected): the someone comes from behind the paper.
# The attached mock (build/compose_held.py mock) fixes the layout.
THROUGH = (
    "The attached picture is a rough paste-up. Re-shoot it as one real photograph, taken straight down from directly"
    " overhead. Keep the layout exactly: the same framing, the kite in the same place at the same size and angle, the"
    " string along the same straight diagonal line, and the hand, the hole and the tag in the same places. "
    "A large sheet of pale sky-blue uncoated paper (hex #D7EFFF) fills the frame. It is stretched a few centimetres"
    " above a second sheet of vivid orange-red paper (hex #FF5C34). At the lower left a ragged hole, about a third"
    " of the frame wide, has been torn through the blue sheet from underneath: its torn flaps are bent upward and"
    " outward toward the camera, with rough fibrous edges, and they throw hard shadows on the blue paper. The"
    " underside of the blue paper is the same vivid orange-red, so every bent flap shows orange. Through the hole we"
    " see the orange sheet below, bright where the light reaches it and in deep shadow under the rim. "
    "A hand and wrist come up out of the hole from underneath the blue sheet and reach toward the upper right,"
    " along the line of the string. The picture has real depth: the forearm rises steeply out of the hole toward"
    " the camera, so the wrist is foreshortened and the hand is a little nearer the lens than the paper; the torn"
    " flaps stand up around the wrist; hard shadows separate every layer. It is an adult South Asian hand with natural brown skin, short clean nails, no"
    " rings, no bracelet, no sleeve, with five natural fingers. It grips a thin white cotton kite string firmly: the"
    " string is wrapped twice around the forefinger and pinned under the thumb, pulled tight. The hand throws a hard"
    " shadow on the blue paper. "
    "From the hand the string runs diagonally up to the right, perfectly straight and taut, to a small diamond-shaped fighter kite"
    " of matte yellow-green tissue paper (hex #E9F056) on a thin split-bamboo spine and a bowed bamboo spar, with a"
    " small paper tail piece. The kite is held a few centimetres above the paper, so its soft shadow falls to the"
    " lower right. "
    "Part of the way up the string a small rectangular luggage tag, cut from the same yellow-green tissue paper, with two"
    " clipped corners and a punched hole, is tied to the string with a short loop of thread. It lies flat on the"
    " blue paper below and to the right of the string, hanging from its thread. The tag is completely blank: no writing, no marks. "
    "Nothing else is in the picture. The upper left quarter, the lower right quarter and the bottom fifth of the frame are empty blue"
    " paper. Lighting: bright hard light from the upper left, crisp shadows falling toward the lower right, evenly"
    " bright across the frame, no vignette. This is a real photograph, not an illustration and not a 3D render:"
    " natural skin, real torn paper with fibrous edges, real tissue paper, real bamboo, real cotton fibre. No text,"
    " no logos."
)

# The same scene with no reference picture, described in words only. Used when Edge cannot be brought to the
# front (make_quiet below), and because the user asked for "proper perspective": a free shot has truer depth
# than a re-shoot of a flat paste-up.
REACH = (
    "A real photograph taken straight down from directly overhead, a flat lay. A large sheet of pale sky-blue"
    " uncoated paper (hex #D7EFFF) fills the entire frame edge to edge. It is stretched a few centimetres above a"
    " second sheet of vivid orange-red paper (hex #FF5C34). In the lower left of the frame, about one third of the"
    " way in from the left edge and one third of the way up from the bottom edge, a ragged hole about a quarter of"
    " the frame wide has been torn through the blue sheet from underneath: its torn flaps bend upward and outward"
    " toward the camera, with rough fibrous edges, and throw hard shadows on the blue paper. The underside of the"
    " blue paper is the same vivid orange-red, so every bent flap shows orange. Through the hole we see the orange"
    " sheet below, bright where the light reaches it and in deep shadow under the rim. "
    "A hand and wrist come up out of the hole from underneath the blue sheet, reaching diagonally toward the upper"
    " right. The picture has real depth and true perspective: the forearm rises steeply out of the hole toward the"
    " camera, so the wrist is foreshortened and the hand is nearer the lens than the paper, and it throws a hard"
    " shadow on the blue paper. It is an adult South Asian hand with natural brown skin, short clean nails, no rings,"
    " no bracelet, no sleeve, with five natural fingers. It grips a thin white cotton kite string firmly: the string"
    " is wrapped twice around the forefinger and pinned under the thumb, pulled tight. The fingertips that hold the"
    " string are at the centre of the frame. "
    "From the hand the string runs diagonally up to the right at about 45 degrees, perfectly straight and taut, to a"
    " small diamond-shaped fighter kite in the upper right of the frame: matte yellow-green tissue paper (hex"
    " #E9F056) on a thin split-bamboo spine and a bowed bamboo spar, with a small paper tail piece. The kite is about"
    " one fifth of the frame wide, its spine in line with the string, and it is entirely inside the frame, clear of"
    " the edges. It is held a few centimetres above the paper, so its soft shadow falls to the lower right. "
    "Part of the way up the string a small rectangular luggage tag cut from the same yellow-green tissue paper, with"
    " two clipped corners and a punched hole, is tied to the string with a short loop of thread. It hangs below and"
    " to the right of the string and lies flat on the blue paper. The tag is completely blank: no writing, no marks. "
    "Nothing else is in the picture. The upper left quarter of the frame, the lower right quarter and the bottom"
    " sixth of the frame are empty blue paper. Lighting: bright hard light from the upper left, crisp shadows falling"
    " toward the lower right, evenly bright across the frame, no vignette. Real materials: natural skin, real torn"
    " paper with fibrous edges, real tissue paper, real bamboo, real cotton fibre, fine paper grain. Not an"
    " illustration and not a 3D render. No text, no logos."
)

# Slide 06, third concept (the hand through the page, REACH above, was rejected too: "i dont like the concept of
# the hand tearing from the paper and why its orange behind. and the string of the kite should be where two sticks
# overlaps on the kite and use a beautiful kite here. the kite should be bigger than the hand and feel like flying
# higher"). So: the kite is the hero, near the lens and high; the hand is small, far below on the plum ground.
HIGH = (
    "A real photograph taken from above, looking straight down past a flying kite to the ground far below it. The"
    " picture has true depth and perspective. "
    "The ground is one large sheet of deep plum-brown uncoated paper (hex #351E28) that fills the entire frame edge"
    " to edge. "
    "A beautiful, finely made traditional South Asian fighter kite hangs high above the paper, close to the camera,"
    " so it is by far the largest thing in the picture: it fills most of the upper right of the frame and is a"
    " little more than half the frame wide. It is a diamond of thin matte yellow-green tissue paper (hex #E9F056),"
    " taut and smooth, slightly translucent so the light glows through it. A slender, straight split-bamboo spine"
    " runs from its nose to its tail, and a slender bamboo bow curves from wing tip to wing tip and crosses the spine"
    " in the upper third; both sticks are thin and elegant and are neatly bound with thread where they cross. There"
    " is a small triangular tissue fin at the tail, and from the tail tip a long narrow ribbon tail of the same"
    " yellow-green tissue streams away toward the lower right in one slow curve. The kite's nose points up and"
    " slightly to the left. The kite is tilted in space, its nose lifted toward the camera and its right wing a"
    " little lower than its left, so we see it in perspective, not flat. "
    "Because the kite is high above the ground, its shadow on the plum paper is soft, blurred and displaced far"
    " toward the lower right, clearly separate from the kite. "
    "The flying line is a thin white cotton string. It is tied with a small neat knot exactly at the point where the"
    " spine and the bow cross. From that knot it runs perfectly straight and taut, down and to the lower left, away"
    " from the camera, getting thinner with distance, to a hand on the ground. "
    "The hand is far below, on the plum paper in the lower left of the frame, so it looks much smaller than the"
    " kite: about one fifth of the frame wide. It reaches in from the left edge. It is an adult South Asian hand with"
    " natural brown skin, short clean nails, no rings, no bracelet, no sleeve, with five natural fingers. It holds"
    " the string firmly: the string is wrapped twice around the forefinger and pinned under the thumb. Its shadow on"
    " the paper is short and crisp. "
    "Nothing else is in the picture. The upper left corner of the frame and the bottom quarter of the frame are empty"
    " plum paper. Lighting: bright hard light from the upper left, evenly bright across the frame, no vignette. Real"
    " materials: real tissue paper, real bamboo, real cotton, natural skin, fine paper grain. Not an illustration"
    " and not a 3D render. No text, no logos."
)

# Slide 07, the last: "Look at the string / Your kite is fine / We build the system behind your content /
# We hold the string". The picture answers who holds it: two hands (we) on a kite reel (the system), the
# string running from the reel up to the kite, small and high. END_SKY brings back slide 02's world, sky
# torn over ground; END_GROUND is the same scene on the plum ground alone, as on slide 06.
_REEL = (
    "two hands hold a traditional South Asian kite reel between them: a wooden spindle about 45 cm long, with a wide"
    " drum in the middle built from thin bamboo slats between two round wooden end plates, thickly and neatly wound"
    " with white cotton kite string; the two bare ends of the spindle are its handles. The reel lies level, left to"
    " right. One hand reaches in from the left edge of the frame and grips the left handle; another hand reaches in"
    " from the right edge and grips the right handle. Both are adult South Asian hands with natural brown skin,"
    " short clean nails, no rings, no bracelets, no sleeves, with five natural fingers each. The reel and the hands"
    " are held a little above the paper and throw hard, crisp shadows toward the lower right. "
)
_FAR_KITE = (
    "The kite is small because it is far away and high: about one seventh of the frame wide. It is a beautiful,"
    " finely made diamond fighter kite of thin translucent yellow-green tissue paper (hex #E9F056), with a slender"
    " straight bamboo spine and a slender bamboo bow that cross in its upper third, a small triangular fin at its"
    " tail and a long narrow ribbon tail of the same tissue. The string is tied exactly where the spine and the bow"
    " cross. The kite is tilted in space, seen slightly in perspective, and hangs high above the paper, so its"
    " shadow falls on the paper well away from it, toward the lower right. "
)
_END_LIGHT = (
    "Lighting: bright hard light from the upper left, evenly bright across the frame, no vignette. Real materials:"
    " real wood and bamboo, real cotton string, real tissue paper, natural skin, fine paper grain. Not an"
    " illustration and not a 3D render. No text, no logos."
)
END_SKY = (
    "A real photograph taken straight down from directly overhead, a flat lay with true depth. "
    "Two sheets of matte uncoated paper fill the frame edge to edge. The top two fifths of the frame is a sheet of"
    " pale sky-blue paper (hex #D7EFFF). Its lower edge is torn by hand, straight across the frame, showing a thin"
    " white torn core, and it lies on top of a sheet of deep plum-brown paper (hex #351E28) that fills the rest of"
    " the frame below it; the torn edge throws a thin shadow onto the plum paper. "
    "On the plum paper, across the middle of the frame, " + _REEL +
    "From the top of the drum one thin white cotton string runs perfectly straight and taut up the frame, slightly"
    " to the right, across the torn edge and over the blue paper, to a small kite in the upper right of the frame. "
    + _FAR_KITE +
    "Nothing else is in the picture. The upper left third of the frame, on the blue paper, is empty; the bottom"
    " third of the frame, on the plum paper, is empty. " + _END_LIGHT
)
END_GROUND = (
    "A real photograph taken straight down from directly overhead, a flat lay with true depth. "
    "One large sheet of deep plum-brown uncoated paper (hex #351E28) fills the entire frame edge to edge. "
    "Across the middle of the frame, a little below the centre, " + _REEL +
    "From the top of the drum one thin white cotton string runs perfectly straight and taut up the frame, slightly"
    " to the right, to a small kite in the upper right of the frame. " + _FAR_KITE +
    "Nothing else is in the picture. The upper left third of the frame and the bottom third of the frame are empty"
    " plum paper. " + _END_LIGHT
)

# The reel alone, for slide 05 (the user, 25 Nov: "add the thing that usually has all of the ropes tied onto
# them ... where I drew it": a red drawing at the bottom left of slide 05, where the kite's line begins).
# It is cut off its plum sheet and laid at the foot of the kite's line by build/thread_through.py, so it
# is shot alone, with its spindle on the diagonal that crosses that line.
REEL_ALONE = (
    "A real photograph taken straight down from directly overhead, a flat lay with true depth. "
    "One large sheet of deep plum-brown uncoated paper (hex #351E28) fills the entire frame edge to edge. "
    "In the centre of the frame lies one traditional South Asian kite reel, alone: a wooden spindle about 45 cm"
    " long, with a wide drum in the middle built from thin bamboo slats between two round wooden end plates,"
    " thickly and neatly wound with white cotton kite string; the two bare ends of the spindle are its handles."
    " The reel lies on a diagonal: its spindle runs from the upper left of the frame toward the lower right, at 45"
    " degrees. The whole reel is inside the frame, handles included, and it is about two thirds of the frame wide"
    " from handle tip to handle tip. No hands, no people, no kite, no loose string: nothing else is in the picture,"
    " only the reel on the plum paper, with clear plum paper all around it. "
    "Lighting: bright hard light from the upper left, evenly bright across the frame, no vignette; the reel throws"
    " a crisp shadow toward the lower right. Real materials: real worn wood and bamboo, real white cotton string"
    " with visible twisted strands, fine paper grain. Not an illustration and not a 3D render. No text, no logos."
)

# The spool again, in the perspective the user sketched (assets/refs/user_spool_sketch.png, 25 Nov): "the
# perspective of the spool should look like this first generate me a spool, then I will add a bit effect
# by my own and show you where it should be placed." Seen from the side and a little in front: spindle
# across the frame, the near end plate (right) a large tall ellipse, the far one (left) a smaller one, the
# string leaving the underside of the drum, one small loop on the ground, then away to the right.
SPOOL_SIDE = (
    "A real photograph. One large sheet of deep plum-brown uncoated paper (hex #351E28) is the ground and fills"
    " the entire frame edge to edge; nothing but this paper is behind the object. "
    "On it rests one traditional South Asian kite reel, alone: a wooden spindle with a wide drum in the middle"
    " built from thin bamboo slats between two round wooden end plates, thickly and neatly wound with white cotton"
    " kite string; the two bare ends of the spindle stick out beyond the plates as handles. "
    "The reel is seen in three-quarter perspective, from the side and a little in front, the camera only slightly"
    " above it: its spindle runs across the frame from left to right, almost level, and its right end is nearer"
    " the camera than its left end. So the right end plate is the larger one and its round face shows as a tall"
    " ellipse; the left end plate, farther away, shows as a smaller tall ellipse; between them lies the drum wound"
    " with white string, and a short length of the spindle sticks out to the left of the far plate and to the"
    " right of the near plate. The reel sits in the left half of the frame and is about half the frame wide. "
    "From the underside of the drum one loose length of the same white string drops to the paper, makes one small"
    " loose loop there, and then trails away across the paper to the right in one slow, gentle S-curve, rising to"
    " leave the frame at the right edge, a little above the middle. "
    "Nothing else is in the picture: no hands, no people, no kite. "
    "Lighting: bright hard light from the upper left, evenly bright across the frame, no vignette; the reel and"
    " the string throw crisp shadows toward the lower right. Real materials: real worn wood and bamboo, real white"
    " cotton string with visible twisted strands, fine paper grain. Not an illustration and not a 3D render. No"
    " text, no logos."
)

# The user on SPOOL_SIDE's first take (25 Nov): "too realistic I need a bit of little bit of cartoonish look
# to it and the camera needs to sit a little bit lower." So: the same reel, a little stylised (simple chunky
# forms, clean surfaces), seen from the reel's own height.
SPOOL_TOON = (
    "A slightly cartoonish, stylised picture of one object, like a hand-made toy model or a clean 3D illustration."
    " Not photorealistic: simplified, slightly chunky, friendly shapes; smooth clean surfaces with only a hint of"
    " wood grain; clear bold forms; soft even colours and gentle soft shading; no dirt, no scratches, no fine"
    " photographic detail. Only a little cartoonish: its proportions and materials stay believable. "
    "The object is one traditional South Asian kite reel, alone: a wooden spindle with a wide drum in the middle"
    " between two thick round wooden end plates, wound full with off-white cotton kite string in neat, clearly"
    " drawn turns; the two ends of the spindle stick out beyond the plates as short round handles. "
    "The camera sits low, level with the middle of the reel, almost on the ground, looking at the reel from the"
    " side and a little from the right. So the spindle runs across the frame from left to right, almost level;"
    " the right end plate is nearer the camera and is the larger one, its round face showing as a tall ellipse;"
    " the left end plate, farther away, is a smaller tall ellipse; between them is the drum of string; a short"
    " length of the spindle sticks out to the left of the far plate and to the right of the near plate. Because"
    " the camera is low we do not look down on the reel: we see none of the drum's top, and the ground is only a"
    " narrow band. The reel sits in the left half of the frame and is about half the frame wide. "
    "From the underside of the drum one loose length of the same string drops to the ground, makes one small"
    " loose loop there, and then trails away along the ground to the right in one slow, gentle S-curve, leaving"
    " the frame at the right edge. The string is clearly a twisted cord. "
    "Background and ground: one plain, even, deep plum-brown colour (hex #351E28) everywhere, with no horizon"
    " line, no texture and no other objects; only a soft shadow under the reel and under the string. "
    "Soft light from the upper left. No hands, no people, no kite. No text, no logos."
)

# A real cord to build the connecting string from (the user on the drawn one: "It doesn't look like an actual
# rope"). build/thread_through.py lays this photograph's own twist and fibre along the string's path.
ROPE_STRAIGHT = (
    "A real macro photograph taken straight down from directly overhead. One large sheet of deep plum-brown"
    " uncoated paper (hex #351E28) fills the entire frame edge to edge. "
    "One single length of white cotton kite cord, three plies twisted together, lies on the paper in one perfectly"
    " straight horizontal line across the whole frame, entering at the middle of the left edge and leaving at the"
    " middle of the right edge. The cord is pulled taut and is exactly the same thickness everywhere: about one"
    " twelfth of the frame's height. Its twisted plies and loose surface fibres are in sharp focus along its whole"
    " length. Nothing else is in the picture: no knots, no loops, no frayed end, no second cord, no hands. "
    "Lighting: bright hard light from above, evenly bright across the frame, no vignette; a thin crisp shadow just"
    " below the cord. Real cotton cord, fine paper grain. Not an illustration and not a 3D render. No text, no"
    " logos."
)

# The same cord under FLAT light, to be wrapped along the connecting string as its texture (the user, 25 Nov: "make
# it look like an actual rope. It looks like just you drew it it doesn't have any rope textures"). Flat, because
# the string turns every way on the slides: a lit side baked into the photo would turn with it. The sun and the
# shadow are added per slide when it is drawn (thread_through.py).
ROPE_FLAT = (
    "A real macro photograph taken straight down from directly overhead. One large sheet of deep plum-brown"
    " uncoated paper (hex #351E28) fills the entire frame edge to edge. "
    "One single length of matte white cotton twine, three strands twisted together like a thin rope, lies on the"
    " paper in one perfectly straight horizontal line across the whole frame, entering at the middle of the left"
    " edge and leaving at the middle of the right edge. The twine is pulled taut and is exactly the same thickness"
    " everywhere: about one tenth of the frame's height. The twist of its three strands is clearly visible as"
    " regular diagonal ridges and grooves, and its fine loose surface fibres are in sharp focus along its whole"
    " length. Nothing else is in the picture: no knots, no loops, no frayed end, no second cord, no hands. "
    "Lighting: very soft, even, shadowless light from directly above, as inside a light tent. The twine has no"
    " bright side and no dark side; the only shading is the fine shading in the grooves between its strands. No"
    " cast shadow on the paper, no vignette, the paper evenly lit. Real cotton twine, fine paper grain. Not an"
    " illustration and not a 3D render. No text, no logos."
)

# slide 07, sixth version: the kite held up against the light, its frame showing through the tissue
KITE_LIGHT = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "prompts", "kite_light_a.txt"),
                  encoding="utf-8").read().strip()

# name: (reference image or None, aspect ratio, prompt[, closing lines that replace PHOTO])
ASSETS = {
    "kite_light_a": (None, "4:5", KITE_LIGHT, ""),
    "kite_light_b": (None, "4:5", KITE_LIGHT, ""),
    "rope_b": (None, "16:9", ROPE_FLAT, ""),
    "rope_c": (None, "16:9", ROPE_FLAT, ""),
    "spool_a": (None, "16:9", SPOOL_SIDE, ""),
    "spool_b": (None, "16:9", SPOOL_SIDE, ""),
    "spool_c": (None, "16:9", SPOOL_TOON, ""),
    "spool_d": (None, "16:9", SPOOL_TOON, ""),
    "rope_a": (None, "16:9", ROPE_STRAIGHT, ""),
    "reel_a": (None, "1:1", REEL_ALONE, ""),
    "reel_b": (None, "1:1", REEL_ALONE, ""),
    "end_sky": (None, "4:5", END_SKY, ""),
    "end_ground": (None, "4:5", END_GROUND, ""),
    "high_a": (None, "4:5", HIGH, ""),
    "high_b": (None, "4:5", HIGH, ""),
    # ... and once more, because the first edit tied it on the spine below the joint
    "high_a3": (None, "4:5",
        "Edit the photograph you just made. Keep everything exactly as it is. One thing is still wrong: the string is"
        " tied to the spine below the joint. Move the upper end of the string up to the joint itself: the exact point"
        " near the top of the kite where the curved bamboo bow passes over the straight bamboo spine and the two sticks"
        " are bound together with thread. The string is knotted around that bound joint and runs from it in one"
        " perfectly straight, taut line down to the same hand. Erase the knot lower down on the spine and the string's"
        " old shadow on the tissue. Do not change anything else. No text, no logos.", ""),
    # a follow-up in the same chat as high_a: the line is tied at the crossing of the sticks, as the user asked
    "high_a2": (None, "4:5",
        "Edit the photograph you just made. Keep everything exactly as it is: the same kite at the same tilt, the same"
        " ribbon tail, the same hand, the same shadows, the same plum paper, the same framing and light. Change only"
        " how the string is attached to the kite. Remove the small white knot in the middle of the kite and the two"
        " short threads that run from it to the spine. Instead, the thin white cotton string is tied directly around"
        " the point where the bamboo spine and the bamboo bow cross, with one small neat knot right on that crossing,"
        " and it runs from that crossing in one perfectly straight, taut line down to the same hand, which holds it"
        " exactly as before. The string's thin shadow on the tissue moves with it. Do not change anything else. No"
        " text, no logos.", ""),
    "reach_a": (None, "4:5", REACH, ""),
    "reach_b": (None, "4:5", REACH, ""),
    # a later follow-up in that chat: the tag moves up beside the string so the lower right is free for the giant "N"
    "reach_a4": (None, "4:5",
        "Go back to the very first photograph of this conversation, the one with the small tag, and edit that one. Keep"
        " everything exactly as it is: the same blue paper, the same torn hole with its orange flaps, the same arm and"
        " hand, the same string, the same kite, the same light and shadows, the same framing. Change only the tag."
        " Remove the small tag and its long looping thread. In their place put a larger tag cut from the same"
        " yellow-green tissue paper, about one quarter of the frame wide and half as tall as it is wide, with two"
        " clipped corners and a reinforced punched hole. It is tied to the kite string by a short thin white thread,"
        " about a third of the way down the string from the kite, and it lies flat on the blue paper just below and to"
        " the right of the string, between the kite and the middle of the frame, tilted about twenty degrees. Its soft"
        " shadow falls to the lower right. The tag is completely blank: no writing, no marks. The whole lower right"
        " quarter of the frame is now empty blue paper. Do not change anything else. No text, no logos.", ""),
    # a follow-up in the same chat as reach_a (run with --quiet right after it): only the tag changes
    "reach_a2": (None, "4:5",
        "Edit the photograph you just made. Keep everything exactly as it is: the same blue paper, the same torn hole"
        " with its orange flaps, the same arm and hand, the same string, the same kite, the same light and shadows, the"
        " same framing. Change only the tag. Replace the small yellow-green tag with a larger one cut from the same"
        " yellow-green tissue paper: about one third of the frame wide and half as tall as it is wide, with two clipped"
        " corners and a reinforced punched hole at its left end. It is still tied to the kite string by a thin white"
        " thread, which is now longer, and it hangs lower: it lies flat on the blue paper in the empty area to the right"
        " of the hand, below the middle of the frame, almost level, its long side tilted only about ten degrees. Its"
        " soft shadow falls to the lower right. The tag is completely blank: no writing, no marks. Do not change"
        " anything else. No text, no logos.", ""),
    "through_a": ("s06_mock.png", "4:5", THROUGH, ""),
    "through_b": ("s06_mock.png", "4:5", THROUGH, ""),
    "held_a": ("s06_mock.png", "4:5", HELD, ""),
    "held_b": ("s06_mock.png", "4:5", HELD, ""),
    "rise_a": ("s05_mock.png", "4:5", RISE, ""),
    "rise_b": ("s05_mock.png", "4:5", RISE, ""),
    "strips_b1": ("s04_mock_B.png", "4:5", strips(["cloud", "jade", "persimmon"]), ""),
    "strips_a1": ("s04_mock_A.png", "4:5", strips(["persimmon", "jade", "cloud"]), ""),
    "strips_b2": ("s04_mock_B.png", "4:5", strips(["cloud", "jade", "persimmon"]), ""),
    "hand_a": (None, "16:9", STRING_HAND, ""),
    "hand_b": (None, "16:9", STRING_HAND, ""),
    "heap8_a": ("sky_ref.png", "1:1", HEAP8, ""),
    "heap8_b": ("sky_ref.png", "1:1", HEAP8, ""),
    "kites8_a": (None, "4:3", KITE_SHEET, ""),
    "kites8_b": (None, "4:3", KITE_SHEET, ""),
    "sky_a": ("s02_ref.png", "4:5", SKY_REF + SKY_SCENE, S02_LIGHT + SPOT_DIGITAL),
    "sky_b": ("s02_ref.png", "4:5", SKY_REF + SKY_SCENE, S02_LIGHT + SPOT_FILM),
    "s02_a": ("kite_v8.png", "4:5", SAME_KITE + S02_SCENE, S02_LIGHT + SPOT_DIGITAL),
    "s02_b": ("kite_v8.png", "4:5", SAME_KITE + S02_SCENE, S02_LIGHT + SPOT_FILM),
    "s03_a": ("kite_v8.png", "4:5", SAME_KITE + S03_SCENE, S03_LIGHT + SPOT_DIGITAL),
    "s03_b": ("kite_v8.png", "4:5", SAME_KITE + S03_SCENE, S03_LIGHT + SPOT_FILM),
    "kite_fix_a": ("kite_spot_c.png", "4:5", EDIT_KEEP + EDIT_SPINE + EDIT_TEAR, EDIT_END),
    "kite_fix_b": ("kite_spot_c.png", "4:5", EDIT_KEEP + EDIT_SPINE + EDIT_TEAR
                   + "Make the hole a little smaller than it is now. ", EDIT_END),
    "kite_spot_a": ("kite_b.png", "4:5", SPOT_REF + SPOT_WRECK, SPOT_LIGHT + SPOT_DIGITAL),
    "kite_spot_b": ("kite_b.png", "4:5", SPOT_REF + SPOT_WRECK, SPOT_LIGHT + SPOT_FILM),
    "kite_spot_c": (None, "4:5", SPOT_WRECK, SPOT_LIGHT + SPOT_DIGITAL),
    "ground_plum": (None, "4:5",
        "A single large sheet of deep plum-brown paper, aubergine colour, hex #351E28, fills the entire frame edge to edge;"
        " the edges of the sheet are outside the frame. Uncoated, slightly rough cotton rag paper: fine visible fibres and tooth,"
        " a few faint shallow handling creases, one soft fold line, tiny dust specks. The sheet lies almost flat."
        " Evenly lit across the whole frame, no hot spot."),
    "squares_loose": (None, "1:1",
        "A flat, uniform, neutral mid-grey matte card background, hex #808080, fills the entire frame."
        " On it lie 25 small square pieces of matte wasabi yellow-green uncoated craft paper, hex #E9F056, opaque,"
        " each cut by hand with scissors to the same size, each about one tenth of the frame width."
        " They are spread out in a loose 5 by 5 arrangement with clear grey space around every piece: none touch, none overlap."
        " Every square is rotated to a different random angle."
        " Ten of them lie perfectly flat. The others are slightly curled, bent across the middle, or have one lifted or folded corner."
        " Slightly uneven cut edges, visible paper fibre, tiny creases."),
    "heap": (None, "16:9",
        "A flat, uniform, neutral mid-grey matte card background, hex #808080, fills the entire frame."
        " Across the middle of the frame, running left to right, lies a long low heap of about 200 small square pieces"
        " of matte wasabi yellow-green uncoated craft paper, hex #E9F056, opaque, all hand-cut to the same size,"
        " each about one twentieth of the frame width. They have fallen and piled up: densest in the centre, where squares"
        " overlap and stack several layers deep, thinning toward the left, right and top into scattered single squares."
        " Clear grey background above and below the heap. Squares lie at every angle; some are curled, some rest tilted"
        " on the ones beneath them. Real contact shadows between the layers. Slightly uneven cut edges, visible paper fibre."),
    # the wrecked kite itself, as a real object on the plum sheet (slide 01, v4)
    "kite_crash_a": ("user_slide1.png", "4:5", KITE_REF + KITE_WRECK + KITE_LAYOUT),
    "kite_crash_b": (None, "4:5", KITE_WRECK
        + " The kite is even more destroyed in this one: it is almost folded in half at the snapped spine, and a"
          " large piece of the tissue has ripped away and lies crumpled beside it." + KITE_LAYOUT),
    "wasabi_sheet": (None, "1:1",
        "A single large sheet of matte wasabi yellow-green paper, hex #E9F056, fills the entire frame edge to edge;"
        " the edges of the sheet are outside the frame. Uncoated craft paper, opaque: fine visible fibres and tooth,"
        " a few very faint handling creases. The sheet lies flat. Evenly lit across the whole frame, no hot spot."),
}


def ad(*args, headed=False):
    cmd = [AD] + (["--headed"] if headed else []) + list(args)
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    try:
        return json.loads(r.stdout[r.stdout.index("{"):])
    except Exception:
        return {"ok": False, "error": {"message": (r.stdout or r.stderr)[:200]}}


def find(role, name):
    d = ad("find", "--app", APP, "--role", role, "--name", name)
    return d.get("data", {}).get("matches", []) if d.get("ok") else []


def limit_hit():
    d = ad("find", "--app", APP, "--name", "as soon as your limit resets")
    return bool(d.get("ok") and d.get("data", {}).get("matches"))


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def save_pending(name, before, timeout=120):
    """Edge keeps the download as .crdownload behind its Open / Save prompt; the bytes
    are complete, so copy them from there and leave the prompt for the user."""
    t0 = time.time()
    last = (None, -1)
    while time.time() - t0 < timeout:
        time.sleep(3)
        new = [f for f in glob.glob(DL_GLOB) if f not in before]
        if not new:
            continue
        f = max(new, key=os.path.getmtime)
        sz = os.path.getsize(f)
        if (f, sz) != last or sz == 0:
            last = (f, sz)
            continue
        try:
            im = Image.open(f)
            im.load()
        except Exception:
            continue
        ext = {"PNG": "png", "JPEG": "jpg", "WEBP": "webp"}.get(im.format, "png")
        shutil.copyfile(f, os.path.join(OUT, f"{name}.{ext}"))
        return f"ok {name} {im.size} {im.format}"
    return f"FAIL {name}: download did not finish"


def make(name):
    ref, ar, prompt, *closing = ASSETS[name]
    prompt = f"Generate one image, aspect ratio {ar}. " + prompt + (closing[0] if closing else PHOTO)

    bar = find("textfield", "Address and search bar")
    if not bar:
        return f"FAIL {name}: no address bar"
    ad("set-value", bar[0]["ref_id"], NEW_CHAT)
    ad("press", "--app", APP, "return", headed=True)
    for _ in range(20):
        time.sleep(1.5)
        if find("textfield", PROMPT_FIELD) and not find("button", DL_BUTTON):
            break
    else:
        return f"FAIL {name}: prompt field not found"
    time.sleep(1.5)
    f = find("textfield", PROMPT_FIELD)
    ad("focus", f[0]["ref_id"], headed=True)
    time.sleep(0.5)

    if ref:
        ad("clipboard-set", "--image", os.path.join(REFS, ref))
        ad("press", "--app", APP, "ctrl+v", headed=True)
        time.sleep(6)
    ad("clipboard-set", prompt)
    ad("press", "--app", APP, "ctrl+v", headed=True)
    time.sleep(1.5)
    ad("press", "--app", APP, "return", headed=True)

    t0 = time.time()
    btn = []
    while time.time() - t0 < 240:
        time.sleep(5)
        btn = find("button", DL_BUTTON)
        if btn:
            break
        if time.time() - t0 > 20 and limit_hit():
            return f"LIMIT {name}: Gemini image limit reached"
    if not btn:
        return f"FAIL {name}: no image after 240s"
    time.sleep(2)
    before = set(glob.glob(DL_GLOB))
    ad("click", find("button", DL_BUTTON)[0]["ref_id"])
    return save_pending(name, before)


QUIET = os.path.join(ROOT, "build", "gemini_quiet.ps1")


def quiet(action, prompt_file="", index=None):
    """One step on Gemini's page through Windows UI Automation (build/gemini_quiet.ps1): nothing is focused,
    clicked with the mouse, typed or copied."""
    cmd = ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", QUIET, "-Action", action]
    if prompt_file:
        cmd += ["-PromptFile", prompt_file]
    if index is not None:
        cmd += ["-Index", str(index)]
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    return (r.stdout or r.stderr).strip().splitlines()[-1] if (r.stdout or r.stderr).strip() else ""


def make_quiet(name):
    """As make(), but while the user works in another window: Edge is never brought to the front.
    Text prompts only (a reference image can only be pasted in). Images of one run share one chat.
    Edge must not be minimised: a minimised page takes the text but ignores the Send press."""
    ref, ar, prompt, *closing = ASSETS[name]
    if ref:
        return f"FAIL {name}: a reference image needs the clipboard; use make()"
    prompt = f"Generate one image, aspect ratio {ar}. " + prompt + (closing[0] if closing else PHOTO)
    if quiet("show") == "SHOWN":                        # minimised (the user tidies it away): back up, behind everything
        time.sleep(4)
    state = dict(kv.split("=") for kv in quiet("state").split() if "=" in kv)
    if not int(state.get("prompt", 0)):
        return f"FAIL {name}: prompt field not found ({state})"
    had = int(state.get("download", 0))
    note = os.path.join(os.environ.get("TEMP", "."), f"gemini_prompt_{name}.txt")
    with open(note, "w", encoding="utf-8") as fh:
        fh.write(prompt)
    sent = quiet("send", note)
    os.remove(note)
    if sent != "SENT":
        return f"FAIL {name}: {sent}"
    t0 = time.time()
    while time.time() - t0 < 240:
        time.sleep(6)
        quiet("show")                                  # a minimised page does not show the finished picture either
        state = dict(kv.split("=") for kv in quiet("state").split() if "=" in kv)
        if int(state.get("download", 0)) > had:
            break
        if time.time() - t0 > 25 and quiet("limit") == "LIMIT":
            return f"LIMIT {name}: Gemini image limit reached"
    else:
        return f"FAIL {name}: no image after 240s"
    time.sleep(2)
    quiet("show")
    if True:                                           # Edge lets a page start one download by itself, and a new chat is not a new page:
        quiet("reload")                                # until the page is reloaded (the chat and its images stay)
        time.sleep(8)                                  # let the old page go before counting its images again
        for _ in range(25):
            time.sleep(3)
            state = dict(kv.split("=") for kv in quiet("state").split() if "=" in kv)
            if int(state.get("download", 0)) > had:
                break
        else:
            return f"FAIL {name}: the images did not come back after the reload"
        time.sleep(2)
    before = set(glob.glob(DL_GLOB))
    if quiet("download", index=had) != "DOWNLOADING":
        return f"FAIL {name}: could not press Download"
    return save_pending(name, before)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    no_focus = "--quiet" in sys.argv                    # no focus, no mouse, no clipboard (text prompts only)
    todo = [n for n in sys.argv[1:] if n != "--quiet"] or [n for n in ASSETS if not glob.glob(os.path.join(OUT, n + ".*"))]
    if not no_focus:
        ad("focus-window", "--app", APP, headed=True)
    for n in todo:
        res = ""
        for attempt in (1, 2):
            try:
                res = make_quiet(n) if no_focus else make(n)
            except Exception as e:
                res = f"FAIL {n}: {e!r}"
            log(res)
            if res.startswith(("ok", "LIMIT")):
                break
        if res.startswith("LIMIT"):
            break
    log("done")
