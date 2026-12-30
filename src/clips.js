// The rig's own animation, retargeted onto the readyplayer.me cast.
// The RPM model ships with no clips, but it is a Mixamo-skeleton rig, so the clips that come with
// the three.js Soldier model (Idle, Walk, Run) can drive it - provided each clip's local rotations
// are converted from the Soldier's rest pose to the RPM rig's rest pose. Copying the quaternions
// straight across bends the body double (the two rigs bind their bones in different orientations).
// q_target = qRest_target * inverse(qRest_source) * q_clip
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';
import { retargetClip } from 'three/addons/utils/SkeletonUtils.js';

let cache = null;

export async function loadClips() {
  if (cache) return cache;
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/models/Soldier.glb');
  const rest = {};
  gltf.scene.traverse((o) => {
    if (o.isBone) rest[o.name.replace(/^mixamorig:?/, '')] = o.quaternion.clone();
  });
  const srcNames = new Set(gltf.scene.getObjectByProperty('isSkinnedMesh', true).skeleton.bones.map((b) => b.name));
  cache = { clips: gltf.animations, rest, scene: gltf.scene, srcNames };
  return cache;
}

const _a = new THREE.Quaternion(), _b = new THREE.Quaternion();

// Convert one Soldier clip into a clip for this character's rig.
// The two rigs relate their right-hand chains differently (in the Soldier rig LeftArm and RightArm share a
// rest quaternion; in the RPM rig they differ by 19 degrees and are not a Y-180 mirror), so a per-bone local
// conversion bends the right arm backwards. SkeletonUtils.retargetClip does the conversion in world space,
// frame by frame, which is what a mirrored chain needs.
export function retargetFor(ch, srcClip, C) {
  const target = ch.root.getObjectByProperty('isSkinnedMesh', true);
  const source = C.scene.getObjectByProperty('isSkinnedMesh', true);
  if (!target || !target.skeleton || !source || !source.skeleton) return null;
  const names = {};
  // The RPM skeleton uses the Mixamo names already (Hips, LeftArm, LeftForeArm...); the Soldier
  // glb's are the same names with the 'mixamorig' prefix, and GLTFLoader drops the colon. Matching
  // on 'mixamorig:' + name therefore found nothing and every clip came back empty - which is why
  // the cast stood in the rig's rest pose however the code was written.
  for (const b of target.skeleton.bones) {
    if (C.srcNames.has('mixamorig' + b.name)) names[b.name] = 'mixamorig' + b.name;
    else if (C.srcNames.has('mixamorig:' + b.name)) names[b.name] = 'mixamorig:' + b.name;
  }
  const clip = retargetClip(target, source, srcClip, { names, hip: 'Hips', fps: 24 });
  clip.name = srcClip.name + '@' + (ch.name || 'x');
  // The transfer lands the arms wider than a person stands: the RPM rig binds its arms in an A-pose, so
  // a transferred idle leaves the hands 0.47 m out from the hips with the palms forward - the doll
  // stance. Rotating each upper arm about its own local X brings the hand in and down (measured with
  // probe_in.js: 25 degrees takes the hand from 0.475 to 0.256 out and 1.072 to 0.99 high). Same sign
  // both sides, because the two local frames are mirrored already.
  // The retargeted clip carries the SOURCE rig's body yaw on the Hips: Mixamo idles stand with the
  // hips turned away from the RPM rig's forward axis, so a figure measured facing the lens at setup
  // ends up facing the wall once the mixer has run (probe: faceDot 0.98 at setup, -0.76 at render).
  // Cancel the constant yaw component of the Hips track (swing-twist about the local up axis),
  // leaving the sway and the breathing that the idle exists for.
  const HIPS_Q = /\.bones\[Hips\]\.quaternion$/;
  const hipTrack = clip.tracks.find((t) => HIPS_Q.test(t.name));
  if (hipTrack && hipTrack.values.length >= 4) {
    const v = hipTrack.values;
    // Quaternion has no multiplyScalar - this line threw on every retarget and is why the clip path
    // never ran on the film cast. Normalise the swing-twist part by hand.
    const tw = (x, y, z, w) => {
      const n = Math.hypot(y, w);
      return n > 1e-6 ? new THREE.Quaternion(0, y / n, 0, w / n) : new THREE.Quaternion();
    };
    const t0 = tw(v[0], v[1], v[2], v[3]).invert();
    for (let i = 0; i < v.length; i += 4) {
      const q = new THREE.Quaternion(v[i], v[i + 1], v[i + 2], v[i + 3]).multiply(t0);
      v[i] = q.x; v[i + 1] = q.y; v[i + 2] = q.z; v[i + 3] = q.w;
    }
    window.__hipFix = true;
  }
  const qp = new URLSearchParams(location.search);
  const AIL = +(qp.get('armL') ?? window.__armInL ?? 0);
  const AIR = +(qp.get('armR') ?? window.__armInR ?? 0);
  const armFix = (deg) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(deg));
  if (AIL || AIR) {
    for (const t of clip.tracks) {
      // retargetClip names its tracks after the TARGET bone, so these read UpperArm.L.quaternion
      // (or UpperArmL after GLTFLoader sanitises the dot). The first version of this filter looked
      // for LeftArm/RightArm and silently matched nothing, which is why the arms stayed out.
      // retargetClip writes skeleton tracks as `.bones[LeftArm].quaternion`
      if (!/^\.bones\[(UpperArm\.?[LR]|LeftArm|RightArm)\]\.quaternion$/.test(t.name)) continue;
      const deg = /LeftArm|UpperArm\.?L/.test(t.name) ? AIL : AIR;
      if (!deg) continue;
      const fix = armFix(deg);
      const v = t.values;
      for (let i = 0; i < v.length; i += 4) {
        const q = new THREE.Quaternion(v[i], v[i + 1], v[i + 2], v[i + 3]).multiply(fix);
        v[i] = q.x; v[i + 1] = q.y; v[i + 2] = q.z; v[i + 3] = q.w;
      }
    }
  }
  return clip;
}

// Bind a clip to one character. `offset` desynchronises the cast so no two people breathe in step.
export function bindClip(ch, clip, { offset = 0, timeScale = 1 } = {}) {
  if (!ch || !clip) return null;
  // the retargeted tracks are skeleton tracks (.bones[Name].quaternion): they only bind on the
  // SkinnedMesh, which owns the skeleton. A mixer on the root silently drops every one of them.
  const skinned = ch.root.getObjectByProperty('isSkinnedMesh', true);
  const mixer = new THREE.AnimationMixer(skinned || ch.root);
  const action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopRepeat, Infinity);
  action.timeScale = timeScale;
  action.play();
  action.time = offset % Math.max(0.001, clip.duration);
  mixer.update(0);
  ch.__mixer = mixer;
  ch.__action = action;
  return action;
}
