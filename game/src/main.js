// AFTERLIGHT — The City That Moves.
// A complete open world: six districts, thirty neighbours, three vehicles,
// five main chapters, eight side quests, sixty-five collectibles, one beacon.
import * as THREE from 'three';
import { DISTRICTS, NPC_DEFS, MAIN_QUESTS, SIDE_QUESTS, SHOPS, COLLECTIBLE_KINDS, DIALOG_EXTRA, WORLD } from './data.js';
import { buildWorld, districtAt, POINTS, groundHeight } from './world.js';
import { makePerson, animatePerson, makeScooter, makeVan, makeBoat } from './actors.js';
import { seeded, pick, range, plain } from './textures.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

/* ---------------- renderer / scene ---------------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.28;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xa8c6c5, 0.0016);
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 1600);

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
    top: { value: new THREE.Color(0x3a6a9e) },
    horizon: { value: new THREE.Color(0xf6c98a) },
    bottom: { value: new THREE.Color(0x2e5a66) },
  },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom;
    void main(){ float h = normalize(vP).y;
      vec3 c = h > 0.0 ? mix(horizon, top, pow(h, 0.32)) : mix(horizon, bottom, pow(-h, 0.6));
      gl_FragColor = vec4(c, 1.0); }`,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(1100, 28, 18), skyMat));
// procedural environment lighting: sky gradient + sun disc + ground bounce,
// generated locally so PBR paint/glass/metal reflect a real environment
{
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), skyMat.clone());
  envSky.material.side = THREE.BackSide;
  envScene.add(envSky);
  const envSun = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff2d0 }));
  envSun.position.set(28, 34, 18); envScene.add(envSun);
  const envGround = new THREE.Mesh(new THREE.CircleGeometry(48, 24),
    new THREE.MeshBasicMaterial({ color: 0x5c6a52 }));
  envGround.rotation.x = -Math.PI / 2; envGround.position.y = -6; envScene.add(envGround);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.55;
}

const sun = new THREE.DirectionalLight(0xffe2b0, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -95; sun.shadow.camera.right = 95;
sun.shadow.camera.top = 95; sun.shadow.camera.bottom = -95;
sun.shadow.camera.far = 520;
sun.shadow.bias = -0.0004;
sun.shadow.intensity = 0.62;
sun.shadow.radius = 5;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbfe0f2, 0x5c6a4a, 0.95);
scene.add(hemi);

// drifting procedural clouds
const clouds = [];
{
  const rng = seeded(4242);
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xfff6e8, transparent: true, opacity: 0.13, fog: false,
  });
  for (let i = 0; i < 26; i++) {
    const cloud = new THREE.Group();
    const puffs = 4 + Math.floor(rng() * 4);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(range(rng, 7, 15), 12, 9), cloudMat);
      puff.scale.y = 0.42;
      puff.position.set(p * range(rng, 7, 11) - puffs * 4, range(rng, -1.5, 1.5), range(rng, -5, 5));
      cloud.add(puff);
    }
    cloud.position.set(range(rng, -520, 520), range(rng, 120, 185), range(rng, -520, 520));
    scene.add(cloud); clouds.push(cloud);
  }
}

let lastDt = 0.016;
const world = buildWorld(scene);
scene.traverse((o) => {
  if (o.isMesh && o.castShadow) {
    o.geometry.computeBoundingSphere();
    if (o.geometry.boundingSphere && o.geometry.boundingSphere.radius < 1.15) o.castShadow = false;
  }
});
function applyCulling() {
  const focus = mode === 'menu' ? { x: -28, z: 40 } : player.pos;
  for (const o of world.cullables) {
    const dx = o.position.x - focus.x, dz = o.position.z - focus.z;
    o.visible = dx * dx + dz * dz < 170 * 170;
  }
}
const colliders = world.colliders;

/* ---------------- state ---------------- */
const SAVE_KEY = 'afterlight-save-v1';
const SETTINGS_KEY = 'afterlight-settings-v1';
function freshState() {
  return {
    version: 1, started: false, coins: 120, stage: 0, sub: 0, beaconLit: false,
    generators: { bazaar: false, iron: false, verdant: false, clock: false },
    side: {}, collectibles: [], inventory: {}, playSeconds: 0,
    player: { x: POINTS.spawn[0], z: POINTS.spawn[1], yaw: 0.6 },
    time: 17.66, tutorialDone: false, endingSeen: false,
  };
}
let S = freshState();
let settings = { volume: 0.8, sensitivity: 1, quality: 'high' };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch { /* fresh */ }
function save() {
  S.player = { x: player.pos.x, z: player.pos.z, yaw: player.yaw };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* storage full */ }
}
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (data.version !== 1) return false;
    S = Object.assign(freshState(), data);
    return true;
  } catch { return false; }
}
const hasSave = () => { try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; } };

/* ---------------- player, NPCs, vehicles ---------------- */
const kai = makePerson({ jacket: 0xd9683d, hair: 0x2a2018, hairStyle: 'short', seed: 7, hero: true });
scene.add(kai.root);
const player = {
  pos: new THREE.Vector3(POINTS.spawn[0], 0, POINTS.spawn[1]),
  velY: 0, yaw: 0.6, speed: 0, grounded: true, vehicle: null, stamina: 1,
};
let camYaw = 1.25, camPitch = 0.32, camDist = 9.5;

const districtHome = {
  harbor: [-158, 40], bazaar: [-28, 30], clock: [142, -96],
  iron: [150, 84], verdant: [-156, -124], beacon: [8, 176],
};
const activities = ['work', 'idle', 'cook', 'repair', 'music', 'fish', 'photo', 'carry', 'wave'];
const npcs = NPC_DEFS.map((def, i) => {
  const [name, district, role, jacket, hair, hairStyle, line] = def;
  const rng = seeded(5000 + i * 131);
  const person = makePerson({ jacket, hair, hairStyle, seed: 100 + i });
  const home = districtHome[district];
  const pos = new THREE.Vector3(home[0] + range(rng, -26, 26), 0, home[1] + range(rng, -26, 26));
  if (Math.abs(pos.z - WORLD.canalZ) < 18) pos.z = WORLD.canalZ - 24;
  person.root.position.copy(pos);
  scene.add(person.root);
  return {
    name, district, role, line, person, pos, home: pos.clone(),
    target: pos.clone(), wait: rng() * 6, speed: 0,
    activity: activities[i % activities.length], rng,
  };
});
const npcByName = (name) => npcs.find((n) => n.name === name);
// ambient crowd: the city must feel lived-in, not staged
{
  const rng = seeded(31337);
  const jackets = [0xc93a5e, 0x267c7c, 0xd9a64f, 0x715a91, 0x34865a, 0xe8e4da, 0x35485b, 0xb95a35, 0xef8ab4, 0x42a9a3];
  const hairs = [0x1c1410, 0x3a2818, 0x6b4a2e, 0xb8b0a4, 0x8a3a2e];
  const styles = ['short', 'long', 'bun', 'ponytail', 'cap', 'bob', 'afro', 'beard'];
  const crowdSpots = [];
  for (let i = 0; i < 14; i++) crowdSpots.push([-28 + range(rng, -7, 7), range(rng, -20, 82), 'bazaar']);
  for (let i = 0; i < 8; i++) crowdSpots.push([-158 + range(rng, -30, 30), 40 + range(rng, -26, 26), 'harbor']);
  for (let i = 0; i < 6; i++) crowdSpots.push([142 + range(rng, -28, 28), -96 + range(rng, -24, 24), 'clock']);
  for (let i = 0; i < 5; i++) crowdSpots.push([-156 + range(rng, -26, 26), -124 + range(rng, -22, 22), 'verdant']);
  for (let i = 0; i < 5; i++) crowdSpots.push([150 + range(rng, -26, 26), 84 + range(rng, -22, 22), 'iron']);
  crowdSpots.forEach(([x, z, district], i) => {
    const person = makePerson({
      jacket: pick(rng, jackets), hair: pick(rng, hairs),
      hairStyle: pick(rng, styles), seed: 900 + i,
    });
    const pos = new THREE.Vector3(x, 0, z);
    person.root.position.copy(pos);
    scene.add(person.root);
    npcs.push({
      name: 'Citizen', district, role: 'Neighbour',
      line: 'Afterlight feels alive again, courier.',
      person, pos, home: pos.clone(), target: pos.clone(),
      wait: rng() * 5, speed: 0,
      activity: activities[i % activities.length], rng: seeded(6000 + i * 97),
    });
  });
}

const vehicles = [];
function addVehicle(built, x, z, yaw, name) {
  built.group.position.set(x, built.kind === 'boat' ? 0.1 : groundHeight(x, z), z);
  built.group.rotation.y = yaw;
  scene.add(built.group);
  const v = { ...built, name, pos: built.group.position, yaw, speed: 0, home: [x, z, yaw] };
  vehicles.push(v);
  return v;
}
addVehicle(makeScooter(0x2aa8a0, 0xff7043), -146, 31, 1.2, 'Kai\'s Scooter');
addVehicle(makeVan(0xd9a64f), -16, 44, Math.PI, 'Afterlight Delivery Van');
addVehicle(makeBoat(0x267c7c), -70, WORLD.canalZ, Math.PI / 2, 'Harbor Boat');
// parked, differently-dressed traffic
{
  const rng = seeded(777);
  const spots = [[-88, 40], [50, -52], [142, 40], [-180, -40], [66, 140], [-40, 160], [188, -120], [-120, 120]];
  spots.forEach(([x, z], i) => {
    const v = i % 3 === 2
      ? makeVan(pick(rng, [0x42a9a3, 0xc96e63, 0x715a91, 0xe8e4da]))
      : makeScooter(pick(rng, [0xc93a5e, 0x35485b, 0xf2c14e, 0x34865a, 0xef62b4]),
        pick(rng, [0xf3e6cc, 0x2c2f34, 0xff7043]));
    addVehicle(v, x, z, rng() * 6.28, i % 3 === 2 ? 'Parked Van' : 'Parked Scooter');
  });
  for (const [x, z, yaw] of [[-35.8, 34, 0.2], [-20.2, 22, Math.PI], [-35.8, -2, 0.1], [-20.2, 58, Math.PI + 0.2], [-35.8, 78, 0]]) {
    addVehicle(makeScooter(pick(rng, [0xc93a5e, 0xf2c14e, 0x34865a, 0x42a9a3, 0xef62b4]),
      pick(rng, [0xf3e6cc, 0x2c2f34])), x, z, yaw, 'Parked Scooter');
  }
  for (let i = 0; i < 5; i++) {
    const boat = makeBoat(pick(rng, [0xb95a35, 0x34865a, 0x715a91, 0xd9a64f, 0x35485b]));
    addVehicle(boat, -190 + i * 88, WORLD.canalZ + (i % 2 ? 6 : -6), Math.PI / 2 + (i % 2) * Math.PI, 'Canal Boat');
  }
}

/* ---------------- markers, quest points, collectibles ---------------- */
const marker = new THREE.Group();
const markerRing = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.09, 8, 30),
  new THREE.MeshBasicMaterial({ color: 0xffd27a }));
markerRing.rotation.x = Math.PI / 2; markerRing.position.y = 0.25;
const markerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, 26, 14, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }));
markerBeam.position.y = 13;
const markerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55),
  new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xcc8a1e, emissiveIntensity: 1.6 }));
markerGem.position.y = 3.1;
marker.add(markerRing, markerBeam, markerGem);
scene.add(marker);

const sidePoints = {};
{
  const rng = seeded(31337);
  const anchors = {
    note: [-168, 30], lantern: [-30, 46], music: [-40, -10], clue: [-60, 80],
    machine: [150, 96], gate: [-156, -124], gear: [142, -100], memo: [0, 176],
  };
  for (const q of SIDE_QUESTS) {
    const [ax, az] = anchors[q.kind];
    sidePoints[q.id] = Array.from({ length: q.need }, (_, i) => {
      const a = i / q.need * Math.PI * 2 + rng();
      return [ax + Math.cos(a) * range(rng, 12, 34), az + Math.sin(a) * range(rng, 10, 30)];
    });
  }
}
const pointMeshes = new Map();
function questPointMesh(key, x, z, colour = 0x9ff3e2) {
  if (pointMeshes.has(key)) return pointMeshes.get(key);
  const g = new THREE.Group();
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42),
    new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.9, roughness: 0.3 }));
  gem.position.y = 1.5; g.add(gem);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.055, 8, 24),
    new THREE.MeshBasicMaterial({ color: colour }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.18; g.add(ring);
  g.position.set(x, 0, z);
  scene.add(g);
  const entry = { group: g, gem, x, z };
  pointMeshes.set(key, entry);
  return entry;
}

const collectibles = [];
{
  const rng = seeded(60606);
  let id = 0;
  COLLECTIBLE_KINDS.forEach(([kindName, colour, count], kindIdx) => {
    for (let i = 0; i < count; i++) {
      let x = 0, z = 0, guard = 0;
      do {
        const d = DISTRICTS[Math.floor(rng() * DISTRICTS.length)];
        x = d.x + range(rng, -d.w / 2 + 6, d.w / 2 - 6);
        z = d.z + range(rng, -d.d / 2 + 6, d.d / 2 - 6);
      } while (guard++ < 60 && (Math.abs(z - WORLD.canalZ) < 15 ||
        colliders.some((c) => Math.abs(x - c.x) < c.hw + 1.5 && Math.abs(z - c.z) < c.hd + 1.5)));
      const shape = kindIdx === 0 ? new THREE.OctahedronGeometry(0.4)
        : kindIdx === 1 ? new THREE.BoxGeometry(0.55, 0.08, 0.75)
          : kindIdx === 2 ? new THREE.CylinderGeometry(0.34, 0.34, 0.09, 18)
            : new THREE.TorusGeometry(0.34, 0.11, 8, 18);
      const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({
        color: colour, emissive: colour, emissiveIntensity: 0.75, roughness: 0.32, metalness: 0.35,
      }));
      mesh.position.set(x, 1.15, z);
      mesh.castShadow = true;
      scene.add(mesh);
      collectibles.push({ id: id++, kind: kindName, x, z, mesh, taken: false });
    }
  });
}

/* ---------------- audio: procedural, offline ---------------- */
const audio = { ctx: null, master: null, engine: null, engineGain: null, noteTimer: 0, noteIdx: 0 };
function initAudio() {
  if (audio.ctx) { audio.ctx.resume(); return; }
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    audio.ctx = ctx;
    audio.master = ctx.createGain();
    audio.master.gain.value = settings.volume * 0.7;
    audio.master.connect(ctx.destination);
    // sea / wind ambience: filtered noise
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.05; data[i] = last * 2.4; }
    const noise = ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 520;
    const noiseGain = ctx.createGain(); noiseGain.gain.value = 0.16;
    noise.connect(filter).connect(noiseGain).connect(audio.master);
    noise.start();
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain).connect(noiseGain.gain); lfo.start();
    audio.engine = ctx.createOscillator(); audio.engine.type = 'sawtooth';
    audio.engine.frequency.value = 55;
    audio.engineGain = ctx.createGain(); audio.engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
    audio.engine.connect(engineFilter).connect(audio.engineGain).connect(audio.master);
    audio.engine.start();
  } catch { /* audio unavailable: game continues silently */ }
}
function beep(freq, dur = 0.16, type = 'sine', gain = 0.16, when = 0) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator(); osc.type = type; osc.frequency.value = freq;
  const g = audio.ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(audio.master);
  osc.start(t); osc.stop(t + dur + 0.02);
}
const sfx = {
  pickup: () => { beep(880, 0.14); beep(1318, 0.2, 'sine', 0.14, 0.09); },
  quest: () => [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.26, 'triangle', 0.16, i * 0.11)),
  coin: () => { beep(1568, 0.1, 'square', 0.06); beep(2093, 0.16, 'square', 0.05, 0.07); },
  talk: () => beep(660, 0.09, 'triangle', 0.1),
  splash: () => beep(220, 0.3, 'sine', 0.1),
  beacon: () => [392, 523, 659, 784, 1046, 1318].forEach((f, i) => beep(f, 0.7, 'triangle', 0.15, i * 0.16)),
};
const MELODY = [392, 440, 523, 587, 659, 587, 523, 440, 349, 392, 440, 523, 440, 392, 330, 392];

/* ---------------- UI helpers ---------------- */
let mode = 'menu'; // menu | playing | dialog | panel | ending
let toastTimer = 0;
function toast(text, seconds = 3.4) {
  const el = $('toast');
  el.textContent = text; el.classList.remove('hidden');
  toastTimer = seconds;
}
function showPanel(html) {
  $('panel-body').innerHTML = html;
  $('panel').classList.remove('hidden');
  if (mode === 'playing') mode = 'panel';
  document.exitPointerLock?.();
}
function hidePanel() {
  $('panel').classList.add('hidden');
  if (mode === 'panel') mode = 'playing';
}
$('panel-close').onclick = hidePanel;

function controlsHtml() {
  return `<h2>CONTROLS</h2><table>
    <tr><td>W A S D</td><td>Move Kai</td></tr>
    <tr><td>Mouse</td><td>Camera (click the world to capture, drag also works)</td></tr>
    <tr><td>Mouse wheel</td><td>Camera distance</td></tr>
    <tr><td>Shift</td><td>Sprint / vehicle boost</td></tr>
    <tr><td>Space</td><td>Jump / vehicle brake</td></tr>
    <tr><td>E</td><td>Talk, collect, use, buy</td></tr>
    <tr><td>F</td><td>Enter / leave scooter, van or boat</td></tr>
    <tr><td>M</td><td>City map with route</td></tr>
    <tr><td>Tab or Q</td><td>Quest log</td></tr>
    <tr><td>Esc</td><td>Pause</td></tr></table>
    <p>Cross the canal on bridges, by boat, or swim slowly. Follow the gold
    beacon: it always marks your current objective.</p>`;
}
function settingsHtml() {
  return `<h2>SETTINGS</h2>
    <div class="row"><span style="width:190px">Volume</span>
      <input id="set-volume" type="range" min="0" max="1" step="0.05" value="${settings.volume}"></div>
    <div class="row"><span style="width:190px">Mouse sensitivity</span>
      <input id="set-sens" type="range" min="0.4" max="2" step="0.1" value="${settings.sensitivity}"></div>
    <div class="row"><span style="width:190px">Graphics quality</span>
      <select id="set-quality">
        <option value="high" ${settings.quality === 'high' ? 'selected' : ''}>High — full shadows</option>
        <option value="medium" ${settings.quality === 'medium' ? 'selected' : ''}>Medium</option>
        <option value="low" ${settings.quality === 'low' ? 'selected' : ''}>Low — fastest</option>
      </select></div>
    <button class="big-btn" id="set-fullscreen">FULLSCREEN</button>
    <button class="big-btn" id="set-reset" style="background:#8a3324">RESET SAVE</button>
    <p>Settings save immediately. Reset removes progress after confirmation;
    Continue then waits for a new game.</p>`;
}
function bindSettings() {
  const vol = $('set-volume'), sens = $('set-sens'), qual = $('set-quality');
  if (!vol) return;
  vol.oninput = () => {
    settings.volume = +vol.value;
    if (audio.master) audio.master.gain.value = settings.volume * 0.7;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  };
  sens.oninput = () => {
    settings.sensitivity = +sens.value;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  };
  qual.onchange = () => {
    settings.quality = qual.value;
    applyQuality();
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  };
  $('set-fullscreen').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  };
  $('set-reset').onclick = () => {
    if (!confirm('Delete all AFTERLIGHT progress?')) return;
    localStorage.removeItem(SAVE_KEY);
    S = freshState();
    applyStateToWorld();
    refreshMenu();
    toast('Save deleted. New Game is ready.');
    hidePanel();
    if (mode !== 'menu') { mode = 'menu'; $('menu').classList.remove('hidden'); $('hud').classList.add('hidden'); }
  };
}
function applyQuality() {
  const q = settings.quality;
  renderer.setPixelRatio(q === 'high' ? Math.min(devicePixelRatio, 1.25) : q === 'medium' ? 1.15 : 0.85);
  renderer.shadowMap.enabled = q !== 'low';
  sun.castShadow = q !== 'low';
  scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
}
function questLogHtml() {
  const main = MAIN_QUESTS.map((q, i) => {
    const cls = i < S.stage || S.beaconLit ? 'quest-done' : i === S.stage ? 'quest-active' : '';
    return `<li class="${cls}">${q.title} — ${q.text}</li>`;
  }).join('');
  const side = SIDE_QUESTS.map((q) => {
    const st = S.side[q.id];
    const cls = st?.done ? 'quest-done' : st?.active ? 'quest-active' : '';
    const prog = st?.active ? ` (${st.count}/${q.need})` : '';
    return `<li class="${cls}"><b>${q.title}</b> — ${q.text} Reward ${q.reward} coins.${prog}</li>`;
  }).join('');
  const inv = Object.entries(S.inventory).filter(([, n]) => n > 0)
    .map(([k, n]) => `${k} ×${n}`).join(' · ') || 'empty';
  return `<h2>QUEST LOG</h2><h3>THE BEACON</h3><ul>${main}</ul>
    <h3>NEIGHBOURS</h3><ul>${side}</ul>
    <h3>COURIER'S BAG</h3><p>${S.coins} coins · ${S.collectibles.length}/65 keepsakes<br>${inv}</p>`;
}
function mapHtml() {
  return `<h2>AFTERLIGHT — CITY MAP</h2>
    <canvas id="bigmap" width="680" height="560"></canvas>
    <p>Gold line: your route. Six districts, one canal, eight landmarks.
    The lighthouse waits at Beacon Point in the south.</p>`;
}
function drawBigMap() {
  const c = $('bigmap'); if (!c) return;
  const ctx = c.getContext('2d');
  const sx = (x) => (x + 250) / 500 * c.width;
  const sz = (z) => (z + 250) / 500 * c.height;
  ctx.fillStyle = '#155e63'; ctx.fillRect(0, 0, c.width, c.height);
  for (const d of DISTRICTS) {
    ctx.fillStyle = '#' + d.ground.toString(16).padStart(6, '0');
    ctx.beginPath();
    ctx.roundRect(sx(d.x - d.w / 2), sz(d.z - d.d / 2), d.w / 500 * c.width, d.d / 500 * c.height, 16);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,248,236,0.92)';
    ctx.font = '900 13px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillText(d.name, sx(d.x), sz(d.z));
  }
  ctx.fillStyle = '#1e7a86';
  ctx.fillRect(0, sz(WORLD.canalZ - WORLD.canalHalf), c.width, WORLD.canalHalf * 2 / 500 * c.height);
  ctx.strokeStyle = 'rgba(255,248,236,0.75)'; ctx.lineWidth = 5;
  for (const rx of [-186, -96, -28, 58, 150]) {
    ctx.beginPath(); ctx.moveTo(sx(rx), sz(-205)); ctx.lineTo(sx(rx), sz(190)); ctx.stroke();
  }
  for (const rz of [-176, -64, 28, 152]) {
    ctx.beginPath(); ctx.moveTo(sx(-215), sz(rz)); ctx.lineTo(sx(215), sz(rz)); ctx.stroke();
  }
  const target = objectiveTarget();
  if (target) {
    ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 4; ctx.setLineDash([9, 7]);
    ctx.beginPath(); ctx.moveTo(sx(player.pos.x), sz(player.pos.z));
    ctx.lineTo(sx(target.x), sz(target.z)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath(); ctx.arc(sx(target.x), sz(target.z), 9, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#ff7043';
  ctx.beginPath(); ctx.arc(sx(player.pos.x), sz(player.pos.z), 8, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  const marks = [
    ['✦ LIGHTHOUSE', 0, 198], ['◷ CLOCKTOWER', 168, -118], ['◎ FERRIS WHEEL', -162, -96],
    ['⚓ TWIN CRANES', 178, 66], ['◐ AQUARIUM', -118, 126], ['🎭 THEATRE', -8, -38],
    ['⌒ SKYBRIDGE', 58, 96], ['⚙ WATERWHEEL', 176, 176],
  ];
  ctx.font = '900 12px Trebuchet MS';
  for (const [label, mx, mz] of marks) {
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath(); ctx.arc(sx(mx), sz(mz), 5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(16,32,42,0.85)';
    const tw = ctx.measureText(label).width + 10;
    ctx.beginPath(); ctx.roundRect(sx(mx) - tw / 2, sz(mz) - 26, tw, 17, 6); ctx.fill();
    ctx.fillStyle = '#fff3d6'; ctx.fillText(label, sx(mx), sz(mz) - 13);
  }
  // compass rose
  ctx.save(); ctx.translate(46, c.height - 46);
  ctx.fillStyle = 'rgba(16,32,42,0.8)';
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd27a'; ctx.font = '900 16px Trebuchet MS';
  ctx.fillText('N', 0, -14); ctx.fillText('S', 0, 24);
  ctx.fillText('W', -22, 5); ctx.fillText('E', 22, 5);
  ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(6, 0); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(16,32,42,0.85)';
  ctx.beginPath(); ctx.roundRect(c.width - 196, 12, 184, 96, 10); ctx.fill();
  ctx.fillStyle = '#ffd27a'; ctx.font = '900 13px Trebuchet MS'; ctx.textAlign = 'left';
  ctx.fillText('AFTERLIGHT', c.width - 182, 34);
  ctx.fillStyle = '#fff3d6'; ctx.font = '700 12px Trebuchet MS';
  ctx.fillText(`Generators ${Object.values(S.generators).filter(Boolean).length} / 4`, c.width - 182, 54);
  ctx.fillText(`Keepsakes ${S.collectibles.length} / 65`, c.width - 182, 72);
  ctx.fillText(S.beaconLit ? 'Beacon: LIT ✦' : 'Beacon: dark', c.width - 182, 90);
  ctx.textAlign = 'center';
}

/* ---------------- objectives ---------------- */
function objectiveTarget() {
  if (S.beaconLit) return null;
  const q = MAIN_QUESTS[S.stage];
  if (!q) return null;
  if (q.target === 'npc:JAX') { const n = npcByName('JAX'); return { x: n.pos.x, z: n.pos.z, label: 'Neon Bazaar' }; }
  if (q.target === 'coils') { const p = POINTS.coils[S.sub]; return p && { x: p[0], z: p[1], label: 'Neon Bazaar' }; }
  if (q.target === 'switches') { const p = POINTS.switches[S.sub]; return p && { x: p[0], z: p[1], label: 'Ironworks' }; }
  if (q.target === 'repeaters') { const p = POINTS.repeaters[S.sub]; return p && { x: p[0], z: p[1], label: S.sub ? 'Clockwork Heights' : 'Verdant Basin' }; }
  if (q.target === 'beacon') return { x: 0, z: 184, label: 'Beacon Point' };
  return null;
}
function refreshObjective() {
  if (S.beaconLit) {
    $('objective-title').textContent = 'FREE ROAM';
    $('objective-text').textContent = 'The beacon burns. Help neighbours, gather keepsakes, cross the city.';
    $('objective-dist').textContent = `${S.collectibles.length} / 65 KEEPSAKES`;
    marker.visible = false;
    return;
  }
  const q = MAIN_QUESTS[S.stage];
  $('objective-title').textContent = q.title;
  $('objective-text').textContent = q.text + (q.need ? `  (${S.sub}/${q.need})` : '');
  const t = objectiveTarget();
  if (t) {
    const dist = Math.round(Math.hypot(t.x - player.pos.x, t.z - player.pos.z));
    $('objective-dist').textContent = `${t.label} · ${dist} m`;
    marker.visible = true;
    marker.position.set(t.x, 0, t.z);
  }
}
function completeStage() {
  const q = MAIN_QUESTS[S.stage];
  S.coins += q.reward;
  sfx.quest();
  toast(`Chapter complete: ${q.title}  ·  +${q.reward} coins`);
  S.stage++; S.sub = 0;
  if (S.stage >= MAIN_QUESTS.length) { lightBeacon(); }
  save(); refreshObjective(); refreshHud();
}
function setGenerator(id, on) {
  S.generators[id] = on;
  const gen = world.generators[id];
  if (gen) gen.coreMat.emissiveIntensity = on ? 2.4 : 0.12;
}
function lightBeacon() {
  S.beaconLit = true;
  for (const id of Object.keys(S.generators)) setGenerator(id, true);
  world.lighthouse.lampMat.emissiveIntensity = 3.2;
  world.lighthouse.beamMat.opacity = 0.045;
  sfx.beacon();
  save(); refreshObjective();
  if (!S.endingSeen && !SHOT) {
    S.endingSeen = true; save();
    mode = 'ending';
    const mins = Math.floor(S.playSeconds / 60);
    $('ending-stats').textContent =
      `${S.collectibles.length}/65 keepsakes · ${Object.values(S.side).filter((s) => s.done).length}/8 neighbours helped · ${mins} minutes in Afterlight`;
    $('ending').classList.remove('hidden');
    document.exitPointerLock?.();
  }
}
function applyStateToWorld() {
  for (const id of Object.keys(S.generators)) setGenerator(id, !!S.generators[id]);
  world.lighthouse.lampMat.emissiveIntensity = S.beaconLit ? 3.2 : 0.25;
  world.lighthouse.beamMat.opacity = S.beaconLit ? 0.045 : 0;
  for (const c of collectibles) {
    c.taken = S.collectibles.includes(c.id);
    c.mesh.visible = !c.taken;
  }
  player.pos.set(S.player.x, 0, S.player.z);
  player.yaw = S.player.yaw || 0.6;
  refreshObjective(); refreshHud();
}
function refreshHud() {
  $('coins').textContent = `◉ ${S.coins} COINS`;
  $('collect-count').textContent = `✦ ${S.collectibles.length} / 65`;
}

/* ---------------- dialog & interaction ---------------- */
let dialogCleanup = null;
function showDialog(name, text, actions) {
  mode = 'dialog';
  document.exitPointerLock?.();
  $('dialog-name').textContent = name;
  $('dialog-text').textContent = text;
  const box = $('dialog-actions');
  box.innerHTML = '';
  for (const [label, fn, alt] of actions) {
    const b = document.createElement('button');
    b.textContent = label;
    if (alt) b.className = 'alt';
    b.onclick = () => { hideDialog(); fn && fn(); };
    box.appendChild(b);
  }
  $('dialog').classList.remove('hidden');
  sfx.talk();
}
function hideDialog() {
  $('dialog').classList.add('hidden');
  if (mode === 'dialog') mode = 'playing';
  if (dialogCleanup) { dialogCleanup(); dialogCleanup = null; }
}
function talkTo(npc) {
  tutorialHit('talk');
  const side = SIDE_QUESTS.find((q) => q.giver === npc.name);
  const actions = [];
  if (S.stage === 0 && npc.name === 'JAX') {
    showDialog('JAX · RADIO TECH',
      'Kai! The signal died with the beacon, but the Copper Relay still sings. ' +
      'Three coils are scattered through the Bazaar stalls. Bring the market back to life and I will tune the relay.',
      [['I will find the coils', () => completeStage()]]);
    return;
  }
  if (side) {
    const st = S.side[side.id];
    if (!st?.active && !st?.done) {
      showDialog(`${npc.name} · ${npc.role.toUpperCase()}`,
        `${npc.line}  —  ${side.title}: ${side.text} I can pay ${side.reward} coins.`,
        [['Accept quest', () => {
          S.side[side.id] = { active: true, count: 0, done: false };
          toast(`Side quest: ${side.title}`);
          save();
        }], ['Not yet', null, true]]);
      return;
    }
    if (st?.done) {
      showDialog(npc.name, `${npc.line}  Thank you again for ${side.title}. The district feels lighter.`,
        [['Any time', null]]);
      return;
    }
  }
  const extra = pick(seeded(Date.now() % 100000), DIALOG_EXTRA);
  showDialog(`${npc.name} · ${npc.role.toUpperCase()}`, `${npc.line}  ${extra}`,
    [['See you around', null]]);
}
function openShop(shop) {
  const lines = shop.goods.map(([item, price]) =>
    `<div class="row"><span style="flex:1">${item} — ${price} coins</span>
     <button class="big-btn" style="width:130px;margin:0" data-buy="${item}|${price}">BUY</button></div>`).join('');
  showPanel(`<h2>${shop.name}</h2><p>You carry <b>${S.coins} coins</b>.
    Brass Tokens sell here for 28 coins each.</p>${lines}
    <button class="big-btn" id="sell-token">SELL A BRASS TOKEN (+28)</button>`);
  document.querySelectorAll('[data-buy]').forEach((b) => {
    b.onclick = () => {
      const [item, price] = b.dataset.buy.split('|');
      if (S.coins < +price) { toast('Not enough coins yet. Help a neighbour first.'); return; }
      S.coins -= +price;
      S.inventory[item] = (S.inventory[item] || 0) + 1;
      sfx.coin(); save(); refreshHud(); openShop(shop);
    };
  });
  $('sell-token').onclick = () => {
    if (!S.inventory['Brass Token']) { toast('No Brass Token in your bag.'); return; }
    S.inventory['Brass Token']--; S.coins += 28;
    sfx.coin(); save(); refreshHud(); openShop(shop);
  };
}

function nearestInteractable() {
  const px = player.pos.x, pz = player.pos.z;
  const found = [];
  const add = (dist, label, action, prio = 3) => found.push({ dist, label, action, prio });
  if (player.vehicle) {
    add(0, `<b>F</b> Leave ${player.vehicle.name}`, () => exitVehicle());
    return found[0];
  }
  for (const npc of npcs) {
    const d = Math.hypot(npc.pos.x - px, npc.pos.z - pz);
    if (d < 3.4) add(d, `<b>E</b> Talk to ${npc.name}`, () => talkTo(npc));
  }
  for (const shop of SHOPS) {
    const d = Math.hypot(shop.x - px, shop.z - pz);
    if (d < 5) add(d, `<b>E</b> Shop at ${shop.name}`, () => openShop(shop), 2);
  }
  for (const v of vehicles) {
    const d = Math.hypot(v.pos.x - px, v.pos.z - pz);
    if (d < 4.2) add(d, `<b>F</b> Ride ${v.name}`, () => enterVehicle(v), 1);
  }
  // main quest points
  const q = MAIN_QUESTS[S.stage];
  if (q && !S.beaconLit) {
    if (q.target === 'coils' && POINTS.coils[S.sub]) {
      const [x, z] = POINTS.coils[S.sub];
      const d = Math.hypot(x - px, z - pz);
      if (d < 3.6) add(d, '<b>E</b> Recover signal coil', () => {
        S.sub++; sfx.pickup();
        if (S.sub >= q.need) { setGenerator('bazaar', true); toast('Neon Bazaar generator wakes — the signs flare alive!'); completeStage(); }
        else { toast(`Signal coil ${S.sub}/${q.need}`); save(); refreshObjective(); }
      });
    }
    if (q.target === 'switches' && POINTS.switches[S.sub]) {
      const [x, z] = POINTS.switches[S.sub];
      const d = Math.hypot(x - px, z - pz);
      if (d < 3.8) add(d, '<b>E</b> Throw engine switch', () => {
        S.sub++; sfx.pickup();
        if (S.sub >= q.need) { setGenerator('iron', true); toast('The tidal engine roars back to work!'); completeStage(); }
        else { toast(`Engine switch ${S.sub}/${q.need}`); save(); refreshObjective(); }
      });
    }
    if (q.target === 'repeaters' && POINTS.repeaters[S.sub]) {
      const [x, z] = POINTS.repeaters[S.sub];
      const d = Math.hypot(x - px, z - pz);
      if (d < 4) add(d, '<b>E</b> Wake the repeater', () => {
        setGenerator(S.sub === 0 ? 'verdant' : 'clock', true);
        S.sub++; sfx.pickup();
        if (S.sub >= q.need) { toast('Both repeaters sing. The relay is tuned.'); completeStage(); }
        else { toast('Verdant repeater awake. One more, at the clock.'); save(); refreshObjective(); }
      });
    }
    if (q.target === 'beacon') {
      const d = Math.hypot(0 - px, 186 - pz);
      if (d < 9) add(d, '<b>E</b> Climb the lighthouse & fit the Copper Relay', () => {
        player.pos.set(0, 0, 190);
        camYaw = Math.PI; camPitch = 0.18; camDist = 13;
        completeStage();
      });
    }
  }
  // side quest points
  for (const quest of SIDE_QUESTS) {
    const st = S.side[quest.id];
    if (!st?.active || st.done) continue;
    const p = sidePoints[quest.id][st.count];
    if (!p) continue;
    const d = Math.hypot(p[0] - px, p[1] - pz);
    if (d < 3.6) add(d, `<b>E</b> ${quest.title} (${st.count + 1}/${quest.need})`, () => {
      st.count++; sfx.pickup();
      if (st.count >= quest.need) {
        st.done = true; st.active = false; S.coins += quest.reward;
        sfx.quest();
        toast(`Side quest complete: ${quest.title} · +${quest.reward} coins`);
      } else toast(`${quest.title}: ${st.count}/${quest.need}`);
      save(); refreshHud();
    });
  }
  for (const f of found) {
    if (/coil|switch|repeater|lighthouse|Side|Ledger|Lanterns|Tune|Courier|Heartworks|Roots|Debt|Memory/.test(f.label)) f.prio = 0;
  }
  found.sort((a, b) => a.prio - b.prio || a.dist - b.dist);
  return found[0] || null;
}
function enterVehicle(v) {
  player.vehicle = v;
  tutorialHit('vehicle');
  toast(`${v.name} — W/S drive, A/D steer, Space brake, F leave`);
  sfx.coin();
}
function exitVehicle() {
  const v = player.vehicle;
  if (!v) return;
  player.vehicle = null;
  player.pos.set(v.pos.x + Math.cos(v.yaw) * 2.4, 0, v.pos.z - Math.sin(v.yaw) * 2.4);
  if (Math.abs(player.pos.z - WORLD.canalZ) < WORLD.canalHalf)
    player.pos.z = WORLD.canalZ - WORLD.canalHalf - 3;
  kai.root.visible = true;
  save();
}

/* ---------------- tutorial ---------------- */
const tutorialSteps = [
  ['move', 'Move with W A S D'],
  ['camera', 'Turn the camera with the mouse'],
  ['talk', 'Talk to a neighbour with E'],
  ['collect', 'Pick up a glowing keepsake'],
  ['map', 'Open the city map with M'],
  ['vehicle', 'Ride a scooter, van or boat with F'],
];
const tutorialState = {};
function renderTutorial() {
  if (S.tutorialDone || SHOT) { $('tutorial').classList.add('hidden'); return; }
  const rows = tutorialSteps.map(([id, label]) =>
    `<div class="${tutorialState[id] ? 'done' : ''}">${tutorialState[id] ? '✓' : '○'} ${label}</div>`).join('');
  $('tutorial').innerHTML = `<h3>COURIER'S FIRST ROUND</h3>${rows}
    <button id="tutorial-skip">SKIP TUTORIAL</button>`;
  $('tutorial').classList.remove('hidden');
  $('tutorial-skip').onclick = () => {
    S.tutorialDone = true; save(); renderTutorial();
  };
}
function tutorialHit(id) {
  if (S.tutorialDone || tutorialState[id]) return;
  tutorialState[id] = true;
  if (tutorialSteps.every(([step]) => tutorialState[step])) {
    S.tutorialDone = true; save();
    toast('Tutorial complete. The city is yours, Kai.');
  }
  renderTutorial();
}

/* ---------------- input ---------------- */
const keys = {};
let dragging = false, lastMouse = null;
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Tab') e.preventDefault();
  if (mode === 'playing') {
    if (e.code === 'KeyE') { const it = nearestInteractable(); if (it && !it.label.includes('<b>F</b>')) it.action(); }
    if (e.code === 'KeyF') {
      if (player.vehicle) exitVehicle();
      else {
        const v = vehicles
          .map((veh) => [Math.hypot(veh.pos.x - player.pos.x, veh.pos.z - player.pos.z), veh])
          .filter(([d]) => d < 4.2).sort((a, b) => a[0] - b[0])[0];
        if (v) enterVehicle(v[1]);
      }
    }
    if (e.code === 'KeyM') { tutorialHit('map'); showPanel(mapHtml()); drawBigMap(); }
    if (e.code === 'Tab' || e.code === 'KeyQ') showPanel(questLogHtml());
    if (e.code === 'Escape') showPause();
  } else if (mode === 'panel' && (e.code === 'Escape' || e.code === 'KeyM' || e.code === 'Tab')) {
    hidePanel();
  } else if (mode === 'dialog' && e.code === 'Escape') {
    hideDialog();
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
$('game').addEventListener('click', () => {
  initAudio();
  if (mode === 'playing' && !SHOT) $('game').requestPointerLock?.();
});
addEventListener('mousedown', (e) => { dragging = true; lastMouse = [e.clientX, e.clientY]; });
addEventListener('mouseup', () => { dragging = false; });
addEventListener('mousemove', (e) => {
  if (mode !== 'playing') return;
  let dx = 0, dy = 0;
  if (document.pointerLockElement === $('game')) { dx = e.movementX; dy = e.movementY; }
  else if (dragging && lastMouse) {
    dx = e.clientX - lastMouse[0]; dy = e.clientY - lastMouse[1];
    lastMouse = [e.clientX, e.clientY];
  } else return;
  if (Math.abs(dx) + Math.abs(dy) > 2) tutorialHit('camera');
  camYaw -= dx * 0.0042 * settings.sensitivity;
  camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0032 * settings.sensitivity, -0.08, 1.05);
});
addEventListener('wheel', (e) => {
  if (mode === 'playing') camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.02, 5, 22);
});
function showPause() {
  showPanel(`<h2>PAUSED</h2><p>Afterlight holds its breath.</p>
    <button class="big-btn" id="pause-resume">RESUME</button>
    <button class="big-btn" id="pause-quests">QUEST LOG</button>
    <button class="big-btn" id="pause-map">CITY MAP</button>
    <button class="big-btn" id="pause-settings">SETTINGS</button>
    <button class="big-btn" id="pause-controls">CONTROLS</button>
    <button class="big-btn" id="pause-save">SAVE & MAIN MENU</button>`);
  $('pause-resume').onclick = hidePanel;
  $('pause-quests').onclick = () => showPanel(questLogHtml());
  $('pause-map').onclick = () => { showPanel(mapHtml()); drawBigMap(); };
  $('pause-settings').onclick = () => { showPanel(settingsHtml()); bindSettings(); };
  $('pause-controls').onclick = () => showPanel(controlsHtml());
  $('pause-save').onclick = () => {
    save(); hidePanel();
    mode = 'menu';
    $('menu').classList.remove('hidden');
    $('hud').classList.add('hidden');
    refreshMenu();
  };
}

/* ---------------- menu flow ---------------- */
function refreshMenu() {
  $('btn-continue').disabled = !hasSave();
  $('btn-continue').textContent = hasSave() ? '↻  CONTINUE' : '↻  CONTINUE — NO SAVE YET';
}
function startGame(newGame) {
  initAudio();
  if (newGame) {
    S = freshState();
    S.started = true;
    localStorage.removeItem(SAVE_KEY);
    for (const k of Object.keys(tutorialState)) delete tutorialState[k];
  } else if (!loadSave()) {
    toast('No save found. Start a New Game.');
    return;
  }
  if (player.vehicle) exitVehicle();
  applyStateToWorld();
  mode = 'playing';
  $('menu').classList.add('hidden');
  $('ending').classList.add('hidden');
  $('hud').classList.remove('hidden');
  renderTutorial();
  refreshObjective(); refreshHud();
  if (newGame) toast('Old Harbor, 17:40. Jax waits in Neon Bazaar — follow the gold beacon.', 5);
  save();
}
$('btn-new').onclick = () => startGame(true);
$('btn-continue').onclick = () => startGame(false);
$('btn-settings').onclick = () => { showPanel(settingsHtml()); bindSettings(); };
$('btn-controls').onclick = () => showPanel(controlsHtml());
$('btn-credits').onclick = () => showPanel(`<h2>CREDITS</h2>
  <p><b>AFTERLIGHT — The City That Moves</b></p>
  <p>Designed and built by Muse (Muse Spark, Meta) for the make.fun
  best open world game bounty. Concept discussion with ChatGPT; every line of
  game code, every district, neighbour and keepsake built in the builder session.</p>
  <p>Engine: Three.js (MIT). All textures, buildings, people, vehicles and music
  are procedural and offline. No external assets.</p>
  <p>Six districts · 78 unique buildings · 30 neighbours · 8 landmarks ·
  3 vehicles · 5 chapters · 8 side quests · 65 keepsakes.</p>`);
$('btn-freeroam').onclick = () => {
  $('ending').classList.add('hidden');
  mode = 'playing';
  toast('Free roam: the beacon turns over a living city.');
};
$('btn-ending-menu').onclick = () => {
  save();
  $('ending').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('menu').classList.remove('hidden');
  mode = 'menu'; refreshMenu();
};

/* ---------------- movement & collision ---------------- */
function collide(pos, radius) {
  for (const c of colliders) {
    const dx = pos.x - c.x, dz = pos.z - c.z;
    const px = c.hw + radius - Math.abs(dx);
    const pz = c.hd + radius - Math.abs(dz);
    if (px > 0 && pz > 0) {
      if (px < pz) pos.x = c.x + Math.sign(dx || 1) * (c.hw + radius);
      else pos.z = c.z + Math.sign(dz || 1) * (c.hd + radius);
    }
  }
  pos.x = THREE.MathUtils.clamp(pos.x, -WORLD.half, WORLD.half);
  pos.z = THREE.MathUtils.clamp(pos.z, -WORLD.half, WORLD.half + 6);
}
const inCanal = (x, z) => Math.abs(z - WORLD.canalZ) < WORLD.canalHalf - 1;

function updatePlayer(dt) {
  if (player.vehicle) { updateVehicle(dt); return; }
  const fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const strafe = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const sprinting = (keys.ShiftLeft || keys.ShiftRight) && player.stamina > 0.04;
  const swimming = inCanal(player.pos.x, player.pos.z);
  let speed = swimming ? 2.4 : sprinting && fwd > 0 ? 8.6 : 5.4;
  if (fwd || strafe) {
    tutorialHit('move');
    const moveYaw = camYaw + Math.atan2(strafe, fwd);
    let diff = moveYaw - player.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.yaw += diff * Math.min(1, dt * 11);
    player.pos.x += Math.sin(moveYaw) * speed * dt;
    player.pos.z += Math.cos(moveYaw) * speed * dt;
    player.speed = speed;
  } else player.speed = 0;
  player.stamina = THREE.MathUtils.clamp(
    player.stamina + (sprinting && fwd > 0 ? -dt * 0.22 : dt * 0.3), 0, 1);
  if (keys.Space && player.grounded && !swimming) {
    player.velY = 6.4; player.grounded = false;
  }
  if (!player.grounded) {
    player.velY -= 17 * dt;
    player.pos.y += player.velY * dt;
    const gy = groundHeight(player.pos.x, player.pos.z);
    if (player.pos.y <= gy) { player.pos.y = gy; player.velY = 0; player.grounded = true; }
  }
  collide(player.pos, 0.55);
  kai.root.position.copy(player.pos);
  kai.root.position.y = player.pos.y + (swimming ? -0.55 : 0);
  kai.root.rotation.y = player.yaw;
  kai.root.visible = true;
  $('stamina').style.width = `${player.stamina * 100}%`;
  $('speed').textContent = swimming ? 'SWIMMING THE CANAL' : '';
}
function updateVehicle(dt) {
  const v = player.vehicle;
  const throttle = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const steer = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0);
  const boost = keys.ShiftLeft || keys.ShiftRight ? 1.35 : 1;
  v.speed += throttle * v.accel * boost * dt;
  if (keys.Space) v.speed -= v.speed * Math.min(1, dt * 3.2);
  v.speed -= v.speed * dt * (v.kind === 'boat' ? 0.35 : 0.55);
  v.speed = THREE.MathUtils.clamp(v.speed, -v.maxSpeed * 0.42, v.maxSpeed * boost);
  if (Math.abs(v.speed) > 0.25)
    v.yaw += steer * v.turn * dt * Math.min(1, Math.abs(v.speed) / 4.5) * Math.sign(v.speed);
  const nx = v.pos.x + Math.sin(v.yaw) * v.speed * dt;
  const nz = v.pos.z + Math.cos(v.yaw) * v.speed * dt;
  if (v.kind === 'boat') {
    v.pos.x = THREE.MathUtils.clamp(nx, -WORLD.half, WORLD.half);
    v.pos.z = THREE.MathUtils.clamp(nz, WORLD.canalZ - WORLD.canalHalf + 2.4, WORLD.canalZ + WORLD.canalHalf - 2.4);
    v.pos.y = 0.1 + Math.sin(performance.now() * 0.0016) * 0.07;
    v.group.rotation.z = Math.sin(performance.now() * 0.0013) * 0.025;
  } else {
    const before = v.pos.clone();
    v.pos.x = nx; v.pos.z = nz;
    collide(v.pos, v.kind === 'van' ? 1.5 : 0.85);
    if (v.pos.distanceTo(before) < Math.abs(v.speed) * dt * 0.35 && Math.abs(v.speed) > 3)
      v.speed *= 0.42;
    if (inCanal(v.pos.x, v.pos.z)) {
      v.speed *= Math.pow(0.25, dt);
      if (Math.abs(v.speed) < 0.6) {
        toast(`${v.name} stalled in the canal — recovered to the bank.`);
        v.pos.z = WORLD.canalZ - WORLD.canalHalf - 6;
        v.speed = 0; sfx.splash();
      }
    }
  }
  v.group.rotation.y = v.yaw;
  for (const w of v.wheels) w.rotation.x += v.speed * dt / 0.32;
  player.pos.copy(v.pos);
  player.yaw = v.yaw;
  player.speed = Math.abs(v.speed);
  kai.root.visible = v.kind !== 'van';
  kai.root.position.set(v.pos.x, v.pos.y + (v.kind === 'scooter' ? 0.62 : 0.75), v.pos.z);
  kai.root.rotation.y = v.yaw;
  kai.legL.rotation.x = kai.legR.rotation.x = -1.15;
  kai.armL.rotation.x = kai.armR.rotation.x = -0.85;
  $('speed').textContent = `${v.name.toUpperCase()} · ${Math.abs(Math.round(v.speed * 3.6))} KM/H`;
  if (audio.engineGain) {
    audio.engineGain.gain.value = Math.min(0.09, Math.abs(v.speed) * 0.006);
    audio.engine.frequency.value = 52 + Math.abs(v.speed) * 7;
  }
}

/* ---------------- NPC life ---------------- */
function updateNpcs(dt, t) {
  for (const npc of npcs) {
    const distToPlayer = npc.pos.distanceTo(player.pos);
    if (distToPlayer > 130) { npc.person.root.visible = false; continue; }
    npc.person.root.visible = true;
    npc.wait -= dt;
    if (npc.wait <= 0) {
      npc.wait = range(npc.rng, 3, 9);
      if (npc.rng() < 0.62) {
        npc.target.set(
          npc.home.x + range(npc.rng, -24, 24), 0,
          npc.home.z + range(npc.rng, -24, 24));
        if (Math.abs(npc.target.z - WORLD.canalZ) < 17)
          npc.target.z = WORLD.canalZ - 23;
      } else npc.target.copy(npc.pos);
    }
    const to = npc.target.clone().sub(npc.pos);
    const dist = to.length();
    if (dist > 0.7 && distToPlayer > 3.2) {
      to.normalize();
      npc.pos.addScaledVector(to, dt * 1.55);
      collide(npc.pos, 0.5);
      npc.person.root.rotation.y = Math.atan2(to.x, to.z);
      npc.speed = 1.55;
    } else {
      npc.speed = 0;
      if (distToPlayer < 6)
        npc.person.root.rotation.y = Math.atan2(player.pos.x - npc.pos.x, player.pos.z - npc.pos.z);
    }
    npc.person.root.position.copy(npc.pos);
    npc.person.root.position.y = groundHeight(npc.pos.x, npc.pos.z);
    animatePerson(npc.person, npc.speed, t, npc.activity);
  }
}

/* ---------------- sky, weather, rain ---------------- */
let weather = 'CLEAR', weatherTimer = 75;
const rainCount = 1400;
const rainGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(rainCount * 3);
  const rng = seeded(99);
  for (let i = 0; i < rainCount; i++) {
    pos[i * 3] = range(rng, -55, 55);
    pos[i * 3 + 1] = range(rng, 0, 46);
    pos[i * 3 + 2] = range(rng, -55, 55);
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
}
const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({
  color: 0xbfe0f2, size: 0.16, transparent: true, opacity: 0.65,
}));
rain.visible = false;
scene.add(rain);

function updateSky(dt) {
  S.time = (S.time + dt * 24 / 720) % 24;
  const t = S.time;
  const sunAngle = (t - 6) / 12 * Math.PI;
  const elevation = Math.sin(sunAngle);
  const daylight = THREE.MathUtils.clamp(elevation * 1.9 + 0.48, 0.08, 1);
  const sunset = THREE.MathUtils.clamp(1 - Math.abs(elevation) * 2.6, 0, 1);
  sun.position.set(
    player.pos.x + Math.cos(sunAngle) * 260,
    Math.max(18, elevation * 300),
    player.pos.z + 130);
  sun.target.position.copy(player.pos);
  sun.intensity = 0.35 + daylight * 3.1;
  sun.color.setHSL(0.09 + daylight * 0.035, 0.75 - daylight * 0.32, 0.62);
  hemi.intensity = 0.42 + daylight * 0.85;
  skyMat.uniforms.top.value.setHSL(0.58, 0.62, 0.1 + daylight * 0.34);
  skyMat.uniforms.horizon.value.setHSL(0.07 + daylight * 0.46, 0.82 - daylight * 0.42,
    0.24 + daylight * 0.38 + sunset * 0.1);
  scene.fog.color.copy(skyMat.uniforms.horizon.value).lerp(new THREE.Color(0xa8c6c5), 0.45);
  scene.fog.density = weather === 'RAIN' ? 0.0025 : 0.00135 + (1 - daylight) * 0.0006;
  const hh = Math.floor(t), mm = Math.floor((t - hh) * 60);
  $('clock').textContent =
    `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${weather}`;
  weatherTimer -= dt;
  if (weatherTimer <= 0 && !SHOT) {
    weatherTimer = range(Math.random, 70, 130);
    weather = weather === 'CLEAR' ? 'RAIN' : 'CLEAR';
    rain.visible = weather === 'RAIN';
    if (mode === 'playing')
      toast(weather === 'RAIN' ? 'Rain sweeps in from the delta.' : 'The rain passes. Neon on wet stone.');
  }
  if (rain.visible) {
    rain.position.set(player.pos.x, 0, player.pos.z);
    const pos = rainGeo.attributes.position;
    for (let i = 0; i < rainCount; i++) {
      let y = pos.getY(i) - dt * 34;
      if (y < 0) y = 46;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }
  for (const cloud of clouds) {
    cloud.position.x += dt * 1.7;
    if (cloud.position.x > 560) cloud.position.x = -560;
  }
}

/* ---------------- minimap ---------------- */
function drawMinimap() {
  const c = $('minimap'), ctx = c.getContext('2d');
  const R = 88, scale = R / 150;
  const px = player.pos.x, pz = player.pos.z;
  const mx = (x) => R + (x - px) * scale;
  const mz = (z) => R + (z - pz) * scale;
  ctx.clearRect(0, 0, 176, 176);
  ctx.save();
  ctx.beginPath(); ctx.arc(R, R, R - 2, 0, 7); ctx.clip();
  ctx.fillStyle = '#155e63'; ctx.fillRect(0, 0, 176, 176);
  for (const d of DISTRICTS) {
    ctx.fillStyle = ['#c9a86a','#8a6aa8','#d8c9a3','#a95c3d','#3f8a52','#e9dfc4'][DISTRICTS.indexOf(d)];
    ctx.fillRect(mx(d.x - d.w / 2), mz(d.z - d.d / 2), d.w * scale, d.d * scale);
  }
  ctx.fillStyle = '#1e7a86';
  ctx.fillRect(0, mz(WORLD.canalZ - WORLD.canalHalf), 176, WORLD.canalHalf * 2 * scale);
  ctx.strokeStyle = 'rgba(255,248,236,0.8)'; ctx.lineWidth = 3;
  for (const rx of [-186, -96, -28, 58, 150]) {
    ctx.beginPath(); ctx.moveTo(mx(rx), 0); ctx.lineTo(mx(rx), 176); ctx.stroke();
  }
  for (const rz of [-176, -64, 28, 152]) {
    ctx.beginPath(); ctx.moveTo(0, mz(rz)); ctx.lineTo(176, mz(rz)); ctx.stroke();
  }
  ctx.fillStyle = '#ffd27a';
  for (const [lx, lz] of [[0, 198], [150, -118], [-178, -78], [188, 66], [-118, 140]]) {
    ctx.beginPath(); ctx.arc(mx(lx), mz(lz), 4, 0, 7); ctx.fill();
  }
  const target = objectiveTarget();
  if (target) {
    ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(R, R); ctx.lineTo(mx(target.x), mz(target.z)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath(); ctx.arc(mx(target.x), mz(target.z), 6, 0, 7); ctx.fill();
  }
  ctx.translate(R, R);
  ctx.rotate(Math.atan2(Math.sin(camYaw), Math.cos(camYaw)) * 0 + (Math.PI - camYaw) * 0);
  ctx.rotate(-camYaw + Math.PI);
  ctx.fillStyle = '#ff7043';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

/* ---------------- screenshot staging ---------------- */
function stageShot(n) {
  S = freshState();
  S.started = true; S.tutorialDone = true;
  $('menu').classList.add('hidden');
  $('hud').classList.remove('hidden');
  mode = 'playing';
  const placeNpc = (name, x, z, yaw, activity) => {
    const npc = npcByName(name);
    if (!npc) return;
    npc.pos.set(x, 0, z); npc.home.copy(npc.pos); npc.target.copy(npc.pos);
    npc.wait = 999; npc.activity = activity;
    npc.person.root.position.copy(npc.pos);
    npc.person.root.position.y = groundHeight(npc.pos.x, npc.pos.z);
    npc.person.root.rotation.y = yaw;
  };
  if (n === '1') {
    // Hero: Lantern Row, canal and boat midground, lighthouse background.
    S.stage = 1; S.sub = 1; S.time = 11.6; weather = 'CLEAR';
    player.pos.set(-33, 0, 52); player.yaw = 0.55;
    camYaw = 0.08; camPitch = 0.1; camDist = 4.7;
    const scooter = vehicles[0];
    scooter.pos.set(-35.6, 0, 61); scooter.yaw = 0.06; scooter.group.rotation.y = 0.06;
    const van = vehicles[1];
    van.pos.set(-22.5, 0, 74); van.yaw = Math.PI; van.group.rotation.y = Math.PI;
    const boat = vehicles[2];
    boat.pos.set(-52, 0.1, WORLD.canalZ); boat.yaw = Math.PI / 2; boat.group.rotation.y = Math.PI / 2;
    placeNpc('MIRA', -35.6, 58, 1.7, 'work');
    placeNpc('JAX', -20.4, 56, -1.8, 'repair');
    placeNpc('NERI', -35.8, 63, 0.9, 'photo');
    placeNpc('LUNE', -20.6, 61, -2.4, 'music');
    placeNpc('ODO', -35.6, 68, 1.9, 'cook');
  } else if (n === '2') {
    S.stage = 1; S.sub = 2; S.time = 17.1; weather = 'CLEAR';
    S.side.lanterns = { active: true, count: 2, done: false };
    player.pos.set(-24, 0, 58); player.yaw = -0.9;
    camYaw = -1.15; camPitch = 0.12; camDist = 5.6;
    placeNpc('TILLY', -35.4, 62, 1.5, 'wave');
    placeNpc('MIRA', -35.2, 68, 1.2, 'work');
    placeNpc('DANTE', -31, 66, 2.6, 'carry');
    placeNpc('SABLE', -20.4, 64, -2.5, 'idle');
  } else if (n === '3') {
    S.stage = 3; S.sub = 0; S.time = 10.4; weather = 'CLEAR';
    setGenerator('bazaar', true); setGenerator('iron', true);
    player.pos.set(-140, 0, -104); player.yaw = -1.9;
    camYaw = -2.35; camPitch = 0.22; camDist = 9;
    placeNpc('FEN', -148, -114, 0.8, 'work');
    placeNpc('WREN', -146, -118, -2.4, 'photo');
    placeNpc('LILY', -152, -110, 1.9, 'wave');
  } else if (n === '4') {
    S.stage = 4; S.time = 17.3; weather = 'CLEAR';
    S.collectibles = collectibles.slice(0, 41).map((c) => c.id);
    player.pos.set(-72, 0, 122); player.yaw = 0.72;
    camYaw = 0.7; camPitch = 0.02; camDist = 11;
    placeNpc('KEEPER ANSEL', -42, 148, -2.8, 'wave');
    placeNpc('PIA', -48, 150, 2.6, 'work');
    placeNpc('NOOR', -45, 142, -1.4, 'photo');
    // beacon lit for the payoff frame, ending overlay suppressed in shot mode
    S.beaconLit = true;
    for (const id of Object.keys(S.generators)) setGenerator(id, true);
    world.lighthouse.lampMat.emissiveIntensity = 3.2;
    world.lighthouse.beamMat.opacity = 0.045;
  }
  else if (n === '5') { // Old Harbor
    S.stage = 0; S.time = 9.8; weather = 'CLEAR';
    player.pos.set(-158, 0, 30); player.yaw = 0.4;
    camYaw = 0.35; camPitch = 0.16; camDist = 8;
  } else if (n === '6') { // Clockwork Heights
    S.stage = 3; S.time = 15.2; weather = 'CLEAR';
    player.pos.set(128, 0, -78); player.yaw = 2.6;
    camYaw = 2.75; camPitch = 0.2; camDist = 10;
  } else if (n === '7') { // Ironworks
    S.stage = 2; S.time = 13.4; weather = 'CLEAR';
    player.pos.set(136, 0, 66); player.yaw = 0.9;
    camYaw = 0.75; camPitch = 0.18; camDist = 10;
  } else if (n === '8') { // aerial over Lantern Row
    S.stage = 1; S.sub = 1; S.time = 11.6; weather = 'CLEAR';
    player.pos.set(-28, 0, 40); player.yaw = 0.5;
    camYaw = 0.45; camPitch = 0.95; camDist = 85;
  } else if (n === '9') { // aerial whole city
    S.stage = 4; S.time = 12.4; weather = 'CLEAR';
    player.pos.set(0, 0, 10); player.yaw = 0.3;
    camYaw = 0.25; camPitch = 1.05; camDist = 330;
    S.beaconLit = true;
    for (const id of Object.keys(S.generators)) setGenerator(id, true);
  }
  const staged = { x: player.pos.x, z: player.pos.z, yaw: player.yaw, camYaw, camPitch, camDist };
  applyStateToWorld();
  player.pos.set(staged.x, 0, staged.z); player.yaw = staged.yaw;
  camYaw = staged.camYaw; camPitch = staged.camPitch; camDist = staged.camDist;
  kai.root.position.copy(player.pos); kai.root.rotation.y = player.yaw;
  if (n === '4') { S.beaconLit = true; refreshObjective(); }
  applyCulling(); drawMinimap(); refreshObjective();
  $('district-label').textContent = districtAt(player.pos.x, player.pos.z).name;
  const gens = Object.values(S.generators).filter(Boolean).length;
  const gc = $('gen-count'); if (gc) gc.textContent = `⚡ GENERATORS ${gens} / 4`;
  const fe = $('fps');
  if (fe && renderer.info.render.calls) fe.textContent =
    `${Math.round(1 / Math.max(0.001, lastDt))} FPS · ${renderer.info.render.calls} draws · ${Math.round(renderer.info.render.triangles / 1000)}k tris`;
  renderTutorial();
}

/* ---------------- main loop ---------------- */
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
applyQuality();
refreshMenu();
applyStateToWorld();
if (SHOT) stageShot(SHOT);

let last = performance.now(), saveTimer = 0, hudTimer = 0, elapsed = 0, cullTimer = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(0.25, (now - last) / 1000)); lastDt = dt || lastDt;
  last = now;
  elapsed += dt;
  const t = elapsed;

  if (mode === 'playing') {
    S.playSeconds += dt;
    const steps = Math.max(1, Math.ceil(dt / 0.04));
    for (let i = 0; i < steps; i++) updatePlayer(dt / steps);
    // collectibles
    for (const c of collectibles) {
      if (c.taken) continue;
      c.mesh.rotation.y += dt * 2.2;
      c.mesh.position.y = 1.15 + Math.sin(t * 2.4 + c.id) * 0.18;
      if (!player.vehicle && Math.hypot(c.x - player.pos.x, c.z - player.pos.z) < 2.1) {
        c.taken = true; c.mesh.visible = false;
        S.collectibles.push(c.id);
        if (c.kind === 'Brass Token') S.inventory['Brass Token'] = (S.inventory['Brass Token'] || 0) + 1;
        sfx.pickup();
        toast(`${c.kind} found · ${S.collectibles.length}/65 keepsakes`);
        tutorialHit('collect');
        save(); refreshHud();
      }
    }
    // quest point gems
    const q = MAIN_QUESTS[S.stage];
    if (q && !S.beaconLit) {
      const pts = q.target === 'coils' ? POINTS.coils
        : q.target === 'switches' ? POINTS.switches
          : q.target === 'repeaters' ? POINTS.repeaters : [];
      pts.forEach(([x, z], i) => {
        const entry = questPointMesh(`${q.target}-${i}`, x, z, i === S.sub ? 0xffd27a : 0x9ff3e2);
        entry.group.visible = i >= S.sub;
        entry.gem.rotation.y += dt * 2.6;
        entry.gem.position.y = 1.5 + Math.sin(t * 3 + i) * 0.22;
      });
    }
    for (const quest of SIDE_QUESTS) {
      const st = S.side[quest.id];
      if (!st?.active) continue;
      const p = sidePoints[quest.id][st.count];
      if (!p) continue;
      const entry = questPointMesh(`side-${quest.id}-${st.count}`, p[0], p[1], 0xef8ab4);
      entry.group.visible = true;
      entry.gem.rotation.y += dt * 2.6;
      entry.gem.position.y = 1.5 + Math.sin(t * 3.2) * 0.22;
    }
    saveTimer += dt;
    if (saveTimer > 12) { saveTimer = 0; save(); }
    // gentle procedural melody
    if (audio.ctx) {
      audio.noteTimer -= dt;
      if (audio.noteTimer <= 0) {
        audio.noteTimer = 0.46;
        beep(MELODY[audio.noteIdx++ % MELODY.length], 0.5, 'triangle', 0.045);
        if (audio.noteIdx % 4 === 0) beep(MELODY[(audio.noteIdx + 4) % MELODY.length] / 2, 0.9, 'sine', 0.05);
      }
    }
  } else if (audio.engineGain) {
    audio.engineGain.gain.value *= 0.9;
  }

  cullTimer += dt;
  if (cullTimer > 0.4) { cullTimer = 0; applyCulling(); }
  updateNpcs(mode === 'playing' || mode === 'menu' ? dt : 0, t);
  if (!player.vehicle) animatePerson(kai, SHOT === '1' ? 3.4 : player.speed, t, 'idle');
  updateSky(mode === 'playing' ? dt : dt * 0.25);

  // world animation
  const ferris = world.animated.ferris;
  if (ferris) {
    ferris.wheel.rotation.z += dt * 0.11;
    for (const cabin of ferris.cabins) cabin.rotation.z = -ferris.wheel.rotation.z;
  }
  if (world.animated.waterwheel) world.animated.waterwheel.rotation.z += dt * 0.35;
  if (S.beaconLit) world.lighthouse.beam.rotation.y += dt * 0.32;
  markerGem.rotation.y += dt * 2.4;
  markerGem.position.y = 3.1 + Math.sin(t * 2.6) * 0.3;
  markerRing.scale.setScalar(1 + Math.sin(t * 3.2) * 0.12);
  for (const flag of world.animated.flags) {
    const pos = flag.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, Math.sin(t * 5 + x * 2.4) * 0.14 * (x + 1.05) / 2.1);
    }
    pos.needsUpdate = true;
  }

  // camera: third person, or a slow menu orbit over Lantern Row
  if (mode === 'menu') {
    const a = t * 0.045;
    camera.position.set(-28 + Math.sin(a) * 52, 17 + Math.sin(t * 0.11) * 3, 34 + Math.cos(a) * 52);
    camera.lookAt(-14, 12, 96);
    kai.root.position.set(-27, 0, 38);
    kai.root.rotation.y = 0.4;
  } else {
    const focus = player.vehicle ? player.vehicle.pos : player.pos;
    const cx = focus.x - Math.sin(camYaw) * Math.cos(camPitch) * camDist;
    const cz = focus.z - Math.cos(camYaw) * Math.cos(camPitch) * camDist;
    const cy = focus.y + 2.1 + Math.sin(camPitch) * camDist;
    camera.position.lerp(new THREE.Vector3(cx, Math.max(1.4, cy), cz), SHOT ? 1 : Math.min(1, dt * 7));
    camera.lookAt(focus.x, focus.y + 2.3, focus.z);
  }

  hudTimer += dt;
  if (mode === 'playing' && hudTimer > 0.12) {
    hudTimer = 0;
    drawMinimap();
    $('district-label').textContent = districtAt(player.pos.x, player.pos.z).name;
  const gens = Object.values(S.generators).filter(Boolean).length;
  const gc = $('gen-count'); if (gc) gc.textContent = `⚡ GENERATORS ${gens} / 4`;
  const fe = $('fps');
  if (fe && renderer.info.render.calls) fe.textContent =
    `${Math.round(1 / Math.max(0.001, lastDt))} FPS · ${renderer.info.render.calls} draws · ${Math.round(renderer.info.render.triangles / 1000)}k tris`;
    refreshObjective();
    const it = nearestInteractable();
    const prompt = $('prompt');
    if (it) { prompt.innerHTML = it.label; prompt.classList.remove('hidden'); }
    else prompt.classList.add('hidden');
    const target = objectiveTarget();
    const arrow = $('route-arrow');
    if (target) {
      const bearing = Math.atan2(target.x - player.pos.x, target.z - player.pos.z);
      let rel = bearing - camYaw;
      arrow.style.transform = `translateX(-50%) rotate(${rel}rad)`;
      arrow.style.opacity = '1';
    } else arrow.style.opacity = '0';
  }
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) $('toast').classList.add('hidden');
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

// Playtest / capture hooks: state is inspectable, never a cheat menu in game.
window.AFTERLIGHT = {
  state: () => JSON.parse(JSON.stringify(S)),
  counts: world.counts, colliders: world.colliders,
  npcs: npcs.length, vehicles: vehicles.length, collectibles: collectibles.length,
  player: () => ({ x: player.pos.x, z: player.pos.z, vehicle: player.vehicle?.kind || null }),
  teleport: (x, z) => { player.pos.set(x, 0, z); },
  npc: (name) => { const n = npcByName(name); return n && { x: n.pos.x, z: n.pos.z }; },
  start: () => startGame(true),
  mode: () => mode,
  renderInfo: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
};
