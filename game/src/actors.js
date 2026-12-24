// People and vehicles: layered, articulated, every one dressed differently.
import * as THREE from 'three';
import { plain, seeded, pick, range, woodTexture, material, fabricTexture } from './textures.js';

let contactTex = null;
function contactShadow(rx, rz, opacity = 0.34) {
  if (!contactTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(12,14,18,0.85)');
    g.addColorStop(0.62, 'rgba(12,14,18,0.42)');
    g.addColorStop(1, 'rgba(12,14,18,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    contactTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.renderOrder = 2;
  return m;
}
const SKIN = [0xf2c49b, 0xd9a066, 0xa86a42, 0x7a4a2e, 0xe8b088, 0xc98a5e];
const TROUSERS = [0x26334a, 0x4a3a30, 0x2e4a44, 0x5c5148, 0x3a2e4a, 0x6b4a2e];

function limb(r, len, colour, seed = 1) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10),
    material(fabricTexture(colour, seed), { roughness: 0.9, bumpScale: 0.1 }));
  m.position.y = -len / 2 - r * 0.4;
  m.castShadow = true;
  g.add(m);
  return g;
}

// Lofted organic mesh: elliptical rings with varying width/depth/centre.
// This is the tool that replaces capsule/cylinder limbs: muscle bulges,
// waist taper, calf swell, shoulder slope all come from the ring profile.
export function loft(rings, segments = 20) {
  const pos = [], uv = [], idx = [];
  rings.forEach((r, ri) => {
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pos.push((r.cx || 0) + Math.cos(a) * r.rx, r.y, (r.cz || 0) + Math.sin(a) * r.rz);
      uv.push(i / segments, ri / (rings.length - 1));
    }
  });
  for (let ri = 0; ri < rings.length - 1; ri++) {
    for (let i = 0; i < segments; i++) {
      const a = ri * (segments + 1) + i, b = a + segments + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function makePerson({ jacket, hair, hairStyle, seed = 1, hero = false }) {
  const rng = seeded(seed * 911 + 17);
  const skin = pick(rng, SKIN);
  const trousers = hero ? 0x26334a : pick(rng, TROUSERS);
  const scale = hero ? 1 : range(rng, 0.92, 1.08);
  const build = hero ? 1 : range(rng, 0.86, 1.22); // slim to broad
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const skinMat = material(fabricTexture(skin, seed + 40), { roughness: 0.58, bumpScale: 0.05 });
  const jacketMat = material(fabricTexture(jacket, seed), { roughness: 0.86, bumpScale: 0.14 });
  const trouserMat = material(fabricTexture(trousers, seed + 2), { roughness: 0.9, bumpScale: 0.12 });
  const hairMat = material(fabricTexture(hair, seed + 60), { roughness: 0.94, bumpScale: 0.2 });

  // pelvis + tapered torso (lathe profile, not a capsule blob)
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 12), trouserMat);
  hips.scale.set(1.08 * build, 0.78, 0.82); hips.position.y = 0.98; body.add(hips);
  const bw = build, bd = 0.9 + build * 0.14;
  const torso = new THREE.Mesh(loft([
    { y: 0.0, rx: 0.001, rz: 0.001 },
    { y: 0.02, rx: 0.185 * bw, rz: 0.128 * bd },
    { y: 0.14, rx: 0.2 * bw, rz: 0.138 * bd },
    { y: 0.3, rx: 0.178 * bw, rz: 0.124 * bd, cz: 0.006 },
    { y: 0.46, rx: 0.215 * bw, rz: 0.148 * bd, cz: 0.012 },
    { y: 0.58, rx: 0.225 * bw, rz: 0.14 * bd },
    { y: 0.66, rx: 0.2 * bw, rz: 0.12 * bd },
    { y: 0.72, rx: 0.13 * bw, rz: 0.095 * bd },
    { y: 0.76, rx: 0.062, rz: 0.058 },
  ], 24), jacketMat);
  torso.position.y = 0.94; torso.castShadow = true; body.add(torso);
  // shoulders, chest pockets, zipper, collar, hem
  for (const sx of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), jacketMat);
    shoulder.scale.set(1, 0.82, 0.9); shoulder.position.set(sx * 0.235, 1.58, 0); body.add(shoulder);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.025), jacketMat);
    pocket.position.set(sx * 0.12, 1.34, 0.155); pocket.rotation.x = -0.08; body.add(pocket);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.035, 0.03), plain(0x2e2e34, 0.8));
    flap.position.set(sx * 0.12, 1.42, 0.16); body.add(flap);
  }
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.62, 0.015), plain(0x22242a, 0.45, 0.6));
  zip.position.set(0, 1.3, 0.168); body.add(zip);
  for (let i = 0; i < 9; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.012), plain(0xb8bcc2, 0.3, 0.9));
    tooth.position.set(0, 1.04 + i * 0.065, 0.172); body.add(tooth);
  }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.038, 10, 20), jacketMat);
  collar.rotation.x = Math.PI / 2.25; collar.position.y = 1.665; body.add(collar);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.028, 8, 22), jacketMat);
  hem.rotation.x = Math.PI / 2; hem.scale.set(1.2, 0.8, 1); hem.position.y = 0.99; body.add(hem);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.062, 0.14, 14), skinMat);
  neck.position.y = 1.7; body.add(neck);

  // head: skull, jaw, cheeks, nose bridge, eyes with iris, brows, lips, ears
  const headG = new THREE.Group(); headG.position.y = 1.845; body.add(headG);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.128, 26, 20), skinMat);
  head.scale.set(0.88, 1.12, 0.96); head.castShadow = true; headG.add(head);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 12), skinMat);
  jaw.scale.set(0.92, 0.78, 0.9); jaw.position.set(0, -0.085, 0.018); headG.add(jaw);
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 9), skinMat);
    cheek.scale.set(1, 0.72, 0.55); cheek.position.set(sx * 0.068, -0.035, 0.092); headG.add(cheek);
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 9), plain(0xf8f4ec, 0.25));
    eyeWhite.scale.set(1.25, 0.72, 0.55); eyeWhite.position.set(sx * 0.047, 0.028, 0.112); headG.add(eyeWhite);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 10, 8),
      plain(pick(rng, [0x2a1c12, 0x3a2818, 0x1c2a3a]), 0.2));
    iris.position.set(sx * 0.047, 0.028, 0.128); headG.add(iris);
    const lid = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.004, 6, 14, Math.PI), skinMat);
    lid.position.set(sx * 0.047, 0.034, 0.122); headG.add(lid);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.011, 0.012), hairMat);
    brow.position.set(sx * 0.048, 0.072, 0.116); brow.rotation.z = sx * -0.16; headG.add(brow);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), skinMat);
    ear.scale.set(0.42, 1.05, 0.68); ear.position.set(sx * 0.116, -0.005, 0); headG.add(ear);
  }
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.075, 0.03), skinMat);
  noseBridge.position.set(0, 0.005, 0.122); noseBridge.rotation.x = 0.18; headG.add(noseBridge);
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), skinMat);
  noseTip.scale.set(1.25, 0.75, 0.8); noseTip.position.set(0, -0.038, 0.132); headG.add(noseTip);
  const lips = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 8, 16, Math.PI),
    plain(0xa85a4c, 0.55));
  lips.rotation.z = Math.PI; lips.scale.set(1.15, 0.62, 1); lips.position.set(0, -0.088, 0.108); headG.add(lips);

  // hair: layered clumps following the skull, style variants
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.137, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
  cap.scale.set(0.92, 1.08, 1); cap.position.set(0, 0.022, -0.012); cap.rotation.x = -0.2; headG.add(cap);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    if (Math.sin(a) > 0.72) continue; // keep the face clear
    const clump = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.09, 4, 8), hairMat);
    clump.position.set(Math.cos(a) * 0.112, 0.045 - Math.abs(Math.sin(a)) * 0.02, Math.sin(a) * 0.112 - 0.012);
    clump.rotation.set(Math.sin(a) * 0.5, 0, Math.cos(a) * -0.5);
    headG.add(clump);
  }
  if (hairStyle === 'long' || hairStyle === 'bob') {
    const fall = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, hairStyle === 'long' ? 0.4 : 0.14, 6, 14), hairMat);
    fall.scale.set(1.08, 1, 0.58); fall.position.set(0, hairStyle === 'long' ? -0.26 : -0.12, -0.085); headG.add(fall);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, hairStyle === 'long' ? 0.34 : 0.12, 4, 9), hairMat);
      side.position.set(sx * 0.112, hairStyle === 'long' ? -0.2 : -0.08, 0.01); headG.add(side);
    }
  } else if (hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 11), hairMat);
    bun.position.set(0, 0.145, -0.095); headG.add(bun);
  } else if (hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.32, 5, 10), hairMat);
    tail.position.set(0, -0.14, -0.14); tail.rotation.x = 0.32; headG.add(tail);
  } else if (hairStyle === 'afro') {
    for (let i = 0; i < 18; i++) {
      const a = rng() * 6.28, e = rng() * 1.9;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(range(rng, 0.05, 0.085), 10, 8), hairMat);
      puff.position.set(Math.cos(a) * Math.sin(e) * 0.13, 0.07 + Math.cos(e) * 0.11, Math.sin(a) * Math.sin(e) * 0.13 - 0.02);
      headG.add(puff);
    }
  } else if (hairStyle === 'mohawk') {
    for (let i = 0; i < 7; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.15, 8), hairMat);
      spike.position.set(0, 0.17, -0.09 + i * 0.032); spike.rotation.x = -0.25 + i * 0.07; headG.add(spike);
    }
  } else if (hairStyle === 'cap') {
    const capMat = material(fabricTexture(pick(rng, [0xd9683d, 0x267c7c, 0xd9a64f, 0x35485b]), seed + 5),
      { roughness: 0.88 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.142, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat);
    dome.scale.set(0.94, 0.92, 1); dome.position.y = 0.038; headG.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.125, 0.014, 18, 1, false, -0.75, 1.5), capMat);
    brim.scale.set(1, 1, 1.35); brim.position.set(0, 0.055, 0.1); brim.rotation.x = 0.1; headG.add(brim);
  } else if (hairStyle === 'beard' || hairStyle === 'moustache') {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), hairMat);
    beard.scale.set(0.94, hairStyle === 'beard' ? 1.02 : 0.4, 0.82);
    beard.position.set(0, hairStyle === 'beard' ? -0.115 : -0.062, 0.042); headG.add(beard);
  } else if (hairStyle === 'bald') {
    cap.visible = false;
  }

  // arms: upper arm + forearm with elbow, hand with fingers
  function makeArm(sx) {
    const arm = new THREE.Group(); arm.position.set(sx * 0.27, 1.56, 0);
    const upper = new THREE.Mesh(loft([
      { y: 0.03, rx: 0.001, rz: 0.001 },
      { y: 0.0, rx: 0.068, rz: 0.064 },
      { y: -0.1, rx: 0.062, rz: 0.058, cz: 0.006 },
      { y: -0.2, rx: 0.052, rz: 0.05 },
      { y: -0.29, rx: 0.044, rz: 0.044 },
    ], 16), jacketMat);
    upper.castShadow = true; arm.add(upper);
    const fore = new THREE.Group(); fore.position.y = -0.3; arm.add(fore);
    const foreMesh = new THREE.Mesh(loft([
      { y: 0.01, rx: 0.046, rz: 0.046 },
      { y: -0.07, rx: 0.052, rz: 0.05, cz: -0.004 },
      { y: -0.16, rx: 0.042, rz: 0.04 },
      { y: -0.24, rx: 0.034, rz: 0.033 },
    ], 16), jacketMat);
    foreMesh.castShadow = true; fore.add(foreMesh);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.06, 12), jacketMat);
    cuff.position.y = -0.24; fore.add(cuff);
    const hand = new THREE.Group(); hand.position.y = -0.3; fore.add(hand);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 9), skinMat);
    palm.scale.set(0.82, 1.15, 0.42); palm.position.y = -0.045; hand.add(palm);
    for (let i = 0; i < 4; i++) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.045, 3, 7), skinMat);
      finger.position.set(-0.027 + i * 0.018, -0.115, 0.004);
      finger.rotation.x = 0.22; hand.add(finger);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.04, 3, 7), skinMat);
    thumb.position.set(sx * -0.04, -0.07, 0.012); thumb.rotation.z = sx * 0.7; hand.add(thumb);
    arm.rotation.z = sx * 0.1;
    body.add(arm);
    return { arm, fore };
  }
  const { arm: armL, fore: foreL } = makeArm(-1);
  const { arm: armR, fore: foreR } = makeArm(1);

  // legs: thigh + shin with knee, detailed shoe
  const shoeColour = hero ? 0xf2c14e : pick(rng, [0xf2c14e, 0xe8e4da, 0xb95a35, 0x35485b, 0x7a4a2e]);
  function makeLeg(sx) {
    const leg = new THREE.Group(); leg.position.set(sx * 0.105, 0.96, 0);
    const thigh = new THREE.Mesh(loft([
      { y: 0.04, rx: 0.001, rz: 0.001 },
      { y: 0.0, rx: 0.092, rz: 0.098 },
      { y: -0.16, rx: 0.084, rz: 0.09, cz: 0.008 },
      { y: -0.32, rx: 0.068, rz: 0.072 },
      { y: -0.43, rx: 0.056, rz: 0.06 },
    ], 18), trouserMat);
    thigh.castShadow = true; leg.add(thigh);
    const shin = new THREE.Group(); shin.position.y = -0.44; leg.add(shin);
    const shinMesh = new THREE.Mesh(loft([
      { y: 0.01, rx: 0.058, rz: 0.062 },
      { y: -0.1, rx: 0.066, rz: 0.072, cz: -0.012 },
      { y: -0.24, rx: 0.05, rz: 0.054, cz: -0.006 },
      { y: -0.38, rx: 0.04, rz: 0.042 },
      { y: -0.45, rx: 0.036, rz: 0.038 },
    ], 18), trouserMat);
    shinMesh.castShadow = true; shin.add(shinMesh);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.066, 0.07, 12), trouserMat);
    cuff.position.y = -0.4; shin.add(cuff);
    const shoeMat = material(fabricTexture(shoeColour, seed + 8), { roughness: 0.72 });
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), shoeMat);
    shoe.scale.set(0.78, 0.52, 1.85); shoe.position.set(0, -0.485, 0.045); shoe.castShadow = true; shin.add(shoe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.03, 0.27), plain(0xf6f2e8, 0.9));
    sole.position.set(0, -0.512, 0.045); shin.add(sole);
    for (let i = 0; i < 3; i++) {
      const lace = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.02), plain(0xf6f2e8, 0.9));
      lace.position.set(0, -0.452, 0.02 + i * 0.045); shin.add(lace);
    }
    body.add(leg);
    return { leg, shin };
  }
  const { leg: legL, shin: shinL } = makeLeg(-1);
  const { leg: legR, shin: shinR } = makeLeg(1);

  if (hero) {
    const packMat = material(fabricTexture(0x187d78, seed + 11), { roughness: 0.82 });
    const pack = new THREE.Mesh(loft([
      { y: -0.3, rx: 0.001, rz: 0.001 },
      { y: -0.26, rx: 0.17, rz: 0.1 },
      { y: -0.08, rx: 0.205, rz: 0.125 },
      { y: 0.12, rx: 0.2, rz: 0.12 },
      { y: 0.26, rx: 0.16, rz: 0.095 },
      { y: 0.32, rx: 0.001, rz: 0.001 },
    ], 20), packMat);
    pack.position.set(0, 1.32, -0.235); pack.castShadow = true; body.add(pack);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.045), packMat);
    flap.position.set(0, 1.5, -0.345); body.add(flap);
    const pocketF = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.05), packMat);
    pocketF.position.set(0, 1.16, -0.35); body.add(pocketF);
    const patch = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.014, 20),
      new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0x8a5c14, roughness: 0.5 }));
    patch.rotation.x = Math.PI / 2; patch.position.set(0, 1.3, -0.382); body.add(patch);
    for (const sx of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.026, 7, 18), plain(0x0f4a47, 0.9));
      strap.position.set(sx * 0.155, 1.44, -0.04); strap.rotation.y = sx * 0.5; body.add(strap);
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.19, 12),
        new THREE.MeshStandardMaterial({ color: 0x4de6e0, roughness: 0.25, metalness: 0.3 }));
      bottle.position.set(sx * 0.235, 1.16, -0.21); body.add(bottle);
      const capB = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.035, 10), plain(0x2c2f34, 0.5));
      capB.position.set(sx * 0.235, 1.275, -0.21); body.add(capB);
    }
    const headset = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.013, 7, 22, Math.PI), plain(0x22242e, 0.5));
    headset.position.y = 0.025; headG.add(headset);
    const earcup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 14), plain(0x22242e, 0.55));
    earcup.rotation.z = Math.PI / 2; earcup.position.set(0.125, -0.01, 0); headG.add(earcup);
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 6), plain(0x22242e, 0.5));
    mic.position.set(0.1, -0.055, 0.07); mic.rotation.set(0.9, 0, 0.7); headG.add(mic);
  } else if (rng() < 0.55) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.12),
      material(fabricTexture(pick(rng, [0x8a6a48, 0x5c5148, 0xa85f4d, 0x35485b]), seed + 13), { roughness: 0.9 }));
    bag.position.set(range(rng, -0.2, 0.2), 1.26, -0.22); bag.rotation.z = range(rng, -0.1, 0.1);
    body.add(bag);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.018, 6, 16), plain(0x3a3128, 0.9));
    strap.position.set(0, 1.42, -0.06); strap.rotation.y = 0.4; body.add(strap);
  }
  // natural stance so nobody stands like a robot at attention
  const stance = rng();
  legL.rotation.x = -0.06 - stance * 0.05;
  legR.rotation.x = 0.05 + stance * 0.04;
  shinL.rotation.x = 0.08; shinR.rotation.x = 0.04;
  legL.rotation.z = 0.035; legR.rotation.z = -0.05;
  foreL.rotation.x = -0.32 - stance * 0.18;
  foreR.rotation.x = -0.18 - (1 - stance) * 0.22;
  armL.rotation.x = 0.06; armR.rotation.x = -0.05;
  body.rotation.z = (stance - 0.5) * 0.045;
  body.position.x = (stance - 0.5) * 0.03;
  headG.rotation.y = (rng() - 0.5) * 0.5;
  headG.rotation.z = (rng() - 0.5) * 0.07;
  root.add(contactShadow(0.42, 0.34, 0.4));
  root.scale.setScalar(scale);
  root.traverse((o) => { if (o.isMesh && o.material !== contactTex) o.castShadow = true; });
  return { root, body, headG, armL, armR, foreL, foreR, legL, legR, shinL, shinR, phase: rng() * 6.28 };
}

export function animatePerson(p, speed, t, activity = 'idle') {
  const swing = Math.min(1, speed / 5) * 0.8;
  const f = t * (4.2 + speed * 1.45) + p.phase;
  if (speed > 0.25) {
    p.legL.rotation.x = Math.sin(f) * swing;
    p.legR.rotation.x = Math.sin(f + Math.PI) * swing;
    p.shinL.rotation.x = Math.max(0, -Math.sin(f - 0.7)) * swing * 1.15;
    p.shinR.rotation.x = Math.max(0, Math.sin(f - 0.7)) * swing * 1.15;
    p.armL.rotation.x = Math.sin(f + Math.PI) * swing * 0.72;
    p.armR.rotation.x = Math.sin(f) * swing * 0.72;
    p.foreL.rotation.x = -0.45 - Math.max(0, Math.sin(f)) * 0.4;
    p.foreR.rotation.x = -0.45 - Math.max(0, -Math.sin(f)) * 0.4;
    p.body.position.y = Math.abs(Math.sin(f)) * 0.05 * Math.min(1, speed / 6);
    p.body.rotation.x = Math.min(0.15, speed * 0.017);
    p.body.rotation.z = Math.sin(f) * 0.028;
    p.body.rotation.y = Math.sin(f) * 0.06;
  } else {
    const breathe = Math.sin(t * 1.65 + p.phase) * 0.012;
    p.legL.rotation.x = 0.045; p.legR.rotation.x = -0.035;
    p.shinL.rotation.x = 0.03; p.shinR.rotation.x = 0.07;
    p.body.position.y = breathe;
    p.body.rotation.x = 0.012;
    p.body.rotation.y = Math.sin(t * 0.42 + p.phase) * 0.07;
    if (activity === 'work' || activity === 'cook' || activity === 'repair') {
      p.armR.rotation.x = -0.85 + Math.sin(t * 3.3 + p.phase) * 0.34;
      p.foreR.rotation.x = -0.55 + Math.cos(t * 3.3 + p.phase) * 0.4;
      p.armL.rotation.x = -0.5; p.foreL.rotation.x = -0.75;
      p.body.rotation.x = 0.14;
    } else if (activity === 'music') {
      p.armL.rotation.x = -1.05; p.armL.rotation.z = 0.55; p.foreL.rotation.x = -0.5;
      p.armR.rotation.x = -0.65 + Math.sin(t * 5 + p.phase) * 0.28; p.foreR.rotation.x = -0.8;
      p.body.rotation.z = Math.sin(t * 2 + p.phase) * 0.045;
    } else if (activity === 'fish') {
      p.armL.rotation.x = p.armR.rotation.x = -0.8 + Math.sin(t * 0.9 + p.phase) * 0.08;
      p.foreL.rotation.x = p.foreR.rotation.x = -0.35;
    } else if (activity === 'photo') {
      p.armL.rotation.x = p.armR.rotation.x = -1.28;
      p.foreL.rotation.x = p.foreR.rotation.x = -0.25;
    } else if (activity === 'carry') {
      p.armL.rotation.x = p.armR.rotation.x = -0.72;
      p.foreL.rotation.x = p.foreR.rotation.x = -0.95;
      p.body.rotation.x = 0.06;
    } else if (activity === 'wave') {
      p.armR.rotation.z = -2.45 + Math.sin(t * 5.6 + p.phase) * 0.3;
      p.foreR.rotation.x = -0.2;
      p.armL.rotation.x = -0.18; p.foreL.rotation.x = -0.4;
    } else {
      // alive idle: weight shift, gesturing hand, breathing, glances
      const gesture = Math.sin(t * 0.85 + p.phase * 2);
      p.armL.rotation.x = -0.24 + breathe * 2; p.armL.rotation.z = 0.16;
      p.foreL.rotation.x = -0.52 + gesture * 0.14;
      p.armR.rotation.x = -0.13 - breathe * 2; p.armR.rotation.z = -0.13;
      p.foreR.rotation.x = -0.34 - gesture * 0.18;
      p.body.rotation.z = Math.sin(t * 0.6 + p.phase) * 0.03;
    }
  }
  p.headG.rotation.y = Math.sin(t * 0.5 + p.phase) * (speed > 0.25 ? 0.07 : 0.3);
  p.headG.rotation.x = Math.sin(t * 0.73 + p.phase) * 0.045;
}


/* ---------------- vehicles ---------------- */
function wheel(r, w, hub = 0xd8d8d8) {
  const g = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 22), plain(0x1e2024, 0.92));
  tyre.rotation.z = Math.PI / 2; tyre.castShadow = true; g.add(tyre);
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(w + 0.012, 0.028, r * 0.34), plain(0x2c2f34, 0.95));
    tread.position.set(0, Math.cos(a) * r, Math.sin(a) * r);
    tread.rotation.x = -a; g.add(tread);
  }
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.52, r * 0.52, w + 0.02, 18),
    plain(hub, 0.32, 0.85));
  disc.rotation.z = Math.PI / 2; g.add(disc);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, r * 0.92, r * 0.16), plain(hub, 0.35, 0.8));
    spoke.rotation.x = i / 5 * Math.PI; g.add(spoke);
  }
  return g;
}

export function makeScooter(colour = 0x2aa8a0, accent = 0xff7043) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.32, metalness: 0.15, clearcoat: 0.85, clearcoatRoughness: 0.22 });
  const bodyM = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), paint);
  bodyM.scale.set(0.62, 0.72, 1.9); bodyM.position.set(0, 0.52, -0.12); g.add(bodyM);
  const shield = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), paint);
  shield.scale.set(0.78, 1.25, 0.42); shield.position.set(0, 0.78, 0.58); shield.rotation.x = -0.28; g.add(shield);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.09, 0.9), plain(accent, 0.4));
  stripe.position.set(0, 0.5, -0.28); g.add(stripe);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.62), plain(0x2c2f34, 0.9));
  floor.position.set(0, 0.3, 0.22); g.add(floor);
  const seat = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), plain(0x33302c, 0.78));
  seat.scale.set(0.78, 0.42, 1.65); seat.position.set(0, 0.84, -0.34); g.add(seat);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.46), plain(accent, 0.55));
  box.position.set(0, 1.02, -0.92); box.castShadow = true; g.add(box);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffc95e, emissiveIntensity: 1.6, roughness: 0.2 }));
  lamp.scale.set(1, 1, 0.55); lamp.position.set(0, 1.02, 0.78); g.add(lamp);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 10), plain(0xb8bcc2, 0.3, 0.9));
  bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.18, 0.5); g.add(bar);
  for (const sx of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 10), plain(0x22242e, 0.9));
    grip.rotation.z = Math.PI / 2; grip.position.set(sx * 0.3, 1.18, 0.5); g.add(grip);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), plain(0x8a8f96, 0.35, 0.85));
    stalk.position.set(sx * 0.3, 1.36, 0.48); stalk.rotation.z = sx * -0.35; g.add(stalk);
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0xcfe8f2, roughness: 0.08, metalness: 0.9 }));
    mirror.scale.set(1.25, 0.85, 0.3); mirror.position.set(sx * 0.36, 1.5, 0.47); g.add(mirror);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.72, 8), plain(0x9aa0a8, 0.3, 0.9));
    fork.position.set(sx * 0.09, 0.55, 0.72); fork.rotation.x = 0.32; g.add(fork);
  }
  const wF = wheel(0.27, 0.11), wR = wheel(0.27, 0.12);
  wF.position.set(0, 0.27, 0.82); wR.position.set(0, 0.27, -0.78);
  g.add(wF, wR);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.02), plain(0xf6f2e8, 0.6));
  plate.position.set(0, 0.62, -1.02); g.add(plate);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.add(contactShadow(0.55, 1.25, 0.36));
  return { group: g, wheels: [wF, wR], kind: 'scooter', maxSpeed: 17, accel: 11, turn: 1.9 };
}

export function makeVan(colour = 0xd9a64f) {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.36, metalness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.28 });
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.65, 2.9), paint);
  cargo.position.set(0, 1.32, -0.55); g.add(cargo);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 2.9, 18, 1, false, 0, Math.PI), paint);
  roof.rotation.z = Math.PI / 2; roof.rotation.y = Math.PI / 2;
  roof.scale.set(1, 1, 0.34); roof.position.set(0, 2.14, -0.55); g.add(roof);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.84, 1.05, 1.25), paint);
  cab.position.set(0, 0.98, 1.55); g.add(cab);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), paint);
  nose.scale.set(1.45, 0.72, 0.9); nose.position.set(0, 0.78, 2.18); g.add(nose);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x8fc8dc, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.72, clearcoat: 1 });
  const shield = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.72, 0.05), glass);
  shield.position.set(0, 1.42, 2.12); shield.rotation.x = -0.22; g.add(shield);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.55, 0.85), glass);
    side.position.set(sx * 0.94, 1.32, 1.6); g.add(side);
    const doorLine = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.3, 0.03), plain(0x3a342c, 0.7));
    doorLine.position.set(sx * 0.96, 1.15, 1.05); g.add(doorLine);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.24), plain(0x2c2f34, 0.4, 0.7));
    handle.position.set(sx * 0.97, 1.12, 1.32); g.add(handle);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffc95e, emissiveIntensity: 1.4 }));
    lamp.scale.set(1, 0.8, 0.5); lamp.position.set(sx * 0.62, 0.82, 2.62); g.add(lamp);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xc93a2e, emissive: 0x7a1408, roughness: 0.4 }));
    tail.position.set(sx * 0.78, 1.05, -2.02); g.add(tail);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.16), plain(0x2c2f34, 0.5));
    mirror.position.set(sx * 1.05, 1.42, 2.0); g.add(mirror);
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.34, 0.06), plain(0x22262c, 0.55, 0.5));
  grille.position.set(0, 0.78, 2.66); g.add(grille);
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.035, 0.02), plain(0xb8bcc2, 0.3, 0.9));
    slat.position.set(0, 0.68 + i * 0.075, 2.7); g.add(slat);
  }
  const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.15, 0.02), plain(0xf6f2e8, 0.55));
  plateF.position.set(0, 0.44, 2.69); g.add(plateF);
  for (const sx of [-1, 1]) {
    const stripeV = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.2, 3.9),
      new THREE.MeshPhysicalMaterial({ color: 0xf6ecd2, roughness: 0.4, clearcoat: 0.6 }));
    stripeV.position.set(sx * 0.965, 0.92, 0.1); g.add(stripeV);
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.62, 0.02), plain(0x1c1e22, 0.7));
    wiper.position.set(sx * 0.4, 1.38, 2.18); wiper.rotation.z = sx * 0.5; wiper.rotation.x = -0.22; g.add(wiper);
  }
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.24, 0.18), plain(0x3a3f46, 0.6, 0.4));
  bumper.position.set(0, 0.42, 2.58); g.add(bumper);
  const rack = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.7, 8), plain(0x8a8f96, 0.35, 0.85));
    bar.rotation.z = Math.PI / 2; bar.position.set(0, 2.42, -1.7 + i * 0.55); rack.add(bar);
  }
  g.add(rack);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.8),
    material(woodTexture(9, '#a87c50'), { roughness: 0.9 }));
  crate.position.set(-0.35, 2.72, -1.1); crate.rotation.y = 0.2; g.add(crate);
  const wheels = [];
  for (const [x, z] of [[-0.9, 1.72], [0.9, 1.72], [-0.9, -1.35], [0.9, -1.35]]) {
    const w = wheel(0.48, 0.3); w.position.set(x, 0.48, z); g.add(w); wheels.push(w);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 8, 18, Math.PI), plain(0x3a342c, 0.8));
    arch.position.set(x * 1.02, 0.46, z); arch.rotation.y = Math.PI / 2; g.add(arch);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  // cargo side windows + rear doors with handles and hinges
  for (const sx of [-1, 1]) {
    const cw = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.62, 1.7), glass);
    cw.position.set(sx * 0.96, 1.62, -0.55); g.add(cw);
    const cwFrame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 1.82), plain(0x2c2f34, 0.6));
    cwFrame.position.set(sx * 0.945, 1.62, -0.55); g.add(cwFrame);
  }
  for (const sx of [-1, 1]) {
    const rearDoor = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.55, 0.05), paint);
    rearDoor.position.set(sx * 0.45, 1.3, -2.02); g.add(rearDoor);
    const rearWin = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.55, 0.06), glass);
    rearWin.position.set(sx * 0.45, 1.72, -2.03); g.add(rearWin);
    const rearHandle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.045, 0.05), plain(0x2c2f34, 0.4, 0.7));
    rearHandle.position.set(sx * 0.14, 1.12, -2.06); g.add(rearHandle);
  }
  g.add(contactShadow(1.25, 2.6, 0.38));
  return { group: g, wheels, kind: 'van', maxSpeed: 13, accel: 7, turn: 1.15 };
}

export function makeBoat(colour = 0x267c7c) {
  const g = new THREE.Group();
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.85, 0); hullShape.quadraticCurveTo(-0.95, 0.62, -0.55, 0.78);
  hullShape.lineTo(0.55, 0.78); hullShape.quadraticCurveTo(0.95, 0.62, 0.85, 0);
  hullShape.quadraticCurveTo(0.4, -0.34, 0, -0.36);
  hullShape.quadraticCurveTo(-0.4, -0.34, -0.85, 0);
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 3.9, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.3, bevelSegments: 3 });
  const hull = new THREE.Mesh(hullGeo, material(woodTexture(4, '#7a5a3c'), { roughness: 0.82 }));
  hull.rotation.y = Math.PI; hull.position.set(0, 0.28, 1.95); g.add(hull);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.16, 3.7), plain(colour, 0.5));
  stripe.position.y = 0.92; g.add(stripe);
  for (let i = 0; i < 3; i++) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.42),
      material(woodTexture(6 + i, '#a87c50'), { roughness: 0.9 }));
    bench.position.set(0, 0.78, -1.15 + i * 1.05); g.add(bench);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.9, 10), plain(0x6b4a2e, 0.85));
  mast.position.set(0, 2.1, 0.55); g.add(mast);
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0); sailShape.quadraticCurveTo(0.85, 0.7, 0, 2.35); sailShape.lineTo(0, 0);
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape, 10),
    new THREE.MeshStandardMaterial({ color: 0xf6ecd2, roughness: 0.92, side: THREE.DoubleSide }));
  sail.position.set(0.03, 1.05, 0.5); sail.rotation.y = Math.PI / 2; g.add(sail);
  const motor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.34), plain(0x35485b, 0.45, 0.5));
  motor.position.set(0, 0.95, -2.12); g.add(motor);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffa63d, emissiveIntensity: 2 }));
  lantern.position.set(0, 3.62, 0.55); g.add(lantern);
  for (const sx of [-1, 1]) {
    const fender = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.3, 4, 10), plain(0xe8e4da, 0.85));
    fender.position.set(sx * 0.95, 0.72, 0.4); g.add(fender);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5),
      material(woodTexture(11, '#96714c'), { roughness: 0.92 }));
    crate.position.set(sx * 0.4, 0.95, -1.55); crate.rotation.y = sx * 0.24; g.add(crate);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, wheels: [], kind: 'boat', maxSpeed: 10, accel: 5, turn: 0.85 };
}
