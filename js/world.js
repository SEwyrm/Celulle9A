// Construction de la maison : murs, meubles, décor, objets.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DRAWINGS, drawChild } from './story.js';

export const CELL = 4.2;
export const WALL_H = 3.3;
const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];

/* ---------- matériaux ---------- */
const loader = new THREE.TextureLoader();
let M;
function tex(url, color) {
  const t = loader.load(new URL(`../assets/tex/${url}`, import.meta.url).href);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const std = (o) => new THREE.MeshStandardMaterial(o);
function textured(name, tile, extra = {}, hasRough = false) {
  const m = std({ map: tex(`${name}.jpg`, true), roughness: 0.85, ...extra });
  if (name !== 'fabric') m.normalMap = tex(`${name}_n.jpg`);
  if (hasRough) { m.roughnessMap = tex(`${name}_r.jpg`); m.roughness = 1; }
  m.userData.tile = tile;
  return m;
}
function decal(map, opacity = 1) {
  return std({ map, transparent: true, depthWrite: false, opacity, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -4 });
}
export function materials() {
  if (M) return M;
  M = {
    floor: textured('floor', 3, {}, true),
    plank: textured('plank', 1.8, {}, true),
    dark: textured('dark', 1.4, { roughness: 0.6 }, true),
    paper1: textured('paper1', 2.2),
    paper2: textured('paper2', 2.2),
    plaster: textured('plaster', 4),
    brick: textured('brick', 2.4),
    fabric: textured('fabric', 1.5, { roughness: 1 }),
    brass: std({ color: 0x8d7440, metalness: 0.85, roughness: 0.38 }),
    iron: std({ color: 0x26262a, metalness: 0.8, roughness: 0.55 }),
    black: std({ color: 0x050404, roughness: 1 }),
    void: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    wax: std({ color: 0xcfc2a0, roughness: 0.6, emissive: 0x2a1c08 }),
    flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.8) }),
    porcelain: std({ color: 0xd9d3c4, roughness: 0.25 }),
    paperItem: std({ color: 0xb4a888, roughness: 0.9, emissive: 0x0e0c08 }),
    curtain: std({ color: 0x3a1114, roughness: 0.95, side: THREE.DoubleSide }),
    blood1: decal(tex('blood1.png', true)),
    blood2: decal(tex('blood2.png', true)),
    hands: decal(tex('hands.png', true)),
    blob: new THREE.MeshBasicMaterial({ map: tex('blob.png', true), transparent: true, depthWrite: false }),
    ao: new THREE.MeshBasicMaterial({ map: aoTexture(), transparent: true, depthWrite: false }),
  };
  return M;
}
function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function aoTexture() {
  return canvas(4, 64, (g) => {
    const gr = g.createLinearGradient(0, 64, 0, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(0.35, 'rgba(0,0,0,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  });
}
const writingTex = (text) => canvas(1024, 256, (g) => {
  let size = 150;
  do { g.font = `${size}px "Caveat", cursive`; size -= 6; } while (g.measureText(text).width > 960);
  g.fillStyle = 'rgba(78,6,4,0.95)'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 512, 110);
  const w = g.measureText(text).width;
  for (let i = 0; i < 14; i++) {
    const x = 512 - w / 2 + Math.random() * w;
    g.fillRect(x, 118 + Math.random() * 20, 2 + Math.random() * 3, 20 + Math.random() * 100);
  }
});
const portraitTex = (seed) => canvas(256, 320, (g) => {
  const bg = g.createRadialGradient(128, 130, 10, 128, 160, 220);
  bg.addColorStop(0, '#6b5a40'); bg.addColorStop(1, '#17110b');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 320);
  g.filter = 'blur(2px)';
  const child = seed % 3 === 1;
  g.fillStyle = ['#1d1a1c', '#2a1c1a', '#1a2024'][seed % 3];
  g.beginPath(); g.ellipse(128, 320, child ? 66 : 88, child ? 110 : 135, 0, 0, 7); g.fill();
  g.fillStyle = '#a8927a'; g.beginPath(); g.ellipse(128, child ? 165 : 135, child ? 38 : 40, child ? 46 : 54, 0, 0, 7); g.fill();
  g.fillStyle = '#1b120d'; g.beginPath(); g.ellipse(128, child ? 135 : 100, child ? 50 : 48, child ? 30 : 34, 0, 3.14, 6.29); g.fill();
  // les yeux ont été grattés
  g.filter = 'none';
  g.strokeStyle = 'rgba(20,8,4,0.8)'; g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = (child ? 158 : 126) + Math.random() * 16;
    g.beginPath(); g.moveTo(98 + Math.random() * 14, y); g.lineTo(144 + Math.random() * 14, y + Math.random() * 10 - 5); g.stroke();
  }
});
const nightTex = () => canvas(128, 192, (g) => {
  const s = g.createLinearGradient(0, 0, 0, 192);
  s.addColorStop(0, '#1a2a44'); s.addColorStop(1, '#3c5070');
  g.fillStyle = s; g.fillRect(0, 0, 128, 192);
  g.fillStyle = 'rgba(220,230,255,0.9)'; g.beginPath(); g.arc(88, 38, 12, 0, 7); g.fill();
  g.strokeStyle = '#05070b'; g.lineWidth = 5;
  const branch = (x, y, a, l, w) => {
    if (l < 6) return;
    const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l;
    g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
    branch(nx, ny, a - 0.4 - Math.random() * 0.3, l * 0.75, w * 0.65);
    branch(nx, ny, a + 0.3 + Math.random() * 0.3, l * 0.7, w * 0.65);
  };
  branch(12, 192, -1.35, 52, 8);
});
const clockTex = () => canvas(256, 256, (g) => {
  g.fillStyle = '#d6ccb0'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.fillStyle = '#1c140d'; g.font = '26px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => {
    const a = i * Math.PI / 6; g.fillText(n, 128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100);
  });
  const hand = (turn, len, w) => {
    g.strokeStyle = '#140d08'; g.lineWidth = w; g.lineCap = 'round';
    g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(turn * 6.2832) * len, 128 - Math.cos(turn * 6.2832) * len); g.stroke();
  };
  hand((9 + 40 / 60) / 12, 56, 9); // 9 h 40
  hand(40 / 60, 82, 5);
});

// gouttes qui coulent sur les vitres
const rainTex = () => {
  const t = canvas(128, 256, (g) => {
    for (let i = 0; i < 130; i++) {
      const x = Math.random() * 128, y = Math.random() * 256, l = 6 + Math.random() * 26;
      const gr = g.createLinearGradient(0, y, 0, y + l);
      gr.addColorStop(0, 'rgba(190,210,240,0)'); gr.addColorStop(1, `rgba(200,220,250,${0.25 + Math.random() * 0.5})`);
      g.fillStyle = gr; g.fillRect(x, y, 1.2, l);
    }
  });
  t.wrapT = THREE.RepeatWrapping;
  return t;
};

/* ---------- construction ---------- */
export function buildLevel(cfg, seed = 1) {
  const m = materials();
  let s = seed * 7919 + 17;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const grid = cfg.grid, rows = grid.length, cols = grid[0].length;
  const halfW = cols * CELL / 2, halfH = rows * CELL / 2;
  const at = (r, c) => (grid[r] && grid[r][c]) || '#';
  const center = (r, c) => new THREE.Vector3(c * CELL - halfW + CELL / 2, 0, r * CELL - halfH + CELL / 2);
  const cellOf = (x, z) => [Math.floor((z + halfH) / CELL), Math.floor((x + halfW) / CELL)];
  const group = new THREE.Group();
  const own = []; // ressources propres à ce niveau
  const world = {
    group, grid, rows, cols, at, center, cellOf,
    colliders: [], things: [], wardrobes: [], lights: [], knocks: [], open: [],
    windows: [], doors: [], chair: null, rain: null, night: null,
    start: null, monsterStart: null, exit: null,
  };
  const buckets = new Map();
  const put = (mat, geo) => {
    let g = geo.index ? geo.toNonIndexed() : geo;
    const tile = mat.userData.tile;
    if (tile) {
      const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
        if (ay > ax && ay > az) uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
        else if (ax > az) uv.setXY(i, p.getZ(i) / tile, p.getY(i) / tile);
        else uv.setXY(i, p.getX(i) / tile, p.getY(i) / tile);
      }
    }
    if (!buckets.has(mat)) buckets.set(mat, []);
    buckets.get(mat).push(g);
  };
  const ownMat = (mat) => { own.push(mat); if (mat.map) own.push(mat.map); return mat; };

  // Repère local d'un mur : x le long du mur, y la hauteur, z la distance au mur.
  const wallFrame = (r, c, d) => {
    const p = center(r, c);
    return new THREE.Matrix4().makeRotationY(Math.atan2(-d[0], -d[1]))
      .setPosition(p.x + d[0] * CELL / 2, 0, p.z + d[1] * CELL / 2);
  };
  const local = (frame, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(frame);
  const box = (frame, mat, w, h, d, x, y, z, round = 0) => {
    const g = round ? new RoundedBoxGeometry(w, h, d, 2, round) : new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z).applyMatrix4(frame); put(mat, g);
  };
  const cyl = (frame, mat, r1, r2, h, x, y, z, seg = 14) => {
    const g = new THREE.CylinderGeometry(r1, r2, h, seg);
    g.translate(x, y, z).applyMatrix4(frame); put(mat, g);
  };
  const plane = (frame, mat, w, h, x, y, z, roll = 0) => {
    const g = new THREE.PlaneGeometry(w, h);
    if (roll) g.rotateZ(roll);
    g.translate(x, y, z).applyMatrix4(frame); put(mat, g);
  };
  const flat = (frame, mat, w, h, x, y, z, turn = 0) => {
    const g = new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2);
    g.rotateY(turn).translate(x, y, z).applyMatrix4(frame); put(mat, g);
  };
  const solid = (frame, w, d, x = 0) => {
    const a = local(frame, x - w / 2, 0, 0), b = local(frame, x + w / 2, 0, d);
    world.colliders.push({ minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) });
    flat(frame, m.blob, w * 1.5, d * 1.8, x, 0.012, d / 2);
  };
  const thing = (o) => { world.things.push(o); return o; };
  const mesh = (geo, mat, parent = group) => {
    const o = new THREE.Mesh(geo, mat);
    o.castShadow = o.receiveShadow = true;
    parent.add(o); own.push(geo);
    return o;
  };

  /* sol, plafond, murs */
  const I = new THREE.Matrix4();
  const used = new Set();
  const faceKey = (r, c, d) => `${r},${c},${d[0]},${d[1]}`;
  const lowerH = 1.05;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (at(r, c) === '#') {
      const p = center(r, c);
      world.colliders.push({ minX: p.x - CELL / 2, maxX: p.x + CELL / 2, minZ: p.z - CELL / 2, maxZ: p.z + CELL / 2 });
      continue;
    }
    const p = center(r, c);
    world.open.push([r, c]);
    flat(I, m.floor, CELL, CELL, p.x, 0, p.z);
    put(m[cfg.ceil], new THREE.PlaneGeometry(CELL, CELL).rotateX(Math.PI / 2).translate(p.x, WALL_H, p.z));
    box(I, m.dark, CELL, 0.2, 0.24, p.x, WALL_H - 0.1, p.z - CELL / 4);
    box(I, m.dark, CELL, 0.2, 0.24, p.x, WALL_H - 0.1, p.z + CELL / 4);
    for (const d of DIRS) {
      if (at(r + d[1], c + d[0]) !== '#') continue;
      const f = wallFrame(r, c, d);
      if (at(r, c) === 'E' && d[1] === 1) { // le mur de sortie laisse la place de la porte
        const side = (CELL - 1.6) / 2;
        for (const x of [-0.8 - side / 2, 0.8 + side / 2]) plane(f, m[cfg.walls], side, WALL_H, x, WALL_H / 2, 0);
        plane(f, m[cfg.walls], 1.6, WALL_H - 2.5, 0, 2.5 + (WALL_H - 2.5) / 2, 0);
        continue;
      }
      if (cfg.lower) {
        plane(f, m[cfg.lower], CELL, lowerH, 0, lowerH / 2, 0);
        plane(f, m[cfg.walls], CELL, WALL_H - lowerH, 0, lowerH + (WALL_H - lowerH) / 2, 0);
        box(f, m.dark, CELL, 0.07, 0.07, 0, lowerH, 0.03);
        box(f, m.dark, CELL, 0.16, 0.05, 0, 0.08, 0.025);
        box(f, m.dark, CELL, 0.13, 0.1, 0, WALL_H - 0.065, 0.05);
      } else {
        plane(f, m[cfg.walls], CELL, WALL_H, 0, WALL_H / 2, 0);
        for (const x of [-CELL / 2 + 0.09, CELL / 2 - 0.09]) box(f, m.dark, 0.18, WALL_H, 0.12, x, WALL_H / 2, 0.06);
      }
      flat(f, m.ao, CELL, 0.6, 0, 0.008, 0.3, Math.PI);
      plane(f, m.ao, CELL, 0.55, 0, 0.275, 0.056);
      plane(f, m.ao, CELL, 0.5, 0, WALL_H - 0.25, 0.012, Math.PI);
    }
  }

  const wallsOf = (r, c) => DIRS.filter((d) => at(r + d[1], c + d[0]) === '#' && !used.has(faceKey(r, c, d)));
  // Choisit un mur libre ; s'il n'y en a pas, le meuble est adossé à un côté libre.
  const takeWall = (r, c) => {
    const free = wallsOf(r, c);
    const d = free.length ? free[Math.floor(rnd() * free.length)] : DIRS[0];
    used.add(faceKey(r, c, d));
    return d;
  };

  const candle = (frame, x, y, z) => {
    cyl(frame, m.brass, 0.07, 0.09, 0.03, x, y + 0.015, z);
    cyl(frame, m.wax, 0.028, 0.032, 0.17, x, y + 0.115, z, 8);
    const fl = new THREE.SphereGeometry(0.018, 8, 8).scale(1, 2.2, 1).translate(x, y + 0.245, z).applyMatrix4(frame);
    put(m.flame, fl);
    world.lights.push({ pos: local(frame, x, y + 0.36, z + 0.1), color: 0xff9540, power: 3.2, range: 7, flicker: 1 });
  };
  const sideTable = (frame) => {
    box(frame, m.dark, 0.85, 0.06, 0.5, 0, 0.78, 0.32, 0.015);
    for (const x of [-0.37, 0.37]) for (const z of [0.12, 0.52]) cyl(frame, m.dark, 0.032, 0.02, 0.76, x, 0.38, z, 8);
    box(frame, m.dark, 0.75, 0.13, 0.4, 0, 0.68, 0.32);
    cyl(frame, m.brass, 0.022, 0.022, 0.03, 0, 0.68, 0.535, 8);
    solid(frame, 0.95, 0.6);
  };

  /* contenu des cases */
  let noteIdx = 0, drawIdx = 0;
  for (const [r, c] of world.open) {
    const ch = grid[r][c], p = center(r, c);
    if (ch === 'P') world.start = p.clone();
    else if (ch === 'M') world.monsterStart = p.clone();
    else if (ch === 'E') buildExit(r, c);
    else if (ch === 'S') {
      const g = new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2).rotateY(rnd() * 6).translate(p.x, 0.016, p.z);
      put(m.blood2, g);
    } else if (ch === 'L') {
      const d = takeWall(r, c), f = wallFrame(r, c, d);
      const wg = new THREE.Group(); group.add(wg);
      const part = (w, h, dp, x, y, z, mat = m.dark) => {
        const geo = new RoundedBoxGeometry(w, h, dp, 1, 0.012).translate(x, y, z).applyMatrix4(f);
        const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.2, uv.getY(i) * h / 1.2);
        return mesh(geo, mat, wg);
      };
      part(1.5, 2.3, 0.8, 0, 1.22, 0.43);
      part(1.66, 0.12, 0.92, 0, 2.43, 0.46);
      part(1.6, 0.12, 0.86, 0, 0.06, 0.45);
      for (const x of [-0.36, 0.36]) {
        part(0.68, 2.06, 0.04, x, 1.22, 0.845);
        part(0.48, 0.7, 0.025, x, 0.67, 0.872);
        for (let i = 0; i < 6; i++) part(0.46, 0.028, 0.02, x, 1.42 + i * 0.11, 0.87, m.black);
        part(0.035, 0.12, 0.05, x > 0 ? 0.08 : -0.08, 1.16, 0.89, m.brass);
      }
      solid(f, 1.65, 0.9);
      const w = thing({ type: 'wardrobe', pos: local(f, 0, 1.3, 0.9), group: wg, inside: local(f, 0, 0, 0.45), front: local(f, 0, 0, 1.6), yaw: Math.atan2(d[0], d[1]) });
      world.wardrobes.push(w);
    } else if (ch === 'T') {
      const f = wallFrame(r, c, takeWall(r, c));
      box(f, m.dark, 2.25, 0.26, 1.2, 0, 0.36, 0.64, 0.03);
      box(f, m.fabric, 2.1, 0.22, 1.12, 0, 0.59, 0.64, 0.1);
      box(f, m.fabric, 1.45, 0.07, 1.2, 0.33, 0.71, 0.65, 0.03);
      box(f, m.porcelain, 0.42, 0.15, 0.7, -0.78, 0.76, 0.6, 0.075);
      box(f, m.dark, 0.09, 1.25, 1.25, -1.16, 0.63, 0.64, 0.03);
      box(f, m.dark, 0.09, 0.8, 1.25, 1.16, 0.4, 0.64, 0.03);
      plane(f, m.blood2, 1.1, 0.9, 0.2, 1.0, 0.004);
      flat(f, m.blood2, 0.8, 0.8, 0.25, 0.752, 0.7, 1);
      solid(f, 2.4, 1.28);
    } else if (ch === 'C') {
      const f = wallFrame(r, c, takeWall(r, c));
      box(f, m.plank, 1.2, 0.55, 0.62, 0, 0.29, 0.36, 0.02);
      const lid = new THREE.CylinderGeometry(0.31, 0.31, 1.2, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.57, 0.36).applyMatrix4(f);
      put(m.plank, lid);
      for (const x of [-0.45, 0.45]) box(f, m.iron, 0.07, 0.58, 0.64, x, 0.29, 0.36);
      box(f, m.brass, 0.11, 0.14, 0.03, 0, 0.45, 0.68);
      solid(f, 1.3, 0.7);
    } else if (ch === 'K') {
      const f = wallFrame(r, c, takeWall(r, c));
      sideTable(f);
      candle(f, -0.2, 0.81, 0.3); candle(f, 0.17, 0.81, 0.36);
    } else if (ch === 'F' || ch === 'B' || ch === 'N') {
      const f = wallFrame(r, c, takeWall(r, c));
      sideTable(f);
      const g = new THREE.Group(); g.applyMatrix4(f); group.add(g);
      const add = (geo, mat, x, y, z) => { const o = mesh(geo, mat, g); o.position.set(x, y, z); return o; };
      const t = { type: ch === 'F' ? 'fuse' : ch === 'B' ? 'battery' : 'note', obj: g, pos: local(f, 0, 0.9, 0.35) };
      if (ch === 'F') {
        add(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 12).rotateZ(Math.PI / 2), m.porcelain, 0, 0.86, 0.34);
        for (const x of [-0.09, 0.09]) add(new THREE.CylinderGeometry(0.05, 0.05, 0.045, 12).rotateZ(Math.PI / 2), m.brass, x, 0.86, 0.34);
      } else if (ch === 'B') {
        for (const x of [-0.05, 0.05]) {
          add(new THREE.CylinderGeometry(0.038, 0.038, 0.14, 12), m.iron, x, 0.88, 0.34);
          add(new THREE.CylinderGeometry(0.016, 0.016, 0.025, 8), m.brass, x, 0.96, 0.34);
        }
      } else {
        add(new THREE.BoxGeometry(0.3, 0.004, 0.4), m.paperItem, 0, 0.815, 0.32).rotation.y = rnd() * 0.8 - 0.4;
        t.text = cfg.notes[noteIdx++ % cfg.notes.length];
      }
      thing(t);
      if (rnd() > 0.5) candle(f, 0.3, 0.81, 0.2);
    } else if (ch === 'H') {
      const f = wallFrame(r, c, takeWall(r, c));
      box(f, m.dark, 0.66, 0.25, 0.4, 0, 0.125, 0.22, 0.02);
      box(f, m.dark, 0.5, 1.45, 0.3, 0, 0.97, 0.17, 0.015);
      box(f, m.black, 0.28, 0.9, 0.01, 0, 0.95, 0.325);
      cyl(f, m.brass, 0.008, 0.008, 0.6, 0, 1.03, 0.335, 6);
      box(f, m.brass, 0.15, 0.15, 0.02, 0, 0.7, 0.34, 0.009);
      box(f, m.dark, 0.66, 0.66, 0.38, 0, 2.02, 0.21, 0.03);
      box(f, m.dark, 0.76, 0.09, 0.44, 0, 2.39, 0.24, 0.02);
      const face = mesh(new THREE.CircleGeometry(0.27, 40), ownMat(std({ map: clockTex(), color: 0x9c968a, roughness: 0.5 })));
      face.applyMatrix4(f.clone().multiply(new THREE.Matrix4().makeTranslation(0, 2.02, 0.405)));
      solid(f, 0.75, 0.46);
      thing({ type: 'clock', pos: local(f, 0, 1.9, 0.45) });
    } else if (ch === 'D') {
      const f = wallFrame(r, c, takeWall(r, c));
      const data = DRAWINGS[drawIdx++ % DRAWINGS.length];
      const cv = drawChild(data);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; own.push(t);
      const o = mesh(new THREE.PlaneGeometry(0.85, 0.64), ownMat(std({ map: t, roughness: 0.9, color: 0xb8b4ac })));
      o.applyMatrix4(f.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.6, 0.07)));
      thing({ type: 'drawing', pos: local(f, 0, 1.6, 0.1), canvas: cv });
    }
  }

  function buildExit(r, c) {
    const d = [0, 1], f = wallFrame(r, c, d);
    used.add(faceKey(r, c, d));
    for (const x of [-0.82, 0.82]) box(f, m.dark, 0.16, 2.55, 0.16, x, 1.275, 0.06);
    box(f, m.dark, 1.82, 0.18, 0.18, 0, 2.55, 0.07);
    plane(f, m.black, 1.5, 2.5, 0, 1.25, 0.004);
    const hinge = new THREE.Group(); hinge.applyMatrix4(f); group.add(hinge);
    const pivot = new THREE.Group(); pivot.position.set(-0.73, 0, 0.09); hinge.add(pivot);
    const part = (w, h, dp, x, y, z, mat) => { const o = mesh(new RoundedBoxGeometry(w, h, dp, 1, 0.01), mat, pivot); o.position.set(x, y, z); return o; };
    part(1.46, 2.46, 0.09, 0.73, 1.23, 0, m.plank);
    for (const x of [0.4, 1.06]) for (const [y, h] of [[0.62, 0.8], [1.78, 0.95]]) part(0.48, h, 0.03, x, y, 0.055, m.dark);
    part(0.09, 0.09, 0.09, 1.3, 1.15, 0.09, m.brass);
    const panel = mesh(new RoundedBoxGeometry(0.34, 0.46, 0.09, 1, 0.01), m.iron, hinge);
    panel.position.set(1.25, 1.35, 0.06);
    if (cfg.lock.type === 'code') for (let i = 0; i < 12; i++) {
      const b = mesh(new THREE.BoxGeometry(0.06, 0.06, 0.02), m.brass, hinge);
      b.position.set(1.17 + (i % 3) * 0.08, 1.48 - Math.floor(i / 3) * 0.085, 0.115);
    }
    const bulb = mesh(new THREE.SphereGeometry(0.035, 12, 12), ownMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.1, 0.05) })), hinge);
    bulb.position.set(1.25, 1.66, 0.08);
    solid(f, 2.0, 0.2);
    const lamp = { pos: local(f, 0, 2.75, 0.6), color: 0xff3a24, power: 2.2, range: 6 };
    world.lights.push(lamp);
    world.exit = { pivot, bulb, lamp, pos: local(f, 0, 1.3, 0.3), front: local(f, 0, 0, 1) };
    thing({ type: 'door', pos: local(f, 0, 1.3, 0.2) });
    thing({ type: 'panel', pos: local(f, 1.25, 1.35, 0.15) });
    world.knocks.push({ pos: local(f, 0, 1.4, 0), shake: pivot });
  }

  /* décor sur les murs restants */
  const faces = [];
  for (const [r, c] of world.open) for (const d of wallsOf(r, c)) faces.push([r, c, d]);
  for (let i = faces.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [faces[i], faces[j]] = [faces[j], faces[i]]; }
  const isOuter = ([r, c, d]) => { const y = r + d[1], x = c + d[0]; return y <= 0 || x <= 0 || y >= rows - 1 || x >= cols - 1; };
  const takeFace = (pred = () => true) => { const i = faces.findIndex(pred); return i < 0 ? null : faces.splice(i, 1)[0]; };
  const night = ownMat(new THREE.MeshBasicMaterial({ map: nightTex(), color: new THREE.Color(1.5, 1.6, 1.9) }));
  const streaks = rainTex();
  const glass = ownMat(new THREE.MeshBasicMaterial({ map: streaks, transparent: true, depthWrite: false, opacity: 0.6 }));
  world.rain = streaks; world.night = night;
  for (let i = 0; i < 5; i++) {
    const face = takeFace(isOuter); if (!face) break;
    const f = wallFrame(...face);
    plane(f, night, 1.0, 1.5, 0, 1.85, 0.015);
    plane(f, glass, 1.0, 1.5, 0, 1.85, 0.023);
    world.windows.push({ pos: local(f, 0, 1.85, 0.3), figure: local(f, 0, 1.78, 0.019), yaw: Math.atan2(-face[2][0], -face[2][1]), normal: new THREE.Vector3(-face[2][0], 0, -face[2][1]) });
    for (const x of [-0.53, 0, 0.53]) box(f, m.dark, x ? 0.09 : 0.04, 1.62, 0.07, x, 1.85, 0.045);
    for (const y of [1.08, 1.85, 2.62]) box(f, m.dark, 1.16, y === 1.85 ? 0.04 : 0.09, 0.09, 0, y, 0.05);
    for (const side of [-1, 1]) {
      const g = new THREE.PlaneGeometry(0.42, 2.1, 14, 6), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(p.getX(k) * 42) * 0.035 + (p.getY(k) < -0.9 ? rnd() * 0.04 : 0));
      g.computeVertexNormals(); g.translate(side * 0.74, 1.68, 0.14).applyMatrix4(f); put(m.curtain, g);
    }
    cyl(f.clone().multiply(new THREE.Matrix4().makeTranslation(0, 2.76, 0.14)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)), m.iron, 0.02, 0.02, 2.1, 0, 0, 0, 8);
    world.lights.push({ pos: local(f, 0, 1.9, 0.9), color: 0x6f8fd0, power: 2.6, range: 7, window: true });
    world.knocks.push({ pos: local(f, 0, 1.8, 0) });
  }
  const seat = takeFace(([r, c]) => grid[r][c] === '.');
  if (seat) buildChair(wallFrame(...seat));
  cfg.writings.forEach((text) => {
    const face = takeFace(); if (!face) return;
    plane(wallFrame(...face), ownMat(decal(writingTex(text))), 2.7, 0.68, 0, 1.85, 0.02, rnd() * 0.12 - 0.06);
  });
  for (let i = 0; i < 4; i++) {
    const face = takeFace(); if (!face) break;
    plane(wallFrame(...face), i < 2 ? m.hands : m.blood1, 1.5, 1.7, rnd() - 0.5, 1.5, 0.018 + i * 0.001, rnd() * 0.3 - 0.15);
  }
  for (let i = 0; i < 7; i++) {
    const face = takeFace(); if (!face) break;
    const f = wallFrame(...face), x = rnd() * 1.2 - 0.6, tilt = rnd() * 0.14 - 0.07;
    const fr = f.clone().multiply(new THREE.Matrix4().makeTranslation(x, 1.9, 0)).multiply(new THREE.Matrix4().makeRotationZ(tilt));
    box(fr, m.brass, 0.72, 0.88, 0.05, 0, 0, 0.028, 0.015);
    plane(fr, ownMat(std({ map: portraitTex(i + seed), roughness: 0.5 })), 0.6, 0.76, 0, 0, 0.056);
  }
  for (let i = 0; i < 3; i++) {
    const face = takeFace(); if (!face) break;
    const f = wallFrame(...face);
    plane(f, m.void, 1.08, 2.32, 0, 1.16, 0.07);
    for (const x of [-0.6, 0.6]) box(f, m.dark, 0.12, 2.42, 0.15, x, 1.21, 0.075);
    box(f, m.dark, 1.32, 0.12, 0.15, 0, 2.38, 0.075);
    const hinge = new THREE.Group(); hinge.applyMatrix4(f); group.add(hinge);
    const pivot = new THREE.Group(); pivot.position.set(-0.53, 0, 0.115); hinge.add(pivot);
    const part = (w, h, d, x, y, z, mat) => {
      const geo = new RoundedBoxGeometry(w, h, d, 1, 0.01), uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 1.2, uv.getY(k) * h / 1.2);
      mesh(geo, mat, pivot).position.set(x, y, z);
    };
    part(1.05, 2.3, 0.07, 0.53, 1.16, 0, m.dark);
    for (const [y, h] of [[0.65, 0.75], [1.72, 0.9]]) part(0.7, h, 0.03, 0.53, y, 0.045, m.plank);
    part(0.07, 0.07, 0.08, 0.92, 1.1, 0.08, m.brass);
    const pos = local(f, 0, 1.4, 0.15);
    world.doors.push({ pos, pivot, normal: new THREE.Vector3(-face[2][0], 0, -face[2][1]) });
    world.knocks.push({ pos, shake: pivot });
  }

  function buildChair(f) {
    const hinge = new THREE.Group(); hinge.applyMatrix4(f); group.add(hinge);
    const base = new THREE.Group(); base.position.set(0, 0, 0.75); hinge.add(base);
    const chair = new THREE.Group(); base.add(chair);
    const part = (geo, x, y, z, mat = m.dark, rx = 0) => { const o = mesh(geo, mat, chair); o.position.set(x, y, z); o.rotation.x = rx; return o; };
    const bar = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    for (const x of [-0.27, 0.27]) {
      const arc = 0.9, R = 1.1;
      part(new THREE.TorusGeometry(R, 0.025, 6, 24, arc).rotateZ(-Math.PI / 2 - arc / 2).translate(0, R, 0).rotateY(Math.PI / 2), x, 0.025, 0);
      part(bar(0.045, 0.42, 0.045), x, 0.27, 0.2);
      part(bar(0.045, 1.2, 0.045), x, 0.66, -0.25, m.dark, -0.14);
      part(bar(0.07, 0.035, 0.52), x, 0.69, -0.02);
      part(bar(0.035, 0.22, 0.035), x, 0.57, 0.2);
    }
    part(bar(0.6, 0.05, 0.52), 0, 0.46, 0);
    part(bar(0.6, 0.12, 0.035), 0, 1.2, -0.325, m.dark, -0.14);
    for (const x of [-0.13, 0, 0.13]) part(bar(0.06, 0.68, 0.02), x, 0.83, -0.275, m.dark, -0.14);
    // une poupée de chiffon, assise
    part(new THREE.ConeGeometry(0.13, 0.3, 12), 0.02, 0.63, -0.1, m.curtain);
    part(new THREE.SphereGeometry(0.085, 16, 12), 0.02, 0.84, -0.09, m.fabric).rotation.z = 0.35;
    for (const x of [-0.012, 0.052]) part(new THREE.SphereGeometry(0.011, 8, 8), x, 0.855, -0.01, m.black);
    for (const x of [-0.06, 0.09]) part(bar(0.045, 0.045, 0.2), x, 0.505, 0.06, m.fabric);
    solid(f, 0.8, 1.15);
    world.chair = { group: chair, pos: local(f, 0, 0.9, 0.75) };
  }

  for (const [mat, list] of buckets) {
    const geo = mergeGeometries(list);
    list.forEach((g) => g.dispose());
    const o = new THREE.Mesh(geo, mat);
    const soft = mat.transparent || mat === m.flame;
    o.receiveShadow = !soft;
    o.castShadow = !soft && mat !== m.floor && mat !== night;
    group.add(o); own.push(geo);
  }
  world.dispose = () => own.forEach((x) => x.dispose());
  return world;
}
