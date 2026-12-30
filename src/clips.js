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
  cache = { clips: gltf.animations, rest, scene: gltf.scene };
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
  for (const b of target.skeleton.bones) names[b.name] = 'mixamorig:' + b.name;
  const clip = retargetClip(target, source, srcClip, { names, hip: 'Hips', fps: 24 });
  clip.name = srcClip.name + '@' + (ch.name || 'x');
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
