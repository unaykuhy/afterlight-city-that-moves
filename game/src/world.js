// AFTERLIGHT world builder: six distinct districts, 78 unique detailed
// buildings, eight landmarks, canal, vegetation and street life props.
// Zero visible clones: every building gets its own silhouette, roof, palette,
// window layout, signage, weathering seed and construction details.
import * as THREE from 'three';
import { DISTRICTS, SHOP_NAMES, WORLD } from './data.js';
import { MODELS } from './models.js';
import {
  seeded, pick, range, wallTexture, roofTexture, groundTexture, woodTexture, fabricTexture,
  signTexture, awningTexture, clockTexture, stripesTexture, leafTexture,
  material, plain,
} from './textures.js';

export const POINTS = {
  spawn: [-152, 28],
  coils: [[-58, 44], [-6, 66], [-38, -6]],
  switches: [[128, 62], [170, 70], [142, 138]],
  repeaters: [[-156, -118], [142, -92]],
  beaconDoor: [0, 178],
  beaconTop: [0, 196],
  generators: { bazaar: [-43, 74], iron: [136, 70], verdant: [-156, -118], clock: [128, -92] },
};

const ROAD_X = [-186, -96, -28, 58, 150, 196];
const ROAD_Z = [-176, -64, 28, 152];
export function districtAt(x, z) {
  let best = DISTRICTS[1], bd = 1e9;
  for (const d of DISTRICTS) {
    const dist = Math.hypot(x - d.x, z - d.z);
    if (dist < bd) { bd = dist; best = d; }
  }
  return best;
}
export function groundHeight(x, z) {
  // gentle hills: roads climb and dip, flat at canal, hero street, plaza, lighthouse
  let h = Math.sin(x * 0.016 + 1.3) * 0.75 + Math.cos(z * 0.019 - 0.6) * 0.65
    + Math.sin((x + z) * 0.008) * 0.45;
  const flat = (cx, cz, r) => Math.min(1, Math.max(0, (Math.hypot(x - cx, z - cz) - r) / 45));
  h *= flat(-28, 40, 55) * flat(0, 196, 40) * flat(-28, -64, 30);
  h *= Math.min(1, Math.max(0, (Math.abs(z - WORLD.canalZ) - 20) / 35));
  return h;
}
function onRoad(x, z, pad = 9) {
  if (Math.abs(z - WORLD.canalZ) < WORLD.canalHalf + pad) return true;
  for (const rx of ROAD_X) if (Math.abs(x - rx) < pad) return true;
  for (const rz of ROAD_Z) if (Math.abs(z - rz) < pad) return true;
  return false;
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function prism(w, h, d, mat) {
  // Gable roof prism with a real ridge, eaves and gable ends.
  const hw = w / 2, hd = d / 2;
  const v = new Float32Array([
    -hw, 0, -hd, hw, 0, -hd, 0, h, -hd,   // back gable
    hw, 0, hd, -hw, 0, hd, 0, h, hd,      // front gable
    -hw, 0, hd, -hw, 0, -hd, 0, h, -hd,  -hw, 0, hd, 0, h, -hd, 0, h, hd,
    hw, 0, -hd, hw, 0, hd, 0, h, hd,     hw, 0, -hd, 0, h, hd, 0, h, -hd,
    -hw, 0, -hd, -hw, 0, hd, hw, 0, hd,  -hw, 0, -hd, hw, 0, hd, hw, 0, -hd,
  ]);
  const uv = new Float32Array(v.length / 3 * 2);
  for (let i = 0; i < uv.length; i += 2) { uv[i] = (i / 2 % 3) * 0.5; uv[i + 1] = (i / 6 | 0) % 2; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(v, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

let nameIndex = 0;
function makeBuilding(district, seed, colliders) {
  const rng = seeded(seed);
  const floors = district.id === 'verdant' ? 1 + Math.floor(rng() * 2) : 2 + Math.floor(rng() * 4);
  const w = district.id === 'verdant' ? range(rng, 7, 11) : range(rng, 10, 17);
  const d = district.id === 'verdant' ? range(rng, 6.5, 10) : range(rng, 9, 15);
  const floorH = range(rng, 3.1, 3.7), h = floors * floorH;
  const colour = pick(rng, district.palette);
  const cols = Math.max(3, Math.round(w / 2.3));
  const wall = material(wallTexture(colour, floors, cols, seed, district.id === 'bazaar' ? 0.62 : 0.42),
    { roughness: 0.88, bumpScale: 0.35 });
  const g = new THREE.Group();
  const body = box(w, h, d, wall, 0, h / 2, 0);
  g.add(body);
  const trim = plain(new THREE.Color(colour).multiplyScalar(0.62).getHex(), 0.85);
  g.add(box(w + 0.5, 0.55, d + 0.5, plain(0x6e6252, 0.95), 0, 0.27, 0));       // plinth
  g.add(box(w + 0.42, 0.34, d + 0.42, trim, 0, h + 0.1, 0));                    // cornice
  for (const sx of [-1, 1])                                                      // corner pilasters
    g.add(box(0.42, h, 0.42, trim, sx * (w / 2 - 0.1), h / 2, d / 2 - 0.1));

  const roofKind = pick(rng, district.roofs);
  const roofMat = material(roofTexture(
    roofKind === 'thatch' ? 'thatch' : roofKind === 'dome' ? 'copper'
      : (roofKind === 'sawtooth' || roofKind === 'shed') ? 'metal' : 'tile', seed),
    { roughness: 0.9, bumpScale: 0.8 });
  const roofY = h + 0.27;
  if (roofKind === 'gable' || roofKind === 'thatch') {
    const roofH = range(rng, 2.2, 3.6);
    const r = prism(w + 1.1, roofH, d + 1.1, roofMat);
    r.position.y = roofY; if (rng() < 0.5) r.rotation.y = Math.PI / 2;
    g.add(r);
    const ridge = cyl(0.14, 0.14, (r.rotation.y ? d : w) + 1.2, trim, 0, roofY + roofH, 0, 8);
    ridge.rotation.z = Math.PI / 2; if (r.rotation.y) ridge.rotation.y = Math.PI / 2;
    g.add(ridge);
  } else if (roofKind === 'hip') {
    const roofH = range(rng, 2.6, 4);
    const r = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.74, roofH, 4), roofMat);
    r.rotation.y = Math.PI / 4; r.scale.set((w + 1) / Math.max(w, d), 1, (d + 1) / Math.max(w, d));
    r.position.y = roofY + roofH / 2; r.castShadow = true; g.add(r);
  } else if (roofKind === 'dome') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.min(w, d) * 0.52, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2), roofMat);
    dome.position.y = roofY; dome.castShadow = true; g.add(dome);
    g.add(cyl(0.09, 0.16, 1.5, plain(0xb08d57, 0.35, 0.85), 0, roofY + Math.min(w, d) * 0.52 + 0.6, 0, 8));
    g.add(box(w * 0.8, 0.5, d * 0.8, trim, 0, roofY + 0.1, 0));
  } else if (roofKind === 'mansard') {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(w, d) * 0.3, Math.max(w, d) * 0.68, 2.7, 4), roofMat);
    r.rotation.y = Math.PI / 4; r.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    r.scale.set((w + 0.8) / Math.max(w, d), 1, (d + 0.8) / Math.max(w, d));
    r.position.y = roofY + 1.35; r.castShadow = true; g.add(r);
    for (let i = 0; i < 3; i++) { // dormers
      const dormer = box(1.1, 1.3, 0.8, wall, -w / 4 + i * w / 4, roofY + 0.8, d / 2 - 0.7);
      g.add(dormer);
      const cap = prism(1.4, 0.55, 1, roofMat); cap.position.set(dormer.position.x, roofY + 1.45, d / 2 - 0.7); g.add(cap);
    }
  } else if (roofKind === 'sawtooth') {
    for (let i = 0; i < 3; i++) {
      const r = prism(w / 3 + 0.3, 1.7, d + 0.6, roofMat);
      r.position.set(-w / 3 + i * w / 3, roofY, 0); g.add(r);
    }
  } else if (roofKind === 'shed') {
    const tilt = range(rng, 0.14, 0.26);
    const r = box(w + 1, 0.24, d + 1.4, roofMat, 0, roofY + 0.55, 0);
    r.rotation.x = tilt; g.add(r);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const postH = 0.55 - sz * Math.sin(tilt) * (d / 2);
      g.add(box(0.18, Math.max(0.2, postH), 0.18, trim, sx * (w / 2 - 0.3), roofY + Math.max(0.2, postH) / 2, sz * (d / 2 - 0.3)));
    }
  } else { // flat parapet + rooftop life
    g.add(box(w + 0.3, 0.75, 0.32, trim, 0, roofY + 0.35, d / 2));
    g.add(box(w + 0.3, 0.75, 0.32, trim, 0, roofY + 0.35, -d / 2));
    g.add(box(0.32, 0.75, d + 0.3, trim, w / 2, roofY + 0.35, 0));
    g.add(box(0.32, 0.75, d + 0.3, trim, -w / 2, roofY + 0.35, 0));
    const garden = box(w * 0.55, 0.3, d * 0.5, material(groundTexture('grass'), { roughness: 1 }),
      range(rng, -w / 6, w / 6), roofY + 0.15, range(rng, -d / 6, d / 6));
    g.add(garden);
  }
  // chimney / water tank / antenna — one signature per roof
  const sig = rng();
  if (sig < 0.4) {
    g.add(box(0.85, 1.9, 0.85, plain(0x8a5a48, 0.95), range(rng, -w / 3, w / 3), roofY + 0.95, range(rng, -d / 3, d / 3)));
  } else if (sig < 0.7) {
    const tank = cyl(1.05, 1.05, 1.7, material(woodTexture(seed, '#96714c'), { roughness: 0.9 }),
      range(rng, -w / 3, w / 3), roofY + 0.85, range(rng, -d / 3, d / 3), 14);
    g.add(tank);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.8, 14), roofMat);
    cone.position.copy(tank.position); cone.position.y += 1.25; cone.castShadow = true; g.add(cone);
  } else {
    const ax = range(rng, -w / 3, w / 3), az = range(rng, -d / 3, d / 3);
    g.add(cyl(0.035, 0.035, 3.4, plain(0x555c64, 0.4, 0.8), ax, roofY + 1.9, az, 6));
    for (let i = 0; i < 3; i++)
      g.add(box(1.3 - i * 0.3, 0.045, 0.045, plain(0x555c64, 0.4, 0.8), ax, roofY + 2.5 + i * 0.45, az));
  }

  // window depth on the front facade: stepped frames, sills, reflective glass
  {
    const frameMat2 = plain(0xf0e4c8, 0.8);
    const glassMat2 = new THREE.MeshPhysicalMaterial({
      color: 0x9fc8dc, roughness: 0.08, metalness: 0.15, clearcoat: 1,
      emissive: 0xcc7a20, emissiveIntensity: district.id === 'bazaar' ? 0.34 : 0.16,
    });
    for (let f = 1; f < floors; f++) {
      for (let c = 0; c < cols; c++) {
        const wx = -w / 2 + (c + 0.5) * (w / cols);
        const wy = f * floorH + floorH * 0.52;
        g.add(box(w / cols * 0.52, floorH * 0.56, 0.1, frameMat2, wx, wy, d / 2 + 0.03));
        g.add(box(w / cols * 0.42, floorH * 0.46, 0.12, glassMat2, wx, wy, d / 2 + 0.05));
        g.add(box(w / cols * 0.6, 0.09, 0.22, frameMat2, wx, wy - floorH * 0.32, d / 2 + 0.09));
      }
    }
    // bevel strips on vertical corners so edges catch light
    for (const sx of [-1, 1]) {
      const bevel = box(0.14, h, 0.14, trim, sx * w / 2, h / 2, d / 2);
      bevel.rotation.y = Math.PI / 4; g.add(bevel);
    }
  }
  // shopfront: door, steps, sign, awning
  const name = SHOP_NAMES[nameIndex++ % SHOP_NAMES.length];
  const door = box(1.5, 2.7, 0.16, material(woodTexture(seed, '#5c4230'), { roughness: 0.85 }),
    range(rng, -w / 4, w / 4), 1.35, d / 2 + 0.06);
  g.add(door);
  const frameMat = plain(0x3a3128, 0.6, 0.3);
  g.add(box(1.9, 0.22, 0.24, frameMat, door.position.x, 2.82, d / 2 + 0.08));
  for (const sx of [-1, 1])
    g.add(box(0.2, 2.9, 0.24, frameMat, door.position.x + sx * 0.86, 1.45, d / 2 + 0.08));
  // glazed shopfront windows either side of the door, goods glowing inside
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffd9a0, emissive: 0xcc7a20, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.3,
  });
  for (const sx of [-1, 1]) {
    const gx = sx * w * 0.3;
    if (Math.abs(gx - door.position.x) < 2.4) continue;
    g.add(box(2.7, 2.1, 0.14, frameMat, gx, 1.45, d / 2 + 0.05));
    g.add(box(2.4, 1.8, 0.16, glassMat, gx, 1.45, d / 2 + 0.07));
    g.add(box(0.09, 1.8, 0.18, frameMat, gx, 1.45, d / 2 + 0.09));
    g.add(box(2.4, 0.09, 0.18, frameMat, gx, 1.45, d / 2 + 0.09));
    g.add(box(2.9, 0.16, 0.5, plain(0x8a8272, 0.95), gx, 0.32, d / 2 + 0.28));
  }
  g.add(box(2.1, 0.22, 0.9, plain(0x8a8272, 0.95), door.position.x, 0.11, d / 2 + 0.5));
  const sign = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w * 0.86, 9.5), 1.15, 0.18),
    material(signTexture(name, district.sign, seed), {
      roughness: 0.55, bump: false,
      emissive: district.sign === 'neon' ? 0x664466 : 0x221a10, emissiveIntensity: 0.7,
    }));
  sign.position.set(0, 3.55, d / 2 + 0.22); sign.castShadow = true; g.add(sign);
  for (const sx of [-1, 1])
    g.add(cyl(0.035, 0.035, 0.5, plain(0x33383f, 0.45, 0.75),
      sx * Math.min(w * 0.36, 4), 3.55, d / 2 + 0.02, 6)).children;
  for (const child of g.children.slice(-2)) child.rotation.x = Math.PI / 2;
  if (rng() < 0.78) {
    const awn = box(w * range(rng, 0.55, 0.9), 0.1, 2.1,
      material(awningTexture(pick(rng, district.palette), seed), { roughness: 0.92, side: THREE.DoubleSide }),
      range(rng, -1, 1), 2.95, d / 2 + 1.05);
    awn.rotation.x = 0.42; g.add(awn);
    for (const sx of [-1, 1])
      g.add(cyl(0.035, 0.035, 2.6, plain(0x4a4238, 0.5, 0.6), awn.position.x + sx * w * 0.32, 1.3, d / 2 + 1.85, 6));
  }
  // balcony with railing + flower pots
  if (floors >= 3 && rng() < 0.72) {
    const by = floorH * (1 + Math.floor(rng() * (floors - 1))) + 0.15;
    const bx = range(rng, -w / 5, w / 5), bw = range(rng, 3.2, 5.4);
    g.add(box(bw, 0.18, 1.25, plain(0x7a6a55, 0.9), bx, by, d / 2 + 0.62));
    const railMat = plain(0x33383f, 0.45, 0.75);
    g.add(box(bw, 0.06, 0.06, railMat, bx, by + 0.92, d / 2 + 1.2));
    for (let i = 0; i <= 8; i++)
      g.add(cyl(0.022, 0.022, 0.92, railMat, bx - bw / 2 + i * bw / 8, by + 0.46, d / 2 + 1.2, 5));
    for (let i = 0; i < 3; i++) {
      const pot = cyl(0.2, 0.14, 0.34, plain(0xb95a35, 0.9), bx - bw / 3 + i * bw / 3, by + 0.27, d / 2 + 1.05, 10);
      g.add(pot);
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8),
        material(leafTexture(pick(rng, [0x34865a, 0xef62b4, 0xd9683d, 0x7a4a9e]), seed + i), { roughness: 1 }));
      bloom.position.set(pot.position.x, by + 0.62, d / 2 + 1.05); bloom.castShadow = true; g.add(bloom);
    }
  }
  // AC unit, drainpipe, wall lantern
  const ac = box(0.95, 0.75, 0.42, plain(0xb8bcc0, 0.55, 0.5),
    range(rng, -w / 2 + 1, w / 2 - 1), range(rng, 3.4, h - 1), d / 2 + 0.24);
  g.add(ac);
  const fan = cyl(0.27, 0.27, 0.05, plain(0x4a5058, 0.5, 0.6), ac.position.x, ac.position.y, d / 2 + 0.47, 18);
  fan.rotation.x = Math.PI / 2; g.add(fan);
  const pipeX = (rng() < 0.5 ? -1 : 1) * (w / 2 - 0.35);
  g.add(cyl(0.075, 0.075, h, plain(0x7a6a58, 0.55, 0.55), pipeX, h / 2, d / 2 + 0.16, 8));
  const lampBall = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa63d, emissiveIntensity: 1.5, roughness: 0.4 }));
  lampBall.position.set(door.position.x + 1.15, 2.9, d / 2 + 0.35); g.add(lampBall);

  g.userData = { w, d, h, name };
  return g;
}

function placeBuilding(scene, district, x, z, rotY, seed, colliders) {
  const b = makeBuilding(district, seed, colliders);
  b.position.set(x, 0, z); b.rotation.y = rotY; b.userData.cull = true;
  scene.add(b);
  const { w, d } = b.userData;
  const swap = Math.abs(Math.sin(rotY)) > 0.5;
  colliders.push({ x, z, hw: (swap ? d : w) / 2 + 0.3, hd: (swap ? w : d) / 2 + 0.3 });
  return b;
}

/* ---------------- vegetation: five species, never twins ---------------- */
function makeTree(kind, seed) {
  const rng = seeded(seed);
  const g = new THREE.Group();
  const bark = material(woodTexture(seed, '#6b4a2e'), { roughness: 0.98, bumpScale: 1 });
  if (kind === 'palm') {
    let x = 0, y = 0; const lean = range(rng, -0.16, 0.16);
    for (let i = 0; i < 6; i++) {
      const seg = cyl(0.17 - i * 0.014, 0.2 - i * 0.014, 1.25, bark, x, y + 0.6, 0, 9);
      seg.rotation.z = lean; g.add(seg);
      x += Math.sin(lean) * -1.2; y += 1.18;
    }
    const leafMat = material(leafTexture(0x2e8a52, seed), { roughness: 0.95, side: THREE.DoubleSide });
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * Math.PI * 2 + rng() * 0.4;
      const frondGeo = new THREE.PlaneGeometry(0.65, 3.4, 1, 6);
      frondGeo.translate(0, 1.7, 0);
      const pos = frondGeo.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const t = pos.getY(v) / 3.4;
        pos.setZ(v, -t * t * 1.15);
      }
      frondGeo.computeVertexNormals();
      const frond = new THREE.Mesh(frondGeo, leafMat);
      frond.rotation.x = 1.12;
      const pivot = new THREE.Group();
      pivot.position.set(x, y + 0.35, 0); pivot.rotation.y = a;
      pivot.add(frond); frond.castShadow = true; g.add(pivot);
    }
    for (let i = 0; i < 5; i++) {
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.15, 9, 8), plain(0x7a5a34, 0.9));
      nut.position.set(x + range(rng, -0.3, 0.3), y - 0.12, range(rng, -0.3, 0.3)); g.add(nut);
    }
  } else if (kind === 'mangrove') {
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + rng() * 0.5;
      const root = cyl(0.05, 0.09, 2.1, bark, Math.cos(a) * 0.75, 0.75, Math.sin(a) * 0.75, 7);
      root.rotation.set(Math.sin(a) * 0.62, 0, Math.cos(a) * -0.62); g.add(root);
    }
    g.add(cyl(0.2, 0.34, 2.6, bark, 0, 2.2, 0, 10));
    const leafMat = material(leafTexture(0x2e7a46, seed), { roughness: 1 });
    for (let i = 0; i < 6; i++) {
      const blob = new THREE.Mesh(new THREE.SphereGeometry(range(rng, 1.1, 1.8), 12, 10), leafMat);
      blob.scale.y = 0.72;
      blob.position.set(range(rng, -1.5, 1.5), range(rng, 3.8, 5.4), range(rng, -1.5, 1.5));
      blob.castShadow = true; g.add(blob);
    }
  } else if (kind === 'banana') {
    g.add(cyl(0.16, 0.26, 2.4, plain(0x5f8a4a, 0.9), 0, 1.2, 0, 10));
    const leafMat = material(leafTexture(0x3f9e4d, seed), { roughness: 0.9, side: THREE.DoubleSide });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + rng() * 0.6;
      const leafGeo = new THREE.PlaneGeometry(0.85, 3.1, 1, 6);
      leafGeo.translate(0, 1.55, 0);
      const pos = leafGeo.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const t = pos.getY(v) / 3.1;
        pos.setZ(v, -t * t * 1.35); pos.setX(v, pos.getX(v) * (1 - t * 0.55));
      }
      leafGeo.computeVertexNormals();
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.rotation.x = 1.02;
      const pivot = new THREE.Group();
      pivot.position.set(0, 2.45, 0); pivot.rotation.y = a;
      pivot.add(leaf); leaf.castShadow = true; g.add(pivot);
    }
  } else if (kind === 'shrub' || kind === 'weed' || kind === 'grass') {
    const colour = kind === 'shrub' ? pick(rng, [0x34865a, 0x2e7a46, 0x3f8a4d]) : 0x4d8a44;
    const leafMat = material(leafTexture(colour, seed), { roughness: 1 });
    for (let i = 0; i < 5; i++) {
      const blob = new THREE.Mesh(new THREE.SphereGeometry(range(rng, 0.5, 0.95), 11, 9), leafMat);
      blob.scale.y = 0.78;
      blob.position.set(range(rng, -0.7, 0.7), range(rng, 0.55, 1.15), range(rng, -0.7, 0.7));
      blob.castShadow = true; g.add(blob);
    }
    if (kind === 'shrub') g.add(cyl(0.3, 0.22, 0.5, plain(0xb95a35, 0.9), 0, 0.25, 0, 12));
  } else { // trimmed civic tree
    g.add(cyl(0.16, 0.26, 2.9, bark, 0, 1.45, 0, 10));
    const leafMat = material(leafTexture(0x3f7a3e, seed), { roughness: 1 });
    for (let i = 0; i < 6; i++) {
      const branch = cyl(0.05, 0.09, 1.7, bark, Math.cos(i * 1.05) * 0.55, 3.35, Math.sin(i * 1.05) * 0.55, 7);
      branch.rotation.set(Math.sin(i * 1.05) * 0.7, 0, Math.cos(i * 1.05) * -0.7); g.add(branch);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(range(rng, 0.95, 1.45), 14, 11), leafMat);
      crown.scale.y = 0.86;
      crown.position.set(Math.cos(i * 1.05) * range(rng, 0.7, 1.25), range(rng, 3.9, 4.9),
        Math.sin(i * 1.05) * range(rng, 0.7, 1.25));
      crown.castShadow = true; g.add(crown);
    }
    const top = new THREE.Mesh(new THREE.SphereGeometry(1.35, 14, 11), leafMat);
    top.scale.y = 0.9; top.position.y = 5.15; top.castShadow = true; g.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 8, 22), plain(0x8a8272, 0.95));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
  }
  g.rotation.y = rng() * 6.28;
  const s = range(rng, 0.85, 1.3); g.scale.setScalar(s);
  return g;
}

/* ---------------- landmarks ---------------- */
function makeLighthouse() {
  const g = new THREE.Group();
  const stone = material(groundTexture('stone', 21), { roughness: 0.95 });
  const base = cyl(7.5, 9.5, 5, stone, 0, 2.5, 0, 22); g.add(base);
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(3.1, 5.2, 62, 26),
    material(stripesTexture(0xf3ead2, 0xb95a35, 5), { roughness: 0.82, bumpScale: 0.4 }));
  shaft.position.y = 36; shaft.castShadow = true; g.add(shaft);
  for (let i = 0; i < 5; i++) { // window slits up the shaft
    const a = i * 1.25;
    const win = box(0.8, 1.5, 0.18,
      new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xcc7a20, emissiveIntensity: 0.9 }),
      Math.sin(a) * (4.6 - i * 0.32), 14 + i * 11, Math.cos(a) * (4.6 - i * 0.32));
    win.rotation.y = a; g.add(win);
  }
  const gallery = cyl(5.4, 4.4, 1.1, stone, 0, 67.6, 0, 24); g.add(gallery);
  const railMat = plain(0x33383f, 0.45, 0.75);
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2;
    g.add(cyl(0.035, 0.035, 1.25, railMat, Math.sin(a) * 5.1, 68.8, Math.cos(a) * 5.1, 5));
  }
  const railTop = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.05, 6, 40), railMat);
  railTop.rotation.x = Math.PI / 2; railTop.position.y = 69.45; g.add(railTop);
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffe9bb, emissive: 0xffb84d, emissiveIntensity: 0.25,
    roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92,
  });
  const lantern = cyl(2.7, 2.7, 4.6, lampMat, 0, 70.6, 0, 18); g.add(lantern);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    g.add(box(0.16, 4.6, 0.16, railMat, Math.sin(a) * 2.72, 70.6, Math.cos(a) * 2.72));
  }
  const lens = cyl(1.15, 1.15, 2.6,
    new THREE.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xffc95e, emissiveIntensity: 0.6, roughness: 0.2 }),
    0, 70.6, 0, 14);
  g.add(lens);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 4.2, 20),
    material(roofTexture('copper', 8), { roughness: 0.6, metalness: 0.35 }));
  roof.position.y = 75; roof.castShadow = true; g.add(roof);
  g.add(cyl(0.05, 0.09, 4.6, plain(0xb08d57, 0.35, 0.85), 0, 79, 0, 8));
  const door = box(2.1, 3.6, 0.24, material(woodTexture(2, '#4d3420'), { roughness: 0.85 }), 0, 1.8, -8.6);
  g.add(door);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffdf9e, transparent: true, opacity: 0, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Group();
  for (const s of [1, -1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(6.5, 130, 20, 1, true), beamMat);
    cone.rotation.z = s * Math.PI / 2;
    cone.position.x = s * 65;
    beam.add(cone);
  }
  beam.position.y = 70.6;
  g.add(beam);
  return { group: g, beam, beamMat, lampMat };
}

function makeClocktower() {
  const g = new THREE.Group();
  const stone = material(groundTexture('stone', 33), { roughness: 0.92 });
  g.add(box(11, 4, 11, stone, 0, 2, 0));
  const shaft = box(8, 42, 8, material(wallTexture(0xe9dfc4, 7, 2, 777, 0.3), { roughness: 0.9 }), 0, 25, 0);
  g.add(shaft);
  for (const [x, z] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]])
    g.add(box(0.9, 44, 0.9, plain(0xb08d57, 0.6, 0.3), x, 24, z));
  g.add(box(10.4, 1.2, 10.4, plain(0xb08d57, 0.55, 0.35), 0, 46.6, 0));
  const clockMat = material(clockTexture(), { roughness: 0.5, bump: false, emissive: 0x443a22, emissiveIntensity: 0.55 });
  for (let i = 0; i < 4; i++) {
    const face = cyl(3.4, 3.4, 0.35, clockMat, 0, 51, 0, 30);
    face.rotation.x = Math.PI / 2; face.rotation.z = i * Math.PI / 2;
    face.position.set(Math.sin(i * Math.PI / 2) * 4.3, 51, Math.cos(i * Math.PI / 2) * 4.3);
    face.rotation.set(Math.PI / 2, 0, 0);
    face.rotateY(i * Math.PI / 2);
    g.add(face);
    g.add(box(8.6, 8.6, 0.7, stone, Math.sin(i * Math.PI / 2) * 3.9, 51, Math.cos(i * Math.PI / 2) * 3.9))
      .children;
  }
  g.add(box(9.4, 9.4, 9.4, stone, 0, 51, 0));
  const spire = new THREE.Mesh(new THREE.ConeGeometry(6.4, 15, 4),
    material(roofTexture('copper', 12), { roughness: 0.55, metalness: 0.35 }));
  spire.rotation.y = Math.PI / 4; spire.position.y = 63; spire.castShadow = true; g.add(spire);
  g.add(cyl(0.06, 0.1, 5, plain(0xd9a64f, 0.3, 0.9), 0, 72.5, 0, 8));
  return g;
}

function makeFerris() {
  const g = new THREE.Group();
  const steel = plain(0x8a3a34, 0.45, 0.7);
  for (const sx of [-1, 1]) {
    const leg = cyl(0.32, 0.42, 30, steel, sx * 5.5, 14, 0, 10);
    leg.rotation.z = sx * 0.19; g.add(leg);
  }
  const wheel = new THREE.Group(); wheel.position.y = 27;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(21, 0.34, 10, 52), steel);
  rim.castShadow = true; wheel.add(rim);
  const rim2 = rim.clone(); rim2.position.z = 1.6; wheel.add(rim2);
  const cabinColours = [0xd9683d, 0x42a9a3, 0xd9a64f, 0xef62b4, 0x715a91, 0x34865a];
  const cabins = [];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const spoke = cyl(0.09, 0.09, 21, steel, Math.cos(a) * 10.5, Math.sin(a) * 10.5, 0.8, 6);
    spoke.rotation.z = a - Math.PI / 2; wheel.add(spoke);
    const cabin = new THREE.Group();
    const cabBody = box(2.6, 2.2, 2.2, plain(cabinColours[i % 6], 0.55), 0, -1.7, 0.8);
    cabin.add(cabBody);
    const cabRoof = new THREE.Mesh(new THREE.ConeGeometry(2, 1, 4), plain(0xf3e6cc, 0.8));
    cabRoof.rotation.y = Math.PI / 4; cabRoof.position.set(0, -0.35, 0.8); cabin.add(cabRoof);
    const winBand = box(2.65, 0.8, 2.25,
      new THREE.MeshStandardMaterial({ color: 0xbfe0e8, roughness: 0.12, metalness: 0.3 }), 0, -1.45, 0.8);
    cabin.add(winBand);
    cabin.position.set(Math.cos(a) * 21, Math.sin(a) * 21, 0);
    wheel.add(cabin); cabins.push(cabin);
  }
  const hub = cyl(1.1, 1.1, 2.6, plain(0xd9a64f, 0.35, 0.8), 0, 0, 0.8, 16);
  hub.rotation.x = Math.PI / 2; wheel.add(hub);
  g.add(wheel);
  return { group: g, wheel, cabins };
}

function makeCrane(height, seed) {
  const rng = seeded(seed);
  const g = new THREE.Group();
  const steel = plain(0xa95c3d, 0.55, 0.65);
  for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]])
    g.add(cyl(0.3, 0.38, height, steel, x, height / 2, z, 8));
  for (let y = 4; y < height; y += 6) {
    g.add(box(6.6, 0.32, 0.32, steel, 0, y, -3));
    g.add(box(6.6, 0.32, 0.32, steel, 0, y, 3));
    g.add(box(0.32, 0.32, 6.6, steel, -3, y, 0));
    g.add(box(0.32, 0.32, 6.6, steel, 3, y, 0));
  }
  const jib = box(34, 0.8, 1.1, steel, 11, height + 1, 0); g.add(jib);
  const counter = box(7, 3.4, 3, plain(0x5c5148, 0.8), -8.5, height - 0.6, 0); g.add(counter);
  const cab = box(2.6, 2.6, 2.6, plain(0xd9a64f, 0.55), 1.5, height - 2.2, 1.8); g.add(cab);
  const cable = cyl(0.035, 0.035, height * 0.55, plain(0x2c2f34, 0.5, 0.7), 24, height * 0.72, 0, 5);
  g.add(cable);
  const load = box(4.4, 2.4, 2.2, plain(pick(rng, [0x267c7c, 0xb95a35, 0x715a91, 0x34865a]), 0.6), 24, height * 0.42, 0);
  g.add(load);
  g.rotation.y = range(rng, 0, 6.28);
  return g;
}

function makeGenerator(colour, seed) {
  const g = new THREE.Group();
  const rng = seeded(seed);
  g.add(box(4.6, 0.6, 3.6, plain(0x6e6252, 0.95), 0, 0.3, 0));
  g.add(box(3.6, 2.6, 2.6, plain(0x4a5058, 0.5, 0.65), 0, 1.9, 0));
  for (let i = 0; i < 5; i++)
    g.add(box(3.7, 0.16, 0.1, plain(0x33383f, 0.5, 0.7), 0, 1.1 + i * 0.42, 1.32));
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x665544, emissive: colour, emissiveIntensity: 0.12, roughness: 0.3,
  });
  const core = cyl(0.62, 0.62, 1.7, coreMat, 0, 4.1, 0, 18); g.add(core);
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 8, 22), plain(0xb08d57, 0.35, 0.85));
    ring.rotation.x = Math.PI / 2; ring.position.y = 3.55 + i * 0.55; g.add(ring);
  }
  const stack = cyl(0.3, 0.38, 3.2, plain(0x7a4a38, 0.65, 0.5), -1.5, 4.4, -0.8, 12); g.add(stack);
  const panel = box(1.1, 1.4, 0.16, plain(0x22262c, 0.45, 0.6), 1.25, 1.7, 1.38); g.add(panel);
  for (let i = 0; i < 3; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x333333, emissive: [0xff5544, 0xffc95e, 0x53e6a8][i], emissiveIntensity: 0.4 }));
    dot.position.set(0.95 + i * 0.3, 2.05, 1.48); g.add(dot);
  }
  void rng;
  return { group: g, coreMat };
}

/* ---------------- street props ---------------- */
function makeKiosk(seed) {
  const rng = seeded(seed);
  const g = new THREE.Group();
  const wood = material(woodTexture(seed, pick(rng, ['#8a6a48', '#6b4a2e', '#96714c'])), { roughness: 0.92 });
  g.add(box(3.4, 1.05, 1.7, wood, 0, 0.55, 0));
  for (const [x, z] of [[-1.55, -0.75], [1.55, -0.75], [-1.55, 0.75], [1.55, 0.75]])
    g.add(cyl(0.06, 0.06, 2.9, wood, x, 1.45, z, 8));
  const canopy = box(4, 0.09, 2.6,
    material(awningTexture(pick(rng, [0xd9683d, 0x267c7c, 0xef62b4, 0xd9a64f, 0x715a91]), seed),
      { roughness: 0.92, side: THREE.DoubleSide }), 0, 2.95, 0);
  canopy.rotation.x = 0.16; g.add(canopy);
  const goods = [0xd9683d, 0xf2c14e, 0x7ac74f, 0xef62b4, 0x42a9a3, 0xe8e4da];
  for (let i = 0; i < 14; i++) {
    const item = new THREE.Mesh(new THREE.SphereGeometry(range(rng, 0.13, 0.24), 10, 8),
      plain(pick(rng, goods), 0.65));
    item.position.set(range(rng, -1.45, 1.45), 1.22 + (i > 9 ? 0.3 : 0), range(rng, -0.55, 0.55));
    item.castShadow = true; g.add(item);
  }
  for (let i = 0; i < 3; i++) {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10),
      new THREE.MeshStandardMaterial({
        color: pick(rng, [0xffd27a, 0xef8ab4, 0x9ff3e2]),
        emissive: pick(rng, [0xffa63d, 0xcc4a7a, 0x2eaa94]), emissiveIntensity: 1.3, roughness: 0.6,
      }));
    lantern.scale.y = 1.25;
    lantern.position.set(-1.3 + i * 1.3, 2.55, 1.05); g.add(lantern);
  }
  g.rotation.y = range(rng, 0, 6.28);
  return g;
}

function makeLamp(seed) {
  const rng = seeded(seed);
  const g = new THREE.Group();
  const iron = plain(0x2e3438, 0.45, 0.75);
  g.add(cyl(0.16, 0.24, 0.6, iron, 0, 0.3, 0, 10));
  g.add(cyl(0.055, 0.085, 4.6, iron, 0, 2.6, 0, 8));
  const arm = cyl(0.04, 0.04, 1.5, iron, 0.65, 4.95, 0, 6);
  arm.rotation.z = Math.PI / 2.25; g.add(arm);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 11),
    new THREE.MeshStandardMaterial({
      color: 0xffe9bb, emissive: pick(rng, [0xffb84d, 0xffd9a0, 0x9ff3e2]),
      emissiveIntensity: 1.7, roughness: 0.35,
    }));
  globe.position.set(1.25, 4.72, 0); g.add(globe);
  const capTop = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.34, 12), iron);
  capTop.position.set(1.25, 5.02, 0); g.add(capTop);
  return g;
}

/* ---------------- the world ---------------- */
export function buildWorld(scene) {
  const colliders = [];
  const animated = { flags: [], stringLights: [] };
  const rng = seeded(20261224);
  nameIndex = 0;

  // sea + island
  const sea = new THREE.Mesh(new THREE.CircleGeometry(900, 48),
    new THREE.MeshStandardMaterial({ color: 0x155e63, roughness: 0.16, metalness: 0.25 }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -1.6; scene.add(sea);
  const island = new THREE.Mesh(new THREE.CylinderGeometry(330, 355, 3.2, 56),
    material(groundTexture('sand', 4), { roughness: 1 }));
  island.position.y = -1.6; island.receiveShadow = true; scene.add(island);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(496, 496, 72, 72),
    material(groundTexture('stone', 9), { roughness: 0.98 }));
  base.rotation.x = -Math.PI / 2; base.position.y = 0.01; base.receiveShadow = true; scene.add(base);
  base.material.map.repeat.set(42, 42);
  {
    const pos = base.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++)
      pos.setZ(i, groundHeight(pos.getX(i), -pos.getY(i)));
    base.geometry.computeVertexNormals();
  }

  // district grounds
  const groundKind = { harbor: 'sand', bazaar: 'plaza', clock: 'stone', iron: 'mud', verdant: 'grass', beacon: 'stone' };
  for (const d of DISTRICTS) {
    const tex = groundTexture(groundKind[d.id], d.x);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.d, 28, 28),
      material(tex, { roughness: 0.98 }));
    m.material.map = tex.clone(); m.material.map.needsUpdate = true;
    m.material.map.repeat.set(d.w / 9, d.d / 9);
    {
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++)
        pos.setZ(i, groundHeight(d.x + pos.getX(i), d.z - pos.getY(i)));
      m.geometry.computeVertexNormals();
    }
    m.rotation.x = -Math.PI / 2; m.position.set(d.x, 0.045, d.z);
    m.receiveShadow = true; scene.add(m);
  }

  // roads with markings + sidewalks
  const roadTex = groundTexture('asphalt', 15);
  function road(x, z, w, d, rot = 0) {
    const tex = roadTex.clone(); tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, w / 16), Math.max(1, d / 16));
    const segX = Math.max(1, Math.round(w / 9)), segZ = Math.max(1, Math.round(d / 9));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, segX, segZ), material(tex, { roughness: 0.94 }));
    {
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++)
        pos.setZ(i, groundHeight(x + pos.getX(i), z - pos.getY(i)));
      m.geometry.computeVertexNormals();
    }
    m.rotation.x = -Math.PI / 2; m.rotation.z = rot;
    m.position.set(x, 0.09, z); m.receiveShadow = true; scene.add(m);
    // raised paved sidewalks + curbs so streets read as streets, not slabs
    const walkTex = groundTexture('stone', 55).clone(); walkTex.needsUpdate = true;
    walkTex.repeat.set(Math.max(1, (w > d ? w : d) / 7), 1);
    const walkMat = material(walkTex, { roughness: 0.95 });
    const curbMat = plain(0x9a927c, 0.95);
    const alongX0 = w > d;
    const crossings = alongX0 ? ROAD_X : ROAD_Z;
    const centre = alongX0 ? x : z, len0 = alongX0 ? w : d;
    const cuts = crossings
      .map((c) => [c - 9.5, c + 9.5])
      .filter(([a, b]) => b > centre - len0 / 2 && a < centre + len0 / 2)
      .sort((a, b) => a[0] - b[0]);
    const segs = [];
    let cursor = centre - len0 / 2;
    for (const [a, b] of cuts) {
      if (a > cursor) segs.push([cursor, Math.min(a, centre + len0 / 2)]);
      cursor = Math.max(cursor, b);
    }
    if (cursor < centre + len0 / 2) segs.push([cursor, centre + len0 / 2]);
    for (const sgn of [-1, 1]) {
      for (const [a, b] of segs) {
        const segLen = b - a; if (segLen < 2) continue;
        const mid = (a + b) / 2;
        const sw = alongX0 ? segLen : 3.4, sd = alongX0 ? 3.4 : segLen;
        const sx = alongX0 ? mid : x + sgn * (w / 2 + 1.7);
        const sz = alongX0 ? z + sgn * (d / 2 + 1.7) : mid;
        const walk = box(sw, 0.16, sd, walkMat, sx, 0.08, sz);
        walk.castShadow = false; scene.add(walk);
        const curb = box(alongX0 ? segLen : 0.32, 0.2, alongX0 ? 0.32 : segLen, curbMat,
          alongX0 ? mid : x + sgn * (w / 2 + 0.16), 0.1,
          alongX0 ? z + sgn * (d / 2 + 0.16) : mid);
        curb.castShadow = false; scene.add(curb);
      }
      const edge = new THREE.Mesh(
        new THREE.PlaneGeometry(w > d ? w : 0.2, w > d ? 0.2 : d),
        new THREE.MeshBasicMaterial({ color: 0xe8dcc0 }));
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(w > d ? x : x + sgn * (w / 2 - 0.55), 0.115,
        w > d ? z + sgn * (d / 2 - 0.55) : z);
      scene.add(edge);
    }
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xe9dcba, transparent: true, opacity: 0.78 });
    const alongX = w > d;
    const len = alongX ? w : d;
    for (let t = -len / 2 + 4; t < len / 2 - 3; t += 7) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(alongX ? 2.1 : 0.22, alongX ? 0.22 : 2.1), lineMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x + (alongX ? t : 0), 0.115, z + (alongX ? 0 : t));
      scene.add(dash);
    }
  }
  for (const rx of ROAD_X) road(rx, -12, 13, 392);
  for (const rz of ROAD_Z) road(2, rz, 420, 13);
  road(0, 182, 190, 12);
  const zebraMat = new THREE.MeshBasicMaterial({ color: 0xefe6ce, transparent: true, opacity: 0.82 });
  // drain grates along Lantern Row curbs
  const grateMat = plain(0x2c3036, 0.6, 0.6);
  for (let z = -30; z <= 80; z += 11) {
    for (const gx of [-34.9, -21.1]) {
      const grate = box(0.7, 0.05, 1.1, grateMat, gx, 0.12, z);
      grate.castShadow = false; scene.add(grate);
      for (let i = 0; i < 5; i++) {
        const slot = box(0.55, 0.055, 0.09, plain(0x14161a, 0.8), gx, 0.125, z - 0.4 + i * 0.2);
        slot.castShadow = false; scene.add(slot);
      }
    }
  }
  for (const rx of ROAD_X) for (const rz of ROAD_Z) {
    for (let i = -2; i <= 2; i++) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 3.4), zebraMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(rx + i * 2.1, 0.118, rz + 9.2); scene.add(stripe);
      const stripe2 = stripe.clone(); stripe2.position.z = rz - 9.2; scene.add(stripe2);
    }
  }
  // plaza
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(27, 36),
    material(groundTexture('plaza', 27), { roughness: 0.9 }));
  plaza.material.map.repeat.set(5, 5);
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(-28, 0.1, -64);
  plaza.receiveShadow = true; scene.add(plaza);
  const fountain = new THREE.Group();
  fountain.add(cyl(5.2, 5.8, 1, material(groundTexture('stone', 31), { roughness: 0.9 }), 0, 0.5, 0, 24));
  const fountainWater = cyl(4.7, 4.7, 0.24,
    new THREE.MeshStandardMaterial({ color: 0x3fa8b8, roughness: 0.1, metalness: 0.3 }), 0, 0.95, 0, 24);
  fountain.add(fountainWater);
  fountain.add(cyl(0.4, 0.7, 3.4, plain(0x8a8272, 0.9), 0, 2.2, 0, 12));
  const bowl = cyl(1.9, 0.8, 0.7, plain(0x9a927c, 0.88), 0, 4, 0, 18); fountain.add(bowl);
  fountain.position.set(-28, 0, -64); scene.add(fountain);
  colliders.push({ x: -28, z: -64, hw: 6, hd: 6 });

  // canal + banks + bridges
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1e7a86, roughness: 0.08, metalness: 0.35,
    emissive: 0x0a2e3a, emissiveIntensity: 0.5,
  });
  const canal = new THREE.Mesh(new THREE.PlaneGeometry(496, WORLD.canalHalf * 2), waterMat);
  canal.rotation.x = -Math.PI / 2; canal.position.set(0, 0.16, WORLD.canalZ);
  scene.add(canal);
  animated.water = waterMat;
  const bankMat = material(groundTexture('stone', 41), { roughness: 0.95 });
  for (const s of [-1, 1]) {
    const bank = box(496, 0.85, 1.6, bankMat, 0, 0.42, WORLD.canalZ + s * (WORLD.canalHalf + 0.8));
    scene.add(bank);
  }
  const bridgeXs = [-186, -96, -28, 58, 150];
  for (const bx of bridgeXs) {
    const deck = box(11, 0.7, WORLD.canalHalf * 2 + 9,
      material(woodTexture(bx, '#8a6a48'), { roughness: 0.9 }), bx, 1.05, WORLD.canalZ);
    scene.add(deck);
    for (const sx of [-1, 1]) {
      const rail = box(0.24, 0.9, WORLD.canalHalf * 2 + 9, plain(0x5c4230, 0.85),
        bx + sx * 5.2, 1.85, WORLD.canalZ);
      scene.add(rail);
      for (let i = 0; i < 7; i++)
        scene.add(cyl(0.07, 0.07, 1, plain(0x5c4230, 0.85),
          bx + sx * 5.2, 1.6, WORLD.canalZ - 15 + i * 5, 6));
    }
    for (const s of [-1, 1]) {
      const ramp = box(11, 0.5, 7, bankMat, bx, 0.5, WORLD.canalZ + s * (WORLD.canalHalf + 7));
      ramp.rotation.x = s * 0.14; scene.add(ramp);
    }
  }
  // mooring posts + ropes along the canal
  for (let x = -230; x <= 230; x += 23) {
    if (bridgeXs.some((bx) => Math.abs(x - bx) < 9)) continue;
    for (const s of [-1, 1])
      scene.add(cyl(0.14, 0.17, 1.5, plain(0x5c4230, 0.92), x + range(rng, -3, 3), 0.75,
        WORLD.canalZ + s * (WORLD.canalHalf + 2.2), 8));
  }

  /* buildings: Lantern Row hero street first, then district grids */
  const bazaar = DISTRICTS[1];
  let seed = 1000;
  for (const bz of [-44, -25, -6, 48, 67, 124]) {
    placeBuilding(scene, bazaar, -45, bz, Math.PI / 2, seed += 37, colliders);
  }
  for (const bz of [-35, -16, 3, 48, 67, 124]) {
    placeBuilding(scene, bazaar, -11, bz, -Math.PI / 2, seed += 41, colliders);
  }
  const landmarkSpots = [[0, 196, 26], [150, -118, 20], [-178, -78, 30], [188, 72, 16],
    [205, 128, 16], [-118, 138, 20], [-8, -38, 18], [196, 168, 16], [-28, -64, 30]];
  let buildingCount = 12;
  for (const d of DISTRICTS) {
    const target = d.id === 'beacon' ? 6 : d.id === 'bazaar' ? 14 : 17;
    let placed = 0, guard = 0;
    while (placed < target && guard++ < 900) {
      const x = d.x + range(rng, -d.w / 2 + 13, d.w / 2 - 13);
      const z = d.z + range(rng, -d.d / 2 + 13, d.d / 2 - 13);
      if (onRoad(x, z, 17)) continue;
      if (landmarkSpots.some(([lx, lz, r]) => Math.hypot(x - lx, z - lz) < r)) continue;
      if (colliders.some((c) => Math.abs(x - c.x) < c.hw + 11 && Math.abs(z - c.z) < c.hd + 11)) continue;
      const rot = pick(rng, [0, Math.PI / 2, Math.PI, -Math.PI / 2]);
      placeBuilding(scene, d, x, z, rot, seed += 53, colliders);
      placed++; buildingCount++;
    }
  }

  /* landmarks */
  const lighthouse = makeLighthouse();
  lighthouse.group.position.set(0, 0, 198); scene.add(lighthouse.group);
  colliders.push({ x: 0, z: 198, hw: 8.5, hd: 8.5 });
  const clock = makeClocktower(); clock.position.set(168, 0, -118); scene.add(clock);
  colliders.push({ x: 168, z: -118, hw: 7, hd: 7 });
  const ferris = makeFerris(); ferris.group.position.set(-162, 0, -96);
  ferris.group.rotation.y = 0.5; scene.add(ferris.group);
  animated.ferris = ferris;
  colliders.push({ x: -162, z: -96, hw: 9, hd: 9 });
  const crane1 = makeCrane(46, 501); crane1.position.set(178, 0, 66); scene.add(crane1);
  const crane2 = makeCrane(38, 502); crane2.position.set(178, 0, 132); scene.add(crane2);
  colliders.push({ x: 178, z: 66, hw: 5, hd: 5 }, { x: 178, z: 132, hw: 5, hd: 5 });
  // glass aquarium dome
  const aquarium = new THREE.Group();
  aquarium.add(cyl(13, 14.5, 3.4, material(groundTexture('stone', 51), { roughness: 0.9 }), 0, 1.7, 0, 26));
  const domeGlass = new THREE.Mesh(new THREE.SphereGeometry(12.4, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x7fd4e8, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.52 }));
  domeGlass.position.y = 3.4; aquarium.add(domeGlass);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(12.45, 0.14, 6, 30, Math.PI / 2), plain(0x3a6a72, 0.4, 0.7));
    rib.position.y = 3.4; rib.rotation.y = a; aquarium.add(rib);
  }
  const tankWater = cyl(10.5, 10.5, 5.5,
    new THREE.MeshStandardMaterial({ color: 0x1e8aa0, roughness: 0.1, transparent: true, opacity: 0.75 }), 0, 5.6, 0, 24);
  aquarium.add(tankWater);
  for (let i = 0; i < 9; i++) {
    const fish = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 8),
      plain(pick(rng, [0xd9683d, 0xf2c14e, 0xef62b4, 0x42a9a3]), 0.6));
    const a = rng() * 6.28;
    fish.position.set(Math.cos(a) * range(rng, 3, 8), range(rng, 4.5, 7.5), Math.sin(a) * range(rng, 3, 8));
    fish.rotation.z = -Math.PI / 2; fish.rotation.y = -a;
    aquarium.add(fish);
  }
  aquarium.position.set(-118, 0, 126); scene.add(aquarium);
  colliders.push({ x: -118, z: 126, hw: 14, hd: 14 });
  // floating theatre
  const theatre = new THREE.Group();
  theatre.add(cyl(11, 12.5, 1.6, material(woodTexture(61, '#7a5a3c'), { roughness: 0.9 }), 0, 0.8, 0, 24));
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    theatre.add(cyl(0.28, 0.34, 8.5, plain(0x8a6a48, 0.88), Math.cos(a) * 9.4, 5.4, Math.sin(a) * 9.4, 10));
  }
  const theatreRoof = new THREE.Mesh(new THREE.ConeGeometry(13.5, 5.5, 10),
    material(roofTexture('tile', 63), { roughness: 0.9 }));
  theatreRoof.position.y = 12.4; theatreRoof.castShadow = true; theatre.add(theatreRoof);
  const stage = box(9, 1, 5, material(woodTexture(65, '#96714c'), { roughness: 0.9 }), 0, 2.1, -4);
  theatre.add(stage);
  const curtain = box(9.4, 6.4, 0.3, plain(0x8a2432, 0.95), 0, 5.6, -6.6); theatre.add(curtain);
  theatre.position.set(-8, 0, -38); scene.add(theatre);
  colliders.push({ x: -8, z: -38, hw: 10, hd: 10 });
  // skybridge arch over the canal
  const arch = new THREE.Mesh(new THREE.TorusGeometry(16, 0.85, 10, 36, Math.PI),
    plain(0xb08d57, 0.4, 0.75));
  arch.position.set(58, 1.2, WORLD.canalZ); arch.rotation.y = Math.PI / 2;
  arch.castShadow = true; scene.add(arch);
  for (let i = 0; i < 9; i++) {
    const t = i / 8, a = t * Math.PI;
    scene.add(cyl(0.05, 0.05, Math.sin(a) * 15 + 0.5, plain(0x6b5a3a, 0.45, 0.7),
      58, (Math.sin(a) * 15) / 2 + 1.4, WORLD.canalZ + Math.cos(a) * 15.2, 5));
  }
  // waterwheel factory wheel
  const wheelG = new THREE.Group();
  const rimW = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.55, 10, 30),
    material(woodTexture(71, '#6b4a2e'), { roughness: 0.92 }));
  rimW.castShadow = true; wheelG.add(rimW);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const paddle = box(0.35, 2.4, 3.4, material(woodTexture(73, '#8a6a48'), { roughness: 0.92 }),
      Math.cos(a) * 8.5, Math.sin(a) * 8.5, 0);
    paddle.rotation.z = a; wheelG.add(paddle);
    const spoke = cyl(0.14, 0.14, 8.5, plain(0x5c4230, 0.9), Math.cos(a) * 4.25, Math.sin(a) * 4.25, 0, 7);
    spoke.rotation.z = a - Math.PI / 2; wheelG.add(spoke);
  }
  wheelG.position.set(176, 9.5, 176); wheelG.rotation.y = 0.4; scene.add(wheelG);
  animated.waterwheel = wheelG;
  colliders.push({ x: 176, z: 176, hw: 7, hd: 7 });

  /* generators */
  const generators = {};
  const genColours = { bazaar: 0xef62b4, iron: 0xff8a3d, verdant: 0x53e6a8, clock: 0xffd27a };
  for (const [id, [x, z]] of Object.entries(POINTS.generators)) {
    const gen = makeGenerator(genColours[id], x * 3 + z);
    gen.group.position.set(x, 0, z);
    gen.group.rotation.y = range(rng, 0, 6.28);
    scene.add(gen.group);
    generators[id] = gen;
    colliders.push({ x, z, hw: 2.8, hd: 2.4 });
  }

  /* vegetation */
  let treeCount = 0;
  for (const d of DISTRICTS) {
    const n = d.id === 'verdant' ? 34 : d.id === 'beacon' ? 10 : 18;
    let planted = 0;
    for (let i = 0; i < n * 4 && planted < n; i++) {
      const x = d.x + range(rng, -d.w / 2, d.w / 2);
      const z = d.z + range(rng, -d.d / 2, d.d / 2);
      if (onRoad(x, z, 8.5)) continue;
      if (x > -42 && x < -14 && z > -24 && z < 84) continue;
      if (colliders.some((c) => Math.abs(x - c.x) < c.hw + 2.4 && Math.abs(z - c.z) < c.hd + 2.4)) continue;
      const kind = d.id === 'verdant' ? pick(rng, ['mangrove', 'banana', 'palm', 'shrub'])
        : d.id === 'harbor' ? pick(rng, ['palm', 'palm', 'shrub'])
          : d.veg;
      const tree = makeTree(kind, seed += 29);
      tree.position.set(x, 0, z); tree.userData.cull = true; scene.add(tree); planted++;
      if (kind !== 'shrub' && kind !== 'weed' && kind !== 'grass')
        colliders.push({ x, z, hw: 0.55, hd: 0.55 });
      treeCount++;
    }
  }
  // canal-side palms framing the hero view
  for (let x = -210; x <= 210; x += 30) {
    if (bridgeXs.some((bx) => Math.abs(x - bx) < 12)) continue;
    const palm = makeTree('palm', seed += 31);
    palm.position.set(x + range(rng, -4, 4), 0, WORLD.canalZ - WORLD.canalHalf - 6); palm.userData.cull = true;
    scene.add(palm); treeCount++;
  }

  /* kiosks, lamps, benches, crates, string lights */
  const kioskSpots = [];
  for (let i = 0; i < 240 && kioskSpots.length < 44; i++) {
    const d = pick(rng, DISTRICTS.slice(0, 5));
    const x = d.x + range(rng, -d.w / 2 + 8, d.w / 2 - 8);
    const z = d.z + range(rng, -d.d / 2 + 8, d.d / 2 - 8);
    if (onRoad(x, z, 10.5)) continue;
    if (colliders.some((c) => Math.abs(x - c.x) < c.hw + 3 && Math.abs(z - c.z) < c.hd + 3)) continue;
    const kiosk = makeKiosk(seed += 43);
    kiosk.position.set(x, 0, z); kiosk.userData.cull = true; scene.add(kiosk);
    colliders.push({ x, z, hw: 2, hd: 1.4 });
    kioskSpots.push([x, z]);
  }
  // hero street kiosks
  for (const [x, z] of [[-36.5, 66], [-19.5, 72], [-36.5, 6], [-19.5, -16], [-36.5, 42], [-19.5, 44], [-36.5, -22], [-19.5, 120], [-36.5, 122]]) {
    const kiosk = makeKiosk(seed += 47);
    kiosk.position.set(x, 0, z); kiosk.userData.cull = true; kiosk.rotation.y = x < -28 ? Math.PI / 2 : -Math.PI / 2;
    scene.add(kiosk); colliders.push({ x, z, hw: 2, hd: 1.4 });
  }
  let lampSeed = 9000;
  for (const rx of ROAD_X) for (let z = -190; z <= 170; z += 34) {
    if (Math.abs(z - WORLD.canalZ) < 20) continue;
    const lamp = makeLamp(lampSeed += 13);
    lamp.position.set(rx + 7.6, 0, z); lamp.rotation.y = Math.PI; lamp.userData.cull = true;
    scene.add(lamp);
  }
  for (const rz of ROAD_Z) for (let x = -200; x <= 210; x += 38) {
    const lamp = makeLamp(lampSeed += 17);
    lamp.position.set(x, 0, rz + 7.6); lamp.rotation.y = -Math.PI / 2; lamp.userData.cull = true;
    scene.add(lamp);
  }
  // string lights across Lantern Row
  const bulbColours = [0xffd27a, 0xef8ab4, 0x9ff3e2, 0xffb547];
  for (let z = -34; z <= 78; z += 14) {
    const wirePts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      wirePts.push(new THREE.Vector3(-40 + t * 24, 7.75 - Math.sin(t * Math.PI) * 1.5, z));
    }
    const wire = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wirePts), 20, 0.025, 5),
      plain(0x2c2620, 0.7));
    scene.add(wire);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const x = -40 + t * 24;
      const y = 7.6 - Math.sin(t * Math.PI) * 1.5;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 7),
        new THREE.MeshStandardMaterial({
          color: bulbColours[i % 4], emissive: bulbColours[i % 4],
          emissiveIntensity: 1.9, roughness: 0.5,
        }));
      bulb.position.set(x, y, z); scene.add(bulb);
      animated.stringLights.push(bulb);
    }
  }
  // Lantern Row dressing: banners, planters, crate stacks, parasols
  {
    const bannerCols = [0xc93a5e, 0x267c7c, 0xd9a64f, 0x715a91, 0x34865a];
    for (let z = -28; z <= 80; z += 8) {
      if (Math.abs(z - 28) < 10) continue;
      for (const bx of [-38.5, -17.5]) {
        const pole = cyl(0.045, 0.045, 4.6, plain(0x33383f, 0.5, 0.7), bx, 2.3, z, 8);
        scene.add(pole);
        const banner = box(0.06, 1.9, 0.85,
          material(fabricTexture(bannerCols[((Math.floor(z / 8) % 5) + 5) % 5], z), { roughness: 0.9 }),
          bx, 3.55, z + (bx < -28 ? 0.45 : -0.45));
        scene.add(banner);
      }
      for (const px of [-36.8, -19.2]) {
        const planter = box(1.5, 0.55, 0.7, plain(0x8a5a3c, 0.92), px, 0.28, z + 4);
        scene.add(planter);
        for (let i = 0; i < 5; i++) {
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24, 9, 7),
            plain(pick(rng, [0x2e7a4a, 0x3f9a58, 0x57b06a]), 0.95));
          leaf.scale.set(1, 0.75, 1);
          leaf.position.set(px - 0.55 + i * 0.28, 0.72, z + 4 + range(rng, -0.15, 0.15));
          scene.add(leaf);
        }
      }
      if (z % 16 === 0) {
        for (const cx of [-37.5, -18.5]) {
          const stack = box(0.9, 0.9, 0.9,
            material(woodTexture(seed += 3, '#a87c50'), { roughness: 0.92 }), cx, 0.45, z + 2);
          scene.add(stack);
          const top = box(0.7, 0.7, 0.7,
            material(woodTexture(seed += 3, '#96714c'), { roughness: 0.92 }), cx, 1.25, z + 2);
          top.rotation.y = 0.4; scene.add(top);
        }
      }
    }
  }
  // every district centre gets a lived-in market row
  {
    const bannerCols = [0xc93a5e, 0x267c7c, 0xd9a64f, 0x715a91, 0x34865a, 0xb95a35];
    for (const d of DISTRICTS) {
      for (let i = -3; i <= 3; i++) {
        const x = d.x + i * 11, z = d.z + (i % 2 ? 14 : -14);
        if (onRoad(x, z, 10.5)) continue;
        if (colliders.some((c) => Math.abs(x - c.x) < c.hw + 2.5 && Math.abs(z - c.z) < c.hd + 2.5)) continue;
        const kiosk = makeKiosk(seed += 53);
        kiosk.position.set(x, 0, z); kiosk.rotation.y = i % 2 ? Math.PI : 0;
        kiosk.userData.cull = true; scene.add(kiosk);
        colliders.push({ x, z, hw: 2, hd: 1.4 });
        const pole = cyl(0.045, 0.045, 4.6, plain(0x33383f, 0.5, 0.7), x + 3.4, 2.3, z, 8);
        scene.add(pole);
        const banner = box(0.85, 1.9, 0.06,
          material(fabricTexture(bannerCols[((i % 6) + 6) % 6], seed), { roughness: 0.9 }),
          x + 3.4, 3.55, z + 0.45);
        scene.add(banner);
        const planter = box(1.5, 0.55, 0.7, plain(0x8a5a3c, 0.92), x - 3.2, 0.28, z);
        scene.add(planter);
        for (let j = 0; j < 5; j++) {
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24, 9, 7),
            plain(pick(rng, [0x2e7a4a, 0x3f9a58, 0x57b06a]), 0.95));
          leaf.scale.set(1, 0.75, 1);
          leaf.position.set(x - 3.75 + j * 0.28, 0.72, z + range(rng, -0.15, 0.15));
          scene.add(leaf);
        }
        const crate = box(0.9, 0.9, 0.9,
          material(woodTexture(seed += 3, '#a87c50'), { roughness: 0.92 }), x + 2.6, 0.45, z + 2.2);
        scene.add(crate);
      }
    }
  }
  // no empty land: every free block becomes courtyard, park, parking or market pad
  {
    const padKinds = ['plaza', 'grass', 'stone', 'sand'];
    let padSeed = 42000;
    for (const d of DISTRICTS) {
      for (let gx = -2; gx <= 2; gx++) for (let gz = -2; gz <= 2; gz++) {
        const x = d.x + gx * (d.w / 5), z = d.z + gz * (d.d / 5);
        if (onRoad(x, z, 15)) continue;
        if (colliders.some((c) => Math.abs(x - c.x) < c.hw + 9 && Math.abs(z - c.z) < c.hd + 9)) continue;
        const kind = padKinds[Math.abs(gx + gz * 2) % 4];
        const tex = groundTexture(kind, padSeed += 7).clone(); tex.needsUpdate = true;
        tex.repeat.set(4, 4);
        const pad = new THREE.Mesh(new THREE.PlaneGeometry(20, 20),
          material(tex, { roughness: 0.96 }));
        pad.rotation.x = -Math.PI / 2; pad.position.set(x, 0.07, z);
        pad.receiveShadow = true; scene.add(pad);
        for (let i = 0; i < 4; i++) {
          const tree = makeTree(['palm','mangrove','shrub','banana'][padSeed % 4], padSeed += 11);
          tree.position.set(x + range(rng, -8, 8), 0, z + range(rng, -8, 8));
          tree.userData.cull = true; scene.add(tree);
        }
        for (let i = 0; i < 3; i++) {
          const kiosk = makeKiosk(padSeed += 13);
          const kx = x + range(rng, -7, 7), kz = z + range(rng, -7, 7);
          kiosk.position.set(kx, 0, kz); kiosk.rotation.y = rng() * 6.28;
          kiosk.userData.cull = true; scene.add(kiosk);
          colliders.push({ x: kx, z: kz, hw: 2, hd: 1.4 });
        }
        for (let i = 0; i < 6; i++) {
          const crate = box(0.9, 0.9, 0.9,
            material(woodTexture(padSeed += 3, '#a87c50'), { roughness: 0.92 }),
            x + range(rng, -8, 8), 0.45, z + range(rng, -8, 8));
          crate.rotation.y = rng() * 3; scene.add(crate);
        }
      }
    }
  }
  // photoscanned CC0 props: street lamps, benches, crates
  {
    const geoCache = {};
    const modelMesh = (name) => {
      if (!geoCache[name]) {
        const m = MODELS[name];
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(m.nor, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2));
        g.setIndex(m.idx);
        const tex = new THREE.TextureLoader().load(`assets/${name}.jpg`);
        tex.colorSpace = THREE.SRGBColorSpace;
        geoCache[name] = { g, mat: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }) };
      }
      const mesh = new THREE.Mesh(geoCache[name].g, geoCache[name].mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      return mesh;
    };
    let placed = 0;
    for (let i = 0; i < 900 && placed < 90; i++) {
      const x = range(rng, -225, 225), z = range(rng, -225, 225);
      if (onRoad(x, z, 6)) continue;
      if (colliders.some((c) => Math.abs(x - c.x) < c.hw + 2 && Math.abs(z - c.z) < c.hd + 2)) continue;
      const name = ['street_lamp_01', 'painted_wooden_bench', 'wooden_crate_01'][placed % 3];
      const mesh = modelMesh(name);
      mesh.position.set(x, 0, z); mesh.rotation.y = rng() * 6.28;
      mesh.userData.cull = true; scene.add(mesh); placed++;
    }
  }
  // curved scenic road: spline ribbon climbing the hills, harbour to beacon
  {
    const pts = [[-186, 28], [-140, -20], [-96, -64], [-40, -110], [30, -90],
      [90, -40], [120, 30], [90, 90], [40, 140], [0, 184]];
    const curve = new THREE.CatmullRomCurve3(
      pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const samples = 160, width = 7;
    const posArr = [], uvArr = [], idxArr = [];
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const pt = curve.getPoint(t), tan = curve.getTangent(t);
      const nx = -tan.z, nz = tan.x;
      for (const side of [-1, 1]) {
        const x = pt.x + nx * width / 2 * side, z = pt.z + nz * width / 2 * side;
        posArr.push(x, groundHeight(x, z) + 0.14, z);
        uvArr.push(side * 0.5 + 0.5, t * 60);
      }
      if (i < samples) {
        const a = i * 2;
        idxArr.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
    geo.setIndex(idxArr); geo.computeVertexNormals();
    const tex = groundTexture('stone', 77).clone(); tex.needsUpdate = true;
    const ribbon = new THREE.Mesh(geo, material(tex, { roughness: 0.95 }));
    ribbon.receiveShadow = true; scene.add(ribbon);
    // lamps along the scenic road
    for (let i = 0; i <= 24; i++) {
      const pt = curve.getPoint(i / 24);
      const lamp = cyl(0.07, 0.09, 3.6, plain(0x33383f, 0.45, 0.7), pt.x + 4.4, 1.8, pt.z, 7);
      scene.add(lamp);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa63d, emissiveIntensity: 1.6 }));
      ball.position.set(pt.x + 4.4, 3.75, pt.z); scene.add(ball);
    }
  }
  // benches, crates, barrels, pots scattered with intent
  for (let i = 0; i < 260; i++) {
    const d = pick(rng, DISTRICTS);
    const x = d.x + range(rng, -d.w / 2, d.w / 2);
    const z = d.z + range(rng, -d.d / 2, d.d / 2);
    if (onRoad(x, z, 7.2)) continue;
    if (x > -42 && x < -14 && z > -24 && z < 84) continue; // keep Lantern Row clear
    if (colliders.some((c) => Math.abs(x - c.x) < c.hw + 1.6 && Math.abs(z - c.z) < c.hd + 1.6)) continue;
    const kind = rng();
    let prop;
    if (kind < 0.3) {
      prop = new THREE.Group();
      prop.add(box(2.2, 0.14, 0.62, material(woodTexture(seed, '#8a6a48'), { roughness: 0.9 }), 0, 0.55, 0));
      prop.add(box(2.2, 0.55, 0.12, material(woodTexture(seed + 1, '#7a5a3c'), { roughness: 0.9 }), 0, 0.95, -0.3));
      for (const sx of [-1, 1]) prop.add(box(0.14, 0.55, 0.55, plain(0x33383f, 0.5, 0.7), sx * 0.95, 0.27, 0));
    } else if (kind < 0.58) {
      prop = box(range(rng, 0.8, 1.3), range(rng, 0.8, 1.3), range(rng, 0.8, 1.3),
        material(woodTexture(seed += 7, pick(rng, ['#a87c50', '#96714c', '#8a6a48'])), { roughness: 0.92 }),
        0, 0.55, 0);
      prop = (() => { const g = new THREE.Group(); g.add(prop); return g; })();
    } else if (kind < 0.8) {
      prop = new THREE.Group();
      const barrel = cyl(0.42, 0.42, 1.05, material(woodTexture(seed += 9, '#7a5a3c'), { roughness: 0.92 }), 0, 0.53, 0, 14);
      prop.add(barrel);
      for (const y of [0.2, 0.55, 0.9]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.03, 6, 20), plain(0x4a4238, 0.5, 0.7));
        hoop.rotation.x = Math.PI / 2; hoop.position.y = y; prop.add(hoop);
      }
    } else {
      prop = makeTree('shrub', seed += 11);
    }
    prop.position.set(x, 0, z); prop.rotation.y = rng() * 6.28; prop.userData.cull = true;
    scene.add(prop);
  }
  // flags on the plaza and bridges
  const flagColours = [0xd9683d, 0x42a9a3, 0xd9a64f, 0xef62b4, 0x715a91];
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    const fx = -28 + Math.cos(a) * 24, fz = -64 + Math.sin(a) * 24;
    scene.add(cyl(0.05, 0.07, 7.5, plain(0x8a8f96, 0.4, 0.8), fx, 3.75, fz, 8));
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.15, 8, 3),
      new THREE.MeshStandardMaterial({ color: flagColours[i % 5], roughness: 0.9, side: THREE.DoubleSide }));
    flag.position.set(fx + 1.05, 6.8, fz);
    flag.castShadow = true; scene.add(flag);
    animated.flags.push(flag);
  }
  // distant skyline silhouettes + hills so the world never ends in void
  for (let i = 0; i < 42; i++) {
    const a = i / 42 * Math.PI * 2 + range(rng, -0.05, 0.05);
    const r = range(rng, 680, 860);
    const hgt = range(rng, 34, 82);
    const tower = box(range(rng, 22, 44), hgt, range(rng, 22, 44),
      material(wallTexture(pick(rng, [0x7a94a4, 0x8aa4ae, 0x6e8a9a, 0x9ab0b4]), 9, 5, 4000 + i, 0.55),
        { roughness: 1 }),
      Math.cos(a) * r, hgt / 2 - 2, Math.sin(a) * r);
    tower.castShadow = false; scene.add(tower);
  }
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + 0.3;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(range(rng, 90, 150), range(rng, 42, 78), 9),
      material(leafTexture(0x3e6b52, 900 + i), { roughness: 1 }));
    hill.position.set(Math.cos(a) * 620, 12, Math.sin(a) * 620);
    scene.add(hill);
  }

  const cullables = [];
  scene.traverse((o) => { if (o.userData.cull) cullables.push(o); });
  for (const child of scene.children) {
    if (child.isMesh && child.geometry?.type === 'PlaneGeometry') continue;
    if (Math.abs(child.position.z - WORLD.canalZ) < 18) continue;
    if (child.position.y < 3) child.position.y += groundHeight(child.position.x, child.position.z) + 0.35;
  }
  return {
    colliders, animated, lighthouse, generators, cullables,
    counts: { buildings: buildingCount, trees: treeCount, kiosks: kioskSpots.length + 9 },
  };
}
