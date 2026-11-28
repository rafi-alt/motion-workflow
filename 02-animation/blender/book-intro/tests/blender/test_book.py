"""Task 4 checks: the mushaf, the table and the page text (scripts/moonapp/book.py).

Run with BTEST on the .blend that BUILD wrote. Page text objects carry two custom properties,
`moonapp_item` (the shaped.json item id, e.g. "1:1:w1" or "1:2:3") and `moonapp_page` ("right" or
"left"), so these tests find them without relying on object names.
"""
import json
import unittest

import bpy
from mathutils import Vector

from moonapp import common

SHAPED = json.loads((common.ROOT / "text" / "shaped.json").read_text(encoding="utf-8"))
UPEM = float(SHAPED["units_per_em"])
EM = 0.055                      # metres per em (brief)
S = EM / UPEM                   # metres per font unit
WORDS = [f"Word_{k}" for k in range(1, 5)]
VERSE2 = {f"Word_{k}": f"1:2:{k}" for k in range(1, 5)} | {"Marker_2": "1:2:m"}
TOL = 1e-4                      # 0.1 mm


def _depsgraph():
    return bpy.context.evaluated_depsgraph_get()


def world_points(obj, faces=None):
    """World-space vertices of the evaluated object (modifiers applied, curves filled).

    Measured from the evaluated mesh because in Blender 5.2 an evaluated curve object's bound_box
    is padded out to +-1 m. `faces(mesh)` may pick the polygons whose vertices count."""
    ev = obj.evaluated_get(_depsgraph())
    mesh = ev.to_mesh()
    try:
        if faces is None:
            index = range(len(mesh.vertices))
        else:
            index = sorted({v for p in faces(mesh) for v in p.vertices})
        return [ev.matrix_world @ mesh.vertices[i].co for i in index]
    finally:
        ev.to_mesh_clear()


def world_box(obj):
    pts = world_points(obj)
    return (Vector([min(p[i] for p in pts) for i in range(3)]),
            Vector([max(p[i] for p in pts) for i in range(3)]))


def world_corners(obj):
    lo, hi = world_box(obj)
    return [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]


def ancestors(obj):
    while obj.parent is not None:
        obj = obj.parent
        yield obj


def moonappctl(mat_name):
    mat = bpy.data.materials.get(mat_name)
    assert mat is not None, f"material {mat_name} is missing"
    node = mat.node_tree.nodes.get("MoonappCtl")
    assert node is not None, f"{mat_name} has no node named MoonappCtl"
    return mat, node


class TestBookObjects(unittest.TestCase):
    def test_named_objects_exist(self):
        expected = {"Book": "EMPTY", "Book_Cover": "MESH", "Book_Pages_R": "MESH", "Book_Pages_L": "MESH",
                    "Table": "MESH", "Marker_2": "CURVE"} | {w: "CURVE" for w in WORDS}
        for name, kind in expected.items():
            obj = bpy.data.objects.get(name)
            self.assertIsNotNone(obj, f"object {name} is missing")
            self.assertEqual(obj.type, kind, name)
            self.assertIn(obj.name, bpy.context.scene.objects, f"{name} is not in the scene")
        for name in ("Page_R_Text", "Page_L_Text"):
            self.assertIsNotNone(bpy.data.collections.get(name), f"collection {name} is missing")

    def test_book_is_parent_of_the_book(self):
        book = bpy.data.objects["Book"]
        children = ["Book_Cover", "Book_Pages_R", "Book_Pages_L", "Marker_2", *WORDS]
        children += [o.name for c in ("Page_R_Text", "Page_L_Text") for o in bpy.data.collections[c].objects]
        for name in children:
            self.assertIn(book, list(ancestors(bpy.data.objects[name])), f"{name} is not under Book")

    def test_page_text_counts_match_shaped_json(self):
        for page, coll in (("right", "Page_R_Text"), ("left", "Page_L_Text")):
            objects = bpy.data.collections[coll].objects
            self.assertEqual(len(objects), len(SHAPED["pages"][page]), coll)
            self.assertEqual(sorted(o["moonapp_item"] for o in objects),
                             sorted(p["id"] for p in SHAPED["pages"][page]), coll)
        right = bpy.data.collections["Page_R_Text"].objects
        for name in VERSE2:
            self.assertIn(name, right, f"{name} must be in Page_R_Text")


class TestVerseTwo(unittest.TestCase):
    def test_words_run_right_to_left(self):
        xs = [bpy.data.objects[w].matrix_world.translation.x for w in WORDS]
        self.assertGreater(xs[0], xs[1])
        self.assertGreater(xs[1], xs[2])
        self.assertGreater(xs[2], xs[3])

    def test_words_lie_on_the_right_page(self):
        lo, hi = world_box(bpy.data.objects["Book_Pages_R"])
        for name in VERSE2:
            for p in world_corners(bpy.data.objects[name]):
                self.assertTrue(lo.x <= p.x <= hi.x and lo.y <= p.y <= hi.y, f"{name} corner {tuple(p)} is off the page")

    def test_words_are_whole_flat_curves(self):
        for name, item in VERSE2.items():
            obj = bpy.data.objects[name]
            self.assertEqual(obj["moonapp_item"], item)
            self.assertEqual(len(obj.modifiers), 0, f"{name} must move as one rigid object")
            cu = obj.data
            self.assertEqual(cu.dimensions, "2D", name)
            self.assertEqual(cu.fill_mode, "BOTH", name)
            self.assertEqual(cu.extrude, 0.0, name)
            self.assertEqual(cu.bevel_depth, 0.0, name)
            self.assertEqual(cu.fill_rule, "NONZERO", f"{name}: font outlines fill with the nonzero rule")
            self.assertEqual(len(cu.splines), len(SHAPED["items"][item]["contours"]), name)
            self.assertEqual(obj.data.users, 1, f"{name} needs its own curve data (Task 7 animates extrude)")

    def test_word_size_is_one_em_per_55_mm(self):
        for name, item in VERSE2.items():
            x0, y0, x1, y1 = (float(v) for v in SHAPED["items"][item]["bbox"])
            lo, hi = world_box(bpy.data.objects[name])
            self.assertAlmostEqual(hi.x - lo.x, (x1 - x0) * S, delta=5e-4, msg=name)
            self.assertAlmostEqual(hi.y - lo.y, (y1 - y0) * S, delta=5e-4, msg=name)

    def test_words_sit_exactly_where_the_page_puts_its_text(self):
        """Each verse-2 object must coincide with a copy of itself laid out like every other page item.

        The reference is the page item 1:1:w1: its unbent location tells where page x/y land, and its
        Curve modifier bends it onto the page. A copy of Word_k placed by the same rule and given the
        same modifier must cover the same world box as Word_k (to 0.1 mm)."""
        right = bpy.data.collections["Page_R_Text"].objects
        ref = next(o for o in right if o["moonapp_item"] == "1:1:w1")
        place = {p["id"]: p for p in SHAPED["pages"]["right"]}
        ref_mod = next(m for m in ref.modifiers if m.type == "CURVE")
        for name, item in VERSE2.items():
            word = bpy.data.objects[name]
            x0, y0, x1, y1 = (float(v) for v in SHAPED["items"][item]["bbox"])
            # Word_k's curve is centred on its ink box; page items keep the item origin.
            px = float(place[item]["x"]) + (x0 + x1) / 2
            py = float(place[item]["y"]) + (y0 + y1) / 2
            copy = bpy.data.objects.new("test_copy_" + name, word.data)
            bpy.context.scene.collection.objects.link(copy)
            self.addCleanup(bpy.data.objects.remove, copy)
            copy.parent = ref.parent
            copy.matrix_parent_inverse = ref.matrix_parent_inverse.copy()
            copy.location = ref.location + Vector(((px - float(place["1:1:w1"]["x"])) * S,
                                                   (py - float(place["1:1:w1"]["y"])) * S, 0.0))
            mod = copy.modifiers.new("Bend", "CURVE")
            mod.object, mod.deform_axis = ref_mod.object, ref_mod.deform_axis
            bpy.context.view_layer.update()
            (a_lo, a_hi), (b_lo, b_hi) = world_box(word), world_box(copy)
            for i in range(3):
                self.assertAlmostEqual(a_lo[i], b_lo[i], delta=TOL, msg=f"{name} min axis {i}")
                self.assertAlmostEqual(a_hi[i], b_hi[i], delta=TOL, msg=f"{name} max axis {i}")


class TestPageText(unittest.TestCase):
    def test_page_text_follows_the_bend(self):
        for coll, profile in (("Page_R_Text", "Book_Profile_R"), ("Page_L_Text", "Book_Profile_L")):
            for obj in bpy.data.collections[coll].objects:
                if obj.name in VERSE2:
                    continue
                mods = [m for m in obj.modifiers if m.type == "CURVE"]
                self.assertEqual(len(mods), 1, obj.name)
                self.assertEqual(mods[0].object.name, profile, obj.name)
                self.assertEqual(obj.data.fill_rule, "NONZERO", obj.name)

    def test_all_text_stays_on_its_page(self):
        for coll, block in (("Page_R_Text", "Book_Pages_R"), ("Page_L_Text", "Book_Pages_L")):
            lo, hi = world_box(bpy.data.objects[block])
            for obj in bpy.data.collections[coll].objects:
                a, b = world_box(obj)
                self.assertTrue(lo.x <= a.x and b.x <= hi.x and lo.y <= a.y and b.y <= hi.y,
                                f"{obj.name} leaves {block}")

    def test_page_frames_dim_with_the_text(self):
        for name, block, coll in (("Book_Frame_R", "Book_Pages_R", "Page_R_Text"),
                                  ("Book_Frame_L", "Book_Pages_L", "Page_L_Text")):
            frame = bpy.data.objects[name]
            self.assertEqual(frame.active_material.name, "M_PageInk", name)
            self.assertNotIn(name, bpy.data.collections[coll].objects, "text collections hold shaped items only")
            self.assertIn(bpy.data.objects["Book"], list(ancestors(frame)))
            (lo, hi), (a, b) = world_box(bpy.data.objects[block]), world_box(frame)
            self.assertTrue(lo.x <= a.x and b.x <= hi.x and lo.y <= a.y and b.y <= hi.y, f"{name} leaves {block}")

    def test_text_sits_on_the_paper_not_under_it(self):
        """Ray-cast straight down onto every verse-2 word's centre: the page is just below it."""
        pages = bpy.data.objects["Book_Pages_R"]
        dg = _depsgraph()
        for name in VERSE2:
            centre = bpy.data.objects[name].matrix_world.translation
            hit, loc, _n, _i, obj, _m = bpy.context.scene.ray_cast(dg, centre + Vector((0, 0, -1e-5)), Vector((0, 0, -1)))
            self.assertTrue(hit, name)
            self.assertEqual(obj.name, pages.name, name)
            self.assertTrue(0.0 < centre.z - loc.z < 0.004, f"{name} is {centre.z - loc.z:.4f} m above the page")


class TestMaterials(unittest.TestCase):
    def test_word_and_marker_controls(self):
        for k, name in enumerate(WORDS, start=1):
            self.assertEqual(bpy.data.objects[name].active_material.name, f"M_Word_{k}")
        self.assertEqual(bpy.data.objects["Marker_2"].active_material.name, "M_Marker_2")
        for mat_name in [f"M_Word_{k}" for k in range(1, 5)] + ["M_Marker_2"]:
            mat, node = moonappctl(mat_name)
            self.assertEqual(node.inputs["Gold"].default_value, 0.0, mat_name)
            self.assertEqual(node.inputs["Glow"].default_value, 0.0, mat_name)
            self.assertTrue(any(link.from_node == node and link.to_node.bl_idname == "ShaderNodeOutputMaterial"
                                for link in mat.node_tree.links), f"{mat_name}: MoonappCtl must feed the output")
        self.assertEqual(len({bpy.data.materials[f"M_Word_{k}"] for k in range(1, 5)}), 4)

    def test_dim_controls(self):
        for mat_name in ("M_PageInk", "M_Page_L"):
            mat, node = moonappctl(mat_name)
            self.assertEqual(node.inputs["Dim"].default_value, 1.0, mat_name)
            self.assertTrue(any(link.from_node == node and link.to_node.bl_idname == "ShaderNodeOutputMaterial"
                                for link in mat.node_tree.links), f"{mat_name}: MoonappCtl must feed the output")
        self.assertEqual(bpy.data.objects["Book_Pages_L"].active_material.name, "M_Page_L")
        for coll in ("Page_R_Text", "Page_L_Text"):
            for obj in bpy.data.collections[coll].objects:
                if obj.name not in VERSE2:
                    self.assertEqual(obj.active_material.name, "M_PageInk", obj.name)

    def test_controls_can_be_keyed(self):
        mat, node = moonappctl("M_Word_1")
        self.assertIsNone(mat.node_tree.animation_data, "book.py keys nothing; animate.py does")

        def reset():
            mat.node_tree.animation_data_clear()
            node.inputs["Gold"].default_value = 0.0

        self.addCleanup(reset)
        common.key(mat.node_tree, 'nodes["MoonappCtl"].inputs["Gold"].default_value', 2.0, 0.6)
        self.assertAlmostEqual(node.inputs["Gold"].default_value, 0.6, places=6)

    def test_palette_colours(self):
        def uses(mat_name, hex_):
            want = common.hex_rgba(common.PALETTE[hex_])
            trees = [bpy.data.materials[mat_name].node_tree]
            trees += [n.node_tree for n in trees[0].nodes if n.bl_idname == "ShaderNodeGroup"]
            for tree in trees:
                for n in tree.nodes:
                    for s in n.inputs:
                        v = getattr(s, "default_value", None)
                        if hasattr(v, "__len__") and len(v) == 4 and all(abs(a - b) < 1e-6 for a, b in zip(v, want)):
                            return True
                    if n.bl_idname == "ShaderNodeRGB" and all(
                            abs(a - b) < 1e-6 for a, b in zip(n.outputs[0].default_value, want)):
                        return True
            return False

        cover = bpy.data.objects["Book_Cover"].active_material.name
        self.assertTrue(uses(cover, "cover"), "the cover is teal #07565A")
        self.assertTrue(uses(cover, "foil"), "the cover has a gold foil border #F6D48D")
        self.assertTrue(uses("M_Page_L", "page"), "pages are cream #F6F1E6")
        self.assertTrue(uses(bpy.data.objects["Book_Pages_R"].active_material.name, "page"))
        self.assertTrue(uses("M_PageInk", "ink"), "page ink is #302D29")
        self.assertTrue(uses("M_Word_1", "gold"), "Gold mixes to Moonapp Gold #F7C56E")


class TestScale(unittest.TestCase):
    def test_table_top_and_book_rest_at_075_m(self):
        _lo, hi = world_box(bpy.data.objects["Table"])
        self.assertAlmostEqual(hi.z, 0.75, delta=1e-3)
        lo, _hi = world_box(bpy.data.objects["Book_Cover"])
        self.assertAlmostEqual(lo.z, 0.75, delta=1e-3)

    def test_page_is_1_by_1_45_m(self):
        """The paper face (the page block's top) is 1.0 m wide from the gutter and 1.45 m deep."""
        for name in ("Book_Pages_R", "Book_Pages_L"):
            obj = bpy.data.objects[name]
            self.assertAlmostEqual(obj["page_width"], 1.0, places=6)
            self.assertAlmostEqual(obj["page_depth"], 1.45, places=6)

            def paper(mesh):
                edge = mesh.attributes["moonapp_edge"].data
                return [p for p in mesh.polygons if edge[p.index].value == 0.0]

            top = world_points(obj, paper)
            self.assertAlmostEqual(max(abs(p.x) for p in top) - min(abs(p.x) for p in top), 1.0, delta=1e-3)
            self.assertAlmostEqual(max(p.y for p in top) - min(p.y for p in top), 1.45, delta=1e-3)


if __name__ == "__main__":
    unittest.main()
