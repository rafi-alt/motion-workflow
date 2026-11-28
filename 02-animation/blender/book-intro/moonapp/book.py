"""The open mushaf, its wooden table and the page text (spec §3; Task 4).

build(scene) makes:

  Book                 empty on the table top under the gutter; parent of every part of the book
  Book_Cover           teal cover slab and the spine's head/tail caps; thin gold foil border (M_Cover)
  Book_Pages_R / _L    page blocks; the top face is the paper, rising toward the gutter
  Book_Profile_R / _L  the paper's cross-section as a poly curve (not rendered); page text bends on it
  Book_Frame_R / _L    a double rule around each page's text and a box around its surah title
  Table                low rounded wooden table, top at 0.75 m (not under Book: it is the set)
  Page_R_Text / Page_L_Text  collections holding one 2D curve per placed shaped.json item (only those)
  Word_1..Word_4, Marker_2   verse 2, as rigid curves exactly over their page position
All of it is in the collection Mushaf.

Book-local coordinates (Book sits at (0, 0, TABLE_TOP)): X runs from the gutter toward the right
page's fore-edge, Y away from the camera toward the page tops, Z up from the table top.

How the pages bend. The paper's height above the table follows the reference player's profile
(page_height): low at the gutter, rising over BEND_W with an ease-out, then flat to the fore-edge.
The profile is sampled once (profile_samples). The page blocks are meshed straight from those
samples, and Book_Profile_R/_L are poly curves through the same samples; every page item has a
Curve modifier on its page's profile. A Curve modifier maps an object's local X (in the curve
object's space) to the same distance along the curve, so page text keeps its true size as it
follows the paper, exactly like ink on a bent sheet. The flat part of the profile (beyond BEND_W)
holds all of verse 2, so Word_k and Marker_2 need no modifier: they are placed rigidly where the
modifier would have put them (pinned by test_words_sit_exactly_where_the_page_puts_its_text), and
later tasks can lift them as whole objects.

Text scale: 1 em = 0.055 m. Text is centred on the page depth; across the page each page's ink
keeps OUTER_MARGIN from the fore-edge, measured along the paper.

Materials (MoonappCtl is the node later tasks animate, via common.key on the material's node tree):
  M_Word_1..4, M_Marker_2   MoonappCtl inputs Gold (0..1 mix toward PALETTE gold), Glow (emission
                            strength, gold) and Cream (0..1 page ink -> lifted-letter cream, spec §3)
  M_PageInk                 every other page item and the frames; MoonappCtl Dim (1 = full ink, 0.35 = faint
                            ink: Dim is the ink's alpha, so it fades into whichever paper is under it)
  M_Page_L                  left page block; MoonappCtl Dim (1 = full, 0.35 = dimmed paper and edges)
  M_Page_R                  right page block (does not dim)
  M_Cover                   teal cover with the foil border; M_Table wood
"""
import json
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

from moonapp import common

SHAPED_PATH = common.ROOT / "text" / "shaped.json"

# ----------------------------------------------------------------------------- dimensions (metres)
TABLE_TOP = 0.75            # table top height (brief)
PAGE_W, PAGE_D = 1.0, 1.45  # one page: gutter to fore-edge (horizontal), head to tail (brief)
EM = 0.055                  # one em of the Quran font on the page (brief)

# Page block and bend: the reference player's book values (book.* in its scene config).
COVER_T = 0.05              # cover board thickness
STACK = 0.20                # paper height above the cover on the flat part of the page
SPINE_MEET = 0.12           # paper height at the gutter, as a fraction of STACK
BEND_W = 0.36               # the rise from the gutter spans this much of the page width
BEND_POWER = 2.4            # ease-out of that rise
EDGE_DROOP, EDGE_DROOP_W = 0.02, 0.09   # head and tail edges of the paper curl down this much
FAN_SIDE, FAN_FRONT = 0.065, 0.045      # the block flares out toward the cover (lower pages)
SINK = 0.001                # page blocks sit this far into the cover top (no seam)

# Cover (look-dev values; the reference has 0.06 / 0.03 overhangs, widened to fit the foil).
OVER_SIDE, OVER_FRONT = 0.07, 0.045     # cover beyond the flared page block
COVER_BEVEL = 0.008
FOIL_INSET, FOIL_W = 0.012, 0.007       # foil line: distance from the cover edge, and its width
CAP_W, CAP_TOP_W, CAP_H, CAP_D = 0.36, 0.14, 0.055, 0.05   # head/tail caps of the spine (reference "hinge")

# Text on the paper.
TEXT_LIFT = 0.0015          # ink floats this far above the paper (covers fill-triangle chords in the bend)
OUTER_MARGIN = 0.05         # ink to fore-edge, along the paper, on both pages
WORD_RESOLUTION = 12        # verse 2 is seen large later; page text needs less
PAGE_RESOLUTION = 5

# Page decoration (look-dev): a double rule around the text and a rounded box around each surah
# title, in page ink so they dim with the text. Measured along the paper, like the text.
FRAME_INSET = 0.025         # outer rule from the gutter and from the fore-edge
FRAME_Y = 0.52              # outer rule's half-height (the text's layout box is +-0.495 m)
FRAME_RULES = ((0.0, 0.004, 0.008), (0.0095, 0.0015, 0.003))    # (inset, width, corner radius)
TITLE_PAD_EM, TITLE_HALF_H_EM, TITLE_RULE = 1.4, 0.75, 0.002

# Table (look-dev values).
TABLE_W, TABLE_D, TABLE_T = 3.1, 2.25, 0.07
TABLE_RADIUS = 0.38
LEG_INSET_X, LEG_INSET_Y = 0.36, 0.32
LEG_R_TOP, LEG_R_BOTTOM = 0.075, 0.055
# Wood has no hex in spec §3 ("a low, rounded wooden table"); these are look-dev values.
WOOD_DARK, WOOD_LIGHT = "#35241A", "#5E4330"

X_OUT = PAGE_W + FAN_SIDE + OVER_SIDE          # cover half-width
Y_OUT = PAGE_D / 2 + FAN_FRONT + OVER_FRONT    # cover half-depth


def load_shaped():
    return json.loads(SHAPED_PATH.read_text(encoding="utf-8"))


# ----------------------------------------------------------------------------- page profile

def page_height(e):
    """Book-local Z of the paper at distance e from the gutter (the reference player's profile)."""
    a = min(1.0, max(0.0, e / BEND_W))
    return COVER_T + STACK * (SPINE_MEET + (1.0 - SPINE_MEET) * (1.0 - (1.0 - a) ** BEND_POWER))


def paper_droop(y):
    """How far the paper curls down near the head and tail edges."""
    r = min(1.0, max(0.0, (abs(y) - (PAGE_D / 2 - EDGE_DROOP_W)) / EDGE_DROOP_W))
    return EDGE_DROOP * r * r


def profile_samples():
    """[(e, z)] from the gutter (e = 0) to the fore-edge (e = PAGE_W): fine in the bend, coarse after."""
    bend = [BEND_W * k / 96 for k in range(96)]
    flat = [BEND_W + (PAGE_W - BEND_W) * k / 16 for k in range(17)]
    return [(e, page_height(e)) for e in bend + flat]


def _arc(points):
    total, out = 0.0, [0.0]
    for (x0, z0), (x1, z1) in zip(points, points[1:]):
        total += math.hypot(x1 - x0, z1 - z0)
        out.append(total)
    return out


def point_at_arc(points, s):
    """The point at distance s along the polyline, linear between samples (as Blender's path is)."""
    arc = _arc(points)
    for i in range(1, len(points)):
        if s <= arc[i] or i == len(points) - 1:
            t = (s - arc[i - 1]) / (arc[i] - arc[i - 1])
            (x0, z0), (x1, z1) = points[i - 1], points[i]
            return x0 + t * (x1 - x0), z0 + t * (z1 - z0)
    raise AssertionError("unreachable")


# ----------------------------------------------------------------------------- materials

def _sock(sockets, identifier):
    return next(s for s in sockets if s.identifier == identifier)


def _scaled(hex_, factor):
    r, g, b, a = common.hex_rgba(hex_)
    return (r * factor, g * factor, b * factor, a)


def _mix_rgb(tree, a, b, factor):
    """A Mix (colour) node; a/b are colours or sockets, factor a number or a socket."""
    node = tree.nodes.new("ShaderNodeMix")
    node.data_type = "RGBA"
    for ident, value in (("A_Color", a), ("B_Color", b), ("Factor_Float", factor)):
        sock = _sock(node.inputs, ident)
        if isinstance(value, bpy.types.NodeSocket):
            tree.links.new(value, sock)
        else:
            sock.default_value = value
    return _sock(node.outputs, "Result_Color")


def _math(tree, op, a, b=None, clamp=False):
    node = tree.nodes.new("ShaderNodeMath")
    node.operation, node.use_clamp = op, clamp
    for sock, value in zip(node.inputs, (a, b)):
        if value is None:
            continue
        if isinstance(value, bpy.types.NodeSocket):
            tree.links.new(value, sock)
        else:
            sock.default_value = value
    return node.outputs[0]


def _group(name, inputs):
    """A shader node group with float `inputs` [(name, default, min, max)] and one Shader output."""
    group = bpy.data.node_groups.get(name) or bpy.data.node_groups.new(name, "ShaderNodeTree")
    group.nodes.clear()
    group.interface.clear()
    for sock_name, default, low, high in inputs:
        sock = group.interface.new_socket(sock_name, in_out="INPUT", socket_type="NodeSocketFloat")
        sock.default_value, sock.min_value, sock.max_value = default, low, high
    group.interface.new_socket("BSDF", in_out="OUTPUT", socket_type="NodeSocketShader")
    gin, gout = group.nodes.new("NodeGroupInput"), group.nodes.new("NodeGroupOutput")
    gin.location, gout.location = (-900, 0), (500, 0)
    bsdf = group.nodes.new("ShaderNodeBsdfPrincipled")
    group.links.new(bsdf.outputs["BSDF"], gout.inputs["BSDF"])
    return group, gin, bsdf


def _letter_group():
    """Verse-2 letters: page ink that can tint gold, turn cream when lifted and glow gold."""
    group, gin, bsdf = _group("MoonappCtl_Letter", [("Gold", 0.0, 0.0, 1.0), ("Glow", 0.0, 0.0, 1000.0),
                                                  ("Cream", 0.0, 0.0, 1.0)])
    base = _mix_rgb(group, common.hex_rgba(common.PALETTE["ink"]), common.hex_rgba(common.PALETTE["letter"]),
                    gin.outputs["Cream"])
    colour = _mix_rgb(group, base, common.hex_rgba(common.PALETTE["gold"]), gin.outputs["Gold"])
    group.links.new(colour, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.45
    bsdf.inputs["Emission Color"].default_value = common.hex_rgba(common.PALETTE["gold"])
    group.links.new(gin.outputs["Glow"], bsdf.inputs["Emission Strength"])
    return group


def _ink_group():
    """Page ink. Dim fades the ink into whatever paper is under it (1 = full, 0.35 = faint)."""
    group, gin, bsdf = _group("MoonappCtl_Ink", [("Dim", 1.0, 0.0, 1.0)])
    bsdf.inputs["Base Color"].default_value = common.hex_rgba(common.PALETTE["ink"])
    bsdf.inputs["Roughness"].default_value = 0.85
    bsdf.inputs["Specular IOR Level"].default_value = 0.2     # matte printed ink: no warm sheen off the key
    group.links.new(gin.outputs["Dim"], bsdf.inputs["Alpha"])
    return group


def _paper_group():
    """Paper face and page edges of a page block, told apart by the face attribute `moonapp_edge`.

    Dim scales the whole block's colour (1 = full, 0.35 = dimmed)."""
    group, gin, bsdf = _group("MoonappCtl_Paper", [("Dim", 1.0, 0.0, 1.0)])
    coords = group.nodes.new("ShaderNodeTexCoord").outputs["Object"]
    grain = group.nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = 260.0, 2.0
    group.links.new(coords, grain.inputs["Vector"])
    page = common.PALETTE["page"]
    paper = _mix_rgb(group, common.hex_rgba(page), _scaled(page, 0.93), _math(group, "MULTIPLY", grain.outputs["Factor"], 0.6))

    # Page edges: fine, irregular horizontal lines of stacked sheets.
    wave = group.nodes.new("ShaderNodeTexWave")
    wave.wave_type, wave.bands_direction = "BANDS", "Z"
    wave.inputs["Scale"].default_value = 45.0
    wave.inputs["Distortion"].default_value = 1.5
    wave.inputs["Detail"].default_value = 2.0
    group.links.new(coords, wave.inputs["Vector"])
    lines = _math(group, "POWER", wave.outputs["Fac"], 4.0)
    edge_hex = common.PALETTE["page_edge"]
    edge = _mix_rgb(group, common.hex_rgba(edge_hex), _scaled(edge_hex, 0.6), _math(group, "MULTIPLY", lines, 0.9))

    is_edge = group.nodes.new("ShaderNodeAttribute")
    is_edge.attribute_type, is_edge.attribute_name = "GEOMETRY", "moonapp_edge"
    colour = _mix_rgb(group, paper, edge, is_edge.outputs["Factor"])
    dim = group.nodes.new("ShaderNodeVectorMath")
    dim.operation = "SCALE"
    group.links.new(colour, dim.inputs[0])
    group.links.new(gin.outputs["Dim"], dim.inputs["Scale"])
    group.links.new(dim.outputs["Vector"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.88
    bsdf.inputs["Specular IOR Level"].default_value = 0.25
    return group


def _control_material(name, group, node_name="MoonappCtl"):
    """A material whose surface is one group node (named `node_name`) wired to the output."""
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    tree = mat.node_tree
    tree.nodes.clear()
    ctl = tree.nodes.new("ShaderNodeGroup")
    ctl.node_tree, ctl.name, ctl.label = group, node_name, node_name
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    ctl.location, out.location = (0, 0), (300, 0)
    tree.links.new(ctl.outputs["BSDF"], out.inputs["Surface"])
    return mat


def _cover_material():
    """Matte teal cloth with a thin gold foil line inset around the cover's top face.

    The line is a mask in object space (|x|, |y| inside one inset rectangle but not the next, on
    upward faces at the top of the slab), so it stays crisp whatever the mesh topology."""
    mat = bpy.data.materials.get("M_Cover") or bpy.data.materials.new("M_Cover")
    tree = mat.node_tree
    tree.nodes.clear()
    bsdf = tree.nodes.new("ShaderNodeBsdfPrincipled")
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    out.location = (400, 0)
    tree.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    sep = tree.nodes.new("ShaderNodeSeparateXYZ")
    tree.links.new(tree.nodes.new("ShaderNodeTexCoord").outputs["Object"], sep.inputs[0])
    ax, ay = _math(tree, "ABSOLUTE", sep.outputs["X"]), _math(tree, "ABSOLUTE", sep.outputs["Y"])

    def inside(inset):
        return _math(tree, "MULTIPLY", _math(tree, "LESS_THAN", ax, X_OUT - inset),
                     _math(tree, "LESS_THAN", ay, Y_OUT - inset))

    ring = _math(tree, "SUBTRACT", inside(FOIL_INSET), inside(FOIL_INSET + FOIL_W), clamp=True)
    normal_z = tree.nodes.new("ShaderNodeSeparateXYZ")
    tree.links.new(tree.nodes.new("ShaderNodeNewGeometry").outputs["Normal"], normal_z.inputs[0])
    on_top = _math(tree, "MULTIPLY", _math(tree, "GREATER_THAN", normal_z.outputs["Z"], 0.5),
                   _math(tree, "LESS_THAN", _math(tree, "ABSOLUTE", _math(tree, "SUBTRACT", sep.outputs["Z"], COVER_T)), 0.003))
    foil = _math(tree, "MULTIPLY", ring, on_top)

    grain = tree.nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value = 140.0, 3.0
    tree.links.new(tree.nodes["Texture Coordinate"].outputs["Object"], grain.inputs["Vector"])
    cloth = _mix_rgb(tree, common.hex_rgba(common.PALETTE["cover"]), _scaled(common.PALETTE["cover"], 0.8),
                     _math(tree, "MULTIPLY", grain.outputs["Factor"], 0.7))
    tree.links.new(_mix_rgb(tree, cloth, common.hex_rgba(common.PALETTE["foil"]), foil), bsdf.inputs["Base Color"])
    rough = tree.nodes.new("ShaderNodeMapRange")
    tree.links.new(foil, rough.inputs["Value"])
    rough.inputs["To Min"].default_value, rough.inputs["To Max"].default_value = 0.85, 0.3
    tree.links.new(rough.outputs["Result"], bsdf.inputs["Roughness"])
    tree.links.new(_math(tree, "MULTIPLY", foil, 0.7), bsdf.inputs["Metallic"])
    return mat


def _wood_material():
    mat = bpy.data.materials.get("M_Table") or bpy.data.materials.new("M_Table")
    tree = mat.node_tree
    tree.nodes.clear()
    bsdf = tree.nodes.new("ShaderNodeBsdfPrincipled")
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    out.location = (400, 0)
    tree.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    # Long straight grain along the table's length: noise stretched across X (squashed in Y).
    stretch = tree.nodes.new("ShaderNodeMapping")
    stretch.inputs["Scale"].default_value = (0.35, 9.0, 9.0)
    tree.links.new(tree.nodes.new("ShaderNodeTexCoord").outputs["Object"], stretch.inputs["Vector"])
    streaks = tree.nodes.new("ShaderNodeTexNoise")
    streaks.inputs["Scale"].default_value, streaks.inputs["Detail"].default_value = 2.5, 8.0
    streaks.inputs["Roughness"].default_value, streaks.inputs["Distortion"].default_value = 0.6, 0.4
    tree.links.new(stretch.outputs["Vector"], streaks.inputs["Vector"])
    ramp = tree.nodes.new("ShaderNodeMapRange")
    ramp.inputs["From Min"].default_value, ramp.inputs["From Max"].default_value = 0.35, 0.65
    tree.links.new(streaks.outputs["Factor"], ramp.inputs["Value"])
    tree.links.new(_mix_rgb(tree, common.hex_rgba(WOOD_DARK), common.hex_rgba(WOOD_LIGHT), ramp.outputs["Result"]),
                   bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.7
    return mat


# ----------------------------------------------------------------------------- meshes

def _mesh_object(name, verts, faces, collection, *, parent=None, smooth=None, edge_faces=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    if smooth is not None:
        mesh.polygons.foreach_set("use_smooth", [bool(s) for s in smooth])
    if edge_faces is not None:
        attr = mesh.attributes.new("moonapp_edge", "FLOAT", "FACE")
        attr.data.foreach_set("value", [1.0 if e else 0.0 for e in edge_faces])
    mesh.validate()
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    obj.parent = parent
    return obj


def _page_block(name, side, samples, collection, book, material):
    """One page block: the paper face (smooth, from the profile samples) and flat side faces.

    side is +1 for the right page, -1 for the left. Side faces carry moonapp_edge = 1."""
    rows = sorted({round(-PAGE_D / 2 + k * EDGE_DROOP_W / 9, 6) for k in range(10)}
                  | {round(PAGE_D / 2 - k * EDGE_DROOP_W / 9, 6) for k in range(10)}
                  | {round(-PAGE_D / 2 + EDGE_DROOP_W + (PAGE_D - 2 * EDGE_DROOP_W) * k / 26, 6) for k in range(27)})
    verts, faces, smooth, edge = [], [], [], []
    flare_x = (PAGE_W + FAN_SIDE) / PAGE_W
    flare_y = (PAGE_D / 2 + FAN_FRONT) / (PAGE_D / 2)
    floor = COVER_T - SINK

    def add_face(idx, is_smooth, is_edge):
        faces.append(idx if side > 0 else list(reversed(idx)))
        smooth.append(is_smooth)
        edge.append(is_edge)

    # Paper face.
    nc, nr = len(samples), len(rows)
    for e, z in samples:
        for y in rows:
            verts.append((side * e, y, z - paper_droop(y)))
    for i in range(nc - 1):
        for j in range(nr - 1):
            a = i * nr + j
            add_face([a, a + nr, a + nr + 1, a + 1], True, False)

    def strip(top, bottom, flip):
        """Quads between two equal-length vertex rows (lists of coordinates)."""
        base = len(verts)
        verts.extend(top)
        verts.extend(bottom)
        n = len(top)
        for k in range(n - 1):
            quad = [base + k, base + k + 1, base + n + k + 1, base + n + k]
            add_face(quad if not flip else list(reversed(quad)), False, True)

    # Head (+Y) and tail (-Y, toward the camera) faces, flaring out at the bottom.
    for sgn in (1, -1):
        y = sgn * PAGE_D / 2
        top = [(side * e, y, z - paper_droop(y)) for e, z in samples]
        bottom = [(side * e * flare_x, sgn * (PAGE_D / 2 + FAN_FRONT), floor) for e, _z in samples]
        strip(top, bottom, sgn < 0)
    # Fore-edge and gutter faces.
    for e_end, z_end, flare, flip in ((PAGE_W, samples[-1][1], flare_x, True), (0.0, samples[0][1], 1.0, False)):
        top = [(side * e_end, y, z_end - paper_droop(y)) for y in rows]
        bottom = [(side * e_end * flare, y * flare_y, floor) for y in rows]
        strip(top, bottom, flip)
    # Bottom.
    base = len(verts)
    hx, hy = side * PAGE_W * flare_x, PAGE_D / 2 + FAN_FRONT
    verts.extend([(0.0, -hy, floor), (0.0, hy, floor), (hx, hy, floor), (hx, -hy, floor)])
    add_face([base, base + 1, base + 2, base + 3], False, True)

    obj = _mesh_object(name, verts, faces, collection, parent=book, smooth=smooth, edge_faces=edge)
    obj.data.materials.append(material)
    obj["page_width"], obj["page_depth"] = PAGE_W, PAGE_D
    return obj


def _cap_profile():
    """Outline (x, z) of a spine cap: a soft trapezoid, like the reference player's hinge."""
    def bezier(p0, p1, p2, p3, n=10):
        out = []
        for k in range(n + 1):
            t = k / n
            out.append(tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d
                             for a, b, c, d in zip(p0, p1, p2, p3)))
        return out

    w, tw, h = CAP_W / 2, CAP_TOP_W / 2, CAP_H
    left = bezier((-w, 0.0), (-w + CAP_W * 0.12, 0.0), (-tw - 0.02, h), (-tw, h))
    right = [(-x, z) for x, z in reversed(left)]
    return left + right


def _cover(collection, book, material):
    """Both boards and the spine as one slab (an open book lies flat), plus the spine's head and tail caps."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.LocRotScale(
        Vector((0.0, 0.0, COVER_T / 2)), None, Vector((2 * X_OUT, 2 * Y_OUT, COVER_T))))
    outline = _cap_profile()
    for sgn in (1, -1):
        y0 = sgn * (Y_OUT - 0.006 - CAP_D)
        ring = [bm.verts.new((x, y0, 0.9 * COVER_T + z)) for x, z in outline]
        face = bm.faces.new(ring)
        ext = bmesh.ops.extrude_face_region(bm, geom=[face])
        moved = [g for g in ext["geom"] if isinstance(g, bmesh.types.BMVert)]
        bmesh.ops.translate(bm, verts=moved, vec=(0.0, sgn * CAP_D, 0.0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Book_Cover")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Book_Cover", mesh)
    collection.objects.link(obj)
    obj.parent = book
    mesh.materials.append(material)
    bevel = obj.modifiers.new("Soft edges", "BEVEL")
    bevel.limit_method, bevel.angle_limit = "ANGLE", math.radians(35)
    bevel.width, bevel.segments = COVER_BEVEL, 3
    bevel.use_clamp_overlap = True
    return obj


def _table(collection, material):
    """Rounded rectangular top and four tapered legs. Origin at the centre of the top surface."""
    bm = bmesh.new()
    pts = []
    hx, hy, r = TABLE_W / 2 - TABLE_RADIUS, TABLE_D / 2 - TABLE_RADIUS, TABLE_RADIUS
    for cx, cy, start in ((hx, hy, 0), (-hx, hy, 90), (-hx, -hy, 180), (hx, -hy, 270)):
        for k in range(13):
            a = math.radians(start + 90 * k / 12)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    top = bm.faces.new([bm.verts.new((x, y, 0.0)) for x, y in pts])
    ext = bmesh.ops.extrude_face_region(bm, geom=[top])
    bmesh.ops.translate(bm, verts=[g for g in ext["geom"] if isinstance(g, bmesh.types.BMVert)],
                        vec=(0.0, 0.0, -TABLE_T))
    leg_top, leg_bottom = -TABLE_T + 0.01, -TABLE_TOP      # from inside the top down to the ground
    for sx in (1, -1):
        for sy in (1, -1):
            bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=28,
                                  radius1=LEG_R_BOTTOM, radius2=LEG_R_TOP, depth=leg_top - leg_bottom,
                                  matrix=Matrix.Translation((sx * (TABLE_W / 2 - LEG_INSET_X),
                                                             sy * (TABLE_D / 2 - LEG_INSET_Y),
                                                             (leg_top + leg_bottom) / 2)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Table")
    bm.to_mesh(mesh)
    bm.free()
    mesh.shade_smooth()
    obj = bpy.data.objects.new("Table", mesh)
    collection.objects.link(obj)
    obj.location = (0.0, 0.0, TABLE_TOP)
    mesh.materials.append(material)
    bevel = obj.modifiers.new("Rounded edges", "BEVEL")
    bevel.limit_method, bevel.angle_limit = "ANGLE", math.radians(35)
    bevel.width, bevel.segments = 0.03, 5
    bevel.use_clamp_overlap = True
    bevel.harden_normals = True
    return obj


# ----------------------------------------------------------------------------- text

def item_curve(name, item, scale, origin=(0.0, 0.0), resolution=PAGE_RESOLUTION):
    """A filled 2D Bezier curve of a shaped.json item: one cyclic spline per contour.

    Font units (y up) become metres by `scale`; `origin` (font units) lands on the curve's (0, 0).
    Point i of a contour sits at segment i's start, its right handle is segment i's first control
    point and its left handle the previous segment's second control point, all handles FREE.
    Glyphs of a word overlap where they join, so the fill uses the nonzero rule, as fonts do."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.fill_solver = "CDT"
    cu.fill_rule = "NONZERO"
    cu.extrude = cu.bevel_depth = 0.0
    cu.resolution_u = resolution
    ox, oy = origin

    def m(pt):
        return ((float(pt[0]) - ox) * scale, (float(pt[1]) - oy) * scale, 0.0)

    for contour in item["contours"]:
        spline = cu.splines.new("BEZIER")
        spline.bezier_points.add(len(contour) - 1)
        for i, seg in enumerate(contour):
            point = spline.bezier_points[i]
            point.handle_left_type = point.handle_right_type = "FREE"
            point.co = m(seg[0])
            point.handle_right = m(seg[1])
            point.handle_left = m(contour[i - 1][2])
        spline.use_cyclic_u = True
    return cu


def _profile_curve(name, samples, x0, collection, book):
    """Poly curve through (e, z) samples in its local XY; the object is turned so local Y is up."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "2D"
    cu.use_deform_bounds = False    # the Curve modifier then reads absolute distance along the curve
    cu.use_stretch = False
    spline = cu.splines.new("POLY")
    spline.points.add(len(samples) - 1)
    for point, (x, z) in zip(spline.points, samples):
        point.co = (x, z, 0.0, 1.0)
    obj = bpy.data.objects.new(name, cu)
    collection.objects.link(obj)
    obj.parent = book
    obj.location = (x0, 0.0, 0.0)
    obj.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    obj.hide_render = True
    return obj


def _ink_extent(shaped, side):
    """(x_min, x_max, y_min, y_max) of the page's ink, in page font units."""
    xs, ys = [], []
    for place in shaped["pages"][side]:
        x0, y0, x1, y1 = (float(v) for v in shaped["items"][place["id"]]["bbox"])
        px, py = float(place["x"]), float(place["y"])
        xs += [px + x0, px + x1]
        ys += [py + y0, py + y1]
    return min(xs), max(xs), min(ys), max(ys)


class PageMap:
    """Where one page's layout lands on the paper, before the Curve modifier bends it.

    A layout point (x, y) in page font units goes to book-local (x0 + s, y') in the flat (unbent)
    page, with (s, y') = flat(x, y); s is the distance along the paper from the start of `path`.
    `path` is the page's (distance from the curve start, height) polyline: the right page's starts
    at the gutter, the left page's at its fore-edge."""

    def __init__(self, shaped, side, samples):
        upem = float(shaped["units_per_em"])
        self.side = side
        self.arc = _arc(samples)[-1]           # the paper's width measured along its surface
        ink_x0, ink_x1, ink_y0, ink_y1 = _ink_extent(shaped, side)

        # Ruling R6: if a page's text did not fit (keeping its margins), scale it uniformly and say so.
        self.scale = EM / upem
        fit = min(1.0, (self.arc - 2 * OUTER_MARGIN) / ((ink_x1 - ink_x0) * self.scale),
                  (PAGE_D - 2 * EDGE_DROOP_W) / ((ink_y1 - ink_y0) * self.scale))
        if fit < 1.0:
            self.scale *= fit
            print(f"BOOK: {side} page text scaled by {fit:.4f} to fit the page (ruling R6)")

        self.top = float(shaped["page_size_em"][1]) * upem * self.scale / 2   # the layout box is centred
        if side == "right":
            self.s0 = self.arc - OUTER_MARGIN - ink_x1 * self.scale
            self.path, self.x0 = samples, 0.0
        else:
            self.s0 = OUTER_MARGIN - ink_x0 * self.scale
            self.path, self.x0 = [(PAGE_W - e, z) for e, z in reversed(samples)], -PAGE_W

    def flat(self, x, y):
        """(distance along the paper, book-local Y) of a layout point."""
        return self.s0 + x * self.scale, self.top + y * self.scale


def _page_text(shaped, page, profile, collection, book, materials):
    """Place every item of one page; verse 2 (right page) becomes Word_k / Marker_2."""
    verse2 = {f"1:2:{k}": (f"Word_{k}", f"M_Word_{k}") for k in range(1, 5)} | {"1:2:m": ("Marker_2", "M_Marker_2")}
    for place in shaped["pages"][page.side]:
        item_id = place["id"]
        item = shaped["items"][item_id]
        px, py = float(place["x"]), float(place["y"])
        if page.side == "right" and item_id in verse2:
            name, mat_name = verse2[item_id]
            bx0, by0, bx1, by1 = (float(v) for v in item["bbox"])
            cx, cy = (bx0 + bx1) / 2, (by0 + by1) / 2
            data = item_curve(name, item, page.scale, origin=(cx, cy), resolution=WORD_RESOLUTION)
            obj = bpy.data.objects.new(name, data)
            s, y = page.flat(px + cx, py + cy)
            e, z = point_at_arc(page.path, s)
            if e < BEND_W:
                raise RuntimeError(f"{name} would sit in the gutter bend (e = {e:.3f} m); it must lie flat")
            obj.location = (page.x0 + e, y, z + TEXT_LIFT)
            data.materials.append(materials[mat_name])
        else:
            data = item_curve(f"Ink_{item_id}", item, page.scale)
            obj = bpy.data.objects.new(f"Ink_{page.side[0].upper()}_{item_id}", data)
            s, y = page.flat(px, py)
            obj.location = (page.x0 + s, y, TEXT_LIFT)
            bend = obj.modifiers.new("PageBend", "CURVE")
            bend.object, bend.deform_axis = profile, "POS_X"
            data.materials.append(materials["M_PageInk"])
        collection.objects.link(obj)
        obj.parent = book
        obj["moonapp_item"], obj["moonapp_page"] = item_id, page.side


def _rounded_ring(cx, cy, hw, hh, r, w, step=0.01, corner_steps=8):
    """Flat outline of a rounded rectangle, `w` wide inward: (verts, quads), z = 0.

    The outer and inner edges share their corner centres, so the line keeps its width and both
    edges get the same number of points; long sides are split every `step` so a Curve modifier
    can bend them."""
    centres = ((cx + hw - r, cy + hh - r), (cx - hw + r, cy + hh - r),
               (cx - hw + r, cy - hh + r), (cx + hw - r, cy - hh + r))

    def outline(rho):
        pts = []
        for k, (ox, oy) in enumerate(centres):
            for j in range(corner_steps + 1):
                a = math.radians(90 * k + 90 * j / corner_steps)
                pts.append((ox + rho * math.cos(a), oy + rho * math.sin(a)))
            nx, ny = centres[(k + 1) % 4]
            a = math.radians(90 * (k + 1))
            p0 = (ox + rho * math.cos(a), oy + rho * math.sin(a))
            p1 = (nx + rho * math.cos(a), ny + rho * math.sin(a))
            n = max(1, math.ceil(math.dist(p0, p1) / step))
            pts += [(p0[0] + (p1[0] - p0[0]) * i / n, p0[1] + (p1[1] - p0[1]) * i / n) for i in range(1, n)]
        return pts

    outer, inner = outline(r), outline(r - w)
    keep = [i for i in range(len(outer)) if math.dist(outer[i], outer[i - 1]) > 1e-9]
    outer, inner = [outer[i] for i in keep], [inner[i] for i in keep]
    n = len(outer)
    verts = [(x, y, 0.0) for x, y in outer + inner]
    quads = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return verts, quads


def _page_frame(shaped, page, profile, collection, book, material):
    """A double rule around the page's text and a rounded box around its surah title, so the page
    reads as a mushaf. Drawn in page ink (it dims with the text), flat on the paper, bent like the text."""
    verts, faces = [], []

    def add(ring):
        base = len(verts)
        verts.extend(ring[0])
        faces.extend(tuple(base + i for i in quad) for quad in ring[1])

    hw, cx = page.arc / 2 - FRAME_INSET, page.arc / 2
    for inset, width, radius in FRAME_RULES:
        add(_rounded_ring(cx, 0.0, hw - inset, FRAME_Y - inset, radius, width))
    for place in shaped["pages"][page.side]:
        if not place["id"].startswith("hdr:"):
            continue
        x0, y0, x1, y1 = (float(v) for v in shaped["items"][place["id"]]["bbox"])
        s, y = page.flat(float(place["x"]) + (x0 + x1) / 2, float(place["y"]) + (y0 + y1) / 2)
        half_h = TITLE_HALF_H_EM * EM
        add(_rounded_ring(s, y, (x1 - x0) / 2 * page.scale + TITLE_PAD_EM * EM, half_h, half_h, TITLE_RULE))

    obj = _mesh_object(f"Book_Frame_{page.side[0].upper()}", verts, faces, collection, parent=book)
    obj.location = (page.x0, 0.0, TEXT_LIFT)
    obj.data.materials.append(material)
    bend = obj.modifiers.new("PageBend", "CURVE")
    bend.object, bend.deform_axis = profile, "POS_X"
    return obj


# ----------------------------------------------------------------------------- build

def build(scene):
    shaped = load_shaped()

    mushaf = bpy.data.collections.new("Mushaf")
    scene.collection.children.link(mushaf)
    text_r = bpy.data.collections.new("Page_R_Text")
    text_l = bpy.data.collections.new("Page_L_Text")
    mushaf.children.link(text_r)
    mushaf.children.link(text_l)

    book = bpy.data.objects.new("Book", None)
    book.empty_display_type, book.empty_display_size = "PLAIN_AXES", 0.3
    book.location = (0.0, 0.0, TABLE_TOP)
    mushaf.objects.link(book)

    letter, ink, paper = _letter_group(), _ink_group(), _paper_group()
    materials = {f"M_Word_{k}": _control_material(f"M_Word_{k}", letter) for k in range(1, 5)}
    materials["M_Marker_2"] = _control_material("M_Marker_2", letter)
    materials["M_PageInk"] = _control_material("M_PageInk", ink)
    page_l = _control_material("M_Page_L", paper)
    page_r = _control_material("M_Page_R", paper, node_name="Paper")

    samples = profile_samples()
    _cover(mushaf, book, _cover_material())
    _page_block("Book_Pages_R", 1, samples, mushaf, book, page_r)
    _page_block("Book_Pages_L", -1, samples, mushaf, book, page_l)
    profile_r = _profile_curve("Book_Profile_R", samples, 0.0, mushaf, book)
    profile_l = _profile_curve("Book_Profile_L", [(PAGE_W - e, z) for e, z in reversed(samples)], -PAGE_W,
                               mushaf, book)
    for side, profile, text in (("right", profile_r, text_r), ("left", profile_l, text_l)):
        page = PageMap(shaped, side, samples)
        _page_text(shaped, page, profile, text, book, materials)
        _page_frame(shaped, page, profile, mushaf, book, materials["M_PageInk"])
    _table(mushaf, _wood_material())
