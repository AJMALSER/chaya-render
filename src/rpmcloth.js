// Babu's clothes, built on the Ready Player Me body instead of its vendor outfit.
// The vendor outfit tears when the arms are posed, and the RPM "body" mesh only covers the
// hands, feet and neck, so the shirt is built as cloth fitted to the measured skeleton:
// a torso shell on the chest bone, sleeve tubes on the upper-arm bones, collar, placket, buttons.
import * as THREE from 'three';

const V = () => new THREE.Vector3();

function hideOutfit(meshes) {
  const hidden = [];
  for (const [nm, m] of Object.entries(meshes)) {
    if (/outfit_(top|bottom)/i.test(nm)) { m.visible = false; hidden.push(nm); }
  }
  return hidden;
}

export function buildShirt(body, bones, look = {}) {
  const col = new THREE.Color(look.shirt || '#f4ecd8');
  const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.88, metalness: 0.0 });
  const matDark = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.93), roughness: 0.9 });
  const S = (n) => { const b = bones[n]; return b ? b.getWorldPosition(V()) : null; };
  const hips = S('Hips'), neck = S('Neck'), sp2 = bones.Spine2 || bones.Spine1 || bones.Spine;
  const shL = S('LeftArm'), shR = S('RightArm');
  const topY = neck.y - 0.02, botY = hips.y + 0.02;
  const halfW = Math.max(Math.abs(shL.x), Math.abs(shR.x));
  const rTop = halfW * 1.06, rBot = halfW * 1.10;

  const group = new THREE.Group();
  group.name = 'BabuShirt';

  // torso shell, flattened front-to-back like a chest rather than a barrel
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, topY - botY, 24, 1, true), mat);
  shell.position.set(0, (topY + botY) / 2, 0);
  shell.scale.set(1, 1, 0.68);
  shell.castShadow = true; shell.receiveShadow = true;
  group.add(shell);

  // shoulder yoke closes the top of the shell
  const yoke = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 12), mat);
  yoke.scale.set(rTop * 1.02, 0.075, rTop * 0.70);
  yoke.position.set(0, topY - 0.005, 0);
  yoke.castShadow = true;
  group.add(yoke);

  // hem tucks under the mundu top
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(rBot * 1.005, rBot * 1.005, 0.02, 24, 1, true), matDark);
  hem.position.set(0, botY + 0.01, 0);
  hem.scale.set(1, 1, 0.68);
  group.add(hem);

  // collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.014, 10, 28), matDark);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, topY + 0.012, 0.004);
  collar.scale.set(1.0, 1.15, 1.0);
  collar.castShadow = true;
  group.add(collar);

  // placket and buttons down the chest
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.026, (topY - botY) * 0.66, 0.010), matDark);
  placket.position.set(0, (topY + botY) / 2 + 0.03, rTop * 0.70 + 0.002);
  group.add(placket);
  const btnMat = new THREE.MeshStandardMaterial({ color: '#e6dcc0', roughness: 0.45, metalness: 0.1 });
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.0072, 10, 8), btnMat);
    b.position.set(0, placket.position.y + 0.075 - i * 0.05, placket.position.z + 0.006);
    group.add(b);
  }

  // the whole torso rides the chest bone
  body.parent.add(group);
  if (sp2) sp2.attach(group);

  // sleeves: upper arm only, rolled to just above the elbow
  for (const [bn, fb] of [['LeftArm', 'LeftForeArm'], ['RightArm', 'RightForeArm']]) {
    const bone = bones[bn], fore = bones[fb];
    if (!bone || !fore) continue;
    const a = bone.getWorldPosition(V()), b = fore.getWorldPosition(V());
    const dir = b.clone().sub(a).normalize();
    const len = a.distanceTo(b) * 0.92;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.056, len, 16, 1, true), mat);
    sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    sleeve.position.copy(a).addScaledVector(dir, len / 2);
    sleeve.castShadow = true;
    body.parent.add(sleeve);
    bone.attach(sleeve);
    // rolled cuff at the opening
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.050, 0.013, 10, 22), matDark);
    cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    cuff.position.copy(a).addScaledVector(dir, len);
    cuff.castShadow = true;
    body.parent.add(cuff);
    bone.attach(cuff);
    // shoulder cap so the sleeve meets the yoke
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), mat);
    cap.position.copy(a).addScaledVector(dir, 0.012);
    cap.scale.set(1, 0.85, 1);
    cap.castShadow = true;
    body.parent.add(cap);
    bone.attach(cap);
  }

  return group;
}

export function dressBabu(root, bones, meshes, look = {}) {
  const hidden = hideOutfit(meshes);
  const shirt = buildShirt(meshes.Wolf3D_Body, bones, look);
  return { hidden, shirt };
}
