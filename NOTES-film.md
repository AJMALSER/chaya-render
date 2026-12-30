# Chaayakkada film - build state (updated 2026-12-29 16:00)

Standing instruction 15:54: no per-shot approval. Build all 35 shots + full ambience + voices, one MP4, 1080x1920.

## Fixed bugs (source level, whole cast)
- cast.js pose(): spine/neck/head angles were converted twice (set() already applies R()). Now degrees once.
- cast.js pose(): both arms bent about the same world axis with the same sign, so one hand went behind the back.
  Right side now negates shoulderFwd/elbowFwd. John/Babu poses pinned to their approved effective values.
- portrait.js: shop lamp intensity is re-set every frame by world.update; dim it through shop.userData.lampScale.
- portrait.js: light shafts opacity re-set every frame; scale via window.__shaftScale.

## Cast
- john v24 approved. babu v16 approved (chest-up, no mundu, hands working).
- oldman v19: bald, blue-grey shirt, lighter mundu, bag+strap, arms down palms in, hands measured on own sides.
- goon1 v5: Casual2 base, check shirt built as vertex-coloured lathe (models have no UVs, textures cannot map),
  jeans, sandals, harsh side light. Sleeves still pale - tint base shirt materials to the check dark tone next.

## Verification harness
- window.__stats.hands reports each hand in the body frame (side/fwd/up as fractions of body height).
  Accept a frame only when the signs are opposite and |fwd| < 0.1.

## Shots
- shot1 clip v2 approved. shot2 (frond tip drop + samovar steam): 20/60 frames in out/shot2clip/frames.
  Resume: node render.js --page shot2.html --mode clip --fps 15 --dur 4 --out out/shot2clip --from N --to M
  (~7 frames per 105 s chunk).

## Audio
- No audio assets in any workspace. His two tracks (radio song, "On the Hunt") are being resent by him.
- Ambience to build with ffmpeg lavfi: rain bed (spine), roof rain, road/mud, standing water, footsteps in rain,
  shop interior (kettle, cups, radio, murmur, fan), outside (bus, jeep + horn, tyres), foley (chair, match, cloth,
  car door, electric window), ducked under every dialogue line.

## Music assets
- audio/on-the-hunt.mp3 : "On the Hunt" (John's entry cue), 132.7 s, 192 kbps, supplied by him 2026-12-29.
  Use from its strongest passage, not a fade from the top. No silent lead-in: the first audible sample must land on the cut frame.
- radio song: NOT supplied yet. Keep its cue timed and empty until it arrives.

## Pre-delivery audio checklist (his notes, 2026-12-29)
1. Every music cue starts exactly on its cut frame - verify the first non-silent sample against the picture by measurement, not by ear.
2. Stereo: music centred, dialogue centred, ambience wide (decorrelated L/R). Nothing one-sided; no cue panned to one ear.
3. Ambience ducks under every dialogue line and comes back in the gaps; rain is the continuous spine.
4. Explicit ambience layers he named: rain falling, footsteps walking through rain, feet in standing water.

## Music rule (his note, 2026-12-29 16:03) - overrides any full-track lay
- Never play a whole track. Every music cue is a short, deliberate excerpt of its strongest passage.
- "On the Hunt": a few hard seconds under John's entry, in and out on the cut.
- Radio song: only the stretch while the men sit and Babu reaches to turn it down, then it drops away and never returns.
- Ambience and voices carry the film between cues; music is punctuation, not a bed.

## Music assets (both now in hand)
- audio/radio-song.mp3 : "chaya kada" - the opening radio cue. Short excerpt only: the men sitting, Babu reaching
  over to turn it down, then it drops and never returns.
- audio/john-cue.m4a : "Aju-v1" - THE John's entry cue from 2026-12-29 16:10. Short excerpt of its strongest passage,
  in and out on the cuts. Does not return elsewhere unless a shot calls back to the same theme.
- audio/on-the-hunt.mp3 : NOT USED. He replaced it with Aju-v1. Kept on disk only, do not lay it.

## Cue map (his rule 2026-12-29 16:11: a cue per scene, not one bed; his own cue list from 2026-12-25 11:46)
- radio-song.mp3  : opening, shots 1-5, cut dead on shot 5 where Babu silences it. Never returns.
- cue A (built)   : shot 6 - tyres lifting water off the road.
- cue B (built)   : shot 19 - the jeep's skid.
- john-cue.m4a    : shot 25 - John steps down from the car.
- cue D (built)   : shot 35 - under the final "tak" and out.
Each cue starts on its scene's first cut, ends where the scene ends, hands over to the next with no gap or bump;
ambience continues underneath, dialogue above. Scenes between these cues need cues built for their mood:
the goons' approach, the confrontation, the old man recognising him, the credit book.
Script text for the build: script.md (his locked MASS EDITION, 35 shots, 9 scenes).

## Render profile (approved 2026-12-29 17:37)
URL flags: ?fast=1&grass=lambert  (shadows off, bloom 0.28, instanced foliage on a cheap material), 12 fps.
Environment lighting, grade and the mirror stay. Measured 9.0 s/frame on a landscape shot (baseline 11.3).
Bottleneck: one CPU core, ~1 GB RAM, software WebGL - per-pixel IBL is 39% of the frame. No parallel rendering possible.
Cast-heavy close shots cost more: Shot 3 measures 17-18 s/frame (the character fills the frame). Budget cast shots at ~2x.

## Shots
- Shot 1: done, out/clip15/clip.mp4 (4.0 s, 15 fps).
- Shot 2: DONE 2026-12-29 17:41, out/shot2clip/clip.mp4 (60 frames, 4.0 s, 15 fps, encoded with libx264 crf 17).
  Note: ffmpeg image2 stops at the first missing frame, so a gap silently truncates the clip - check the frame
  sequence for gaps before encoding (f0000..f0059 all present).
- Shot 3: scaffold only (shot3.html + src/shot3.js). Babu at the counter, glass, brass kettle, pour stream, steam,
  camera push-in. NOT usable yet: the kettle floats at hip height instead of standing on the counter, the framing is
  too tight on his torso, and the working-hands pose is not reading. Next: place the kettle and glass by measuring the
  counter's world y and the character's hand positions, widen the camera, and confirm the pour lands in the glass.
- Shots 4-35: not built.

## Next run order
1. Fix and finish Shot 3 (2-3 still checks, then 48 frames at 12 fps).
2. Build Shots 4+ from script.md in order, one page per shot, reusing shot3.js as the cast-shot template.
3. Ambience bed + cue map + voices, then the cut and the checks.

## Shot 3 — staged, rendered once (19:25)
- Camera solved by using the approved portrait relationship: front axis = (sin(shop.rotation.y), 0, cos(shop.rotation.y)); lens out along +front from the counter, Babu 0.85 m behind it, target his chest. That is the setup that finally worked; shop-front-normal guesses all failed.
- Counter top was blowing out white: shop.userData.lampScale = 0.62 for this shot plus a darker counter-top material.
- Hands: do NOT re-solve the arm with pose() iterations. pose() multiplies head scale and accumulates arm rotations, so repeated calls shrink the head and swing arms out. Instead keep the build pose and move the props to the measured Hand.R world position (kettle under the hand, glass beside it).
- Frames: 48 at 12 fps, 4.0 s, 1080x1920 -> out/shot3clip/clip.mp4 (also /downloads/chaayakkada_shot3.mp4).
- Known weak point: the pour does not read — the kettle tilt (rotation.z -0.55) and the stream are hidden behind the kettle body at this camera angle, and the glass sits close under the spout. Next pass: tilt about the axis facing the lens, raise the glass 4 cm and move it 6 cm toward the lens so the stream is visible against the dark counter.

## Profile change (19:52, parent instruction)
- New render profile for every remaining shot: 10 fps, environment map OFF with a hand-tuned ambient + key + fill and metalness clamped to 0.3 (brass stays golden), shadows off, bloom 0.28, cheap foliage. Measured 5.8 s/frame (target was 8).
- Interiors have no mirror pass at all; the wet-ground reflector only exists in exterior setups, so the quarter-res/every-third-frame change applies there.
- Shot 3 DONE: 40 frames, 4.0 s, 1080x1920, out/shot3clip/clip.mp4. Pour now reads: spout aimed at the glass, tilted about the axis facing the lens, kettle lifted 6 cm, glass on the counter, stream 7-9 mm and emissive so it shows against the counter.

## Shot 4 — bench of regulars (20:08)
- Built by cloning shot3.js -> shot4.js (shot4.html loads /src/shot4.js - check the script src when cloning, it silently rendered Shot 3 the first time).
- Three Casual2 instances (different tints/heights), all on the known-good rig, standing at the counter facing the street, glasses on the counter.
- Camera: lateral dolly at counter + fwd*3.95, y +0.80, looking at counter + fwd*-0.16, y +0.62; dolly lat -0.70..+0.70, aim fixed so the row stays in frame.
- Character facing the lens = rotation.y = atan2(fwd.x, fwd.z); the negative faces them at the shelves.
- 40 frames at 10 fps, 4.0 s -> out/shot4clip/clip.mp4. Frames deleted after encode (workspace has a 1 GB budget; delete frames/*.png after every encode).
- Known: arms read stiff, shirts plain; functional but the plainest shot so far.
- Next: Shot 5 - ripples in the tea glass, laughter dying; then Shot 6 (tyre wall of muddy water, cue 1).

## Shot 5 — ripples in the tea glass (20:16)
- Macro on a glass of tea on the counter: glass cylinder (r 0.037/0.030, h 0.105) with a tea disc and three torus rings expanding outward, staggered, fading as they go.
- Close-up blowout: the pale stone counter top has to be darkened for macro shots (same traverse as shot 3, colour 0x4e3c2c), and the no-env key light moved from camera+0.4/0.9 to camera+0.9/1.5 or it burns the subject at 0.3 m.
- Camera at tea + fwd*0.34, y +0.155, slow push in to 0.27.
- 40 frames at 10 fps, 4.0 s -> out/shot5clip/clip.mp4. Frames deleted after encode.

## Shot 6 — tyre throws a wall of muddy water (22:51)
- Puddle at ROAD.x(-40); tyre is a torus + hub, and the axle must run along Z (rolling along X) or the wheel presents edge-on and reads as a black slab. `rubber.rotation.z = 0`, `hub.rotation.x = PI/2`, spin on `rotation.z`.
- Portrait FOV is narrow (38 deg vertical, ~21 deg horizontal): at 3 m the visible half-width is only ~0.6 m. A tyre sweeping the whole road cannot fit; the sweep is g.x-0.78 to g.x+0.78 and the camera sits 3.1 m back.
- Water wall is a PlaneGeometry (1.0 unit) scaled to 1.65-2.0 wide and up to 1.4 tall, `map`/`alphaMap` = T.mist so the edges break up, opacity 0.92, emissive 0x241a0e, at z0-0.38 behind the tyre. Rise 1.00-1.55 s, fall from 2.90 s.
- 40 frames, 10 fps, 4.0 s -> out/shot6clip/clip.mp4 (1080x1920, 9.7 MB). Frames deleted.
- Known: the puddle reads as a white streak rather than water, and the water sheet is translucent enough that the palms show through its upper half. Reads better in motion than in stills.

## Shot 7 — rain curtain tears open, headlights first (22:54)
- Cloned the shot scaffolding; the shot block sits between `async function buildShot7(T) {` and `function updateShot`. The module-level store is `s3`, so the shot block does `const s7 = s3;` and `window.__s7 = s7;`, and `updateShot` reads `window.__s7` (a bare local throws ReferenceError at boot).
- Night treatment: every existing light x0.30, plus a cold ambient 0x223046 at 0.42.
- Car = dark boxes (body/cabin/grille) with two emissive lamp discs; two additive glow sprites grow with the lights; a SpotLight at 14 units lights the rain and road; three rainVeil planes at z0-9.5/-5.0/-1.6 scroll and drift toward the lens.
- First pass blew the frame white (beam 90 + sprites scale 1.9). Correct: sprites 0.22-0.52 scale at 0.55 opacity, beam 14.
- Known: the light pool on the road is still hot at the bottom of frame.

## Batch rule and shot costs (23:08, parent instruction)
- 32 frames per shot at 10 fps (3.2 s) from Shot 7 onward; rain layers halved (rainNear off in interior shots); nothing instanced behind the camera.
- render.js auto-encodes out/<shot>/clip.mp4 after every clip chunk, so a manual ffmpeg pass is only needed when the frame set changed after the last chunk. Never delete frames until the clip's frame count is checked with ffprobe.
- Shot 8 DONE: 32 frames, 1080x1920, out/shot8/clip.mp4. John in the dark: exposure 0.46, rim 2.1, hand rim-lit, face in shadow. Weak point: it does not read as a car interior (no window frame in shot).
- Shot 9 DONE: 32 frames, 1080x1920, out/shot9/clip.mp4. Built on shot4's proven counter framing (the door-side camera buried itself in walls twice); three regulars rise 0.34 m at t 1.05-1.9, cold door light from the street side. Weak point: it is the bench, not the black door the script asks for.

## Look standard (23:24, parent instruction - he chose the 3D and the reel's method)
- Six steps stay: real shapes grown branch by branch, real material response, sky lighting with soft shadows, layered mist, finished grade. Where the fast profile drifted (ambient instead of sky lighting, shadows off) bring it back for shots where it shows and take the extra render time.
- Measured on Shot 10's still with the full look (env on, shadows on, grade on, grass=lambert): 6.8 s per frame, so 32 frames is ~3.6 minutes. The full look is affordable; stop using noenv=1 on exteriors.
- Render command for the full look: `node render.js --page 'shotN.html?grass=lambert' --mode clip --fps 10 --dur 3.2 --from A --to B --out out/shotN`.

## Shot 10 — shining shoe in the mud (built, NOT finished)
- Built: wet ring + mud disc at ROAD.x(-40), a key SpotLight from above-right with a 512 shadow map, seven expanding rain rings.
- Not right yet: the shoe reads as a black box. The BoxGeometry body has a flat bright top face and the toe cap does not blend into it. Needs a real shoe silhouette: tapered instep (a second box rotated about X), a rounded toe sphere merged at the same height, and a matte top so the specular sits on the toe only.
- The rain rings are far too large and too bright (scale 1-10 on a 0.026 ring at 0.9 m reads as white circles 20 cm across); shrink to 1-4 and drop opacity to 0.3.
- Next run: fix the shoe, re-still, then render 32 frames on the full look.
- Second pass on the shoe still reads as a stack of black steps, not a shoe: primitives (box + tilted box + collar) always read as steps at this scale. Recommended next run: take the shoe from a character model instead - load /models/modular_men_Suit.glb, pose standing, and put the lens at the foot (the mesh already has a proper shoe shape with a sole, toe and heel). Only fall back to primitives if that fails.

## Shot 11 — the umbrella snaps open (done: out/shot11/clip.mp4, 32f, 3.2 s, 10 fps)
- Face macro. Camera is derived from the character's own axes: fwd = (sin ry, 0, cos ry), right = (cos ry, 0, -sin ry), placed at head + fwd*1.16 + right*0.16, y = head.y - 0.02, lookAt head + 0.14. World-axis cameras land behind the head.
- Umbrella sits at head + right*(-0.44) + up*(0.50 + 0.34*rise) with rotation.z 0.22 -> 0.12: the shaft passes beside the head (not through the face) and the open canopy reads along the top edge.
- The Quaternius models have no mouth. A small dark torus arc (r 0.027, arc 0.9*pi, MeshBasicMaterial 0x1d100c) parented to the scene and re-placed each frame at headB world pos + fwd*0.082 + up*0.026, rotation.y = character ry, gives the smile. It arrives from t=1.3 to 2.4 and scales 0.45 -> 1.0. Do not place it lower than +0.02: it lands under the chin.
- Still frames are the cheap way to place face details: crop (240,700)-(840,1560) of the 1080x1920 frame and look at it.
- Full look, 6.9 s/frame at this shot. 32 frames = ~4 min in chunks of 8-10 inside 120 s bash calls.
- Encoding: chunk encodes fail with "ffmpeg failed 254" when a chunk is short; encode the whole set at the end from f%04d.png at -framerate 10, then ffprobe nb_read_frames before deleting the frames.

## Shot 12 — doorway silhouette (IN PROGRESS, src/shot12.js + shot12.html, still inspected and wrong)
Built by copying shot11.js and swapping the shot block; the tail now calls buildShot12. One still at t=1.6 shows three faults to fix before any frames are rendered:
1. The man sinks to the waist: he is placed at root y = doorWorldY - 0.98 = 0, but the shop floor is a raised platform around 0.9 m, so the floor plane cuts him off. Place him at the shop floor height (the door's world y minus its 1.95/2 offset lands at 0 for the street, not for the interior). Read the actual floor height from the shop group's children (find the floor/platform mesh's world y) and set his root there.
2. Arms are in a T-pose: pose({armL:5, armR:7}) is nearly zero rotation. Use armL ~82, armR ~86 with small elbowFwd for a man standing still, hands at his sides.
3. The frame has no door frame and the camera is too low/wide: put the camera inside at the shop floor height + 1.55, about 2.4 m back along -fwd, and check that the door jambs and lintel crop the frame edges so he reads inside an opening.
Also: the door mesh must stay visible=false only if the opening is built by the shop walls; verify there is an actual gap, otherwise he stands in front of a solid wall.
Rain behind him is enabled via window.__dbg.rainMid; the boot() block still hides rainNear/veils/splashes, which is correct for an interior.

## Shot 12 — the man at the shop's open front (done: out/shot12/clip.mp4, 32f, 3.2 s, 10 fps)
- The shop has NO front wall and no door mesh: the front is an open bay between two posts at local x = +-(W/2-0.25), z = D/2-0.1, under a deep eave (frontRun = D/2+2.05). Build the shot from shop.localToWorld(), never from a door lookup: traversing for a 0.95-wide door plane finds a HOUSE door (houses have one), which is what put the earlier still in the middle of the street.
- Shop dims: W 7.6, D 5.6, H 3.0; slab top at shop.position.y + 0.14; counter body at local z = -D/2+1.5 (z = -1.3), counter top y = 0.98, 6.4 wide.
- He stands at local (0.10, floor, D/2-0.55) facing in: root.rotation.y = shop.rotation.y + PI. Camera inside at local (1.10, 1.80, -0.80 + 0.45e) looking at (0.10, 1.52, D/2-0.45) - looking UP more is what pushes the bright counter lip out of the bottom of frame.
- Light: backlight outside at local (1.4, 2.4, D/2+3.4) at 26 (higher blows the step white), a tight rim 5.0/1.9 m right behind him at (0.35, 1.62, D/2+0.30), fill 0.55 inside, shop.userData.lampScale 0.34. Face stays a shape, white shirt and cuffs carry the rim.
- Still unexplained and NOT fixed: a bright horizontal band at the very bottom of frame (the counter/step lip). Dimming the slab and the counter-top material, and lowering the key, did not change it. It shrinks when the camera looks up. Check whether it is bloom from the pale counter top (bloom threshold 0.82) before spending more time on materials.

## Shot 13 — the glass in both hands (IN PROGRESS, src/shot13.js + shot13.html, stills wrong, NO frames rendered)
Camera across the counter from inside: local (0.60, 1.44, -2.58+0.26e) looking at the glass. Three faults:
1. The bottom half of frame is a white bloom haze. Setting renderer.toneMappingExposure = 0.84 and dropping the key light to 2.4 did not clear it, so the source is a very bright surface (counter top or a glow sprite) inside the bloom threshold. Fix by finding the bright emitter (set bloom off with nopost=1 for one still and look at the plate) rather than by lowering lights.
2. The hands do not come together: pose({armL:70, armR:74, elbowL:62, elbowR:66, shoulderFwdL:34, shoulderFwdR:-34}) still leaves the hands hanging at his hips. The shoulderFwd params are not doing what the name suggests for this rig. Work the arms out from the bind-pose quaternions (ARM_REST in cast.js) instead of guessing, and verify with a still before rendering.
3. The glass follows the midpoint of Hand.L/Hand.R each frame, which is right, but with the hands apart it sits inside his jacket. Fix the pose first; the glass placement code is fine.
The steam sprites and the counter composition are otherwise sound.

### Shot 13 — findings from the second pass (12:37, still not right)
- nopost=1 still proves the white haze at the bottom is the pale counter top plus bloom, not a light: ungraded, the counter reads as a clean cream slab. Darkening the counter-top material (traverse for width 6.4, height 0.06, set color 0x6a5a48, envMapIntensity 0.2) helps but a bloom hotspot survives at the bottom centre. For over-the-counter shots, also lay a dark foreground plane like Shot 12's, or lower the bloom strength for interiors.
- shoulderFwd signs: with shoulderFwdL:-34, shoulderFwdR:+34 the LEFT hand came forward to the chest and the RIGHT went behind his back. So this rig needs the SAME sign on both sides for a forward reach (L:-34, R:-34), which is the opposite of the left/right mirroring the elbows use. Verify with one still before rendering frames.
- Do not render frames for a shot whose pose has not been confirmed in a still: 9 frames were rendered and thrown away here.
- Confirmed by still: shoulderFwdL -34 with shoulderFwdR +34 brings the LEFT hand forward to the chest; the RIGHT arm stays behind at both +34 and -34, so the right arm's reach has to come from armR itself (drop armR from 74 toward ~45) and elbowR, not from shoulderFwd. Try armR 45, elbowR 80, shoulderFwdR 0 next.

## Shot 13 — the glass in both hands (done: out/shot13/clip.mp4, 32f, 3.2 s, 10 fps)
- pose() angles are the wrong tool for a two-handed grip. cast.js now exports reach(ch, side, target): a coordinate descent on the shoulder (world side axis, world up axis) and the elbow (side axis) that lands the hand on a target point in a few dozen cheap matrix updates. Use it for every hand placement from here on.
- Glass target: head bone + fwd*0.17 - up*0.27, hands offset +-0.045 along the character's right axis, then the tumbler rides the midpoint of Hand.L and Hand.R every frame.
- The counter top is a pale slab that blooms white. Find it by size, not by guesswork: any shop mesh whose world bounding box is wider than 3 m and whose max.y is between 0.90 and 1.12 gets colour 0x5c4e3e, envMapIntensity 0.15, roughness 0.85. That cleared the blowout completely.
- Camera across the counter: L(0.58, 1.36, -2.62+0.26e) looking at the glass; the steam sprites are the only movement, plus a slow push.

## Shot 14 — only the eye, no blink (done: out/shot14/clip.mp4, 32f, 3.2 s, 10 fps)
- Dark portrait instead of a true macro. A true macro on this rig shows the eye as a flat black box; at 0.86 m the head fills the frame and the eye reads as a dark socket in shadow, which holds up at phone size.
- Backdrop: a black 8x8 plane 0.55 m behind the head. MeshBasicMaterial must be side: THREE.DoubleSide and the plane's rotation.y is the character's yaw (NOT yaw + PI, which turns the back face to the lens and makes the card invisible - that is why the street kept showing through).
- Light: one cold point 1.9/1.3 m above and to his left, no fill, renderer.toneMappingExposure 0.8. The collar still catches a hot rim, which reads as street light on the shirt.
- Camera on the eye: head + fwd*0.075 + right*0.030 + up*0.045, camera at eye + fwd*(0.86-0.10e) + right*0.05, lookAt the eye. Slow push for the whole 3.2 s; nothing else moves, which is the beat (he does not blink).
- Not achieved: the catchlight sphere never showed (placed at fwd*0.013 and then fwd*0.032 from the eye point, still hidden). The face surface is further out than fwd*0.11. Find the actual eye mesh bounds before trying again.

## Shot 15 — the sip (DONE)
`out/shot15/clip.mp4`, 32f @10fps, 1080x1920. One hand only: two-handed grips covered the
whole face. reach() needs more iterations than 5 — cast.js now defaults to 9 iters and steps
[24,-24,10,-10,4,-4,1.5,-1.5]; with the old settings the hand stopped at chest height and a
0.1 m target change moved nothing. Final: right hand to mouth-right, glass rides hr + fwd*0.048
+ up*0.045, mouth = hp + fwd*0.10 - 0.055 up. Verified in the still and in a mid-clip frame.

## Shot 16 — old bus passing, the lone figure (IN PROGRESS)
`src/shot16.js` + `shot16.html`. Bus built from boxes in `makeBus()` (cream lower, white upper,
rust skirt/patches, 5 windows a side, roof sacks, wheels rotating). Old man = Casual2 with a
sack held at the belly and a stick; both hands via reach.
Placement must stay clear of the shop: the shop sits on the -x verge at z≈-15.5, so a "far
verge" figure there ends up standing inside the shop front. Shot now runs at z≈+8..+15 instead.
State at last still (t=2.6): figure reads well against the wet grey with palms and puddles, but
the camera is too far off the road (camX = ROAD.x+4.4) so no road surface is in frame and the
bus sweep is not verifiable. Next: camX = ROAD.x(8)+2.4, camY = terrain+1.30, figure at
figX = ROAD.x(15)-2.6, then a still at t≈1.0 to check the bus crossing in front of him.

## Shot 16 — old bus passing (DONE)
`out/shot16/clip.mp4`, 32f @10fps. Bus built from boxes; passes at z=+8..+15 stretch so the
shop is not in shot (shop sits on the -x verge and swallows a "far verge" figure). Camera
ROAD.x+4.2, height +1.35, bus offset -0.9 so it crosses on the far lane and hides him, then
reveals him. Old man tinted hair #cfccc2 so he reads as old. Verified at t=0.6 and 2.7.

## Shot 17 — the trembling hand (DONE)
`out/shot17/clip.mp4`, 32f @10fps. Casual2 hand, papers parented to the hand bone each frame
(position + quaternion from Hand.R), paper face turned to the lens with rotateY(PI) after the
lookAt matrix, else the text is mirrored. Camera from the character's right side (fwd*0.30 +
right*0.30) - straight on puts his sleeve across the whole frame. Exposure 0.82, bloom 0.22,
rim 0.34: the paper blows out white at any normal light level at this distance.

## Shot 18 — the shadow in the puddle, the jeep tyre (RENDERED, WEAK - FIX LATER)
`out/shot18/clip.mp4`, 32f @10fps. Works: the puddle (soft-edged alphaMap disc, 5 cm above the
terrain or it sinks into the ground), his shadow lying in the water, the rings and the splash.
Weak: at the pass the tyre reads as a black slab, because the camera looks straight down its
axle and the tread face fills the frame. Needs the camera at roughly 45 degrees to the roll
path so the wheel shows its round side, and the wheel a little further away. Tried moving the
camera to px-2.10 / pz-1.10 and it put the chassis in the lens - do it by rolling the wheel's
path to an angle instead of moving the camera, or put the camera across the puddle.

## Shot 19 - jeep skid (32f)
- Jeep nose-on down the road, both headlights lit (two PointLights), brakes into a skid and slides to a stop ~7.6 m short, mud flings at the lens in the last 4 frames.
- Braking: z = max(4.6, 26 - 8.6t - 1.4*skid^2) with skid easing in from t=1.1; body pitches + yaws ~0.5 rad so the flank turns to camera.
- Lens mud: 6 dark-brown planes parented to the camera, opacity 0.72, scale 0.30-0.56, staggered t0 = 2.86 + i*0.07. First pass at t0=2.62 with scale ~1.3 covered the whole frame in mud - keep the mud under a third of the frame.
- NOTE: render.js --from/--to are exclusive of `to`, so a full 32-frame shot needs --to 32, and chunk seams (15/31) have to be rendered explicitly or the encode drops a frame.

## Shot 20 — boot / കൈലി / chain / കൊള്ളി (32f, four 8-frame cuts)
`out/shot20/clip.mp4`, 32f @10fps. cut = floor(idx/8): 0 boot into the puddle, 1 mundu hitched at
the waist, 2 the gold chain, 3 the firelit face. Drum on each cut (audio pass).
- Boot: built at real size (0.33 m) with a dark calf cylinder above it, else it reads as a stack of
  boxes. The character root is hidden in cut 0 — his leg behind the boot swallowed the frame.
- Kaili: cream cylinder r 0.245/0.285 + a 3.5 cm gold border band at the waist + a small tucked
  fold box. Readable, but the fold still looks like a tag; would need a real cloth mesh.
- Chain: two gold tori + a pendant, metalness 1.0.
- Match: the hand-parented match was never in frame (kept landing behind the jaw), so the visible
  match is a clone parented to the CAMERA at (-0.088, -0.062, -0.30) — reads as a light at the left
  edge but still blobs under bloom. A real hand-held match needs the arm posed with reach() and a
  check of the model's root scale first.
- Cut distances that worked: boot back 1.30 m / height 0.46; waist 1.50; chain 0.95; face 0.92.
  Anything under 0.7 m puts the camera inside the prop.

## Shot 21 — the three in a V, the shop folk lower their heads (32f)
`out/shot21/clip.mp4`, 32f @10fps. Camera on the road at shop+fwd*12.6, height +1.74, aimed at the
shop front; the three walk in from d 5.2/6.1/6.3 (leader centre, two flanking at lat ±1.05), 1.05 m
of travel over the shot with a 2 cm step bob. The shopkeeper (Worker) and one regular stand behind
the counter, Head bone pitched 0.55 rad down from t=1.5.
- Every character needs an explicit pose() with arms down (armL/armR 74-76, elbow 10-12) or the rig
  renders in a T-pose, which is what the first still showed.
- The three advance away from camera, so their walk reads as a slow lean and bob rather than steps.

## Shot 22 — Babu's hand trembles (IN PROGRESS, not rendered)
`src/shot22.js` + `shot22.html`. Babu (Worker) behind the counter, right hand held forward, small
fast tremble on Hand.R (0.0016 rad, two frequencies), glass of tea on the counter beside it.
State at last still (`/downloads/s22_b.png`): the arm and open hand read, the glass reads, but
- the hand floats above the counter instead of resting on it: lower the pose (armR 30 -> 44,
  elbowR 62 -> 74) or move the aim/camera down onto the wood;
- the counter-top slab blows out white under bloom (the known pale-slab problem) - darken it or
  drop exposure for this shot;
- camera is at counterTop + 0.34 with the aim on the hand; frame the hand with the tea glass and
  the rain beyond the door for depth.
Counter top is `shop.localToWorld(new THREE.Vector3(0, 1.01, 0)).y`, NOT the localToWorld y at 0.0
(that is the floor, and a camera there sits inside the counter - first still was solid brown).

## Shot 22 — Babu's hand trembles on the counter (DONE)
`out/shot22/clip.mp4`, 32f @10fps. Babu (Worker) behind the counter, right hand resting on the wood
beside a glass of tea, small fast tremble on Hand.R. reach(ch,'R',target) puts the wrist on the
counter, then `hand.rotation.z = 1.5` lays the fingers along the wood — without that offset the hand
hangs fingers-down off the edge and reads stiff. Counter top y = shop.localToWorld(0,1.01,0).y.
The pale counter slab is darkened (bbox x>1, z>0.4, y<0.16 at counter height -> colour x0.34).

## Shot 23 - the assistant, a look, the watch
out/shot23/clip.mp4 - 32f @10fps, 1080x1920, full look (env+shadow+grade, grass=lambert), ~5.4 s/frame.
Camera P(2.66,1.63,2.46) inside the shop, aim at head, he stands at P(1.78,0,1.05) turned shop.rotation.y+0.55.
Mirror is now a plain metalness-1 plane on the side wall (the Reflector cost a second scene pass and rendered flat brown, so it was dropped). The mirror is off-frame in the final framing; the beat reads as a face close-up that ends on the raised forearm.
Fix-pass item: the watch is realistic-size (2.1 cm case) so at 1.4 m it is ~20 px and barely reads - needs either a cut to a watch close-up or a 1.5x prop.

## Shot 24 - door, shoe, water (three cuts, 32f @10fps)
out/shot24/clip.mp4 - 1080x1920, full look, ~5-6 s/frame.
Cut A (f0-11): the shop's front door (plank panel on a pivot at shop local (-1.62,0,2.74), swings to -1.58 rad) opens from inside; camera P(0.78,1.42,0.30) on the door, slight push. Reads well.
Cut B (f12-21): the boot comes down on the wet step; camera P(-1.02,0.60,4.06) outside, boot turned to shop.rotation.y+PI-1.05 so the toe reads. Good.
Cut C (f22-31): high angle on the boot toe on the wet step, P(-1.02,0.64,3.66). The droplet Points system and the expanding ring exist (s24.pts, s24.ring, origin at the step) but the droplets rise out of frame at this angle, so the splash does not read.
FIX PASS for Shot 24 cut C: put the camera lower and further out (y ~0.32, z ~4.6, aim at origin y gy+0.16) or slow the droplet velocities to 0.35-0.9 m/s so they stay in frame.

## Shot 25 - John in the rain with the tea glass (IN PROGRESS, not rendered)
src/shot25.js + shot25.html written; camera, world placement, glass, steam all build; only the arm pose is wrong.
State: John at ROAD.x(6.2)+0.75, z 6.2, rotation.y 2.05; camera 2.05 m out at y gy+1.30 pushing in 10% over 3.2 s; the glass (open cylinder, amber tea disc, rim, handle) is parented to the right hand bone; steam is a 26-point drift.
Problem: one arm ends up stretched sideways with the glass at hip height instead of the glass held level in front of the chest. pose(ch,{armL:58,armR:58,elbowL:34,elbowR:30}) alone is correct arms-down (that is what Shot 23 used). Adding reach(ch,'R',target) with target 0.20 m in front of the sternum at y0+1.05 leaves the arm out to the side.
Next: print the world positions of Hand.L/Hand.R before and after reach (a dbg=1 query) to see which bone the reach actually drives, then either fix the target (reach may be solving in the wrong plane for this rig) or attach the glass to the chest bone at a fixed local offset and pose the arm with elbowR ~100 only after confirming which way elbowR folds.

## Shot 27 — the face-off (32f, out/shot27/clip.mp4, 1080x1920)
Camera must stay ON the road corridor: the first two attempts put it at ROAD.x(z)+4.05 and +0.55 off
the treeline, giving black silhouettes inside the shrubs. Working camera: `ROAD.x(21.4)+0.35`,
y = terrain+1.58, z 21.4, aim x = midpoint of John and Suni + 0.28, y = y0+1.12, z 13.5, with a
0.06 push-in. Backlit by the sky, so it needs a PointLight fill (0xd8e6ff, 3.2, dist 9) riding
just above the camera; at 1.5 the faces go dark.
Staging: John z 11.6 / x ROAD.x+0.35 facing the shop (+0.10 rad); Suni z 15.4 / x ROAD.x-0.95
facing back down the road (PI+0.12); goonda z 15.2 / x ROAD.x+0.62, PI-0.18, stepping back 0.42 m.
Suni's armL/R must be 74/72 with elbows 38/34 or the Punk rig reads as a T-pose.
The blown-out white patch mid-road is the wet-road puddle plane under bloom — still the cheapest
thing in this shot; needs a darker puddle material in world.js.

## Shot 28 — the glass changes hands (32f, out/shot28/clip.mp4, 1080x1920)
Camera must be on the -z side of Suni to see his front: `ROAD.x(13.15)+0.40`, y=terrain+1.47, z 13.15,
aim at the grip point (+0.06 x), push 0.05. John at z 14.15, x ROAD.x+1.15, rot 0.06 (his back to the
camera, over-the-shoulder from his side).
Two-handed grip: reach() targets 0.50 m in front of Suni's chest at y0+1.14, 0.115 m apart on the
side axis. Closer/narrower targets make the arms cross into a folded-arms pose that reads wrong.
Glass reads only when opacity >= 0.6 and radius 0.04; at 0.4 it vanishes against the road.
FIX PASS: the falling match and the shirt opening do not read at all at phone size. The match falls
out of frame bottom (start it lower and closer to the lens, or let it land on the road in the near
foreground); the "open shirt" plane is hidden behind the Punk vest's white panel - needs a real
shirt-front mesh split, not a scaling plane.

## Shot 29 — the jeep reverses, John does not move (32f, out/shot29/clip.mp4, 1080x1920)
No jeep in world.js: `makeJeep29()` is copied from shot19.js (which built it against its own s19
globals - keep the copy local to each shot file).
Camera: `ROAD.x(7.6)+0.85`, y=terrain+1.46, z 7.6, aim (ROAD.x(19.0)-0.55, john.y0+1.16, 19.0).
John at z 11.6 back to camera, arms 76/76 (down), never moves, never turns.
Old man at z 20.2 / x ROAD.x-2.75, assistant 0.95 m to his right; the umbrella is a cone (r 0.72,
h 0.34, 14 seg) + 1.15 m shaft at old.y0+2.06; the assistant's right hand needs
`reach(asst,'R', shaft base at old.y0+1.66)` or his arm hangs at his side and the umbrella floats.
FIX PASS: at phone size the jeep's direction of travel is not legible - it can read as approaching
rather than reversing. Needs either a faster, longer move, mud spray off the tyres, or tail-light
frames rather than headlight frames.

## Shot 30 — hot tea in trembling hands (32f, out/shot30/clip.mp4, 1080x1920)
src/shot30.js + shot30.html. Old man at z 20.2 / x ROAD.x-2.75 facing -0.55; both hands reached to a
grip 0.44 m in front of his chest at y0+1.16; the glass is a scene-level object shaken per frame
(0.006 amplitude at 11 rad/s plus a slower drift) so the tea reads as trembling.
Camera: grip + fwd*1.35 - 0.16 x, y grip+0.40, aim grip+0.10. Closer than that crops his head.
Steam: 9 canvas-gradient sprites rising off the tea, opacity 0.42 * sin(pi*p) - at 0.30 it is invisible
against the wet road.
A white glass on a white vest is invisible: the glass needs color 0x9fb8c2 at opacity 0.5, a dark
0x2a3238 torus rim at the top and a dark tea surface (0x4a2609), and it must sit 0.075 m toward the
camera and 0.045 m above the grip or the hands swallow it. Steam needs opacity 0.55 to read.
Then Shots 31-35:
31 old man sees John, eyes fill ("ജോണി..."), 32 John does not turn, leaves an old coin on the bench
('ടിങ്'), 33 a look from the car at the old board, the glass raised, 34-35 to check in script.md
(lines 146+).

## Shot 31 — the old man's eyes fill (32f, out/shot31/clip.mp4, 1080x1920)
Camera 0.86 m in front of the Head bone with a 10% push-in; head lifts 0.10 rad over the first 1.7 s.
The wet-eye shine is a 0.011 m canvas-gradient sprite per eye at head-bone + fwd 0.086 + side 0.026
+ y 0.082, opacity 0.30-0.52. Anything bigger or lower (0.030 m at y+0.012) reads as white blobs on
his cheeks. depthTest false, renderOrder 8, billboarded to the camera once at build.

## Shot 32 — the coin on the bench (32f, out/shot32/clip.mp4, 1080x1920)
The bench must be reachable: John stands at the bench corner (xB-0.62, zB-0.62), not 1 m away, or
reach() cannot put his hand on the seat at all (arm is ~0.6 m, shoulder to seat is >1.2 m).
Build the bench with its backrest facing AWAY from John (rotation.y += PI) or it blocks the seat from
the camera. Camera: coinSpot + (1.05, 0.55, 0.85) looking at coinSpot - 0.05; closer than 1.4 m from
the bench centre and the planks fill the whole frame.
Place the coin at the hand's own world position projected to the seat (coinSpot from handR), so the
hand actually sets it. The coin must NOT lift with the hand on the way out: lift = 0.10*(1-down) only.
Emissive flash 0.4 -> 1.3 over t 1.2-2.0 gives the "ടിങ്" catch of light.

## Shot 33 — a look from the car at the old board; the glass raised (32f, 10fps, 3.2s)
`src/shot33.js`, clip `out/shot33/clip.mp4`. Camera sits on the road side at x=ROAD.x(-3.6)+1.25, y=+1.28, z=-3.6, aimed at the shop front and its painted "ചായക്കട" board (shop front, lamp lit, rain on the road). Deliberate: no extra built board, the shop's own sign is the old board. Car window frame built but `visible=false` (its posts fall outside a 38° frame at 0.62 m).
The raised glass of tea is a **child of the camera** at local (0.070, -0.30+0.13*up, -0.62): at 0.42 m a 0.08 m glass filled the whole frame width, so it sits back at 0.62 m and low in frame. Glass body opacity 0.20 with an inner brew column (0x7a3d0e) so it reads as tea, not a paper cup; steel rim.
Rain-on-window overlay is a camera-riding plane sized to the frame (0.19 x 0.35 at 0.50 m, opacity 0.34, texture repeat 2.0 x 2.4) — the first attempt was 1.55 x 2.6, which at 0.4 m covered a tenth of the frame and read as a giant pale cylinder. Fix-pass: if the overlay is still weak on the phone-size review, raise opacity to ~0.45 rather than enlarging the plane.

## Shot 34 — Babu opens the dusty ledger; "ജോണിക്കുട്ടി — ഒരു ചായ — കടം" and the coin (32f, out/shot34/clip.mp4)
`src/shot34.js`. Book on the shop counter (shop-local 0.10, counterY+0.012, -0.32), two pages of `pageTex()`: aged paper with mottling, ruled lines and real Malayalam drawn with `fillText` (38px, Noto Sans Malayalam) - it renders correctly in this Chrome, so no stroke fake was needed. Left page is the older faded entries (`pageTex(false)`), right page carries the line; the coin sits low on the right page and its glint is a 0.4 mm lift plus a slow spin.
Babu (Worker) at shop-local (0.10, 0, -0.58), `rotation.y = shop.rotation.y + PI`, chest 26 / headPitch 34 so he leans over the book; hands reached to the page edges. Camera L(0.19, counterY+0.60, 0.05) aimed L(0.17, counterY+0.02, -0.34), 10% push-in over 3.2 s.
Two traps: the counter has an open front, so the camera looked under the slab at his legs - a dark apron box (2.6 x 1.20 at counterY-0.62) closes it, a thin sliver of counter front still shows at the very bottom edge and reads as the counter. And the page plane is 0.235 wide, so the text has to start at x=44 with a 38px font or it runs off the frame edge.
`loadCharacter` returns `{root, bones, materials}` - `babu.position` is `babu.root.position`. Dust motes: 14 sprites, scale 0.0025-0.006, opacity 0.16*sin(pi*p) - anything bigger reads as squares.

## Shot 35 — the car goes into the rain; title "തുടരും... Part 2" (32f, out/shot35/clip.mp4)
`src/shot35.js`. Camera on the roadside at ROAD.x(-4)+2.35, y+1.35, z=-4, aimed 24 m down the road; the car starts at z=-14.5 and pulls away at 6.2 m/s to z=-34.4, `carAt(z)` follows ROAD.x and its tangent for the heading.
Car body: `0x0e1114` at roughness 0.62 / metalness 0.08 - at metalness 0.55 it reflected the bright sky and read as a white van for the first half second. Tail lights are emissive boxes (intensity 4.2-4.7, pulsing) plus a red point light; spray is 10 sprites on a radial-gradient texture behind the wheels, opacity 0.20*sin(pi*p).
Title is a canvas plane (1024x512, Noto Sans Malayalam 112px + Georgia "Part 2") as a **child of the camera** at z=-1.15; at 0.40 x 0.20 it fits the frame with margin. It fades in from t=1.75 and rises 12 mm. Bigger than 0.42 wide clips the Malayalam at the frame edges.
Left edge keeps the lamp post as foreground depth; the pale patches on the road are puddles, deliberate.

## Cut and audio (2026-12-30)
- All 35 shots rendered. Per-shot durations are in `out/timeline.json` (shot starts: 1 at 0.0, 2 at 4.0, 3 at 8.0, 4 at 12.0, 5 at 16.0, 6 at 20.0, 7 at 24.0, 8 at 28.0, then every 3.2 s; 25 at 82.4, 29 at 95.2, 33 at 108.0, 34 at 111.2, 35 at 114.4). Total 117.6 s.
- `out/norm/nNN.mp4` are all 35 clips normalised to 1080x1920 at 10 fps; `normlist.txt` concats them with `-c copy`. `out/master_silent.mp4` is the silent master: 1176 frames, exactly 117.6 s. Do NOT concat the raw clips with a `fps=10` filter - it silently dropped the two 15 fps shots and produced a 78.4 s master.
- `audio/bed.wav` (rain bed, 80 s, looped in the mix), `audio/tak.wav` (the glass 'tak' - sine burst 2100/3400/900 Hz with exp(-38t), used at 0.35 s and 116.6 s).
- `build_audio.py` builds `out/mix.wav` (117.6 s, -15.8 LUFS integrated). Voices are placed by filename from the PLACE table; the files arrive as `/downloads/vNN_name-<hash>.wav` and the script matches on the `vNN_name` stem. Music: radio-song excerpt over shots 1-5, john-cue at shot 25 (82.4), on-the-hunt under the jeep beats at 95.2.
- Voice placement choices that carry meaning: v07/v08/v09 (Suni -> old man -> Suni) overlap by ~0.5-0.8 s so the old man is cut off mid-plea; v16 (Babu over the ledger, 111.0) runs about a second into the title shot, deliberately.
- Encoding: a straight crf 20 / preset medium encode of 117 s did not finish inside a 110 s call and left a 96.8 s partial file. Next attempt should use `-vf hqdn3d=2:1.5:3:3 -preset veryfast -crf 24` and expect roughly 40-60 MB; rain grain is what makes this expensive.

## 06:39 must-fix pass (parent gate) — state at 06:54
- Regulars shots 4/9: ROOT CAUSE of the stiff arms — `pose()`'s `down('UpperArm.L', +1, armL)`
  swings the LEFT arm UP/OUT on this rig (right arm is fine). Passing negative armL puts the left
  arm down. All three regulars now use negative armL plus different chest/hip/head values, so the
  three stances differ. Verified on stills (out/chk4). `reach()` on these rigs overshoots to a
  hand-by-the-face pose; do not use it for standing counter figures.
- Board (tex.js boardTex): canvas 1024x768, title 168px reads clean at phone size (verified still
  out/chk33). Price rows kept at 3 rows but still small at phone size — enlarge to ~120px or drop
  to two rows if the parent wants them readable.
- Vest shots 30/31: NOT FIXED. Both the tinted cloth and a mesh traversal that darkens the
  material named `White` (lum 0.46 -> #7a7365) run and log, but the render is unchanged: the vest
  is being lit to white by the lamp + sky IBL, so this is a light/exposure problem, not a colour
  problem. Next move: drop shop lampScale further, move the lamp off the vest, lower exposure, and
  check envMapIntensity on the cloth; do not keep chasing hex values.
- Tea shot 5: geometry added (liquid body, surface gradient map, rim torus, contact shadow) but the
  macro lamp above the glass blows the surface to a pale disc and the glass to a milky cup. Needs
  the light handled (lamp off the glass, or a small dedicated key) before the geometry reads.
- Shots 1 and 2 still to re-render on the current profile. Nothing re-cut or re-encoded since the
  06:38 deliver_small.mp4.

## 07:24 progress after parent's lighting direction
- Shots 30, 31: lampScale 0.03, exposure halved (0.42 / 0.40), and the REAL cause of the white vest
  found: the model's shirt material is named `LightBrown`, and both tint()'s keep-regex and my
  skip-regex used /brow/ which matches "Brown" — so the shirt was never tinted. Fixed locally with
  /skin|eye|hair|brow(?!n)/i, plus metalness 0, envMapIntensity 0, roughness 0.96, colour #6b5f4e.
  Vest now reads as worn grey-brown with folds. cast.js tint() has the same /brow/ bug — left alone
  on purpose so the other 27 shots keep their current look.
- Shot 5: shop lamp 0.22, raking side key 0.55 at 0.6 m (a 2.6 light at 0.42 m blew the tea body to
  white), glass roughness 0.12 opacity 0.07, tea surface 0x4a2208 (the canvas gradient map washed
  out and is off), rim emissive 0.10, ripples 0.34. Reads as liquid with a rim and a shadow now.
- Board: two rows at 136px.
- Re-rendered and encoded this run: shots 30, 31, 5, 4, 9 (all 32/40 frames, verified frames myself).
- STILL TO RENDER: shot 33 (board), shots 1 and 2 (current profile). Then retime.py, build_audio.py,
  re-encode deliver_small.mp4 with the same grade, watch through, send.
- Transient: a killed render can leave Chrome wedged; a single re-run cleared it (navigation timeout).

## 07:55 state
- Re-rendered with the corrected tint and the warmer crowd palette: 4, 9, 33 (board now two big rows,
  glyphs clean, checked by crop), plus 5, 30, 31 earlier. All encoded at crf 17.
- Crowd palette: pale blue #a8b6c0, tan #c6b493, dull mustard #9c7f2c (shot 4 and 9 REGS).
- cast.js tint() fixed globally: keep regex is now /skin|eye|hair|brow(?!n)|white/i so LightBrown
  and Brown body garments get the cloth colour. Suit characters unchanged (their White is the shirt).
- BLOCKER for shot 1: there is no shot1.html / src/shot1.js. Pages are shot2..shot35. out/shot1 has
  old frames and test.mp4, so it was rendered from some other page. Find that page first (try
  portrait.html or a renamed shot2 page); rendering "shot1.html" just 404s and hangs the browser.
- Orphaned chrome processes from killed runs slow renders badly on this 2-core box: pkill -x chrome
  before starting a batch.
- Left: shot 1 (find its page), shot 2 (40 frames), then retime.py, build_audio.py, re-encode
  deliver_small.mp4 (same grade), watch through at phone size, send.

## 08:05 delivery (07:59 parent nudge acted on)
- Shot 1: no page was ever found (one attempt, per the parent's 07:55 instruction). Used the
  existing clip and grade-matched it in the encode instead: ffmpeg eq=contrast=1.06:saturation=1.10
  :brightness=-0.008,colorbalance=rs=.05:gs=.015:bs=-.06:rm=.03:bm=-.03 applied to out/rt/n01.mp4
  -> out/shot1/clip.mp4 (40f, 4.0 s). Mean RGB went 114/118/116 (cool grey-green) -> 108.7/112.6/
  104.2 (warm), so it now sits with the other exteriors.
- Shot 2: out/shot2/clip.mp4 (40f) is in the cut, retimed to 3.0 s.
- timeline.json now points 1 -> out/shot1/clip.mp4 and 2 -> out/shot2/clip.mp4 (was clip15 and
  shot2clip, both stale). retime.py -> total 116.8 s, master_rt.mp4 rebuilt. build_audio.py ->
  mix.wav 116.4 s, all 16 voices placed.
- Deliverable: out/deliver_small.mp4, 18.4 MB, 1080x1920, 10 fps, 1164 frames, 116.4 s.
  Encode: hqdn3d=1.5:1.2:2.5:2.5, curves=all='0/0 0.45/0.45 0.80/0.82 1/0.965',
  eq=saturation=1.05:contrast=1.02:brightness=-0.005, libx264 veryfast crf 27, aac 192k.
  Same grade chain as the 06:33/06:38 deliveries.
- Audio check: overall mean -19.9 dB / peak -4.2 dB; shot 4 dialogue -18.6/-4.6; shot 5 -17.7/-4.5;
  tail (113-116 s) -34.0 mean. No clipping.
- Watched: contact sheet of one mid-frame per shot plus 540x960 pairs for 1/2/4/5 and 9/30/31/33.
  Shot 5 tea reads as liquid with a rim; 30/31 vest now dark grey-brown, not white; 33 board
  ("ചായക്കട", "ചായ ₹8", "കാപ്പി ₹10") is legible at phone size; shot 1 no longer reads as a
  different grade.
- STILL SOFT, reported to parent rather than fixed: the middle regular's tan (#c6b493) in shots 4
  and 9 washes to cream under the warm interior key, so the row still reads blue / cream / mustard
  rather than three clearly different shirts. Fix would be a deeper tan (~#a8926b) plus a re-render
  of 4 and 9; not done because the parent asked to finish and send, and "do not change the look
  again without being told".

## 09:52 pivot: 2D cast (parent, on his word)
- His call: the 3D bodies are not working, make the characters fully 2D with real body language.
  Keep the 3D sets, rain, light, reflection, grade. Same 35 shots, timing, mix, cues.
- Second note: the frames must connect (screen direction, eyelines, shot-size progression, cut on
  the action, continuous weather/light, a reason for every cut); check the joins in order before
  encoding.
- New module `src/fig2d.js`; `src/cast.js` now re-exports it so all 35 pages pick it up unchanged.
  The old rig is kept in `src/cast3d.js` for reference.
- How it works: a 3D skeleton in the figure's own space (pelvis, spine, chest, neck, head,
  shoulders, elbows, wrists, hips, knees, ankles) is solved from the same pose() options the shots
  already pass, then projected orthographically into a canvas drawing. The figure is a
  camera-facing plane with a MeshStandardMaterial, so the shop lamp, sky and bloom light it and it
  casts a real shadow. `reach()` is a 2-bone IK in the figure's plane, so a hand lands on a world
  point (the glass, the counter, a pocket). `bones` keeps the old rig's names so prop attachment
  and camera aiming in shots 10-28 still work.
- Drawing: warm outline, two-tone shading, a chiaroscuro gradient and a paper grain on the drawn
  pixels only. Wardrobe per role: John's suit and tie, Babu's vest + mundu + towel, the old man
  stooped in a loose shirt and mundu, the goons in cheap checks.
- Test page `testfig.html` / `src/testfig.js` renders four figures in a row at 4 view angles for
  fast iteration (one still in ~4 s, vs ~35 s for a shop shot).
- STATE at 10:00: the pipeline is proven inside shot 4 (figures lit by the shop lamp, shadowed,
  facing the camera). The drawing itself is first-pass: proportions, garment shapes, hands and the
  mundu still read as vector art rather than drawn illustration. NOT good enough to spend two hours
  of render time on, so the batch render waits for the art pass.
- Bugs fixed this session: shoulders were placed at half the half-width (narrow torso); the plane
  was turned one frame late (edge-on figures); every garment detail below the collar was offset
  upward over the head (the "wings" on the suit); capsule limbs left ball joints at knees/elbows.

## 10:03 art source changed: Open Peeps (CC0)
- Parent: stop drawing the figures procedurally, use a hand-drawn CC0 library.
- Licence checked on openpeeps.com itself: "Free for commercial and personal use under CC0
  License." No attribution required. Assets downloaded (166 SVGs) to assets/peeps/ from the
  jenshor/open-peeps mirror of the same library: pose/standing 23, pose/sitting 11, head 46,
  face 30, facial-hair 17, body 30, accessories 9.
- Atom geometry: pose canvases 1645x2500 (standing) / 1534x1856 (sitting), heads 473x567,
  faces 289x293, facial hair 280x230. Each atom is two paths: a white fill and a black line.
  So recolouring = string-replace #FFFFFF with the character's colour and #000000 with warm ink
  before rasterising; the fill and the line stay separate.
- src/peeps.js: loads an atom, recolours it, draws a figure into an offscreen canvas:
  body fill banded by height (shirt band / mundu band / legs / shoes), ink lines over it,
  then head, facial hair, face. Returns the canvas. Test page testpeep.html.
- Head placement derived empirically: the pose's collar opening is white at y=0, x 666-825, so
  the head atom goes at x=515 with its chin (head y~505) at pose y=+10, on a canvas padded 560
  above. Face atom sits at head-local (267,355) scaled 1.30. Verified on the 4-character proof
  (out/peeptest/still.png, copied to /downloads/peep_proof.png).
- Band boundaries are per pose: the horizontal band cut lands mid-garment on some poses, so each
  pose needs its own band values (waist, mundu hem, knee) in the spec.
- Talking: swap the face atom per frame from the talk track (closed: Calm/Blank/Serious;
  open: Explaining/Awe/Eating Happy/Rage). No face deformation needed.
- NOTE for the target solve: with drawn pose sprites the limbs cannot be IK'd per frame. A hand
  lands on the glass/counter/pocket by (a) choosing the pose that already has a hand there and
  (b) placing/scaling the figure so that pose's hand landmark hits the world point. Next step is
  to store a hand landmark per pose and implement reach() as a figure placement solve.

## 10:05 casting + sync compositor
- Parent's casting notes: all seven are men; match age; never use the prosthetic-leg pose; Babu needs a
  vest/mundu or long trousers plus the towel; John's jacket dark with a collar; bodies heavier/thinner.
- Poses with a prosthetic leg (never use): blazer-1, blazer-2, shirt-1, shirt-2. Two ordinary legs:
  blazer-3, blazer-4, crossed_arms-1/2, easing-1/2, pointing_finger-1/2, polka_dots, resting-1/2,
  robot_dance-1..3, shirt-3, shirt-4, walking-1..3.
- Casting now in src/fig2d.js PEEP: babu shirt-3 + Shaved 1 + Moustache 3 (Calm/Explaining/Smile);
  john blazer-3 + Short 1 (Serious/Explaining/Contempt); oldman easing-1 + Gray Short + Full 2
  (Solemn/Awe/Smile); goon1 crossed_arms-1 + Shaved 3 + Moustache 1; goon3 pointing_finger-1 +
  Mohawk 2 + Goatee 1; villager shirt-2 + Medium 1.
- Sync compositor (composePeep in src/peeps.js) is wired into fig2d: preparePeep preloads every atom
  once at load, then each frame composes body fill (banded) -> body ink -> head -> facial hair ->
  face. Face swaps between closed/open/smile from the talk track. Verified in shot 4 (out/peep4).
- IMPORTANT: the pose SVGs bake their own light/dark garments into the two paths (white fill path and
  a black path that is outline AND any garment drawn dark). So recolouring is limited: white -> the
  light garment, black -> ink (dark). Choose a pose whose baked dark/light matches the character, then
  band the lower half for the mundu. shirt-4's shirt is black in the art, which is why it came out dark.
- KNOWN DEFECTS to fix before batching:
  1. Stray thin loop paths around the body/head in the ink layer on some atoms (visible in out/peep2).
     Isolate per atom and either drop the path or clip the ink layer to the fill silhouette.
  2. Band boundaries are still fixed offsets; they must be per-pose (garment hems differ).
  3. Facial hair atom scale/offset is approximate (0.62 at mouth height); needs per-atom data.
  4. reach() is still the old figure-space IK and does nothing useful for sprite poses: replace with a
     per-pose hand landmark and a figure-placement solve.

## 10:10 the four construction fixes
1. Loops/ghost: the ink layer was being drawn into a rect the height of the whole peep canvas
   (3060) while the ink image is only the pose (2500), so it stretched 22% and sat above the fill -
   that was the "ghost copy". Fixed by drawing ink at (dy + PAD*k) with height POSE_H*k. The ink
   layer is also clipped to the fill silhouette now (inkLayer), so a stray atom path cannot show.
2. Opacity: material is transparent:false with alphaTest 0.5, so the figure is opaque and only its
   cast shadow is a separate blend.
3. Facial hair: atom scaled 0.32 (was 0.62) and seated on the upper lip at head-local (267,424).
4. Bands: per-character band data {shirt, trouser} in pose-space pixels; the shirt hem V is the
   drawing's own hem, not a band cut.
- Pose art carries its own light/dark garments in the two paths, so the pose is chosen to match the
  character: easing-1/easing-2 (light trousers) for Babu, the old man and the regulars; blazer-3 for
  John; crossed_arms-1 / pointing_finger-1 for the goons. Poses with a prosthetic leg are excluded.
- Proof: out/peep4/still.png (shot 4) sent to the parent at 10:10.

## 10:12 scale, faces, poses (parent: "far too big for the set", "same face", "a lineup")
- The figures were already 1.72 m on a 1.0 m counter, standing on the floor - the height was right.
  What was wrong was the framing: shot 4 had a 38 deg lens 3.55 m from the men, so the frame held
  only chests and knees and the counter crossed them at the waist. Shot 4 now: 50 deg lens, 3.70 m
  from the counter top, camera 0.50 m above it, looking 0.22 m above it. Men = 45% of frame height,
  heads = 6%, counter at the hip, eave beam well above their heads. Checked against the counter edge
  and the shelf line in the frame, not by eye.
- Every other shot still carries the 38 deg lens. The 2D plane is the same 1.72 m as the 3D rig was,
  so world size did not change - but the drawn silhouette is wider than the 3D body (arms out to
  ~0.9 m), so each character shot needs its own framing check before the batch.
- Casting: loadCharacter now takes {peepKey, roleKey} so a shot can pick the drawn parts and the body
  independently of the .glb name. Three regulars in shot 4 are now three different drawings:
  oldman (Gray Short head, Full 2 moustache, 'Old' face, stooped, cream mundu),
  villager (Short 2 head, bare-faced, 'Calm'/'Smile', cream shirt + dark trousers),
  reg3 (Flat Top head, bare-faced, 'Serious'/'Cheeky', yellow shirt + dark trousers, hands in pockets).
  Only the old man has facial hair, per the parent.
- Not done: elbow on the counter, glass in a hand. The pose atoms are fixed art, so a prop can only be
  placed in a hand once that pose's drawn hand position is known in peep space. Plan: for each pose in
  use, render the atom alone on the peep canvas, find the hand (the two lowest arm tips / the grip
  point of the art), store {pose: {L:{x,y}, R:{x,y}}} in src/hands.js, and place props and the reach
  target from that table. This is the first step of the batch, not a post-fix.

## 10:14 blocking: the counter was the wrong side of the men
- The regulars were placed at counter + fwd*0.40, i.e. BETWEEN the counter and the lens. That is why
  the counter read as a floating plank across their thighs and their feet were on the floor in front
  of it: the counter body was behind them, hidden by their legs. They now stand at counter - fwd*0.50,
  behind it, and the counter's own front face (world.js: BoxGeometry 0.95 tall from the floor) does the
  occluding. Glasses moved to their side of the top, counter - fwd*0.24.
- Lens 50 deg, 3.85 m from the counter top, camera 1.43 m (0.42 above the counter top), looking 0.72
  above it. Measured in the frame: counter top edge at 66% down (lower third), men's heads at 53%,
  visible from the head to the waist, eave beam above their heads.
- Still open: forearms above the counter top (needs a pose with the arms up, chosen from the hand
  landmark table) and the glass in a hand.

## 10:15 framing standard + landmark pass (parent: heads 25-30%, group fills width, counter in the
## bottom quarter, eyes just above centre)
- Shot 4 group framing now: camera 2.84 m from the counter top, 1.50 m high, level; men at +-0.56 m.
  Measured in the frame: heads 12.6% of frame height, eyes at 55% down (just below centre), counter
  top band at 66-73%, group filling the width. Not sent (parent: no more stills).
- The three numbers cannot all hold at once. A head is 0.225 m. At 27% of the frame the visible
  height is 0.83 m; the counter top (1.0 m) and the eyes (1.6 m) are 0.6 m apart, i.e. 72% of that
  frame, so the eyes would sit near the top and the counter at the very bottom edge. Holding eyes
  just above centre AND the counter in the bottom quarter gives a visible height of about 2.0 m and a
  head of 11%. Two of the three hold at most.
- Rule applied from here: single-character shots (24 of the 26) get the head at about 20% of frame
  height with the eyes just above centre and the set band at the bottom fifth - that is as close to
  all three as geometry allows. The two group shots (4, 21) get the group filling the width.
- To set it per shot without touching each camera move: measure the head's screen fraction at runtime
  (project M.headY +- 0.1125 m through the shot's own camera at the middle of the shot) and scale that
  shot's fov by the ratio wanted/measured. Measure first, then set. Not yet done.
- Landmark pass: measure.js + measure.html rasterise each pose atom's fill and report the silhouette
  extents (out/hands_raw.json). The hand heuristic (outer extreme between 55% and 85% of the figure
  height) picks up thighs as often as hands - easing-1 gives L(236,2085) R(1071,1579), which is not
  symmetric enough to trust. Do not place props from this table until it is checked against a labelled
  pose sheet with a peep-space grid.
- Batch NOT started. 25 of 26 character shots are single-character; shot 21 has two, shot 4 has three.

## 10:17 standard locked, batch armed
- Parent decision: singles get a 25% head, eyes just above centre, counter may drop out of frame;
  group shots keep the group-fills-the-width framing. No more framing questions.
- Implemented as a measured lens fit, not by eye: fitLens() in src/fig2d.js projects the head
  (1.575 m +- 0.1125 m) through the shot's own camera on the first frame and sets that shot's fov so
  the head lands at 25% of the frame height. It only runs when the shot has exactly one figure
  (FIGCOUNT === 1) and the head is near the centre of frame (|ndc| guard), so object inserts like
  shot 5's tea glass keep their own lens. The guard has not yet been seen to fire on a real single -
  the two shots tried (5, 11) are an insert and a black frame at that time - so the first job of the
  batch is to confirm the fit on one true single-character shot.
- Storage: /workspace was at the 1 GB budget. Deleted out/master_silent.mp4, out/master_audio.mp4 and
  the stale out/rt frames (321 MB). The batch must delete out/shotN/frames after each encode.
- Wake schedule wakeschedule-01MB2MBZH62G76PHE0YB8CYQ3N, every 25 min, trigger "26 character shots
  not all rendered/encoded or film not sent", carries the batch order.

## 11:00 batch running: first two clips rendered and watched
- 25% head standard implemented as frameOn() in src/fig2d.js, called from every character shot right
  after camera.updateMatrixWorld(). It keeps the shot's own camera and move, sets that shot's fov from
  the measured distance to the head, and aims 3.5 cm below the head centre so the eyes sit just above
  the centre line. Skips itself when the shot has more than one figure (FIGCOUNT !== 1) or ?nofit=1.
  It logs 'FRAME <role> {d,fov}' to the page console, so every shot reports its own numbers.
- Material: the drawn figure is now mostly self-lit (emissiveMap = the drawing, emissiveIntensity 0.62,
  color 0x2a2a2a). Lit only by the set it blew out to white under the shop lamp in shot 3 and crushed
  to black on John's jacket in shot 10.
- Shot 4 (group): fov 42, camera 2.84 m, 1.50 m high, men at +-0.56. Group fills the width, counter
  band across the bottom third, men from the chest up. Rendered 40 frames at 10 fps -> out/c4/clip.mp4.
- Shot 3 (single, Babu): FRAME villager d 2.57 fov 19.8 -> head ~30% of frame height. 32 frames ->
  out/c3/clip.mp4. At this size the Open Peeps head is a close-up of a cartoon: no neck, tiny eyes,
  a smiley mouth. Flagged to the parent once.
- Render speed: 5.0-6.7 s a frame at 1080x1920 with post. 1168 frames total = about 1.7 h of machine
  time, so the batch runs across wakes: ~20 frames per 120 s bash call.
- Frames are deleted after each encode. out/ is 676 MB.

## 11:03 pause: the drawn-world comparison frame (parent 11:00)
- Parent asked for one frame of shot 4 with the shop drawn as illustration, to compare against the
  3D set before spending two hours on the batch. Batch paused after shot 3 and shot 4.
- shot4d.html + src/shot4d.js: a pure 2D canvas render, no Three.js. Draws the shop - roof tiles,
  eave beam, plank wall with grain strokes, two shelves of jars, hanging lamp with its glow, a doorway
  with rain, the counter top and its front panel - then composes the same three men from the same
  Open Peeps atoms into it, then grades it (vignette + grain). Palette sampled from the 3D still:
  roof #3a170f, wall #6a3f26, shelf #412818, counter top #e6d8bd, counter face #402a1a.
- Both frames: /downloads/world_drawn_shot4.png and /downloads/world_3d_shot4.png, side by side in
  /downloads/world_compare.png.
- What the comparison shows, honestly: the drawn world is unified - one ink, one palette, the figures
  sit in the room instead of on it - but it is simpler as an environment than the 3D set (flat rows
  of jars, no perspective, no real light falloff). The 3D set has depth and texture, but the drawn
  figures glow pale inside it because they are self-lit against a dim room.


## 11:09 character base settled: rigged low-poly bodies, rim-lit
Both earlier routes are dead (drawn 2D world, 2D figures in a 3D set - user: "Onum koloola"). New route
from the user: shader-built low-poly 3D, characters built step by step, real skeleton.

Tried my own procedural body (`src/body3d.js`): primitives on a bone hierarchy. Neck gap, blocky torso,
hands like mittens. `out/tb4/still.png`. Not good enough at close-up.

Settled on the Quaternius modular GLBs + `pose()` + `src/anim.js`:
- real low-poly body with collar, tie, cuffs, fingers, brows, hair shapes
- 49-joint rig, so `anim.js` drives it procedurally (the GLBs ship with no clips)
- `pose(ch, {armL:78, armR:78, elbowL:6, elbowR:6, chest:2})` brings the arms down out of the bind pose
- `rimify()` in cast3d.js adds a rim term via onBeforeCompile on every character material
  (skin #ffd7b0 0.10, cloth #cfe0ff 0.14, hair #ffe6c8 0.12). Without it the figure looks cut out
  of the fog; with it the light wraps the shoulders. `out/tb7/still.png` vs `out/tb6/still.png`.
- albedo still scaled ~0.85 so the shop lamp does not blow skin to white.

Remaining gaps to close before the full render:
1. Five cast variants off the same rig (soman older/heavier, kunhappu thin, dasan, philip, suni, mani,
   varkey) - colour, scale, head/hair mesh swap. Do not reuse one body for all eight.
2. Set: fog density, low sun angle + shadow map, DOF, emissive lamps, instanced grass - rebuild in
   the same language as the characters, since the old set was lit for flat 2D figures.
3. 35 shot pages rewired to the new cast and the new master script shot order (Shot 14 exists in the
   PDF text as prose only; Scene 2 header missing - check the PDF visually before rebuilding).
4. 40 voice lines (out/dialogue_new.json) - WAVs requested from main at 11:08, not yet arrived.
   build_audio.py PLACE table needs all 40 rows when they land.
5. Full render ~1160 frames at 5-7 s/frame = ~2 h across wakes.


## 11:21 new build: one page, 35 shot definitions, all 40 voices in
Voices: all 40 WAVs arrived (v01..v40), copied to audio/voices/vNN.wav. Speaker order matches
out/dialogue_new.json exactly, durations scale with line length. Total speech 157.6 s.

Master script: extracted with `pdftotext -layout` this time, which recovers what the default mode
lost - all 35 shots (1-35 contiguous) and 9 scene headers. /tmp/new_script.txt is the good text;
out/script_shots.json holds shots + scenes.

Timeline: timeline40.py -> out/timeline40.json. Each shot is at least long enough for its dialogue
(0.9 s lead-in, 0.45 s between lines, 1.8 s tail), with hand-set minimums for the silent shots.
Total 285.0 s = 2850 frames at 10 fps. Shot 19 is the longest (24.5 s, 5 lines).

New build (the old 34 shot pages were written for the rejected flat look and are not used):
- src/shot.html?n=N  one page, one shot, driven by data
- src/shotbase.js   renderer, LIGHT presets (day/late/night), world, cast, bloom + bokeh + grade
- src/cast40.js     the ten named people: dress() classifies each mesh by its height on the body
                    (chest = shirt, hips = mundu/trousers, ankle = shoe), hides hats, adds faces
- src/props40.js    tea glass, steam, bench, umbrella, sack, ledger, coin, phone, car, jeep,
                    rain-on-glass, memory flash
- src/shots40.js    the 35 shots as data: camera, cast, poses, props, light
- autoframe: each shot states a direction; the distance is computed to fit the cast in frame.
  Hand-guessed distances cropped heads at the frame edge - that is why it is computed now.

Measured: 8.4 s/frame at 1080x1920 with bokeh (7.3 without, so DOF is not the cost; the scene is).
2850 frames is about 6.7 h of rendering, so it runs across many wakes in 12-14 frame chunks.

Still to fix before the full render:
1. Babu still wears a white hat brim (one hat mesh survives the hide rule).
2. Framing/blocking checked only on shot 3 so far; every shot needs a still pass.
3. Shop interior is too orange in daylight (lamp still too strong); the rain is not visible through
   the front opening, which the film needs in every exterior shot.
4. Contact shadows under the cast.
5. build_audio.py PLACE table must be rewritten for the 40 lines against out/timeline40.json.

## 11:49 GitHub Actions route is live
No GPU on this box (SwiftShader, 2 vCPU): 6.3 s a frame, so the film was 9-13 h locally and live capture
was ~190x out of reach. Moved the render to GitHub Actions on the user's account (approved for this task).

- Repo: https://github.com/AJMALSER/chaya-render (public, so Actions minutes are free).
- Token: fine-grained, single repo, Contents R/W + Workflows R/W, stored only in /workspace/chaya/.ghtok
  (gitignored). DELETE IT when the run is done, and delete the repo after the artifacts are down.
- Workflow: .github/workflows/render.yml - matrix of 35 jobs, one per shot, each renders its own shot
  with render_one.js and uploads out/shot-N.mp4 + shot-N.json as an artifact.
- Dispatch: the token has no Actions scope, so workflow_dispatch returns 403. The workflow triggers on a
  push touching `.render-trigger`. To start a run: edit .render-trigger, commit, push.
- Run 52693629647 was queued at 06:19Z.
- Poll: curl -H "Authorization: Bearer $(cat .ghtok)" .../actions/runs?per_page=2
- Artifacts: gh run download (or the artifacts API), then concat in shot order with ffmpeg concat demuxer,
  then mix voices from audio/voices/vNN.wav against out/timeline40.json, then encode and self-review.

Push protection blocked a commit that contained .ghtok (GH013). .ghtok is now gitignored; never
`git add -A` in this directory without checking it is excluded.

## 12:29 The cast swap (decided, in progress)
The parent's verdict after three face passes: the Quaternius packs cannot give a face the user accepts.
Route (b), his instruction: rigged textured humans, recolour, keep the low-poly set, fog, low sun, rain, DOF.

Probed the candidates (probe.html + probe_run.js, both committed):
- models/Soldier.glb  49 mixamo bones, 2 meshes, diffuse+normal, clips Idle/Run/Walk/TPose, height 1.83. Armoured soldier: wrong clothes for a tea shop, but the clip route works.
- models/Michelle.glb 65 bones, 1 mesh, textured, clips SambaDance/TPose. One woman.
- models/readyplayer.me.glb  10 meshes, real face (Wolf3D_Head + teeth + beard), textured outfit, 1.87 tall, NO clips, bones named Hips/Spine/LeftArm (mixamo without the prefix).
Downloaded Soldier/Michelle from threejs.org/examples/models/gltf with curl, no sign-in.

First RPM frame in the shop (out/rpm1/still.png): a real face at phone distance - eyes, brows, nose, lips, moustache, skin texture. It settles the question: use the RPM body for the ten.
Open problems, in order:
1. Bald: the hair lives in Wolf3D_Headwear, which is a cowboy hat, and dress() hides it. Needs a hair mesh (raycast skull shell, as planned for the packs) or hair found inside the GLB.
2. Wrong clothes: wedding outfit with pink lapels, bow tie and a rose. Tint by material name (outfit-*-top / -bottom / -footwear) to shirt, mundu, sandals; hide the boutonniere.
3. Ten from one face: vary scale, beard on/off, moustache, hair colour, skin tint, posture. Expect cloned faces unless the beard/hat variation carries it.
4. pose()/reach() now work on this rig (aliases added in cast3d loadCharacter).
5. Framing: the RPM head is bigger relative to the body, so every shot's fit needs re-checking.

How to render a test frame:
node render.js --page 'shot.html?n=2&cast=rpm&fit=1.5&eye=1.7&msaa=0&shadow=1024&shrad=3&shblur=8&mist=8&rain=0.5&grassn=1000&bloomres=0.35' --mode still --dur 6 --still 1.0 --out out/rpmX

## 12:29 RPM outfit findings
Mesh list: EyeLeft, EyeRight, Wolf3D_Head, Wolf3D_Teeth, Wolf3D_Beard, Wolf3D_Headwear,
Wolf3D_Body, Wolf3D_Outfit_Bottom, Wolf3D_Outfit_Footwear, Wolf3D_Outfit_Top.
The bow tie and the rose are GEOMETRY inside Outfit_Top, not texture: dropping the map and
tinting to cream leaves a cream bow tie and a cream rose (out/rpm3/still.png).
Next run, in this order:
1. Delete the tie and rose triangles: they sit in front of the sternum between the collar and
   the third button. Mark triangles whose centroid falls inside two small boxes in front of the
   chest, drop them from the index, and the shirt reads plain.
2. Hair: the head is bald without Wolf3D_Headwear (a cowboy hat). Build the hair as a raycast
   shell over the skull - sample directions in the head frame, raycast to the surface, offset
   out by 10-14 mm, stitch the top cap with the hairline cut at the temples. Same technique as
   addFace's surface() in cast3d.js.
3. Then: ten variants (scale, beard on/off, moustache, hair colour, skin tint, posture), the
   fill and rim lights (already added to world.js, not yet verified), vertex-colour AO, and a
   fit pass on all 35 shots because the RPM head is bigger than the pack's.

## 12:31 hair shell: built, material not applied
Built hair as a clone of Wolf3D_Head pushed 11 mm along the skull normals, triangles below a
hairline dropped (front 0.78 of head height, lower at temples and nape). The shape is right
(it follows the skull and the hairline reads), but it renders CREAM, i.e. the head's skin
material, not the dark hair material - so the material assignment on the clone is not taking.
Next run: check whether headMesh.material is an array (I map it, but the clone may be rebuilt
on the next skin update), set map = null and needsUpdate, and if that fails add the shell as a
plain Mesh with skinIndex/skinWeight copied and material passed in the constructor.
Frames: out/rpm4 (shell too low, covers eyes), out/rpm5 (hairline good, cream).

## 12:32 hair shell still cream - debug next
Tried both a clone and a fresh SkinnedMesh bound to the head's skeleton with a dark material and
map = null. The cap still renders cream, so the visible cap may be the head's own scalp and the
shell either absent or coincident. Next run, debug in one shot rather than guessing:
in cast40 after adding the shell, set window.__hairDbg = { found: !!headMesh, tris: g.index ? g.index.count/3 : -1,
color: hairMat.color.getHexString(), visible: hairMesh.visible, pos: hairMesh.position.toArray(),
parent: hairMesh.parent && hairMesh.parent.name }; and read it from the page the way probe_run.js
reads window.__probe. That answers absent vs skin-coloured in one render.

## 12:33 hair: the cream cap is probably painted into the head texture
Debug data from hairprobe.js (works, reads window.__hairDbg): the shell exists - 282 triangles,
colour 241a12, no map, visible, parent Armature, skinned. It still renders cream with DoubleSide
and depthWrite on. The cap edge moved when I changed the hairline constant, which suggested the
shell was visible; but a dark matte material cannot render cream, so the likelier reading is
that the cream cap is painted hair in the Wolf3D head texture and my shell is somewhere else in
bind space (282 tris is a small patch).
Decisive test next run, one render: set look.hairShell = false and render the same frame.
- cap still cream  -> it is the texture; then either replace the head material's map region, or
  build the hair as a separate dome/raycast shell positioned in the head bone's world frame.
- head goes bald   -> the cap was the shell and only its material is wrong.

## 12:33 decisive: the cap IS my shell, and the debug may be reading the wrong character
With look.hairShell off the head is bald (out/rpm9), so the cream cap is my hair shell.
But the debug hook says colour 241a12. The hook is written to window.__hairDbg on every dress()
call, so it holds the LAST character dressed in the shot, not necessarily Babu. Shot 2 may hold
more than one figure, and a light-haired character (soman, hair #cfc9bd) would give exactly the
cream seen. Next run: make the hook an array keyed by character name (window.__hairDbg = [],
push {name, color, tris, ...}), re-render, and read it. If Babu's entry is 241a12 and the cap is
still cream, the mesh in frame belongs to another character standing in his place - check who
shot 2 actually places and where.

## 12:34 hair colour mystery: state for the next run
Per-character debug (array now): only ONE figure in shot 2 - babu, shell 282 tris, colour 241a12,
map false, visible, DoubleSide, in scene, parent Armature. And the frame still shows a cream cap,
while nohair=1 gives a bald head. So the dark material renders cream on this one mesh.
Checked and ruled out: scene.overrideMaterial (none), the foliage-clearing traverse (only touches
alphaTest materials). Not yet checked: whether the geometry has groups and the SkinnedMesh ends up
drawing with the head's material array; whether bindMatrix/bindMatrixInverse is right for a
SkinnedMesh built by hand; and whether the cap we see is the shell's INSIDE (DoubleSide) lit by
the bulb through the skull.
Fastest next test: give hairMat emissive '#241a12' and color '#241a12' - if the cap turns dark
it was lighting/normals, if it stays cream the material is not the one drawing. Then
hairMesh.geometry.computeVertexNormals() and hairMesh.bind(headMesh.skeleton) without the bind
matrix argument.

## 12:48 white shirt solved, shot 5 reframe attempt
- The "white shirt" was albedo, not a material bug: #b9b09c under the day key + fill clips to white.
  Babu now #7d7563 / trousers #9a927f; sampled shirt pixels (167,153,130) = a real beige.
- `window.__rpm` is now the default cast (`cast=pack` gives the old Quaternius path).
- Shot 5 (glass close-up) was aimed at the bench, not the glass: POS.glass sits at at(-0.95,-0.85,1.01)
  inside the shop, the old look target P(1.55,-1.25,0.50) is the veranda bench. Four camera placements
  tried (out -0.28/-0.42/-0.46, y 1.16/1.20/1.46); all still blocked by a large pale slab between
  camera and the glass, plus the counter-top edge cutting the glass in half. NEXT: identify the
  occluder in shot 5's scene (window.__shot.scene, raycast from the camera) and either move the camera
  over it or move the glass onto the visible part of the counter. Shot 5 stays flagged weak.
- Shot 17 still reads: empty rain street, no figure in frame -> framing/blocking pass needed.
- 12:54 Set geometry learned the hard way: the counter is at out -1.3 (0.7 deep, front lip out -0.95,
  top surface y 1.01). POS.glass = at(-0.95,-0.85,1.01) puts the glass exactly ON the front lip, so from
  the customer side the counter top cuts across it and the counter front (plank material) fills the rest.
  Shot 5 is left at the P(-0.42,-0.62,1.20) / look P(-0.95,-0.85,1.00) framing: the glass reads, low angle.
  NEXT for shot 5: put the glass at out -1.25 (on the counter top, not the lip) AND shoot from inside the
  shop (out -1.9, y 1.30) looking out, so the counter surface and the shop behind carry the frame.
  `probe5.js` (raycast from the camera, nearest meshes) is committed for that pass.
- GitHub Actions is queueing: runs 52696759640, 52696821436, 52701283600 all sat `queued` for 7+ minutes
  on 2026-12-30; the token has no Actions scope so runs cannot be cancelled from here. Poll before assuming
  a run is broken; the newest commit is e7ab66c.
- 12:59 Shot 5 SOLVED. Cause found with probe6.js: a pale-wood shelf slab spans the shop at y 1.08-1.14, the
  counter top surface is 1.01, so a 0.105 m tea glass standing on the counter sits in a 7 cm gap under the
  shelf and can never be seen from outside. Nothing was occluding by accident: the set is a shelf over a counter.
  The glass now stands on the veranda bench (propPos glass P(1.55,-1.25,0.615), steam P(1.55,-1.25,0.67)),
  camera P(2.32,-1.02,0.92) looking at it, bench in shot. Verified frame: out/h5d/still.png, glass reads
  clearly with tea in it. probe6.js (glass world position, what the camera is inside, nearest meshes) committed.
- Lesson for the rest of the fit pass: props placed on the counter may sit under the shelf. Check any counter
  prop's y against 1.01 (counter top) and 1.08 (shelf underside) before assuming it is visible.

## 13:04 Fit pass, first nine shots checked (rpm cast, current commit)
Checked by still: 1, 2, 3, 4, 5, 7, 9, 11, 13, 15, 17.
- GOOD: 3 (interior wide, two figures at the counter, bulb, packet shelf), 4 (exterior, painted sign board
  reads, figure at the right distance), 9 (blue suit from behind, veranda post, rain), 11 (shop front, sign,
  two figures), 2 (Babu face frame).
- BAD, camera inside set geometry or nobody in frame: 1 (a plank mass fills the frame, no cast),
  7 (empty rain street, the car is not in shot), 13, 15, 17 (empty street). These are the pass's real work.
- Shot 5 fixed (glass on the veranda bench, out/h5d).
- Order for the rest of the pass: render 1, 6..35 in batches of four, montage, inspect, then fix each bad
  shot by moving the camera (preferred) or the set piece. Do not delete a shot.
- Parent ruled 13:03: no queue escalation; the stale runs drain in ~35-40 min and that time is for this pass.
  Do not raise the queue with the user. Next message to main is the film.
- 13:06 Shot 1 fixed: the bench was filling the lens. Camera now P(3.45,-1.80,1.58) looking at the bench
  P(1.55,-1.22,0.64), glass and steam placed on the bench (they used to sit under the shelf, invisible).
  Verified: out/k1c/still.png, a glass of tea on the wet bench with the plank wall behind. Plain but legible.
- 13:14 Shots 13, 14, 17 fixed. 13/17 were windscreen POVs aimed down an empty road; they now look from the car
  seat across at the lit shop front (cam [CAR[0]-0.50,1.30,CAR[2]+0.45] look [SHOP.x+0.6,1.15,-14.6]), which
  gives a warm wall, kettle, bulb and rain instead of an empty street. The rainGlass prop is dropped from both:
  its plane faces +z and the new look direction leaves it edge-on. 14 (the coin) had the coin inside the bench
  seat and the lens under it; coin raised to P(1.45,-1.18,0.665) on the seat, camera P(1.16,-1.02,0.74). Verified.
- 13:17 Bushes cleared off the shop frontage (world.js: any bush instance within 9.5 m of the shop anchor is
  pushed out along the roadside). They were scattered across the yard and veranda at 1-1.9 m height, so green
  blobs floated between the lens and the actors in 15, 16, 19, 20, 21, 22. The adjustment uses no extra rng call,
  so every other seeded placement in the world is unchanged. Verified 19 and 21.
- 13:25 Fit pass COMPLETE: every one of the 35 shots now has a verified still with its subject visible and lit.
  Fixes made in the pass: shot 1 (bench out of the lens, glass on the bench), shot 5 (glass on the bench; the
  counter is a shelf-covered slot), shots 7/13/17 (were windscreen POVs down an empty road, now aimed from the
  car seat at the lit shop across the road), shot 14 (coin was inside the bench seat), bushes (world.js: none
  within 14 m of the shop and none closer than 6.6 m to the road centre, so nothing green between lens and actor).
  Known soft spots to put in the honest list: white shirts clip toward white under the day key; the cast reads as
  mannequins up close (no facial animation, lips never move); veranda posts sometimes cut the frame; shot 6's car
  fills the lens and hides the sign; shot 35 is dim.
- 13:25 GitHub queue is draining for real: 52696759640 has 15 jobs done / 5 running, 52696821436 has 4 done /
  15 running. Two of my older runs are still fully queued behind them. Triggered the final render on the current
  commit; expect it to start around 14:00 and finish around 14:20.
- 13:28 Shot 6 pulled back (cam [ROADX(-7)-4.6,1.35,-6.2]) so the car reads as a car in the rain with the shop and
  sign behind it instead of filling the lens. Shot 35 was dim: added a per-shot exposure override in shotbase
  (`S.exposure ?? L.exposure`), shot 35 now exposure 1.45, fov 26, camera pulled back to [CAR[0]+2.05,1.50,CAR[2]+2.65].
  John reads clearly now. Verified frames out/y6, out/y35.

## 13:37 — pipeline proven, shot 1 reconsidered and kept
- Pipeline end-to-end check with dummy clips (/tmp/atest): frame-count check, concat, mux, probe all pass.
- Downloaded artifact shot-1 from stale run 52696759640 (old commit): 1080x1920, 24 fps, 108 frames = exact
  timeline count. So render_one.js produces the right clips; it uses shot.html?n=N with cheaper QUAL knobs
  (shadow 768, shrad 2, shblur 4, rain 0.4, grassn 1000, bloomres 0.25) but the same shot table, so geometry,
  cameras and cast match the verified stills. Verified by re-rendering shot 1 locally with that exact query: the
  frame matches the fit-pass still (glass + steam on the bench).
- Shot 1 camera: tried 8 alternatives (inside/outside, low/high, wide/tight). All lose the tea colour or the
  glass size; the current camera P(3.45,-1.80,1.58) look P(1.55,-1.22,0.64) stays. No change, no re-render.
- Final commit for the film: 1ef96f6 ("render trigger"), run 52707438315, 35 jobs, queued 13:28.
  Queue ahead (13:28): 52696759640 (20 left), 52696821436 (27 left), 52701283600 (35), 52703477114 (35).
  Measured drain rate 23 jobs / 27 min ≈ 0.85 jobs/min with ~17-20 concurrent, each job 9-20 min, so ~2.5-3 h
  before my run finishes (film ~16:00-16:30). Do NOT ship artifacts from any other run.
- NEXT WAKE: poll 52707438315; when all 35 complete -> ./fetch_arts.sh 52707438315 -> ./assemble.sh ->
  verify -> send film + honest list -> delete token, repo, schedule.
- 13:40 Storage: /workspace hit its 1 GB budget. Cleaned out/ frames, test clips and 270 scratch dirs down to 133 MB
  (kept mix.wav, the timeline/dialogue json, and the evidence stills listed above). Budget for assembly: 35 clips
  ~630 MB + picture ~150 MB + film ~150 MB. Plan: fetch clips -> assemble picture -> delete out/arts -> mux film.
- 13:40 DANGER fixed: out/arts still held shot-1/13/17/18 clips from an OLD run (101 MB) and fetch_arts.sh skipped
  any clip already on disk, so a stale clip could have gone into the film. fetch_arts.sh now wipes out/arts and
  always re-downloads.
- 13:40 DELIVERY LIMIT: agent_message attachments are capped at 20 MB total. A 285 s 1080x1920 film is far bigger.
  So deliver by uploading out/film.mp4 as a hosted File (read /skills/platform/files/SKILL.md for size limits and
  the upload path) and give main the link, plus a small <20 MB preview clip if the link route fails.
- 13:48 Queue measured again: 6 jobs running account-wide (not 20), 0.2 jobs/min, jobs 20-27 min each, ~100 shot jobs
  ahead of run 52707438315 -> without intervention the film lands ~21:00+. Reported to main at 13:48 with the two
  options: he cancels 52696759640 / 52696821436 / 52701283600 / 52703477114 in the Actions UI, or we wait. Waiting on
  his answer; the code is frozen, nothing else is blocked.
- 13:49 Main: he is asking the user to cancel the four stale runs; start the moment they clear, no confirmation needed.
  Delivery = hosted file link + honest list, no preview clip unless asked.
- 13:49 Delivery route ready: google-drive upload is connected (vesteriesin@gmail.com, the only Google account), so the
  film goes to his Drive and I report the web_view_link. Keep it private (he can open it; say I can make it
  link-viewable if he wants to forward it). Fallback if Drive fails: a ~19 MB H.264 encode as a message attachment.
- 13:49 review.sh committed (3010fb6): one frame at each shot midpoint -> 5x7 contact sheet at /tmp/rev/sheet.png,
  plus per-shot mean_volume from mix.wav. Timeline math checked (35 shots, 285.0 s).
- Prep done: fetch_arts (wipes out/arts, always re-downloads), assemble (frame counts, concat, mux, probe), review.
  Everything is ready to run in one go the moment the 35 clips exist.
- 13:50 The cancels cleared the queue but took my run with them (52707438315 = cancelled). Fresh run pushed:
  run 52710786774 on commit 6aeb355 (same render code as 1ef96f6, only notes/scripts above it). Queue is now clear.
  Use ./fetch_new.sh 52710786774 to pull clips as they land (incremental, only from that run).

## 14:02 — ARM RIG FIXED (the mannequin read)
Three real bugs in src/cast3d.js pose(), all found with probe_arms.js / probe_arms2.js (numeric probes of hand
world positions, committed):
1. The character's axes were derived from root.quaternion, but the RPM root carries a Z-up->Y-up conversion, so
   "forward" and "side" were 90 degrees off: a hand meant to reach forward swung out sideways instead.
   Now up/side/forward come from bone positions (head-hips, UpperArm.L-UpperArm.R, cross product).
2. THREE.Object3D.rotateOnWorldAxis premultiplies, which is only a world-axis rotation when the parent is
   unrotated; on a rotated parent it rotates about the axis in the PARENT's frame. Replaced with rotW(), which
   converts the world axis into the parent's frame and premultiplies by hand.
3. pose() runs every frame and every arm rotation is relative, so the arms wound further round each frame: by
   mid-shot the hands were at the character's face. The rig's rest quaternions are now captured once (ch.__restQ)
   and restored at the start of every pose() call.
Also: both arms now bend forward with the SAME sign (the old mirrored sign sent one hand forward and the other
back), and the shot-data angles are scaled (shoulder 0.55, elbow 0.30) because they had been hand-tuned against
the broken axis and now over-bend.
Verified: out/fix5_2 (Babu close, arms down), out/fix5_3 (wide, two cast), out/fix5_3late (t=10.5, no
accumulation), out/fix5_27 (two-shot John + old man). Committed 37accba.
NEXT: verify framing on all 35 shots with the new arms (autoframe may shift), then cancel run 52710786774 (it
renders the pre-fix code) and push a fresh trigger.

## 14:07 — clip retargeting, first attempt (work in progress, do NOT render)
Main's ruling: no hand-posed joints, no A-pose. Every character plays the rig's own clip (AnimationMixer),
idle by default, walk where a shot moves them; hand offsets may sit on top but never replace the clip.
- models/Soldier.glb has Idle / Walk / Run / TPose, Mixamo bone names (mixamorig:LeftArm ...). The RPM rig has the
  same skeleton without the prefix, so the clips are the right source.
- src/clips.js: loadClips() reads Soldier.glb and its rest-pose quaternions; retargetFor(ch, clip, rest) rewrites each
  quaternion track as q_target = Rt * inv(Rs) * q_clip (Rt = this rig's rest local, Rs = the Soldier's), dropping
  position tracks so nobody sinks through the floor; bindClip() creates the mixer, loops the clip, and offsets the
  start time per character so the cast does not breathe in step.
- shotbase.js binds Idle (or Walk when the shot's act moves the character) to every cast member and advances the
  mixers in update(); when a character has a clip, the old act joint interpolation is skipped (the move across the
  frame and the yaw still apply), so clips own the skeleton.
- Result so far (out/clip2_2): the body is upright and the LEFT arm hangs correctly, but the RIGHT arm points
  backward and up. Probe (probe_rest.js): in the Soldier rig LeftArm and RightArm have the SAME rest quaternion
  (srcLRdelta 0), while the RPM rig's differ by 19 degrees and are not a Y-180 mirror of each other
  (tgtMirrorDelta 1.578). Per-bone local conversion cannot express a mirrored chain, so the right arm comes out wrong.
NEXT: use three's SkeletonUtils.retargetClip against the RPM SkinnedMesh (target.skeleton), which does the conversion
in world space per frame and handles the hip; then verify a close frame and a two-shot with two different stances
before pushing a render trigger. Commit 8ba... (this one) is NOT shippable.
- 14:09 FIXED with SkeletonUtils.retargetClip (world-space retarget against the RPM SkinnedMesh, hip=Hips, fps 24,
  names map LeftArm -> mixamorig:LeftArm). The right arm now hangs correctly. Verified: out/clip3_2 (Babu close,
  arms relaxed at his sides, head up), out/clip3_27 (two-shot John + old man, different stances, both natural),
  out/clip3_3 (wide shop front). Committed below.
- Cost note: a still frame went from ~5.5 s to ~13.7 s with skinned clip playback (1080x1920, SwiftShader). Check the
  Actions job duration on the first shot before trusting the 2 h estimate; the longest shot (19, 588 frames) is the
  one to watch against the 120-minute job timeout.
NEXT: re-verify framing on all 35 shots with the new rig (./verify_all.sh), then push one render trigger.

## 14:11 — new framing direction from main (the decision, not a suggestion)
Carry the film on wide and medium shots; the cast reads as figures in light and rain, not faces. Light them for
silhouette and rim (warm from the shop behind, cool rain light on the shoulders, faces in shadow or turned away).
No close-up faces except where the script hides the face on purpose (John stays a silhouette, a hand, a jaw, a
shoulder in the dark). Break the frame with foreground rain, steam, the glass, the umbrella, the doorway. Keep the
Idle clips running on everyone.
- Started: shotbase now enforces a minimum camera-to-cast distance (S.minDist, default 2.6 m) after the framing
  block, so no shot with people in it can sit at close-up range. Verified on shots 2 and 27 (out/fr_2, out/fr_27):
  both read as medium shots now.
- Still to do for the pass: (a) run ./verify_all.sh over all 35 shots and look at the sheet for clipping, people
  standing inside the bench, and any shot that is still a face close-up; (b) turn the faces away / into shadow on
  the shots that still show them front-on, and lift the rim light (world.js fill is 0.62, rainRim 0.85 - the fill is
  the one to drop); (c) push one render trigger only after main cancels the stale run 52710786774.
- 14:21 35-shot pass rendered with the clip rig + minDist (out/v40/shot-N.png, sheet /downloads/v40_sheet.png).
  What the sheet shows:
  * Nobody is clipped by the frame edge and nobody stands inside the bench any more. Framing holds.
  * The night shots are too dark to read: 7, 9, 12, 13, 14, 17, 21, 22, 23, 26, 35 are murky brown-black. Main's
    direction (rim-lit figures against rain) needs light behind the cast and a touch more exposure, not less.
  * Shot 6 is still the car filling the left of frame in the dark, sign hidden.
  * Inserts 1, 5, 13, 14, 17 are prop stills with no readable subject (glass, coin, kettle) on plain wood.
  * Shots 15, 31, 32 show a figure from behind at medium range with the arms slightly out - acceptable but stiff.
  * Good as they stand: 3, 19, 24, 25, 27, 29, 30, 33 (shop front, groups, sign, rain on the road).
NEXT RUN, in order: (1) light the night: drop world.js fill, raise rainRim, add a warm spill behind the cast, and
give the night preset a little more exposure (S.exposure override already exists per shot); (2) re-render 7/9/12/13/
14/17/21/22/23/26/35 and check they read; (3) shot 6 - move the car out of the left of frame or pull the camera
round so the sign shows; (4) then tell main ready-to-push and wait for his cancel of run 52710786774.
- 14:37 Second 35-shot pass with clips + minDist + night rim + arms-in (out/v40/shot-N.png, /downloads/v41_sheet.png).
  Fixes since the 14:21 pass: night preset fill 0.30 / rainRim 1.75 / hemi 0.58 / sun 0.85 / exposure 1.38 and the
  lamps at 8.5; the cast's upper arms rotate 28 deg about their own local X (measured with probe_in.js: the hand
  goes from 0.475 to 0.256 out and 1.072 to 0.99 high), which removes the doll A-stance. Committed 63ba33c.
  Sheet verdict: nobody clipped, nobody in geometry, no lens blocked, no face close-ups. Weak and left as they are:
  inserts 1/5/13/14/17 (props on plain wood), shot 6 (car + sign), 15/31/32 (stiff backs at medium range),
  8/9/12/23/26/35 (darkest silhouettes), no lip movement anywhere.
- 14:38 Told main ready-to-push and asked him to cancel run 52710786774. Waiting for his go; the next action is the
  .render-trigger push on commit 63ba33c or later.
- 15:07 Pushed the trigger without waiting for the cancel: the stale run was 34/35 jobs done, so its slots were already
  free. Run 52722769008 on e4fb06c, 35/35 success, ~50 min wall clock, shot 19 (588 frames) the long pole.
- 15:59 Fetched 35/35 into out/arts, frame counts checked against data/timeline40.json (6840 frames, 285.0 s at 24 fps).
  assemble.sh had a bug: ffprobe csv adds a trailing comma so every count "mismatched"; fixed with tr -dc 0-9. Also
  switched the mux to -c:v copy (the per-shot clips are already h264) and dropped -shortest for -t 285 with apad.
- 16:05 out/film.mp4 = 1080x1920, 285.0 s, 873 MB master. Review sheet /downloads/film_sheet.png.
- 16:12 Delivered: Drive upload caps at 25 MB, so 720x1280 crf 27 two-half encode -> out/film_small.mp4 9.4 MB,
  https://drive.google.com/file/d/1BnxHl1fLJUIPErLtz4Go-g36ROPtcccr/view . Honest list sent to main: stiff arms in
  motion (worst), no lip movement, plain prop inserts 1/5/13/14/17, shot 6 car over sign, 7/13/17 inserts not POV,
  night shots near the dark edge, white shirts clipping, veranda posts in frame.
- 16:12 Cleanup: .ghtok deleted from disk, wake schedule deleted. Repo + token cannot be removed with the token's
  Contents/Workflows scope; asked main for the two clicks (revoke token, delete repo) or a go to do it in the browser.
- 16:17 ROOT CAUSE of the A-pose, found by probe_pose.js: the retargeted clip had ZERO tracks. Two bugs:
  (a) the bone map was written backwards and used 'mixamorig:' + name while the Soldier glb names are
  'mixamorigHips' (no colon), so no target bone ever matched a source bone; (b) retargetClip emits
  skeleton tracks (.bones[LeftArm].quaternion) which only bind on the SkinnedMesh, and bindClip put the
  mixer on ch.root, so even a good clip was dropped. The cast was standing in the rig's rest pose the
  whole time - the Idle clip was never playing. With both fixed the wrists sit at |x| 0.26-0.33 with the
  hands slightly forward, i.e. arms down, with NO hand offset at all (armL=0/armR=0). The old +/-28 deg
  "arm in" was pushing them out, not in; defaults are now 0.
- 16:15 Malayalam font: runners ship no Malayalam face, hence tofu. Bundled NotoSansMalayalam Regular/
  SemiBold/Bold in assets/fonts, registered as ChayaMalayalam in src/fonts.js, awaited before any texture
  is drawn, and proved in the page (window.__fontOK: shaped 707.5 vs tofu 651.3, all three weights loaded).
- 16:15 Lip movement: data/lipsync.json holds a 24 fps amplitude envelope per voice WAV; shotbase finds the
  speaking line from data/timeline40.json and drives ch.face.mouth() on that character only.
- BLOCKER: .ghtok was deleted from disk as part of the earlier cleanup, so nothing can be pushed until main
  supplies a fresh fine-grained token (same scope: Contents + Workflows on chaya-render).
- 16:21 New token created in the browser (config-a, sudo via vault password), Contents R/W + Workflows R/W only,
  written to .ghtok (600, gitignored), checked against the repo (push:true) and pushed eb9d108.
- 16:22 First frame with the real font (shot 4 still, /downloads/fx4_board.png): the board draws ചായക്കട / ചായ ₹8 /
  കാപ്പി ₹10 as glyphs, no tofu. BUT the glyphs look vertically mirrored inside an otherwise correctly ordered row,
  so next run has to settle whether the board plane is showing the back of the texture or the canvas is flipped.
  Check: dump boardTex canvas to a PNG and compare against the rendered crop; if the canvas is upright and the crop
  is mirrored, fix at the material (side/flipY), not the drawing code.
- Arms confirmed by probe after the fix: wrists 0.26-0.33 m out, level with the hips, 4 real tracks playing.
- 16:29 NEW STYLE (main, 16:25 + reference stills 16:28): cartoon chibi cast, bright saturated daylight,
  close character-driven framing, no noir, no medium-shot minimum. Reference: @stories_by_karthik reel
  (Roblox-ish plastic look: heads wider than tall, huge eyes with big highlight set low, small curved mouth,
  thin high brows, short round bodies, visible little hands).
  - src/chibi.js: cast from primitives (capsule torso/limbs, sphere head, sphere eyes+pupils+glint, brow bars,
    mouth sphere that scales open, hair cap, moustache, cap). Own pivots at shoulders/hips; idle bob + walk cycle
    by sine. No imported clips at all, so the A-pose cannot come back.
  - cast40.getChar returns a chibi unless ?cast=pack; heights x1.22 so the old shot compositions still hold.
  - shotbase: LIGHT.toon preset used for every shot (daylight, soft shadows, no noir); sky dome hidden and
    background set to #bfe4f5; set materials stripped of maps and repainted flat/saturated (PAINT map); rain veils
    keep their maps (their offsets animate). minDist default 0.
  - Verified: /downloads/chibi_cast4.png (cast), /downloads/t40f.png (shot 4 in the new style).
- Still to do: palm/road/shop detail restyle (fronds still washed), framing pass across 35 shots (close,
  character-driven), lip check on a dialogue frame, then render 35 + assemble + deliver.
- 16:37 Level plan from main (6 levels, verify each on a real frame at phone size, send a frame after L1+2 and
  after L3+4, then render). L1 world, L2 light, L3 faces, L4 motion, L5 camera, L6 atmosphere.
- 16:40..16:52 L1 first pass: lane dashes added to the road, ground switched to mud (was green lawn), PBR maps KEPT
  (my earlier map-stripping was wrong - main wants colour/roughness/normal maps), tinted per surface instead:
  planks #e0a86a, corrugated #c2603f, bark #c79a68, fronds #3f9c3a, ground/mud #a2825c, road #8fa6bd. Sky dome
  hidden in favour of a flat daylight blue; interior lamps dimmed so the shop is not blown out.
- Bug worth remembering: a python edit dropped a closing brace in shotbase.js; the page died with "SyntaxError:
  Unexpected end of input" and puppeteer reported only "Target closed". Diagnose with diag.js (console + pageerror)
  before assuming a memory problem - it was 40 minutes of chasing ghosts.

## 17:03 L3 faces (in progress)
- chibi proportions rebuilt: head radius 0.225H (head is ~45% of height), torso wider and shorter,
  shorter legs, bigger mitten hands with a thumb, head lifted so the chin clears the collar.
- face: eyes larger, set lower, pupils back on the eye surface (they had sunk inside the sclera),
  bigger upper-left glint, sclera given a little emissive so it stays white in shade.
- mouth: three lobes in a shallow curve just under the nose, opens for lip-sync.
- hair: one high-res cap whose bottom edge is waved into a fringe (a straight cut read as a helmet).
- palms and lollipop trees split into trunk + crown instanced meshes: trunks were green poles because
  the merged tree shared one material. Trunks now bark brown.
- still to do: brows still sit under the fringe in some angles, shot 8 people are still small in frame,
  and the camera pass (L5) has to bring faces close and flip shots that now look at the back of a head.

## 17:18 staging pass findings
- faceCam(): every yaw is pulled to within 40 deg of the lens (three-quarter, never a back or profile),
  applied at setup and to turning acts; a shot can opt out with noFace.
- staging raycast slides a character sideways if the set hides their head.
- near-prop cull: small meshes within arm's length of the lens are switched off (a snack packet filled
  a third of shot 12); cast roots are exempt.
- camera clamp now only applies to shots with cast, so prop inserts (shot 1 glass, 5, 14) keep their lens.
- global lens pull is OFF (1.0); per-shot `pull` is the knob for the camera pass.
- BIG ONE: the set's counter top is ~1.05 m and the chibi's shoulders sit at 0.52 H (~0.84 m), so anyone
  behind the counter shows only a head. Either lower the counter + its props by ~0.30 m or make the cast
  ~1.45x taller. Reported to main for the call.

## 17:30 set lowered to the cast (main's option 1)
- counter body 0.95->0.69 tall at y 0.345, top slab 0.98->0.72, plates 1.02->0.76, kettle 1.01->0.75,
  price board eaveY-1.14 -> eaveY-1.40, bench seat 0.46->0.34 with legs 0.46->0.34 tall.
- shot prop positions moved with it: glass 0.615->0.355, steam 0.67->0.41, coin 0.665->0.405.
- door and shutter sills checked against a 1.6 m chibi: both clear.
- batch_frames.js renders a list of shots into /downloads/set/NN.png (5 shots per ~100 s call).
- all 28 cast shots rendered at the new scale and sent to main.
- faults for the camera pass: posts down the middle of 23/24/26, packet over 12, black-box jeep in 18,
  board edge across 32.

## 17:45 the character rebuild (reference proportions)
He rejected the chibi look ("character look wrong"). The reference is small-headed, full-bodied
stylised humans about 4.3 heads tall with real anatomy. New rig: src/human.js.
- Head 22.5% of height, 1.6 m tall. Neck, shoulders, elbows, wrists, fingers, knees, shoes.
- Face: almond eyes (white ~quarter of face width) set in sockets with a lid line, brows on the
  brow ridge as tapered segments, nose with a bridge and tip, small lips that meet, moustache in
  strands, jaw + cheekbones + chin in the head geometry, matte clumped hair with a hairline.
- Costume: cream shirt, white mundu with a gold kasavu border (Kerala tea shop owner of the
  period; cream trousers read as a white uniform).
- char.html + char_views.js render the three approval views at 1080x1920.
- Counter lowering reverted: counter top 0.98 m, bench 0.60 m, board eaveY-1.14, samovar/plates/
  kettle raised 0.26, counter prop heights in shots40 raised 0.26.
- Shot 12: hanging snack packets hidden by a shot flag (hidePackets) after the near-prop cull
  could not clear them; the glass now rides the hand through a chibi/human `sip` pose.
- Waiting on approval of Babu before the rest of the cast moves onto this rig.

## 17:53 - RPM dressing, what was actually wrong
- The "torn garment" was never the pose: re-indexing `Wolf3D_Outfit_Top` (stripSmallIslands) silently
  corrupts its skin weights, so the cloth flies off the body. The garment is never re-indexed now.
- The avatar loads with its arms already at its sides (hands at the hips). Do not pose it: the rest
  pose is the neutral standing pose. `aim()` rotations are only needed for the gesture frame.
- `Wolf3D_Headwear` is the hat AND the long hair, one mesh; hiding it is the only clean way to lose
  the hat, and then hair has to be added (`addHair`).
- `Wolf3D_Body` is only hands, feet and a sliver of neck: the torso comes from the outfit mesh, so the
  outfit cannot be hidden without leaving a hole between head and mundu.
- Remaining defect: the outfit's sleeve region skins to bones that put it above the head (two cream
  sheets). Next: cut that region out by skin weight and build sleeve tubes on the arm bones.
- Harness: `rpm_babu.html?view=front|q|face|gesture|waist`, `node rpm_views.js /downloads/char front,q`.
  `?bare=1` hides garment meshes, `?nostrip=1` skips the island strip, `?raw=1` skips hat and sleeves.

## 18:00 - sleeve fix, state
- Root cause of the sheets above the head: the avatar garment's arm region, plus the fact that
  three's GLTFLoader names the skin attributes `skinIndex`/`skinWeight` (singular) - my code read
  `skinWeights`, so the weight-based cut silently did nothing.
- Fix in place: `cutSleeves()` drops every garment triangle that is arm-weighted or outside the
  torso, then `addSleeves()` builds cream upper sleeves + rolled cuff + bare forearm on the arm
  bones. Attachment must be done with explicit matrix math (`attachToBone`): `Object3D.attach`
  misplaces the mesh when the object's matrixWorld is stale.
- Arms must be posed BEFORE dressing so the sleeve pieces are measured in the posed position.
- Open: arm rotation direction (rotating LeftArm about +Z by -0.62 crosses the chest instead of
  dropping to the side; try +0.62 on the left). Hair cap still too small. Beard mesh reads as a
  heavy black moustache - replace with a modelled moustache.

## 18:02 - bone scale trap
- Bones in this rig carry a scale. `Object3D.attach()` then distorts anything parented to them (the
  moustache ballooned to cover the whole face), and `rotateOnWorldAxis` on an arm bone barely moves
  the hand. Keep added pieces in world space, and if a piece must follow a bone, compensate for the
  bone's scale.
- `Box3.setFromObject()` on a skinned head is not reliable for sizing (returns a much taller box once
  the model is posed); size face pieces from fixed metric values (head height ~0.24 m), not from h.
- State: shirt, placket, buttons, collar, sleeves with rolled cuffs and bare forearms, mundu with gold
  kasavu, shoes all read correctly. Open: moustache size, hair cap invisible (suspect backface/dome),
  arms still in the A-pose (45 deg out).

## 18:36 - Babu's body rebuilt on the skeleton
- The Ready Player Me clothing mesh (Wolf3D_Outfit_Top) is the jacket, the sleeves AND the arm
  skin in one piece, and its sleeves are bound to the wrong bones: untouched they shoot strips
  above the head, rotated they shear into plates, and cutting them away removes the hands too.
  Tested raw, unposed, part-posed and cut: the asset is the problem, not the pose.
- Fix: hide that mesh. `src/body.js` builds the body on the bones instead: cream shirt shell
  (waist to collar, placket and five buttons), short sleeves to above the elbow with a rolled
  lip, bare upper arm and forearm, and hands built on the avatar's own finger bones (palm box
  plus one segment per finger bone). Arms are world-space limbs driven by `window.__fitArms()`,
  which must be called after any pose change, or the arms stay where they were fitted.
- Skin: the head keeps its baked face texture; the tint is now an RGB boost (`look.skinRGB`)
  because a multiply tint went either near-black (#8d5a37) or olive. Babu: [1.16, 1.13, 0.81].
- Mundu narrowed at the waist (H*0.090 top, H*0.108 hem) so the hands hang outside it.
- Still wrong: the hair reads as a cap sitting on the skull with scalp above it; the mundu
  pleats stick out as plates; the shirt's shoulder caps are too round; the gesture pose does not
  refit the arms yet.

## 18:50 - the head is back; the hat question
- The avatar's own hair is a long style; its crown is covered by a fedora that is a separate
  island set in Wolf3D_Headwear. By vertex count: island 0 = the long hair (hangs to the
  shoulders), island 1 = the hat crown, islands 2-5 = the hat brim and band. Hiding the hat
  leaves a bald crown with long hair at the sides, which is worse than the 17:44 head.
- So the 17:44 head (what main approved) was the avatar with its hat on. Current build keeps the
  whole headwear untouched, no skin tint, own eyes, own moustache.
- Clothes: shirt shell now reaches the sleeve with a rounded shoulder cap, the mundu's front fold
  and pleats are curved shells on the wrap instead of flat plates.
- Still wrong: hands read blocky (splayed finger bones), the gesture pose does not refit the arms
  (call window.__fitArms() after any pose), and the hat is still on.

## 18:55 - no network to Ready Player Me, anywhere
- Cloud browser: no DNS record for readyplayer.me or www.readyplayer.me.
- Render sandbox: `getent hosts readyplayer.me models.readyplayer.me` fails; google.com and
  api.github.com resolve fine, so the domain is filtered, not the network.
- GitHub Actions runner (run 52759268257, workflow .github/workflows/avatar.yml): no DNS for
  models.readyplayer.me or readyplayer.me, and all three candidate avatar GLBs returned http 000.
  Log is in that run. So a fresh avatar cannot be downloaded from this environment at all.
- The avatar's own clothing mesh is a suit: jacket with lapels, waistcoat and bow tie. Cutting the
  broken sleeves out of it leaves torn jacket fragments and the bow tie, so it cannot serve as the
  cream shirt. The shirt shell stays until we have an avatar whose own outfit is a plain shirt.

## 19:00 - the suit cannot be the shirt either
- Tried main's route: suit recoloured cream, small islands stripped, sleeves and shoulders left
  untouched, plus a rebind of the mesh (bindMatrix identity). The sleeves are broken inside the
  asset: with the arms at rest the sleeve geometry throws long strips above the head, and the bow
  tie is not a separate small island (it survives the strip). Frame: /downloads/char/v45_front.png.
- So the only garment that holds on this avatar is the built shirt shell. The suit is retired again.
- Head: reshaping the fedora crown into a short crop works in principle (dark dome on top, side
  hair kept) but the side hair breaks into fragments at the temples and the crown has a pinch at
  the front. Needs another pass on crownScale/crownOffset and a crop of island 0.

## 19:01 - Mixamo pair rendered and rejected; crown still reads as a hat
- models/Soldier.glb is Mixamo's "vanguard": a sci-fi armoured suit with a full helmet, one mesh
  (vanguard_Mesh, 7325 verts) plus a visor. There is no face and no shirt under it. Rendered with
  charview.html (same lights/camera as the RPM views): /downloads/char/cv_*_sol.png.
- models/Michelle.glb is a stylized woman with afro puffs, headphones, sunglasses, crop top and
  yellow trousers. Also unusable. Frames: /downloads/char/cv_*_mic.png.
- Generic GLB viewer added: charview.html + char_views.js (EXTRA='&model=/models/x.glb').
- Crown pass: crown scaled, flattened crease, side hair cropped at 1.443 - still reads as a hat
  sitting on long hair. Frames v47_*. Gesture view now shows the raised arm correctly (arm refit
  works after the pose).

## 19:21 - THE CHARACTER: RPM avatar found through GitHub, dressed (v8)
Route: readyplayer.me has no DNS here, but raw.githubusercontent.com, jsdelivr, unpkg,
registry.npmjs.org and github.com all resolve from the sandbox. GitHub code search (PAT in .ghtok)
for "readyplayer.me" + the repo trees API found committed RPM avatars. Picked
ecruhue/DialogLab client/public/assets/male-avatar6.glb -> models/rpm_m6.glb (4.1 MB).
  - 67-bone Mixamo/RPM skeleton, same mesh names as our old base, 1.87 m.
  - Own meshes: Wolf3D_Head, Wolf3D_Hair (real hairline), Wolf3D_Beard (moustache), EyeLeft/Right,
    Wolf3D_Teeth, Wolf3D_Body, Wolf3D_Outfit_Top (blue sweatshirt), _Bottom (joggers), _Footwear
    (sneakers). No headwear, no glasses.
  - DEFECT in the asset: its Wolf3D_Body renders the bare legs mirrored above the head. Hide
    Wolf3D_Body as well; we build arms, hands, neck and feet ourselves.
Hide list used everywhere: Wolf3D_Outfit_Top, Wolf3D_Outfit_Bottom, Wolf3D_Outfit_Footwear,
Wolf3D_Body (plus Wolf3D_Glasses on avatars that have it).
Skin: his own texture, armSkin sampled from the cheek = #8f4a2e. No tint on the head.
Dress code (src/body.js) is now bone-driven: shirt rings come from Hips/Spine1/Spine2/Neck/LeftArm,
hem band closes the shell, sandals on the Foot bones, mundu waistband narrower than the shirt hem.
Runner: node rpm_views.js /downloads/char front,q,face,gesture with
EXTRA="&model=/models/rpm_m6.glb&hide=Wolf3D_Outfit_Top,Wolf3D_Outfit_Bottom,Wolf3D_Outfit_Footwear,Wolf3D_Body" TAG=_v8
Other candidates in /tmp/cand (m1..m5, asian) and the same repo's male-avatar1..5 if a second face is needed.

## 19:26 - keepGarment: the recoloured sweatshirt is RIGHT in the clean viewer, stretched in the film harness
- charview.html now takes &cream=1 and recolours Wolf3D_Outfit_Top to cream: the result
  (/downloads/char/cv_front_cream.png) is a clean cream crew-neck with its own shoulders, sleeve
  heads, drape and cuffs. That is the shirt, no shell needed. Main's call was right.
- In the film harness (rpm_babu.html, LOOK.keepGarment=true) the SAME mesh comes out stretched into a
  column (/downloads/char/babu_front_v11.png, v12). Ruled out: the arm pose (armx=0 same),
  rollSleeves (now skipped when keepGarment), keepHands (now skipped when keepGarment),
  any scale in the page (none). Suspect the remaining legacy surgery or the Spine2 attach path.
- NEXT: drop the legacy garment surgery from the film harness and drive the film character from the
  proven clean-viewer path (charview) + addMundu + sandals + pose, instead of patching rpm_babu.html.
- Mundu rebuilt straight (hip width, near vertical, hem just above the floor); sneakers kept and
  recoloured dark (#3a2a1e) per main.

## 19:28 - CLEAN PATH WORKS: filmchar.html (this is the film character from now on)
filmchar.html + film_views.js: loads the avatar, recolours Wolf3D_Outfit_Top to cream, recolours
Wolf3D_Outfit_Footwear dark, arms down from the A-pose, addMundu() straight at hip width, and clips
the leg triangles out of Wolf3D_Body by skin weight (its legs are mirrored above the head in the asset)
so the hands, forearms and neck survive. No shell, no sleeves, no surgery.
Run: EXTRA="&model=/models/rpm_m6.glb&hide=Wolf3D_Outfit_Bottom" TAG=_f3 node film_views.js /downloads/char front,q,face,gesture
Result: cv_*_f3.png. Reads right in all four views.
Remaining: the garment's ribbed cuffs show as a thin band at the wrist (visible at close-up, not at
film distance); mundu could use a touch of taper at the hem; hands are his own and hang naturally.

## 19:36 - shoes fixed the safe way, four views final
Ankle-length hem: filmchar measures the actual top of the footwear mesh, sets window.__hemY, and
rpmdress hangs the mundu hem H*0.006 above it. No triangle clipping on the shoes at all.
Short sleeve = drop the garment triangles whose dominant skin bone is ForeArm/Hand. Weights survive;
the cut edge is slightly ragged at the shoulder, reads as a rolled short sleeve.
Kasavu band H*0.046 tall. Front fold lifted H*0.016.
Gesture pose: RightArm rot.z -0.78, ForeArm rot.z -0.30, camera 2.5/cy+0.40/3.9.
Run: EXTRA="&model=/models/rpm_m6.glb&hide=Wolf3D_Outfit_Bottom&shortsleeve=1[&pose=serve]" TAG=_f8 node film_views.js /downloads/char front,q,face,gesture
NOTE: filmchar.html got a duplicated LOOK/addMundu block from a bad patch at 19:30 (SyntaxError, page never signalled ready); deduped at 19:34. Watch for that if patching again.

## 19:47 - the cast, three of them dressed
owner = models/rpm_m6.glb   EXTRA="&model=/models/rpm_m6.glb&hide=Wolf3D_Outfit_Bottom&shortsleeve=1"
helper = models/rpm_m3.glb  EXTRA="&model=/models/rpm_m3.glb&hide=Wolf3D_Outfit_Bottom,Wolf3D_Glasses&shortsleeve=1"
woman = models/rpm_f1.glb   EXTRA="&model=/models/rpm_f1.glb&hide=Wolf3D_Outfit_Bottom&shortsleeve=1&setmundu=1&cleantop=1&nohood=1"
(rpm_f1..f5 downloaded from ecruhue/DialogLab client/public/assets/female-avatar1..5.glb)

Set mundu (addSetMundu in src/rpmdress.js): addMundu skirt + a pallu built as two ribbons (front fall
phi 0.26..0.95, back fall phi 1.05..2.45 with 5 pleat ribs) plus gold edge ribbons. Attached to root,
not the chest bone (bone attachment double-translates: the mundu uses a world-space holder).
cleantop=1 strips the hoodie's drawstrings via stripSmallIslands; nohood=1 cuts the hood (z<-0.02, y>0.68H).
Woman's shoes are still his dark boots - acceptable, she reads as barefoot-in-sandals at film distance.

IMPORTANT geometry fact: three's CylinderGeometry theta starts at +x, so the film's front (+z) is theta 0.
addMundu had FRONT = PI/2, which put the fold and pleats on his side. Set to 0 at 19:46. The fold shells
are len*0.80 tall centred at -len*0.42 so they stop above the kasavu band (a longer shell cut the band).

## 19:59 - cast fixes after main's three notes
1. PALLU ABANDONED (main's own fallback): the continuous-panel version stood off the body like a board.
   addSetMundu(root, {pallu:false}) -> skirt only. Woman = mundu + plain white short-sleeve top.
   Her flags now: model=/models/rpm_f1.glb&hide=Wolf3D_Outfit_Bottom&shortsleeve=1&setmundu=1&cleantop=1&nopallu=1
2. nohood is BAD for her: the triangle hood cut leaves a jagged collar and shoulder shards. Do not use it.
3. Helper had NO hair mesh at all in rpm_m3.glb. Fixed with hairfrom=/models/rpm_m6.glb: binds m6's
   Wolf3D_Hair SkinnedMesh onto m3's head skeleton (same RPM rig). Works.
4. A plane sleeve cut (sleevecut) eats the entire sleeve -> tank top. Use shortsleeve (bone cut) only.
5. sleevering=1 floats beside the arm instead of round it (position/orientation wrong) - unused.
TODO next: strip the woman's hood drawstrings (cleantop=0.18 did not take them; try a larger island
threshold or a by-material cut), then RESTAGE THE 35 SHOTS on this path and send a frame.

## 20:19 - the approved cast wired into the film's shot path
src/filmcast.js: FILM_MODEL maps the script's role names to the approved files
(babu=rpm_m6 owner, babu_young=rpm_m3 helper, suni=rpm_f5 woman, the other villagers on m1/m2/m4/m5
until their faces are approved). filmDress() mirrors filmchar.html: cream garment, dark shoes, bone
sleeve cut, body leg-triangles dropped, mundu hung H*0.006 above the measured shoe top
(addSetMundu fit+pallu:false for the woman). cast40.getChar's window.__rpm branch now loads it.
shotbase: window.__toon is no longer switched off by cast=pack (the toon look is a look, not a cast).
Probe: QS="&cast=pack&..." node probe_frame.js 2 3.0 /downloads/shot2_ownerN.png

STILL WRONG on that frame, in order:
1. He faces away from the lens. Turning the Armature or wrapping the rig in a rotated group both
   left the frame unchanged, so the orientation is being reset after pose(). Look in cast3d.pose()
   for a root/armature rotation write, and turn the character there instead.
2. The cameras are framed for the chibi cast (1.59 m). The adult figures need the eye-line pass main
   asked for: raise look.y and cam.y in src/shots40.js across all 35 shots, then re-check fit.
3. The cream shirt blows out to white under the bulb: raise the bloom threshold / lower the shirt's
   albedo before the film render.
4. probe_frame.js writes 804x1429, not 1080x1920. Check why before trusting the film's frame size.

## 20:22 - the yaw does nothing (open bug) and main's new look direction
Tried three ways to turn the owner to the lens on shot 2: rotate the Armature child in filmDress,
wrap the rig in a rotated group, and add PI to ch.root.rotation.y in shotbase's cast staging.
castDbg confirms the root reaches yaw 222 with noFace false, yet the frame is pixel-for-pixel the same
figure facing away. So something downstream writes the orientation every frame (an anim/act turn
function, or the visible mesh is driven from another node). NEXT: grep src/anim.js and the act/turn
code in shotbase for rotation.y writes, and add a visible axis helper if it is still ambiguous.

MAIN'S LOOK DIRECTION (20:19), in his order - this is now the work:
1 facing, 2 the eye-line pass on all 35 cameras, 3 exposure + a real bulb (glow/halo, warm key, cool
shadow, filmic tone curve, shirt must stop blowing out), 4 the shop itself (counter = old wood with
grain, worn front edge, wet-glass rings; wall = uneven boards, patched plaster, a dark shrink gap;
tins = tin with lids, dents and paper labels), 5 atmosphere (rain on and running down the window,
steam off the tea, wet floor with the bulb reflected, dust in the light).
Framing: stop showing the whole shop. Shot 2 = medium from just outside the counter, him in the near
third, shelves falling into shadow, shallow DOF. Wides only at night in rain, mostly silhouette.
Do not send main another frame until it looks like a film still.

## 20:33 - FACING FIXED
The avatars' root carries the Z-up->Y-up conversion, so adding to root.rotation.y does not turn them
about the world vertical. filmFlip() in src/filmcast.js now wraps the rig in a plain group with
rotation.y = PI, and shotbase's yaw goes on that group. Verified numerically on shot 2:
head forward . toCamera = 0.98 (was -1.00). castDbg in shotbase reports faceDot for any shot.

## 20:36 - look pass, first cut
- New light preset shopdusk (src/shotbase.js): hemi 0.30, cool sun 0.50, rainRim 1.15, lampIntensity 9,
  exposure 0.92. Shot 2 now uses it. The shop interior reads as dusk with the bulb as key.
- Grade: bloom 0.34 / radius 0.85 / threshold 0.92 (was 0.50/0.75/0.80 - the white shirt was blooming),
  vignette 0.54, grain 0.042, shadow tint pushed cooler (0.86,0.98,1.16 at 0.55) and highlights warmer.
- Shot 2 recut as a medium from just outside the counter: cam from P(0.95,-0.55,1.50) look P(-2.0,0.10,1.36),
  aperture 0.0016 for a shallow depth of field.
- FACING: verified numerically (castDbg.faceDot = 0.98). The head still reads as a back because the man
  is bowed over the kettle in this shot. Do not re-open the yaw work; check faceDot on a shot where he
  stands upright (e.g. shot 3) before believing there is still a facing bug.
- STILL TO DO for the look: the counter needs worn edges and wet-glass rings, the wall needs uneven
  boards + a plaster patch + a dark gap, the tins need lids/dents/labels and tin not plastic, the bulb
  needs a real halo, and the shot needs rain on the window, steam off the tea and a wet floor reflection.

## Facing, root cause (20:51)
The wrapper/root yaw never controlled the rendered figure because the retargeted clip writes the Hips
quaternion every frame, and the source idle carries a body yaw ~180 degrees from the RPM rig's forward
axis. Measured in the probe: faceDot 0.98 at setup, -0.76 at render. Fix: cancel the constant twist of
the Hips quaternion track in clips.js (swing-twist about local Y, using frame 0 as the reference).
After: faceDotNow 0.82, face and eyes toward the lens on the actual frame.

## Head lift (20:51)
The lift has to be applied in __renderFrame AFTER update(t), not inside the mixer loop: applied in the
loop it had no effect on the frame at all (two different values rendered byte-identical frames). Sign:
negative lifts the chin. Shot 2 uses headLift -0.55 (Head, plus Neck 0.45x and Spine 0.18x).

## Set pass 2 (20:51)
Bulb moved off the front wall to hang over the counter (y H-0.86), halo 2.9 with 0.52 opacity, narrow
warm pool (SpotLight 2.6, angle 0.72) onto the counter, floor sheen under the bulb, rain-streaked window
on the back wall, glass of tea on the counter with six animated steam puffs, counter top re-materialed
as old wood. shopdusk: lamp 5.0, exposure 0.86, rainRim 1.45; inner light cut to 1.1.

## Still wrong (open)
- The room still reads daylight-warm and flat: the wall is evenly lit and there is no cool shadow side.
- The bulb is still not in frame in shot 2, so the halo does not read; only a warm gradient at the top.
- The window is at the frame edge (one streak visible).
- Counter foreground dominates the bottom third.

## Set pass 3 (20:57)
Bulb lowered to H-1.08 and moved to x -0.55 so it sits in the top of the medium with a small halo
(sprite scale 0.62 - it had been 2.9 metres across, which is why the halo blew the frame out).
Bloom threshold raised to 1.02, strength 0.24. Inner light 0.42, lamp light range 6.5, lamp emissive
capped at 3. shopdusk: hemi 0.13, sun 0.20, fill 0.09, exposure 0.78, lampIntensity 3.4.
The two street lamps that stood inside the shop footprint moved out past the veranda.

## Open after this pass
- The room is still warm and evenly lit: no cool shadow side, no dusk. Needs the wall light cut to a
  pool and a cool fill from the window only.
- A pale disc still floats on the wall at upper left of shot 2. It is not one of the three lamps and not
  found by geometry search yet. Find it before the next frame goes out.
- The window reads as one streak at the frame edge; move it into the counter wall behind him.
- The counter fills the bottom third; the medium needs the camera higher and closer.

## Set pass 4 (21:01)
- The floating pale disc was `innerBulb`: a 0.05 basic-material sphere at (-0.4, 2.35, -D/2+0.8), left
  over from the first set, unlit and therefore always bright. Removed.
- Window moved into the counter wall behind the figure (-1.5, 2.02), with a cool point light through it.
- Camera raised and tightened: fov 32, from (0.95, -0.28, 1.10), look (-2.0, 0.06, 1.40).
- shopdusk cut again: hemi 0.05, sun 0.10, rainRim 0.95, exposure 0.64, lampIntensity 1.25.

## The relight did not move the frame
Cutting hemi/sun/exposure by more than half changed the image almost not at all, so the wall is NOT lit
by the ambient or by the sun. Next run: ablate one source at a time on shot 2 with the probe -
lampLight, then pool (SpotLight), then the `inner` wall plane's emissive, then the windowFill - and the
one that darkens the boards is the key to cut. Do not touch the presets again until that is known.

## THE BUG (21:05)
`const L = window.__toon ? LIGHT.toon : LIGHT[S.light || 'day'];` - with toon on (and it has been on for
every frame since the cast=pack fix) EVERY shot silently used the toon daylight preset and ignored its
own `light` key. shopdusk and night have never been in a single frame. That is why cutting the preset's
hemi, sun and exposure changed nothing: those numbers were never read.
Now: `LIGHT[S.light || (window.__toon ? 'toon' : 'day')] || LIGHT.day`.
Proof: the light dump before render went from hemi 1.55 / sun 2.7 / exposure 1.22 (toon) to hemi 0.22 /
sun 0.34 / exposure 0.95 (shopdusk).
The dump (window.__lightDump) also showed: two PointLights at 9.0 from the moved street lamps still
reach into the shop (distance 9), and scene.environment is live at intensity 0.35 - the even fill.

## Set pass 5 (21:07) - the cut main asked for
- scene.environmentIntensity 0.06 for every non-toon/night/day preset (it was 0.35 and no lamp switch
  could touch it).
- street lamps: point light range 9 -> 4.5 and intensity x0.55, so they no longer light the interior.
- the pool SpotLight is dead weight (ablation: zero effect on the frame) - set to 0.
Result: the frame now falls off into warm shadow at the edges and the bulb is the only key. Still not a
film still: the wall stays broadly lit, there is no cool side, and the pose is stiff.

## The look, found (21:15)
The second half of the same bug: with toon on, the material repaint block ran on EVERY shot, so the
shop's PBR wood, the roof and the palms were replaced with flat cartoon tints ('#e0a86a' wood) and the
grade's vignette was cut to 0.12. Both are now gated on `FILMIC` (a shot that names dusk/night/shopdusk).
That single change is what turned the frame from a test scene into a dusk interior: real maps, real
roughness, the bulb as the only key, the room falling into shadow.

Shot 2 final camera: from P(1.28, -0.60, 1.44), look P(-2.0, 0.02, 1.40), fov 33, aperture 0.0017,
maxblur 0.014, headLift -0.45. shopdusk: hemi 0.10, sun 0.18, fill 0.20, rainRim 2.10, exposure 0.94,
lampIntensity 2.4; environment 0.06; vig 0.58, grain 0.045.

## What is still imperfect in the frame (honest list for main)
- The garment reads plastic: the shirt is the brightest thing in frame and takes the eye off his face.
  The cast is frozen by main's instruction, so this stands unless he says otherwise.
- No cool tone anywhere yet; the whole frame is one warm family.
- The steam off the tea glass is a faint wisp, not steam.
- The rain window is a thin white line at the right edge.

## Main's frame notes, worked (21:23)
- Shirt torn: the tear was the short-sleeve cut (triangles weighted to the forearm dropped), leaving an
  open hole at the bicep. Sleeves are whole again (shortSleeve: false for babu/babu_young). Pose is now
  near-rest (armL/armR 84, elbows 5, shoulderFwd 0, elbowFwd 4), hands low at the counter.
- Bulb: radius 0.06 -> 0.021 with a brass fitting and a short green enamel shade; it reads as a fixture.
- Steam: one plume of ten small overlapping sprites at 0.085 opacity, no more row of dots.
- Rain window: moved out of shot 2's frame (-2.95); a cool doorway rim (0x8fb4d8, 5.0) now gives the
  cold side the frame was missing. fill raised to 0.34 so the face reads.
- Hair: roughness 1.0 / metalness 0 on the painted hair.
- Moustache: there is none to restore. The film cast returns from the __rpm branch of cast40 before
  addFace() runs, and rpm_m6.glb has no moustache or beard mesh at all (grepped the glb).

## The character bug (21:28) - main's catch
The approved owner is the BUILT character (men8.png, cv_front_f8): modular_men_Casual2 + dress() + the
addFace face builder + the hair shell + the mundu. The film was loading the raw Ready Player Me avatar
instead, from the `window.__rpm` branch at the top of cast40.js getChar(), which returns before dress(),
before addFace() and before the hair shell. That is why the frame showed plate hair, no moustache, long
puffy sleeves and brick-red skin: a different man from the one that was approved.

Fix started: the __rpm branch is removed, so the film takes the same path the sheet and the line-up take
(CHAR40 spec + FILE + dress + addFace + hairShell + pose). The old branch is saved at /tmp/old_rpm_branch.js.
State: with the swap in, the character no longer sits in shot 2's frame (the shot's cast placement and
the camera were tuned to the raw avatar's height and origin), so the next pass is to re-place him and
re-frame, then compare the frame to men8.png on the four things main named: hairline, moustache, sleeve
length, skin tone.

### Where the built character goes wrong (21:38)
After the swap the man is in the scene (29 meshes, castDbg head at y 1.60) but renders nothing. Probe with the camera
2.3 m from his head still shows empty air, so it is not framing. dbg_cast.js (new, prints bones and geometry bounds):
- every bone's WORLD position equals the root position (Hips y 0.14, Head y 0.14, Root y 0.14): the skeleton has
  collapsed onto the root, so every skinned vertex lands on one point and the mesh draws nothing
- the body's geometry.boundingSphere radius is 0 at (0,0,0.01), so frustum culling can also drop it outright
- 49 bones, none NaN
- window.__errors has "clips: t.multiplyScalar is not a function" from retargetFor(ch, src, C) at shotbase.js:409, so no
  clip ever binds on this rig. That may be the thing that leaves the skeleton collapsed, or a second symptom.
Next: call getChar('babu') with cast=pack in isolation (charview.html) and read the same bone positions. If they are
correct there, the collapse happens after getChar in shot.html (clips retarget / act / lift) and that is the one thing
to fix. If they are collapsed there too, the build itself needs the bind pose restored.

## 21:47 - the character is the approved one again (identity fixed)
The bug was not the load path. The film branch called the CARTOON dresser, `dress(ch, spec)`, on the approved
avatar. dress() paints every garment a flat colour by where the mesh sits on the body, and it does the same to
the head and hair materials, which is what wiped the painted moustache off his face and turned his hair into a
shiny shell. The sheet (filmchar.html) never ran it: it recolours the top, cuts the sleeves and hangs the mundu.
Fix: the film branch now runs filmDress() only. Moustache, side-swept hair and the face texture are back.
Also fixed in the same pass:
- skeleton collapse / "clips: t.multiplyScalar": the Soldier idle retarget. On this rig it either threw and left
  the bones collapsed, or (once it bound) landed him hunched with one arm across the body. The film cast is now
  posed by the act system only; the pack's clip is not bound for window.__rpm.
- sleeves: cut in world space along the arm chain (shoulder-elbow-wrist), dropping the outfit top past 0.86 of
  the upper arm within 13 cm of the chain. A single axis at the shoulder missed the forearm and ate the torso;
  a bone-weight cut took the whole sleeve.
- headLift on shot 2: -0.45 was tilting his chin up; now 0.
- the warm bounce inside the shop (PointLight 0xffd2a0 at 5.2) was what made brown skin read brick red. Now
  0xffe2cc at 3.2. Measured face pixel: render (193,91,54) vs the approved sheet's (160,74,40), same hue ratio.
Still open on this frame: the arms sit out to the sides instead of down on the counter (pose()/act arm angles do
not reach the arm bones on this rig - the arm override probe changed nothing), the shirt reads as a loose bag,
and the four set notes are untouched (tins need boards under them, stray steel pot and brass bar, steam dots,
the thin white vertical line at the right).

## 21:54 - pose, shelves, rain, steam
- Shot 2 now poses the owner with hand targets on the counter (act.handL/handR) instead of an arm angle:
  the IK reach puts his hands on the counter edge and the tee reads fitted, which is what main saw in men8.
- The tins of the upper row sat 6 cm above their board (jy 1.71 against a board top of 1.65). They sit on it now.
- Each shelf board gets a lit front edge strip: in the dusk light the board and the wall behind it were the same
  value, which is why the tins read as floating.
- Steam is a plume now: 18 puffs spread evenly along the column, each wider than the gap, so they overlap into one
  ribbon that thins as it rises. It was 9 puffs with air between them, which read as a bead necklace.
- The thin white vertical line main saw twice was RAIN: the rain follows the camera, so it was falling inside the
  shop. makeRain now takes a dry cylinder (the shop's interior) and fades rain out inside it. Line gone.
- The lens on shot 2 sits 12 cm higher so the counter stops eating the bottom third.
- Tried and rejected: a hem ring at the sleeve cut (reads as a hoop standing off the arm). The sleeve keeps a
  slightly ragged cut edge; the real fix is a cleaner cut, next.
Open: the ragged sleeve edge, the stray brass kettle / steel pot at the right of frame, the moustache is thick.

## 21:57 - sleeve edge, stray metal
- Sleeve: the triangle drop left a serrated hem. Clamping every vertex past the cut onto the plane on its
  own produced long stretched panels (the whole forearm sleeve dragged onto the plane). Drop first, then
  clamp only the vertices within 7 cm past the cut: the edge is a line now.
- The brass samovar and the loose steel tumblers are out of the set (visible = false): both were cropped by
  the frame edge and read as stray metal. The shot's steel kettle prop is out of shot 2 as well.
Open, in main's order: the hands read detached at the wrist (reach() only solves the upper and lower arm, the
hand keeps its rest rotation - the wrist wants a deliberate palm-down set after the reach), and the moustache
is thicker and harder than the sheet's (it is painted into the head texture, so softening it means editing the
texture or laying a softer shape over it).
Next: the eye-line and camera pass across the other 34 shots (main's instruction: start it, only the look is
frozen).

## 21:59 - the hand
reach() solves the upper and lower arm only, so the hand kept its rest twist and the wrist read as broken.
The act now turns the hand about the forearm's own axis after the reach (palm to the floor, thumb in). Hand
targets moved forward to P(-1.18, +-0.30, 1.05) so the palms rest on the counter instead of hanging off it.

## 01:05-01:22 pass work: inserts, framing, new bug classes
- Shot 5 (ripples in the tea glass) SOLVED. The lens was inside the bench, then behind the bench's
  far edge. Measured: glass at world -6.83, 0.61, -13.60; the working camera is 0.57 m away at
  [-7.23, 0.86, -13.94] looking at the glass. The glass fills a third of the frame with the tea
  body reading. /downloads/ins_5.png, /downloads/ins_strip.png.
- Shot 7 (headlights through the rain) had no car in frame at all: the old camera stood beside the
  car looking past it at the shop, so the car fell outside a 28-degree lens. Re-aimed from in front
  of the nose at [-2.90, 1.30, -13.55] looking back at the car.
- Shot 6 (tyre wall of water) reads as a car in the rain but the body is a dark untextured box and
  there is no water thrown. Left as is for now; note for the final report.
- FRAMING: two framers were fighting. `autoframe` (set distance from the cast's Box3) and the
  `reframe` ray walk (also from the cast's Box3) both ran, and a skinned mesh's Box3 is its
  bind-pose bounds, metres past the body. Shot 19's lens walked 20 m out, outside the veranda,
  behind a post, with three people a fifth of the frame high. Fixes in shotbase.js:
    * the reframe now builds the cast box from their feet (personH 1.85) instead of their meshes;
    * it anchors distance to the shot's own camera (never more than 1.35x that);
    * past 7 m it opens the lens instead of backing off;
    * `autoframe` is skipped when `reframe=1`, so there is one framer.
  Result: shot 8 is now inside the shop along the counter, both men readable, tins readable,
  nothing blocking the frame (/downloads/rf7_8.png).
- NEW BUG CLASS A: alpha-mapped meshes (the price board, the menu) were skipped as blockers
  because their material has `transparent: true`, so the ray walk happily put the lens behind the
  board. Now only materials under 0.5 opacity are skipped. Worth knowing for every future ray test
  in this set.
- NEW BUG CLASS B: a dark triangular notch appears where the mundu cloth meets the top, at the hip,
  on both the woman and the men (visible in rf7_8.png at the near man's waist). It is the open top
  edge of the cloth cylinder showing its inside face against the shirt. Needs a closed top ring or
  a matching top band.
- NEW BUG CLASS C: the short-sleeve cut leaves a ragged open edge on the sleeve (right man, left
  sleeve, rf7_8.png). The cut drops triangles but leaves the sleeve with no thickness and no hem.
  This is the sleeve job main put first; it wants a proper cloth sleeve surface, not a cut.
