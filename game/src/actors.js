// People and vehicles: layered, articulated, every one dressed differently.
import * as THREE from 'three';
import { plain, seeded, pick, range, woodTexture, material, fabricTexture } from './textures.js';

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

export function makePerson({ jacket, hair, hairStyle, seed = 1, hero = false }) {
  const rng = seeded(seed * 911 + 17);
  const skin = pick(rng, SKIN);
  const trousers = hero ? 0x26334a : pick(rng, TROUSERS);
  const scale = hero ? 1 : range(rng, 0.92, 1.08);
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);

  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), plain(trousers, 0.9));
  hips.scale.set(1.15, 0.72, 0.85); hips.position.y = 0.98; body.add(hips);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.42, 6, 14),
    material(fabricTexture(jacket, seed), { roughness: 0.88, bumpScale: 0.12 }));
  torso.scale.set(1.18, 1, 0.82); torso.position.y = 1.32; torso.castShadow = true; body.add(torso);
  // jacket zipper, collar, hem and reflective band
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.52, 0.02), plain(0x2e2e34, 0.5, 0.4));
  zip.position.set(0, 1.32, 0.205); body.add(zip);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 18), plain(jacket, 0.9));
  collar.rotation.x = Math.PI / 2.3; collar.position.y = 1.62; body.add(collar);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.022, 6, 20),
    new THREE.MeshStandardMaterial({ color: 0xf2f2e8, roughness: 0.35, emissive: 0x55554a }));
  band.rotation.x = Math.PI / 2; band.scale.set(1.16, 0.84, 1); band.position.y = 1.12; body.add(band);

  const headG = new THREE.Group(); headG.position.y = 1.78; body.add(headG);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 20, 16), plain(skin, 0.62));
  head.scale.set(0.92, 1.08, 0.98); head.castShadow = true; headG.add(head);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.07, 8), plain(skin, 0.62));
  nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.01, 0.155); headG.add(nose);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), plain(0x1c1c22, 0.3));
    eye.position.set(sx * 0.055, 0.035, 0.138); headG.add(eye);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), plain(skin, 0.65));
    ear.scale.set(0.45, 1, 0.7); ear.position.set(sx * 0.145, 0, 0); headG.add(ear);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.012), plain(hair, 0.95));
    brow.position.set(sx * 0.055, 0.085, 0.142); brow.rotation.z = sx * -0.14; headG.add(brow);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.009, 6, 14, Math.PI),
    plain(0x9e5346, 0.7));
  mouth.rotation.z = Math.PI; mouth.position.set(0, -0.062, 0.14); headG.add(mouth);

  const hairMat = plain(hair, 0.96);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.168, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  cap.scale.set(0.96, 1.02, 1); cap.position.y = 0.028; cap.rotation.x = -0.16; headG.add(cap);
  if (hairStyle === 'long') {
    const fall = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.42, 5, 12), hairMat);
    fall.scale.set(1.05, 1, 0.55); fall.position.set(0, -0.24, -0.1); headG.add(fall);
  } else if (hairStyle === 'bob') {
    const fall = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.16, 5, 12), hairMat);
    fall.scale.set(1.08, 1, 0.9); fall.position.set(0, -0.1, -0.045); headG.add(fall);
  } else if (hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), hairMat);
    bun.position.set(0, 0.17, -0.1); headG.add(bun);
  } else if (hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.34, 5, 10), hairMat);
    tail.position.set(0, -0.12, -0.17); tail.rotation.x = 0.35; headG.add(tail);
  } else if (hairStyle === 'afro') {
    const afro = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), hairMat);
    afro.position.y = 0.1; afro.scale.set(1, 0.92, 1); headG.add(afro);
  } else if (hairStyle === 'mohawk') {
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.3), hairMat);
    crest.position.y = 0.2; headG.add(crest);
  } else if (hairStyle === 'cap') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      plain(pick(rng, [0xd9683d, 0x267c7c, 0xd9a64f, 0x35485b]), 0.85));
    dome.position.y = 0.045; headG.add(dome);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.018, 14, 1, false, -0.7, 1.4),
      dome.material);
    brim.position.set(0, 0.075, 0.1); headG.add(brim);
  } else if (hairStyle === 'beard' || hairStyle === 'moustache') {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), hairMat);
    beard.scale.set(0.95, hairStyle === 'beard' ? 1.05 : 0.42, 0.8);
    beard.position.set(0, hairStyle === 'beard' ? -0.13 : -0.045, 0.055); headG.add(beard);
  } else if (hairStyle === 'bald') {
    cap.visible = false;
  }

  const armL = limb(0.062, 0.34, jacket, seed), armR = limb(0.062, 0.34, jacket, seed + 1);
  armL.position.set(-0.31, 1.52, 0); armR.position.set(0.31, 1.52, 0);
  armL.rotation.z = 0.14; armR.rotation.z = -0.14;
  body.add(armL, armR);
  for (const arm of [armL, armR]) {
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), plain(skin, 0.65));
    hand.position.y = -0.5; arm.add(hand);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.02, 6, 14), plain(0xf3e6cc, 0.9));
    cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.44; arm.add(cuff);
  }
  const legL = limb(0.082, 0.42, trousers, seed + 2), legR = limb(0.082, 0.42, trousers, seed + 3);
  legL.position.set(-0.13, 0.96, 0); legR.position.set(0.13, 0.96, 0);
  body.add(legL, legR);
  const shoeColour = hero ? 0xf2c14e : pick(rng, [0xf2c14e, 0xe8e4da, 0xb95a35, 0x35485b, 0x7a4a2e]);
  for (const leg of [legL, legR]) {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.27), plain(shoeColour, 0.72));
    shoe.position.set(0, -0.855, 0.055); shoe.castShadow = true; leg.add(shoe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.29), plain(0xf6f2e8, 0.9));
    sole.position.set(0, -0.9, 0.055); leg.add(sole);
  }

  if (hero) {
    const pack = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), plain(0x187d78, 0.78));
    pack.scale.set(1.05, 1.35, 0.62); pack.position.set(0, 1.34, -0.27); pack.castShadow = true; body.add(pack);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.05), plain(0x125e5a, 0.82));
    flap.position.set(0, 1.5, -0.4); body.add(flap);
    const patch = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.015, 20),
      new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0x8a5c14, roughness: 0.5 }));
    patch.rotation.x = Math.PI / 2; patch.position.set(0, 1.28, -0.415); body.add(patch);
    for (const sx of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.028, 6, 18), plain(0x0f4a47, 0.9));
      strap.position.set(sx * 0.17, 1.42, -0.05); strap.rotation.y = sx * 0.5; body.add(strap);
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 10), plain(0x4de6e0, 0.35, 0.2));
      bottle.position.set(sx * 0.27, 1.18, -0.24); body.add(bottle);
    }
    const headset = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.016, 6, 20, Math.PI), plain(0x22242e, 0.5));
    headset.position.y = 0.03; headG.add(headset);
  } else if (rng() < 0.55) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.13),
      plain(pick(rng, [0x8a6a48, 0x5c5148, 0xa85f4d, 0x35485b]), 0.88));
    bag.position.set(range(rng, -0.24, 0.24), 1.28, -0.25); bag.rotation.z = range(rng, -0.12, 0.12);
    body.add(bag);
  }
  root.scale.setScalar(scale);
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { root, body, headG, armL, armR, legL, legR, phase: rng() * 6.28 };
}

export function animatePerson(p, speed, t, activity = 'idle') {
  const swing = Math.min(1, speed / 5) * 0.85;
  const f = t * (4 + speed * 1.5) + p.phase;
  if (speed > 0.25) {
    p.legL.rotation.x = Math.sin(f) * swing;
    p.legR.rotation.x = Math.sin(f + Math.PI) * swing;
    p.armL.rotation.x = Math.sin(f + Math.PI) * swing * 0.8;
    p.armR.rotation.x = Math.sin(f) * swing * 0.8;
    p.body.position.y = Math.abs(Math.sin(f)) * 0.055 * Math.min(1, speed / 6);
    p.body.rotation.x = Math.min(0.16, speed * 0.018);
  } else {
    const breathe = Math.sin(t * 1.7 + p.phase) * 0.02;
    p.legL.rotation.x = p.legR.rotation.x = 0;
    p.body.position.y = breathe;
    p.body.rotation.x = 0;
    if (activity === 'work' || activity === 'cook' || activity === 'repair') {
      p.armR.rotation.x = -0.9 + Math.sin(t * 3.4 + p.phase) * 0.38;
      p.armL.rotation.x = -0.55 + Math.cos(t * 3.4 + p.phase) * 0.2;
    } else if (activity === 'music') {
      p.armL.rotation.x = -1.15; p.armL.rotation.z = 0.7;
      p.armR.rotation.x = -0.7 + Math.sin(t * 5.2 + p.phase) * 0.3;
      p.body.rotation.z = Math.sin(t * 2.1 + p.phase) * 0.05;
    } else if (activity === 'fish') {
      p.armL.rotation.x = p.armR.rotation.x = -0.85 + Math.sin(t * 0.9 + p.phase) * 0.1;
    } else if (activity === 'photo') {
      p.armL.rotation.x = p.armR.rotation.x = -1.35;
    } else if (activity === 'carry') {
      p.armL.rotation.x = p.armR.rotation.x = -0.95;
    } else if (activity === 'wave') {
      p.armR.rotation.z = -2.5 + Math.sin(t * 6 + p.phase) * 0.35;
      p.armL.rotation.x = breathe * 3;
    } else {
      // relaxed contrapposto: weight on one leg, arms bent, never a statue
      p.armL.rotation.x = -0.32 + breathe * 3; p.armR.rotation.x = -0.14 - breathe * 3;
      p.armL.rotation.z = 0.34; p.armR.rotation.z = -0.22;
      p.body.rotation.z = Math.sin(t * 0.7 + p.phase) * 0.035;
      p.legL.rotation.x = 0; p.legR.rotation.x = 0;
    }
  }
  p.headG.rotation.y = Math.sin(t * 0.55 + p.phase) * (speed > 0.25 ? 0.06 : 0.22);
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
  const paint = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.28, metalness: 0.25 });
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
  return { group: g, wheels: [wF, wR], kind: 'scooter', maxSpeed: 17, accel: 11, turn: 1.9 };
}

export function makeVan(colour = 0xd9a64f) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.34, metalness: 0.2 });
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.65, 2.9), paint);
  cargo.position.set(0, 1.32, -0.55); g.add(cargo);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 2.9, 18, 1, false, 0, Math.PI), paint);
  roof.rotation.z = Math.PI / 2; roof.rotation.y = Math.PI / 2;
  roof.scale.set(1, 1, 0.34); roof.position.set(0, 2.14, -0.55); g.add(roof);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.84, 1.05, 1.25), paint);
  cab.position.set(0, 0.98, 1.55); g.add(cab);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), paint);
  nose.scale.set(1.45, 0.72, 0.9); nose.position.set(0, 0.78, 2.18); g.add(nose);
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd4e8, roughness: 0.08, metalness: 0.4 });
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
  for (const [x, z] of [[-0.88, 1.72], [0.88, 1.72], [-0.88, -1.35], [0.88, -1.35]]) {
    const w = wheel(0.42, 0.26); w.position.set(x, 0.42, z); g.add(w); wheels.push(w);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 8, 18, Math.PI), plain(0x3a342c, 0.8));
    arch.position.set(x * 1.02, 0.46, z); arch.rotation.y = Math.PI / 2; g.add(arch);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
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
