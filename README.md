# ഒരു ചായക്കടയും ഒരു നാടും — Part 1 · 3D film build

Code-rendered 3D (Three.js in headless Chrome, SwiftShader), no Blender, no paid tools.
Script: his own MASS EDITION, 35 shots / 9 scenes (app chat, 2026-12-25 11:45 IST). Locked.

## Run it

    cd /workspace/chaya
    node render.js --mode still --still 4.4 --out /workspace/chaya/out/final
    node render.js --mode clip --fps 20 --dur 4.2 --out /workspace/chaya/out/shot1
    # clip can be split across calls:
    node render.js --mode clip --fps 20 --dur 4.2 --from 0 --to 34 --skipstill --noencode --out .../shot1
    # then encode:
    ffmpeg -y -framerate 20 -i frames/f%04d.png -c:v libx264 -crf 17 -pix_fmt yuv420p clip.mp4

Frame render cost on this box: ~7-9 s per 1080x1920 frame (software WebGL, 1 CPU).
First frame in a session includes ~5 s of shader compilation.

## Files

- `index.html` — importmap for three from node_modules
- `src/main.js` — renderer (ACES, sRGB, PCFSoft shadows), camera keyframes for Shot 1, post chain
  (Render → UnrealBloom → OutputPass → grade pass with vignette/grain), `window.__renderFrame(t)`
- `src/world.js` — village: terrain, mud road ribbon, puddles (sky-reflection shader), tea shop,
  8 houses, 30 coconut palms, grass/bush instances, distant ridge + tree silhouettes, mist sprites,
  rain (two instanced shader layers), rain veils, splash ripples, roof drip, warm ground spill
- `src/tex.js` — all textures generated procedurally on canvas (ground, bark, frond, planks,
  corrugated metal, mist, tree silhouette, ripple, sky equirect for the environment map)
- `render.js` — static server + puppeteer driver + ffmpeg
- `diag.js`, `gtest.js`, `g2.js`, `bisect.js` — debugging harnesses (toggle objects, hide by type)

## Camera (Shot 1)

Crane from 24 m above the treetops, 4.2 s, tilting down to the road and the tea shop.
`POS_KEYS` / `TGT_KEYS` in `src/main.js`.

## Known gaps

- Cast not built yet: needs rigged human GLBs (Quaternius CC0 "Universal Base Characters" sits
  behind an itch.io download flow that needs a real browser session; Mixamo needs an account).
  Shot 1 has no characters in frame.
- Surface detail is procedural only; no CC0 texture sets (bark/ground/metal) yet.
- Puddles and rain still read slightly graphic; ground is flatter than the reference scene.

## Next run (route a, per main 13:23)

1. Cast: poly.pizza blocks plain curl (403 Cloudflare) - use the cloud browser to download CC0 rigged
   GLBs (poly.pizza / KayKit / Quaternius GitHub mirrors). Need: Babu (shop owner), John (tall, dark),
   old man, four goons, 2-3 villagers. No facial rig expected: hold faces still, act with body + camera.
2. Real surfaces: Polyhaven CC0, already downloaded to ./tex (1k diff/nor_gl/rough):
   brown_planks_04 (shop walls, bench), corrugated_iron (roof), brown_mud (road/ground),
   palm_bark (trunks). Still want: terracotta roof tile, wet asphalt/ground with puddle roughness,
   palm frond alpha / tropical foliage, forest_leaves_02 diffuse (404 - pick another id).
   API: https://api.polyhaven.com/assets?t=textures ; files: dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<id>/<id>_<map>_1k.jpg
3. Framing: keep the crane, end lower and closer - shop/bench/bulb/wet road should fill the frame,
   palms framing the edges. Rework POS_KEYS/TGT_KEYS in src/main.js.
4. Perf: trim distant rain streaks, cap shadow casters beyond ~40 m, keep bloom at half res
   (already supported via ?fastbloom in main.js). Target under 3 s/frame at 1080x1920.

## Cast (added this run)

Source: Quaternius "Ultimate Modular Men/Women" packs, **CC0-1.0**, fetched as GLB from the GitHub
mirror https://github.com/trebeljahr/quaternius-showcase (`public/glb/modular_men/*.glb`), licence
table in that repo's LICENSES.md (modular_men_pack -> CC0-1.0, quaternius.com/packs/ultimatemodularcharacters.html).
No account, no itch.io, no Mixamo.

Files in ./models: modular_men_{Farmer,Suit,Casual2,Punk,Swat,Adventurer,Worker}.glb, modular_women_Casual.glb.

Rig: humanoid bone names Hips, Abdomen, Torso, Chest, Neck, Head, Shoulder.L/R, UpperArm.L/R,
LowerArm.L/R, Hand.L/R, UpperLeg.L/R, LowerLeg.L/R, Foot.L/R. No animation clips in the pack, so
everything is posed procedurally (src/cast.js `pose()`), and GLTFLoader sanitises names
("UpperArm.L" -> "UpperArmL") - the loader indexes both forms.

Materials: Skin, Hair, Eyebrows, Eye + outfit materials; `tint()` recolours them per character.

Style note: these are stylised low-poly game characters, not realistic-proportion film humans.

## Look pass 29 Dec (run 2) - stylised is approved, shop rebuilt as a Kerala tea shop

- Roof: clay_roof_tiles (Polyhaven, diff/nor/rough) on a 25 deg pitch, deep front overhang,
  ridge cap, eave fascia, wooden soffit underneath, two veranda posts + cross beam.
- Facade: open plank shutters either side of the serving opening, hanging snack packets on a
  wire under the eave, blackboard with real Malayalam chalk lettering (canvas texture,
  Noto Sans Malayalam: "chaayakkada", chaaya 8 / kaapi 10 / parippuvada 6), wet concrete step.
- Interior: two shelf rows of glass jars with metal lids and contents, lighter counter with a
  pale top, samovar, steel tumblers, warmer point light.
- Palms: frond alpha fixed (three.js alphaMap reads the GREEN channel, so the colour map cannot
  double as the mask), real frond diffuse drawn procedurally, 30 fronds per crown, three tall
  palms close to the shop so crowns break the roofline.
- Camera: crane now ends at shop + (8.8, 1.80, 7.2) looking at shop + (0.7, 2.45, 0.7), so the
  front, counter, board and wet road fill a portrait frame with palms across the top.
- Roof drip points got a soft sprite (they were square).

Still to do: puddle reflection quality, cast cloth/skin materials + head scale, perf trims
(distant rain streaks, shadow caster cap, half-res bloom), interior clutter.

## Cast materials pass (29 Dec)

- Clothing: matte (roughness 0.88, metalness 0), low env intensity and a fine woven-cloth normal
  generated in cast.js, so outfits stop reading as plastic.
- Skin: roughness 0.58, lower env intensity; tint() now matches material names by regex
  (Skin/Hair/Eyebrow variants), so skin and hair tints actually apply per character.
- Heads scaled 1.16x on the Head bone - they read too small at cinematic distance.
- SWAT goon dropped; cast is now Babu (Farmer), John (Suit), old man (Casual2), two goons
  (Punk, Adventurer), villager (Worker), village woman (women's Casual).

## Faces (29 Dec, later run)

`addFace(ch, opts)` in src/cast.js parents real features to the Head bone, in world space then
`head.attach(group)`: white eyeball + iris + pupil + a lid dome (rotates down to blink), angled
brows, a nose wedge, upper/lower lips with a dark cavity between them.
Drive with `ch.face.blink(0..1)`, `ch.face.mouth(open, shape)`, `ch.face.brow(raise, tilt)`.

Portraits: `portrait.html?c=john|babu|oldman|goon1|goon3`, rendered with
`node render.js --page 'portrait.html?c=john' --mode still --out out/john`.
The portrait page carries the six-step treatment: instanced detail, PBR surfaces, a real
mirrored-camera reflection plane on the wet ground, high-threshold bloom, warm additive shafts
from the bulb, ACES grade with cool shadows / warm highlights / vignette / grain.
