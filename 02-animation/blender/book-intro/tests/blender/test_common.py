"""Foundation checks: timeline, frame mapping, palette, helpers, render settings, rebuild backup.

Run with BTEST on the .blend that BUILD wrote (the render-settings and backup tests read that file).
"""
import copy
import sys
import unittest
from pathlib import Path

import bpy

from moonapp import common, render_setup

SCRIPTS = Path(__file__).resolve().parents[2] / "scripts"


def _linear(c):
    """sRGB channel 0..1 to linear, the standard piecewise transfer function."""
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


class TestFrames(unittest.TestCase):
    def test_t2f_values(self):
        self.assertEqual(common.t2f(0.0), 1)
        self.assertEqual(common.t2f(44.0), 1321)
        self.assertEqual(common.t2f(5.0), 151)

    def test_t2f_rounds_to_whole_frames(self):
        self.assertEqual(common.t2f(7.4), 223)    # 7.4 * 30 = 222.00000000000003
        self.assertEqual(common.t2f(0.08), 3)     # 2.4 frames
        self.assertIsInstance(common.t2f(1.0), int)


class TestTimeline(unittest.TestCase):
    def setUp(self):
        self.tl = copy.deepcopy(common.load_timeline())

    def test_shipped_timeline_is_valid(self):
        common.validate_timeline(self.tl)
        self.assertEqual(self.tl["fps"], 30)
        self.assertEqual(self.tl["duration"], 44.0)

    def test_sections_tile_the_film(self):
        tl = self.tl
        self.assertEqual(tl["establish"]["start"], 0.0)
        self.assertEqual(tl["breakdown"]["start"] + tl["breakdown"]["beat"] * tl["breakdown"]["words"],
                         tl["together"]["start"])
        self.assertEqual(tl["end"]["end"], tl["duration"])

    def test_rejects_time_beyond_duration(self):
        self.tl["tap"]["ripple"] = 45.0
        with self.assertRaisesRegex(ValueError, r"tap\.ripple"):
            common.validate_timeline(self.tl)

    def test_rejects_travel_end_before_travel_start(self):
        self.tl["lift"]["travel_end"] = self.tl["lift"]["travel_start"] - 0.1
        with self.assertRaisesRegex(ValueError, r"lift\.travel_end"):
            common.validate_timeline(self.tl)

    def test_rejects_overlapping_sections(self):
        self.tl["tap"]["start"] = 3.5      # establish runs to 4.0
        with self.assertRaisesRegex(ValueError, r"tap\.start"):
            common.validate_timeline(self.tl)

    def test_rejects_gap_between_sections(self):
        self.tl["home"]["start"] = 35.5    # together runs to 35.0
        with self.assertRaisesRegex(ValueError, r"home\.start"):
            common.validate_timeline(self.tl)

    def test_rejects_missing_key(self):
        del self.tl["lift"]["book_exit"]
        with self.assertRaisesRegex(ValueError, r"lift\.book_exit"):
            common.validate_timeline(self.tl)

    def test_rejects_non_number(self):
        self.tl["tap"]["dim_value"] = "0.35"
        with self.assertRaisesRegex(ValueError, r"tap\.dim_value"):
            common.validate_timeline(self.tl)

    def test_rejects_breakdown_window_past_beat(self):
        self.tl["breakdown"]["return"] = [4.0, 5.0]    # beat is 4.5 s
        with self.assertRaisesRegex(ValueError, r"breakdown\.return"):
            common.validate_timeline(self.tl)

    def test_rejects_out_of_order_breakdown_windows(self):
        self.tl["breakdown"]["connector"] = [0.4, 0.9]    # starts before "forward" ends
        with self.assertRaisesRegex(ValueError, r"breakdown\.connector"):
            common.validate_timeline(self.tl)

    def test_rejects_wrong_fps(self):
        self.tl["fps"] = 24
        with self.assertRaisesRegex(ValueError, "fps"):
            common.validate_timeline(self.tl)


class TestPaletteAndColor(unittest.TestCase):
    def test_palette_hexes_match_spec(self):
        self.assertEqual(common.PALETTE, {
            "sky_zenith": "#011941", "sky_horizon": "#091D3E",
            "cover": "#07565A", "foil": "#F6D48D",
            "page": "#F6F1E6", "page_edge": "#F0E4CC", "ink": "#302D29",
            "letter": "#FBF3E2", "gold": "#F7C56E",
            "glow_core": "#FFCD07", "glow_halo": "#FFB336",
            "label_meaning": "#FBF3E2", "label_translit": "#B9B2A6",
        })

    def test_hex_rgba_is_linear(self):
        self.assertEqual(common.hex_rgba("#000000"), (0.0, 0.0, 0.0, 1.0))
        self.assertEqual(common.hex_rgba("#FFFFFF"), (1.0, 1.0, 1.0, 1.0))
        r, g, b, a = common.hex_rgba(common.PALETTE["gold"])    # F7 C5 6E
        for got, byte in ((r, 0xF7), (g, 0xC5), (b, 0x6E)):
            self.assertAlmostEqual(got, _linear(byte / 255), places=6)
        self.assertEqual(a, 1.0)

    def test_hex_rgba_accepts_no_hash_and_rejects_junk(self):
        self.assertEqual(common.hex_rgba("ffffff"), (1.0, 1.0, 1.0, 1.0))
        for bad in ("#FFF", "#GGGGGG", "", "#FFFFFFFF"):
            with self.assertRaises(ValueError, msg=bad):
                common.hex_rgba(bad)


class TestHelpers(unittest.TestCase):
    def assertColor(self, got, expected):
        """Blender stores colours as 32-bit floats, so compare to 6 places."""
        self.assertEqual(len(got), 4)
        for g, e in zip(got, expected):
            self.assertAlmostEqual(g, e, places=6)

    def setUp(self):
        self.scene = bpy.data.scenes.new("test_helpers")
        self.addCleanup(bpy.data.scenes.remove, self.scene)
        self.obj = bpy.data.objects.new("test_key_obj", None)
        self.scene.collection.objects.link(self.obj)
        self.addCleanup(bpy.data.objects.remove, self.obj)

    @staticmethod
    def _fcurve(owner, path, index=0):
        from bpy_extras import anim_utils
        anim = owner.id_data.animation_data
        bag = anim_utils.action_get_channelbag_for_slot(anim.action, anim.action_slot)
        found = [fc for fc in bag.fcurves if fc.data_path == path and fc.array_index == index]
        assert len(found) == 1, (path, index, [(fc.data_path, fc.array_index) for fc in bag.fcurves])
        return found[0]

    def test_material_base_and_emission(self):
        mat = common.material("test_mat", common.PALETTE["cover"], roughness=0.3,
                              emission_hex=common.PALETTE["gold"], emission_strength=2.0)
        self.addCleanup(bpy.data.materials.remove, mat)
        bsdf = mat.node_tree.nodes["Principled BSDF"]
        self.assertColor(bsdf.inputs["Base Color"].default_value, common.hex_rgba("#07565A"))
        self.assertAlmostEqual(bsdf.inputs["Roughness"].default_value, 0.3, places=6)
        self.assertColor(bsdf.inputs["Emission Color"].default_value, common.hex_rgba("#F7C56E"))
        self.assertAlmostEqual(bsdf.inputs["Emission Strength"].default_value, 2.0, places=6)
        out = [n for n in mat.node_tree.nodes if n.bl_idname == "ShaderNodeOutputMaterial"]
        self.assertEqual(len(out), 1)
        self.assertTrue(out[0].inputs["Surface"].is_linked)

    def test_material_without_emission_is_dark_and_reuses_name(self):
        mat = common.material("test_mat2", common.PALETTE["page"])
        self.addCleanup(bpy.data.materials.remove, mat)
        bsdf = mat.node_tree.nodes["Principled BSDF"]
        self.assertEqual(bsdf.inputs["Emission Strength"].default_value, 0.0)
        again = common.material("test_mat2", common.PALETTE["ink"], roughness=0.9)
        self.assertIs(again, mat)
        self.assertEqual(len(mat.node_tree.nodes), 2)
        self.assertColor(mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value,
                         common.hex_rgba("#302D29"))

    def test_key_inserts_at_t2f_and_eases(self):
        common.key(self.obj, "location[2]", 1.0, 0.0)
        common.key(self.obj, "location[2]", 2.0, 1.0)
        fc = self._fcurve(self.obj, "location", 2)
        self.assertEqual([round(k.co[0]) for k in fc.keyframe_points], [common.t2f(1.0), common.t2f(2.0)])
        self.assertEqual([k.co[1] for k in fc.keyframe_points], [0.0, 1.0])
        for k in fc.keyframe_points:
            self.assertEqual(k.interpolation, "BEZIER")
            self.assertEqual(k.easing, "EASE_IN_OUT")
        # Eased: the first 10% of the time covers about 3% of the distance, the middle is half.
        start, end = common.t2f(1.0), common.t2f(2.0)
        self.assertLess(fc.evaluate(start + 0.1 * (end - start)), 0.05)
        self.assertAlmostEqual(fc.evaluate((start + end) / 2), 0.5, places=3)
        self.assertGreater(fc.evaluate(start + 0.9 * (end - start)), 0.95)
        # Keying again at the same time replaces the value instead of adding a key.
        common.key(self.obj, "location[2]", 2.0, 3.0)
        self.assertEqual(len(fc.keyframe_points), 2)
        self.assertEqual(fc.keyframe_points[1].co[1], 3.0)

    def test_key_ease_in_and_ease_out_are_one_sided(self):
        start, end = common.t2f(1.0), common.t2f(2.0)

        def sample(path, ease):
            common.key(self.obj, path, 1.0, 0.0, ease=ease)
            common.key(self.obj, path, 2.0, 1.0, ease=ease)
            fc = self._fcurve(self.obj, "location", int(path[-2]))
            return fc.evaluate(start + 0.1 * (end - start)), fc.evaluate(start + 0.9 * (end - start))

        early, late = sample("location[0]", "EASE_OUT")    # leaves slowly, arrives at speed
        self.assertLess(early, 0.03)
        self.assertTrue(0.85 < late < 0.93, late)
        early, late = sample("location[1]", "EASE_IN")     # leaves at speed, arrives slowly
        self.assertTrue(0.10 < early < 0.12, early)
        self.assertGreater(late, 0.97)

    def test_key_whole_vector_and_linear(self):
        common.key(self.obj, "scale", 0.0, (1.0, 1.0, 1.0), ease="LINEAR")
        common.key(self.obj, "scale", 1.0, (2.0, 3.0, 4.0), ease="LINEAR")
        for axis, end in enumerate((2.0, 3.0, 4.0)):
            fc = self._fcurve(self.obj, "scale", axis)
            self.assertEqual(fc.keyframe_points[0].interpolation, "LINEAR")
            self.assertAlmostEqual(fc.evaluate(common.t2f(0.5)), (1.0 + end) / 2, places=5)

    def test_key_on_material_node_input(self):
        mat = common.material("test_mat3", common.PALETTE["gold"])
        self.addCleanup(bpy.data.materials.remove, mat)
        path = 'nodes["Principled BSDF"].inputs["Roughness"].default_value'
        common.key(mat.node_tree, path, 0.0, 0.2)
        common.key(mat.node_tree, path, 1.0, 0.8)
        socket = mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"]
        fc = self._fcurve(socket, socket.path_from_id("default_value"))
        self.assertEqual([round(k.co[0]) for k in fc.keyframe_points], [common.t2f(0.0), common.t2f(1.0)])
        self.assertAlmostEqual(fc.evaluate(common.t2f(1.0)), 0.8, places=5)

    def test_key_rejects_unknown_ease(self):
        with self.assertRaisesRegex(ValueError, "ease"):
            common.key(self.obj, "location[0]", 0.0, 0.0, ease="BOUNCY")

    def test_key_rejects_unanimatable_path(self):
        with self.assertRaises((ValueError, AttributeError, TypeError)):
            common.key(self.obj, "no_such_property", 0.0, 0.0)


class TestRenderSettings(unittest.TestCase):
    def check(self, scene):
        render = scene.render
        self.assertEqual((render.resolution_x, render.resolution_y), (2048, 1536))
        self.assertEqual(render.resolution_percentage, 100)
        self.assertEqual(render.fps, 30)
        self.assertEqual(render.fps_base, 1.0)
        self.assertEqual((scene.frame_start, scene.frame_end), (1, 1320))
        self.assertEqual(render.engine, "CYCLES")
        self.assertEqual(scene.cycles.device, "GPU")
        self.assertTrue(scene.cycles.use_denoising)
        self.assertEqual(scene.cycles.denoiser, "OPENIMAGEDENOISE")
        self.assertEqual(scene.view_settings.view_transform, "AgX")
        self.assertEqual(scene.view_settings.look, "AgX - Medium High Contrast")

    def test_saved_scene_has_film_render_settings(self):
        self.assertTrue(bpy.data.filepath, "run BUILD first: BTEST must open moonapp_quran_night.blend")
        self.check(bpy.context.scene)

    def test_apply_sets_film_render_settings_on_a_fresh_scene(self):
        scene = bpy.data.scenes.new("test_apply")
        self.addCleanup(bpy.data.scenes.remove, scene)
        render_setup.apply(scene)
        self.check(scene)

    def test_apply_is_repeatable(self):
        scene = bpy.data.scenes.new("test_apply_twice")
        self.addCleanup(bpy.data.scenes.remove, scene)
        render_setup.apply(scene)
        render_setup.apply(scene)
        self.check(scene)

    def test_frame_range_follows_timeline_duration(self):
        tl = common.load_timeline()
        self.assertEqual(bpy.context.scene.frame_end, common.t2f(tl["duration"]) - 1)

    def test_optix_can_be_enabled(self):
        # Preferences are per machine, not saved in the .blend, so renders opt in explicitly.
        devices = render_setup.enable_optix()
        self.assertTrue(devices, "no OptiX device found")
        prefs = bpy.context.preferences.addons["cycles"].preferences
        self.assertEqual(prefs.compute_device_type, "OPTIX")


class TestBuildScript(unittest.TestCase):
    def test_build_order_follows_ruling_r4(self):
        sys.path.insert(0, str(SCRIPTS))
        try:
            import build
        finally:
            sys.path.remove(str(SCRIPTS))
        self.assertEqual(build.BUILD_ORDER, ("book", "world", "camera", "lights", "labels", "animate"))

    def test_backup_on_rebuild(self):
        # Needs BUILD to have run at least twice: the second run backs up the first run's file.
        self.assertTrue(bpy.data.filepath, "run BUILD first: BTEST must open moonapp_quran_night.blend")
        blend = Path(bpy.data.filepath)
        backups = sorted(blend.parent.glob(blend.name + ".bak-*"))
        self.assertTrue(backups, f"no {blend.name}.bak-* next to {blend}; run BUILD twice")
        self.assertRegex(backups[-1].name, r"\.blend\.bak-\d{8}-\d{6}(-\d+)?$")
        self.assertGreater(backups[-1].stat().st_size, 0)


if __name__ == "__main__":
    unittest.main()
