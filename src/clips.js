// The rig's own animation, retargeted onto the readyplayer.me cast.
// The RPM model ships with no clips, but it is a Mixamo-skeleton rig, so the clips that come with
// the three.js Soldier model (Idle, Walk, Run) can drive it - provided each clip's local rotations
// are converted from the Soldier's rest pose to the RPM rig's rest pose. Copying the quaternions
// straight across bends the body double (the two rigs bind their bones in different orientations).
// q_target = qRest_target * inverse(qRest_source) * q_clip
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';

let cache = null;

export async function loadClips() {
  if (cache) return cache;
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('/models/Soldier.glb');
  const rest = {};
  gltf.scene.traverse((o) => {
    if (o.isBone) rest[o.name.replace(/^mixamorig:?/, '')] = o.quaternion.clone();
  });
  cache = { clips: gltf.animations, rest };
  return cache;
}

const _a = new THREE.Quaternion(), _b = new THREE.Quaternion();

// Convert one Soldier clip into a clip for this character's rig.
export function retargetFor(ch, srcClip, restSource) {
  if (!ch.__restLocal) {
    ch.__restLocal = {};
    for (const [name, bone] of Object.entries(ch.bones || {})) ch.__restLocal[name] = bone.quaternion.clone();
  }
  const tracks = [];
  for (const t of srcClip.tracks) {
    const m = /^(.+)\.quaternion$/.exec(t.name);
    if (!m) continue;                                   // rotations only: positions would sink the body
    const bone = m[1].replace(/^mixamorig:?/, '');
    const Rs = restSource[bone];
    const Rt = ch.__restLocal[bone];
    const target = ch.bones[bone];
    if (!Rs || !Rt || !target) continue;
    const vals = new Float32Array(t.values.length);
    const invRs = Rs.clone().invert();
    for (let i = 0; i < t.values.length; i += 4) {
      _a.set(t.values[i], t.values[i + 1], t.values[i + 2], t.values[i + 3]);
      _b.copy(Rt).multiply(invRs).multiply(_a);
      vals[i] = _b.x; vals[i + 1] = _b.y; vals[i + 2] = _b.z; vals[i + 3] = _b.w;
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(bone + '.quaternion', Array.from(t.times), Array.from(vals)));
  }
  const clip = new THREE.AnimationClip(srcClip.name + '@' + (ch.name || 'x'), srcClip.duration, tracks);
  return clip;
}

// Bind a clip to one character. `offset` desynchronises the cast so no two people breathe in step.
export function bindClip(ch, clip, { offset = 0, timeScale = 1 } = {}) {
  if (!ch || !clip) return null;
  const mixer = new THREE.AnimationMixer(ch.root);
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
