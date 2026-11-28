# Writes shots.json: the 7 bag specs and the 49 shots of the Volume I image plan (scene text from the plan PDF).
import json, os
H = os.path.dirname(os.path.abspath(__file__))
nineties = ("a small, low and wide shoulder bag in pebbled {c} leather, about 28-29 cm long at the base, 21-22 cm across the top, "
  "only 11-12 cm high at the centre and 8 cm deep. Silhouette: a trapezoid that flares out toward a gently rounded base, with a "
  "concave, dipped top edge. Front: a horizontal belt band across the upper body with a tab at each end, carrying a small "
  "rectangular leather plate stamped BAG BRAND, and below it a curved arch seam; there is no flap on the front. Top zip with a "
  "small leather zip-end tab. A {m} ring at each top corner holds a {m} swivel clip.")
line-b = ("a long, low east-west shoulder bag in smooth {c} leather. Body 32 cm long, 10 cm high and 8 cm deep at the base, about "
  "4 cm at the top; handle drop about 23-24 cm. Rounded lower corners, side gussets narrowing toward the top zip, two slim rolled "
  "handles passing through {m} open rings on the front, folded leather attachment panels at each ring, and a horizontal stitched "
  "logo strip across the front with small {m} BAG BRAND lettering.")
line-a = ("a compact bucket handbag, 16 cm across the top, 14 cm at the base, 10 cm deep and 18 cm high (26-27 cm with the handles "
  "raised). Rounded rectangular base, scalloped overlapping upper panels in {c} with a V-shaped opening, a curved stitched lower "
  "band{band}, two loop handles with a padded grip{grip} on four gold rings, a {pouch} gathered drawstring pouch with knotted cord "
  "ends, gold side chain hardware, and a small gold BAG BRAND logo low on the front.")
bags = {
 "90T": {"spec": "The 90's by Bag Brand in cream-beige (taupe): " + nineties.format(c="cream-beige", m="silver"),
         "leather": "cream-beige #B5A488", "hardware": "silver"},
 "90K": {"spec": "The 90's by Bag Brand in black: " + nineties.format(c="black", m="gold"),
         "leather": "black", "hardware": "gold"},
 "MB":  {"spec": "Line B by Bag Brand in black: " + line-b.format(c="black", m="silver"),
         "leather": "black", "hardware": "silver"},
 "MR":  {"spec": "Line B by Bag Brand in burgundy: " + line-b.format(c="deep burgundy (brown-red, not wine-red)", m="gold"),
         "leather": "deep burgundy #522722", "hardware": "gold"},
 "NO":  {"spec": "The Line A bucket bag by Bag Brand in olive: " + line-a.format(c="olive-green leather with a subtle sheen", band="",
                     grip="", pouch="dark glossy black"), "leather": "olive #6A6954", "hardware": "gold"},
 "NT":  {"spec": "The Line A bucket bag by Bag Brand in taupe with natural snakeskin: " + line-a.format(c="smooth taupe leather",
                     band=" in beige-and-brown python-pattern snakeskin", grip=" wrapped in the same snakeskin", pouch="python-pattern snakeskin"),
         "leather": "taupe #9C8B74 with beige-brown python-pattern snakeskin", "hardware": "gold"},
 "CB":  {"spec": "The Central by Bag Brand in black: a slouchy, soft tote in smooth, gently creased black leather, wider than tall, "
                 "with two broad shoulder straps rising in one piece from the body's top corners; on one side a short chain of three "
                 "interlocking gold rings hangs from a leather tab; a small gold BAG BRAND logo low on the front. Its true size on a "
                 "person is shown in image 4.", "leather": "black", "hardware": "gold"},
}
SH = "the short shoulder handle only, about 2 cm wide (no long cross-body strap)"


def S(i, code, kind, title, scene, pose=None, strap=None):
    return {"id": i, "code": code, "kind": kind, "title": title, "scene": scene, "pose": pose, "strap": strap}


shots = [
 S("90T-01","90T","set","Reclining portrait","She reclines on one forearm on a low platform and raises the bag by its short handle with the other hand. Wide frame at floor level, chocolate satin slip dress, tobacco-brown backdrop, soft side light.","pose5-90T-01.jpg",SH),
 S("90T-02","90T","still","Vanity still life","The bag stands front three-quarter on a brushed-steel vanity beside a closed compact. A cream bounce holds the taupe tone; leave space to the left.",None,SH),
 S("90T-03","90T","set","Getting-ready mirror","She half-turns on a chrome stool, holding the bag in the near hand and a compact in the far hand. Direct view at waist height with a fragment of mirror and a soft flash.",None,SH),
 S("90T-04","90T","life","Apartment landing","She steps out of an apartment doorway, catching a friend out of frame, in a dark slip and loose cardigan, the bag on the near shoulder. Warm doorway light, three-quarter frame.",None,SH),
 S("90T-05","90T","life","Late train","She leans lightly beside a train carriage door in a chocolate slip and loose jacket, holding the bag against the near hip with its face clear. Cool overhead light, medium frame.",None,SH),
 S("90T-06","90T","life","Outside the venue","Beneath a venue marquee at night, she looks down the block, the bag held low by its short handle. Knees-up frame, direct flash, blurred pavement lights.",None,SH),
 S("90T-07","90T","life","Diner after midnight","She slides sideways into a vinyl diner booth; the bag rests on the seat beside her. Frame across the table with soft practical light and a clean front three-quarter view of the bag.",None,SH),
 S("90K-01","90K","set","Low mirror check","She squats in dark denim and a fitted tank, looking into a compact, the bag carried high on the shoulder over a light layer. Direct flash, low three-quarter view.",None,SH),
 S("90K-02","90K","still","Vinyl still life","The bag sits on a pale vinyl seat with one edge of a chrome frame in view. Raking light keeps the black leather, stitching and gold hardware legible.",None,SH),
 S("90K-03","90K","set","Curtain pull","She stands beside a charcoal curtain and pulls it open with the free hand, holding the bag by its handle against a silver-grey top. Waist-up frame, hard light from the opening.",None,SH),
 S("90K-04","90K","life","Club entrance","She turns back from a club doorway in a white tank and dark trousers, the bag on the near shoulder. Direct-flash medium frame against a dark doorway.",None,SH),
 S("90K-05","90K","life","Dance-floor edge","A shoulder turn toward a friend with ambient movement behind her; the bag stays sharp with flash. Frame from just below the hip up to the shoulders.",None,SH),
 S("90K-06","90K","life","Taxi curb","She steps off the curb holding the bag low in the near hand, its full silhouette against stonewashed denim. Street reflections, tall three-quarter crop.",None,SH),
 S("90K-07","90K","life","Coat check","She reaches for a coat ticket with the free hand while the bag rests visibly on the other shoulder. Tungsten practicals, tight forearm-to-hip crop.",None,SH),
 S("MB-01","MB","still","Steel still life","The bag stands front three-quarter on a brushed-steel block. Hard side shadow with a pale fill card defines the black silhouette. Leave room for web copy."),
 S("MB-02","MB","set","Between panels","She strides between staggered white wall flats in a blue shirt and charcoal tailoring, the bag beside the hip. Slight low angle, directional light."),
 S("MB-03","MB","set","Seated tailoring portrait","She sits edge-on to a low bench, the bag upright next to one knee, in a white blazer and dark trousers. Soft overhead light, medium crop."),
 S("MB-04","MB","life","Crosswalk","She walks toward camera on a city crosswalk in a blue shirt and charcoal vest, the bag carried on the near side and a coffee in the far hand. Overcast light, wide street frame."),
 S("MB-05","MB","life","Brass intercom","She reaches toward a brass building intercom while the bag hangs from the other hand beside a light cuff. Shoulders cropped out, warm reflected street light."),
 S("MB-06","MB","life","Shutter-side pause","She waits outside a steel shop shutter in a light shirt and dark leather jacket, the bag carried clear of the jacket. Mid-thigh-up frame in soft shade."),
 S("MB-07","MB","life","Window seat","She sits sideways at a city cafe with the bag on the bench near the window. Afternoon window light, a subtle street reflection, product-forward medium frame."),
 S("MR-01","MR","set","Across the back","She faces away from the camera with one elbow bent high and holds the bag across her back by its handles. Black draping, grey backdrop, a soft key that keeps the burgundy true.","pose6-MR-01.jpg"),
 S("MR-02","MR","still","Lacquer still life","The bag stands front three-quarter on a pale grey lacquer shelf, an off-white card behind it for separation, a narrow beam of light with neutral fill."),
 S("MR-03","MR","set","Tailored lean","She leans one elbow against a graphite wall flat in an ivory suit, holding the bag in the near hand. Hip-up frame, hard sidelight, the gold hardware clear."),
 S("MR-04","MR","life","Gallery arrival","She walks through a gallery doorway in an ivory blazer, carrying the bag at the near hip. Three-quarter frame, cool white walls, neutral fill."),
 S("MR-05","MR","life","City steps","She pauses halfway up broad stone steps and looks back, the bag hanging from lowered fingers, its outline separate against charcoal trousers. Late soft sunlight."),
 S("MR-06","MR","life","Hotel lift","She stands just outside a stainless-steel hotel lift, shoulder angled to camera, the bag on the near side. Overhead practical light, soft fill, vertical crop."),
 S("MR-07","MR","life","Bar booth","She sits turned toward a companion with the bag upright beside her on a dark bar booth seat. A neutral bounce lights the bag's front; close crop on hand and bag."),
 S("NO-01","NO","set","Plinth portrait","She sits side-on, the bag resting on a pale stone plinth beside her, one hand on its handle and the other in her lap. Soft light on a black printed sari.","pose2-NO-01.jpg"),
 S("NO-02","NO","still","Limestone still life","The bag stands upright on limestone with a partial fold of dark printed fabric beside it. Warm side light with neutral fill, a clear view of the opening and handle."),
 S("NO-03","NO","set","Lap-supported portrait","She sits three-quarter to camera with one hand on the handle and one supporting the bag's base on her lap, against an espresso-brown textile backdrop. Frame from the neck to the lap."),
 S("NO-04","NO","life","Reception entrance","She pauses just inside a wedding-reception doorway in a black patterned sari, the bag in the near hand at hip height. Warm lamps, vertical frame."),
 S("NO-05","NO","life","Back seat arrival","She turns toward an open car door in satin eveningwear, the bag held at lap height in one hand. A hint of passing street light, neutral fill on the bag."),
 S("NO-06","NO","life","Stair landing","She climbs an event stairway in a dark jewel-tone outfit, turning slightly at the landing with the bag in the near hand. Three-quarter frame, warm wall lights."),
 S("NO-07","NO","life","Courtyard conversation","She stands in profile talking to a softly blurred guest, the bag at waist level with its front visible. Evening courtyard practicals, tight frame from the shoulder to the waist."),
 S("NT-01","NT","set","Over-shoulder portrait","She sits sideways on a limestone bench, back to camera and turned away, the bag upright beside her hip. Plum draping, broad side light.","pose1-NT-01.jpg"),
 S("NT-02","NT","still","Textile still life","The bag stands upright on cream limestone with a single fold of plum cloth trailing away. Grazing light and neutral fill show the real snakeskin pattern."),
 S("NT-03","NT","set","Drape in motion","She stands beside a suspended fabric panel, adjusting her outfit with one hand while the other holds the bag. Muted aubergine palette, waist-to-knee crop."),
 S("NT-04","NT","life","Hotel drop-off","She steps from a softly lit hotel entry canopy into the lobby, hand-carrying the bag beside deep plum eveningwear. Three-quarter frame, the bag's front clear, restrained flash."),
 S("NT-05","NT","life","Dinner seat","She sits sideways at a banquet table with the bag upright on the adjoining bench. Warm table light and neutral bounce, framed from across the table."),
 S("NT-06","NT","life","Courtyard exit","She walks along a covered colonnade with the bag lightly swinging, its face visible mid-step against a dark dress. Wide architectural frame."),
 S("NT-07","NT","life","Reception hallway","She pauses to greet someone off-camera, the bag held forward at waist level, its base clear of her garment. Soft amber practicals, portrait crop."),
 S("CB-01","CB","still","Low-bench still life","The bag stands front three-quarter on a pale bench with headphones and keys beside it at believable scale. Window-shaped light, crop with copy space."),
 S("CB-02","CB","set","Window-seat portrait","She sits sideways in relaxed monochrome layers on a built-in window seat, the bag upright by the near thigh. Diffused daylight, wide frame."),
 S("CB-03","CB","set","Stepping through light","She walks across a patch of light in front of a matte wall flat, the bag on the near side, in grey trousers and a white layer for a clear outline. Low three-quarter frame."),
 S("CB-04","CB","life","Morning dog walk","She walks in an off-shoulder knit and relaxed trousers, a leash in the far hand and the bag on the near side. Oblique morning light, wide street composition."),
 S("CB-05","CB","life","Cafe pickup","She collects a takeaway coffee with the free hand while the bag is carried low against a light layer. Mid-thigh-up frame, cafe window light."),
 S("CB-06","CB","life","Airport lounge","She sits beside tall airport terminal windows in stone-coloured layers, one hand on the handle of the bag on the adjacent seat. Wide frame, soft daylight."),
 S("CB-07","CB","life","On the move","She walks along a city sidewalk checking a phone in the far hand, the bag on the near side against light trousers, parked cars softly behind."),
]
assert len(shots) == 49
json.dump({"bags": bags, "shots": shots}, open(os.path.join(H, "shots.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
print(len(shots), "shots written")
