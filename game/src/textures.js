// Procedural PBR-style canvas textures. No external assets, no flat colour:
// every surface carries grain, weathering, cracks and edge wear.
import * as THREE from 'three';

export function seeded(seed) {
  let s = (seed * 2654435761) >>> 0 || 123456789;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
export const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];
export const range = (rng, a, b) => a + rng() * (b - a);

const cache = new Map();
function canvasTex(key, w, h, draw, repeat = true) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  cache.set(key, t);
  return t;
}
function grain(ctx, w, h, rng, n, alpha, dark = true) {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(rng() * 90);
    ctx.fillStyle = dark && rng() > 0.45
      ? `rgba(${30 + v},${24 + v},${18 + v},${alpha})`
      : `rgba(255,250,235,${alpha * 0.8})`;
    ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 3, 1 + rng() * 3);
  }
}
function stains(ctx, w, h, rng, n, colour) {
  for (let i = 0; i < n; i++) {
    const x = rng() * w, y = rng() * h * 0.7, len = 20 + rng() * h * 0.5;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, colour); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 2 + rng() * 9, len);
  }
}
function cracks(ctx, w, h, rng, n) {
  ctx.strokeStyle = 'rgba(38,30,24,0.55)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < n; i++) {
    let x = rng() * w, y = rng() * h * 0.5;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 0; s < 7; s++) { x += (rng() - 0.5) * 26; y += rng() * 22; ctx.lineTo(x, y); }
    ctx.stroke();
  }
}
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
function shade(n, f) {
  const r = Math.min(255, ((n >> 16) & 255) * f), g = Math.min(255, ((n >> 8) & 255) * f),
    b = Math.min(255, (n & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

// Wall face with framed, lit windows baked in plus weathering. Geometry
// (balconies, awnings, signs, pipes) is added on top in world.js.
export function wallTexture(colour, floors, cols, seed, litRatio = 0.45) {
  return canvasTex(`wall${colour}-${floors}-${cols}-${seed % 7}`, 512, 768, (ctx, w, h) => {
    const rng = seeded(seed);
    ctx.fillStyle = hex(colour); ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = shade(colour, range(rng, 0.86, 1.1));
      ctx.globalAlpha = 0.34;
      ctx.beginPath();
      ctx.ellipse(rng() * w, rng() * h, 30 + rng() * 90, 20 + rng() * 60, rng() * 3, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    grain(ctx, w, h, rng, 9000, 0.22);
    // brick / block courses showing through weathered plaster
    ctx.strokeStyle = 'rgba(40,30,22,0.20)'; ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 26) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let y = 0, row = 0; y < h; y += 26, row++)
      for (let x = (row % 2) * 42; x < w; x += 84) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 26); ctx.stroke();
      }
    for (let i = 0; i < 22; i++) { // exposed patches
      ctx.fillStyle = shade(colour, range(rng, 0.68, 0.85));
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.ellipse(rng() * w, rng() * h, 14 + rng() * 46, 10 + rng() * 30, rng() * 3, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const fh = h / floors, cw = w / cols;
    for (let f = 0; f < floors; f++) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, (f + 1) * fh - 3, w, 3);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + cw * 0.24, wy = f * fh + fh * 0.18;
        const ww = cw * 0.44, wh = fh * 0.46;
        ctx.fillStyle = '#f0e4c8';
        ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        const lit = rng() < litRatio;
        const g = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        if (lit) { g.addColorStop(0, '#ffe6ae'); g.addColorStop(1, '#e89a4a'); }
        else { g.addColorStop(0, '#bfe0e8'); g.addColorStop(0.5, '#4a6a7a'); g.addColorStop(1, '#22363f'); }
        ctx.fillStyle = g; ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(30,24,18,0.85)';
        ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
        ctx.fillRect(wx, wy + wh / 2 - 2, ww, 4);
        if (rng() < 0.4) { // shutters
          ctx.fillStyle = shade(colour, 0.7);
          ctx.fillRect(wx - 13, wy, 9, wh); ctx.fillRect(wx + ww + 4, wy, 9, wh);
        }
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(wx - 5, wy + wh + 4, ww + 10, 4);
      }
    }
    stains(ctx, w, h, rng, 26, 'rgba(52,44,32,0.5)');
    cracks(ctx, w, h, rng, 5);
    const grime = ctx.createLinearGradient(0, h * 0.82, 0, h);
    grime.addColorStop(0, 'rgba(30,34,26,0)'); grime.addColorStop(1, 'rgba(30,34,26,0.5)');
    ctx.fillStyle = grime; ctx.fillRect(0, h * 0.82, w, h * 0.18);
  }, false);
}

export function roofTexture(kind, seed) {
  return canvasTex(`roof-${kind}-${seed % 5}`, 256, 256, (ctx, w, h) => {
    const rng = seeded(seed + 99);
    if (kind === 'thatch') {
      ctx.fillStyle = '#8a6f42'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        ctx.strokeStyle = `rgba(${90 + rng() * 90},${70 + rng() * 60},30,0.7)`;
        const x = rng() * w, y = rng() * h;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng() - 0.5) * 8, y + 18 + rng() * 22); ctx.stroke();
      }
    } else if (kind === 'metal') {
      ctx.fillStyle = '#7a5a48'; ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 18) {
        ctx.fillStyle = x % 36 ? '#8a6852' : '#6b4c3c'; ctx.fillRect(x, 0, 9, h);
        ctx.fillStyle = 'rgba(255,235,210,0.28)'; ctx.fillRect(x + 8, 0, 2, h);
      }
      stains(ctx, w, h, rng, 20, 'rgba(120,58,28,0.5)');
    } else if (kind === 'copper') {
      ctx.fillStyle = '#4d8a7a'; ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 22) {
        ctx.fillStyle = 'rgba(20,50,44,0.55)'; ctx.fillRect(0, y, w, 3);
        ctx.fillStyle = 'rgba(220,255,240,0.2)'; ctx.fillRect(0, y + 3, w, 2);
      }
      grain(ctx, w, h, rng, 1500, 0.16);
    } else { // terracotta tiles
      ctx.fillStyle = '#9e5346'; ctx.fillRect(0, 0, w, h);
      const tw = 32, th = 26;
      for (let y = 0, row = 0; y < h + th; y += th, row++) {
        for (let x = -tw; x < w + tw; x += tw) {
          const ox = x + (row % 2) * tw / 2;
          const g = ctx.createLinearGradient(ox, y, ox + tw, y);
          const base = pick(rng, ['#b96a4e', '#a85a40', '#c4765a', '#96503c']);
          g.addColorStop(0, '#6e3828'); g.addColorStop(0.45, base); g.addColorStop(1, '#5e2f22');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.roundRect(ox + 1, y, tw - 2, th + 7, 7);
          ctx.fill();
        }
      }
      grain(ctx, w, h, rng, 900, 0.12);
    }
  });
}

const PHOTO = {
  asphalt: 'assets/asphalt_02.jpg', grass: 'assets/leafy_grass.jpg',
  stone: 'assets/cobblestone_floor_01.jpg', plaza: 'assets/cobblestone_floor_01.jpg',
};
const photoCache = new Map();
function photoTex(url) {
  if (photoCache.has(url)) return photoCache.get(url);
  const t = new THREE.TextureLoader().load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  photoCache.set(url, t);
  return t;
}
export function groundTexture(kind, seed = 7) {
  if (PHOTO[kind]) return photoTex(PHOTO[kind]);
  return canvasTex(`ground-${kind}`, 384, 384, (ctx, w, h) => {
    const rng = seeded(seed + kind.length * 131);
    const base = { asphalt: '#484e58', stone: '#8d8474', grass: '#47743c',
      sand: '#c9ae7c', mud: '#65503c', plaza: '#a08e72' }[kind] || '#777';
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    if (kind === 'stone' || kind === 'plaza') {
      const s = 32;
      for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
        ctx.fillStyle = `rgba(${128 + rng() * 30},${120 + rng() * 26},${104 + rng() * 22},0.6)`;
        ctx.beginPath(); ctx.roundRect(x + 3, y + 3, s - 6, s - 6, 9); ctx.fill();
      }
    }
    if (kind === 'grass') {
      for (let i = 0; i < 34; i++) { // dry / dirt patches
        ctx.fillStyle = pick(rng, ['rgba(150,140,84,0.4)', 'rgba(96,78,48,0.42)', 'rgba(58,96,52,0.5)']);
        ctx.beginPath();
        ctx.ellipse(rng() * w, rng() * h, 22 + rng() * 70, 14 + rng() * 44, rng() * 3, 0, 7);
        ctx.fill();
      }
      for (let i = 0; i < 5200; i++) {
        ctx.strokeStyle = `rgba(${34 + rng() * 44},${88 + rng() * 58},42,0.75)`;
        const x = rng() * w, y = rng() * h;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng() - 0.5) * 6, y - 5 - rng() * 8); ctx.stroke();
      }
    }
    if (kind === 'asphalt') {
      grain(ctx, w, h, rng, 5500, 0.16);
      for (let i = 0; i < 260; i++) { // aggregate stones
        ctx.fillStyle = `rgba(${125 + rng() * 45},${130 + rng() * 45},${135 + rng() * 45},0.28)`;
        ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 3, 2 + rng() * 3);
      }
      cracks(ctx, w, h, rng, 9);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = 'rgba(18,18,22,0.13)';
        ctx.beginPath(); ctx.ellipse(rng() * w, rng() * h, 18 + rng() * 46, 8 + rng() * 20, rng() * 3, 0, 7); ctx.fill();
      }
    }
    grain(ctx, w, h, rng, 4200, 0.18);
  });
}

export function woodTexture(seed = 3, tint = '#8a6a48') {
  return canvasTex(`wood-${tint}-${seed % 4}`, 256, 256, (ctx, w, h) => {
    const rng = seeded(seed * 77);
    ctx.fillStyle = tint; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 36) {
      ctx.fillStyle = 'rgba(40,26,14,0.65)'; ctx.fillRect(0, y, w, 3);
      for (let i = 0; i < 26; i++) {
        ctx.strokeStyle = `rgba(60,40,20,${0.16 + rng() * 0.3})`;
        ctx.lineWidth = 1 + rng() * 1.6;
        const yy = y + 4 + rng() * 30;
        ctx.beginPath(); ctx.moveTo(0, yy);
        ctx.bezierCurveTo(w * 0.3, yy + (rng() - 0.5) * 7, w * 0.7, yy + (rng() - 0.5) * 7, w, yy);
        ctx.stroke();
      }
      const kx = rng() * w, ky = y + 18;
      ctx.strokeStyle = 'rgba(48,30,16,0.8)';
      ctx.beginPath(); ctx.ellipse(kx, ky, 7, 4.5, 0, 0, 7); ctx.stroke();
    }
    grain(ctx, w, h, rng, 700, 0.1);
  });
}

export function signTexture(name, style, seed) {
  return canvasTex(`sign-${name}-${style}`, 512, 128, (ctx, w, h) => {
    const rng = seeded(seed);
    const bg = { neon: '#1c1430', wood: '#5c4230', brass: '#3a3428',
      paint: '#4a3a30', carved: '#4d3a28' }[style] || '#333';
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    grain(ctx, w, h, rng, 500, 0.14);
    ctx.strokeStyle = style === 'neon' ? '#ef62b4' : '#d9a64f';
    ctx.lineWidth = 5; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let size = 52;
    ctx.font = `900 ${size}px Georgia, serif`;
    while (ctx.measureText(name).width > w - 56 && size > 20) {
      size -= 3; ctx.font = `900 ${size}px Georgia, serif`;
    }
    if (style === 'neon') {
      ctx.shadowColor = pick(rng, ['#ef62b4', '#4de6e0', '#ffb547', '#a98bff']);
      ctx.shadowBlur = 22; ctx.fillStyle = '#fff6ff';
    } else { ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 4; ctx.fillStyle = '#ffe2a8'; }
    ctx.fillText(name, w / 2, h / 2 + 2);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#c9c9c9';
    for (const [x, y] of [[18, 18], [w - 18, 18], [18, h - 18], [w - 18, h - 18]]) {
      ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
    }
  }, false);
}

export function awningTexture(colour, seed) {
  return canvasTex(`awn-${colour}-${seed % 6}`, 256, 128, (ctx, w, h) => {
    const rng = seeded(seed);
    for (let x = 0, i = 0; x < w; x += 32, i++) {
      ctx.fillStyle = i % 2 ? '#f3e6cc' : hex(colour);
      ctx.fillRect(x, 0, 32, h);
      ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.fillRect(x, 0, 4, h);
    }
    for (let y = 0; y < h; y += 4) {
      ctx.fillStyle = 'rgba(90,70,50,0.08)'; ctx.fillRect(0, y, w, 1);
    }
    stains(ctx, w, h, rng, 7, 'rgba(80,60,40,0.3)');
  });
}

export function clockTexture() {
  return canvasTex('clockface', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f6ecd2'; ctx.beginPath(); ctx.arc(128, 128, 124, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(128, 128, 116, 0, 7); ctx.stroke();
    ctx.fillStyle = '#33404c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 34px Georgia, serif';
    const nums = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    nums.forEach((n, i) => {
      const a = i / 12 * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(n, 128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88);
    });
    ctx.strokeStyle = '#22303c'; ctx.lineCap = 'round';
    ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + 52, 128 - 34); ctx.stroke();
    ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 - 14, 128 - 84); ctx.stroke();
    ctx.fillStyle = '#b95a35'; ctx.beginPath(); ctx.arc(128, 128, 11, 0, 7); ctx.fill();
  }, false);
}

export function stripesTexture(a, b, seed = 1) {
  return canvasTex(`stripes-${a}-${b}`, 128, 256, (ctx, w, h) => {
    const rng = seeded(seed);
    for (let y = 0, i = 0; y < h; y += 42, i++) {
      ctx.fillStyle = i % 2 ? hex(a) : hex(b); ctx.fillRect(0, y, w, 42);
    }
    stains(ctx, w, h, rng, 16, 'rgba(70,60,48,0.4)');
    grain(ctx, w, h, rng, 900, 0.14);
  });
}

export function leafTexture(colour, seed) {
  return canvasTex(`leaf-${colour}-${seed % 5}`, 256, 256, (ctx, w, h) => {
    const rng = seeded(seed * 31);
    ctx.fillStyle = shade(colour, 0.45); ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      ctx.save();
      ctx.translate(rng() * w, rng() * h); ctx.rotate(rng() * 6.3);
      ctx.fillStyle = shade(colour, range(rng, 0.7, 1.75));
      ctx.beginPath(); ctx.ellipse(0, 0, 5 + rng() * 10, 3 + rng() * 5, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
  });
}

export function fabricTexture(colour, seed = 1) {
  return canvasTex(`fabric-${colour}-${seed % 4}`, 192, 192, (ctx, w, h) => {
    const rng = seeded(seed * 131 + colour % 997);
    ctx.fillStyle = hex(colour); ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = y % 6 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.10)';
      ctx.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += 3) {
      ctx.fillStyle = x % 6 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.07)';
      ctx.fillRect(x, 0, 1, h);
    }
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = shade(colour, range(rng, 0.8, 1.16));
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.ellipse(rng() * w, rng() * h, 12 + rng() * 36, 8 + rng() * 24, rng() * 3, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    grain(ctx, w, h, rng, 1400, 0.14);
  });
}

export function material(map, opts = {}) {
  return new THREE.MeshStandardMaterial({
    map, roughness: opts.roughness ?? 0.85, metalness: opts.metalness ?? 0,
    bumpMap: opts.bump === false ? null : map, bumpScale: opts.bumpScale ?? 0.22,
    color: opts.color ?? 0xffffff, emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: !!opts.transparent, opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  });
}
export const plain = (colour, roughness = 0.8, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color: colour, roughness, metalness });
