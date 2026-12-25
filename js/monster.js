// Elle : la mère qui cherche toujours. Modèle et comportement.
import * as THREE from 'three';
import { CELL } from './world.js';

export function createMonster() {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const skin = std({ color: 0x756c66, roughness: 0.7 });
  const dress = std({ color: 0x2b2824, roughness: 0.95, side: THREE.DoubleSide });
  const hair = std({ color: 0x040303, roughness: 1 });
  const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.7) });
  const add = (geo, mat, parent = body, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o;
  };
  const limb = (parent, a, b, r1, r2, mat) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const o = add(new THREE.CylinderGeometry(r2, r1, dir.length(), 10), mat, parent);
    o.position.copy(a).addScaledVector(dir, 0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return o;
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // robe longue, plissée et déchirée
  const profile = [[0.42, 0.06], [0.34, 0.45], [0.22, 0.95], [0.15, 1.2], [0.19, 1.45], [0.22, 1.6], [0.08, 1.72]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const robe = new THREE.LatheGeometry(profile, 44);
  const p = robe.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    const fold = 1 + Math.sin(a * 11 + y * 2) * 0.09 * (1.7 - y);
    p.setX(i, x * fold); p.setZ(i, z * fold * 0.82);
    if (y < 0.1) p.setY(i, 0.04 + Math.abs(Math.sin(a * 7) * Math.sin(a * 3)) * 0.28);
  }
  robe.computeVertexNormals();
  add(robe, dress);
  limb(body, V(0, 1.68, 0), V(0, 1.9, 0.05), 0.055, 0.045, skin);

  const head = new THREE.Group(); head.position.set(0, 2.0, 0.07); body.add(head);
  // visage sculpté et peint point par point, bouche fermée puis hurlante
  const faceMat = std({ vertexColors: true, roughness: 0.5 });
  const calm = faceGeometry(0), scream = faceGeometry(1);
  const face = add(calm, faceMat, head);
  for (const x of [-0.043, 0.043]) add(new THREE.SphereGeometry(0.0032, 8, 8), eye, head, x, 0.022, 0.116);

  // cheveux : mèches fines ; celles de devant s'écartent quand elle t'attrape
  const veil = new THREE.Group(); head.add(veil);
  let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 170; i++) {
    const a = rnd() * Math.PI * 2;
    const front = Math.cos(a) > 0.55, side = Math.sin(a);
    if (front && side > -0.15 && rnd() < 0.72) continue; // un œil reste visible
    const len = 0.35 + rnd() * 0.55;
    const top = V(Math.sin(a) * 0.05, 0.17, Math.cos(a) * 0.05);
    const mid = V(Math.sin(a) * 0.15, 0.08, Math.cos(a) * 0.165);
    const end = V(Math.sin(a) * (0.16 + rnd() * 0.08), -len, Math.cos(a) * (0.15 + rnd() * 0.07));
    const curve = new THREE.CatmullRomCurve3([top, mid, V(mid.x * 1.08, -0.12, mid.z * 1.05), end]);
    add(new THREE.TubeGeometry(curve, 10, 0.005 + rnd() * 0.005, 4), hair, front && rnd() < 0.85 ? veil : head);
  }

  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group(); arm.position.set(side * 0.2, 1.57, 0); body.add(arm);
    const elbow = V(side * 0.1, -0.5, 0.02), wrist = V(side * 0.12, -1.02, 0.14);
    limb(arm, V(0, 0, 0), elbow, 0.05, 0.035, dress);
    limb(arm, elbow, wrist, 0.03, 0.02, skin);
    add(new THREE.SphereGeometry(0.035, 10, 8), skin, arm, wrist.x, wrist.y - 0.03, wrist.z).scale.set(0.8, 1.2, 0.5);
    for (let i = 0; i < 4; i++) {
      const base = V(wrist.x + (i - 1.5) * 0.019, wrist.y - 0.06, wrist.z);
      const k = V(base.x + (i - 1.5) * 0.012, base.y - 0.1, base.z + 0.02);
      limb(arm, base, k, 0.009, 0.007, skin);
      limb(arm, k, V(k.x, k.y - 0.09, k.z + 0.06), 0.007, 0.002, skin);
    }
    return arm;
  });

  const open = (on) => { face.geometry = on ? scream : calm; veil.visible = !on; };
  return { root, body, head, open, arms };
}

function faceGeometry(open) {
  const geo = new THREE.SphereGeometry(1, 128, 96);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3);
  const skin = new THREE.Color(0x847a73), bruise = new THREE.Color(0x3b2a30), dark = new THREE.Color(0x050202), vein = new THREE.Color(0x4a4c5c);
  const spot = (x, y, cx, cy, rx, ry) => Math.exp(-((((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2) ** 1.6));
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 0.125, y = p.getY(i) * 0.172, z = p.getZ(i) * 0.133;
    const front = THREE.MathUtils.smoothstep(p.getZ(i), 0.1, 0.6);
    const eyes = Math.max(spot(x, y, -0.043, 0.022, 0.027, 0.02), spot(x, y, 0.043, 0.022, 0.027, 0.02)) * front;
    const around = Math.max(spot(x, y, -0.044, 0.016, 0.044, 0.038), spot(x, y, 0.044, 0.016, 0.044, 0.038)) * front;
    const mouth = spot(x, y, 0.004, open ? -0.092 : -0.07, open ? 0.028 : 0.03, open ? 0.052 : 0.006) * front;
    const cheek = (spot(x, y, -0.066, -0.045, 0.026, 0.04) + spot(x, y, 0.066, -0.045, 0.026, 0.04)) * front;
    const nose = spot(x, y, 0, -0.012, 0.013, 0.04) * front;
    const brow = spot(x, y, 0, 0.052, 0.085, 0.015) * front;
    // le menton s'affine, la mâchoire descend quand elle crie
    const chin = THREE.MathUtils.smoothstep(-y, 0.03, 0.17);
    x *= 1 - chin * 0.38;
    y -= open * chin * 0.055 * front;
    z += (nose * 0.02 + brow * 0.009 - eyes * 0.028 - cheek * 0.011 - mouth * 0.035) * front;
    p.setXYZ(i, x, y, z);
    const n = Math.sin(x * 310 + Math.sin(y * 190) * 3) * Math.sin(y * 270 + Math.sin(x * 230) * 2);
    c.copy(skin).multiplyScalar(0.9 + n * 0.1);
    const crack = Math.abs(Math.sin(x * 120 + Math.sin(y * 95) * 2.4 + Math.sin(y * 260) * 0.6));
    if (crack < 0.09) c.lerp(vein, 0.55 * THREE.MathUtils.smoothstep(Math.abs(x) + y, 0.02, 0.09));
    c.lerp(bruise, Math.min(1, around * 0.85 + cheek * 0.5));
    c.lerp(dark, Math.min(1, eyes * 1.1 + mouth * 1.25));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

/* ---------- comportement ---------- */
export function canSee(world, a, b) {
  const n = Math.ceil(a.distanceTo(b) / 0.25);
  for (let i = 1; i < n; i++) {
    const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n;
    const [r, c] = world.cellOf(x, z);
    if (world.at(r, c) === '#') return false;
  }
  return true;
}

function path(world, from, to) {
  const start = world.cellOf(from.x, from.z), goal = world.cellOf(to.x, to.z);
  const key = ([r, c]) => r * 100 + c;
  const prev = new Map([[key(goal), null]]), queue = [goal];
  while (queue.length) { // recherche en partant du but
    const cur = queue.shift();
    if (key(cur) === key(start)) break;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [cur[0] + dz, cur[1] + dx];
      if (world.at(...n) === '#' || prev.has(key(n))) continue;
      prev.set(key(n), cur); queue.push(n);
    }
  }
  const next = prev.get(key(start));
  return next ? world.center(...next) : to;
}

export function createBrain(monster) {
  const brain = {
    state: 'patrol', target: null, lastSeen: null, timer: 0, grace: 9, waypoint: null, music: null,
    reset(world) {
      monster.root.position.copy(world.monsterStart);
      monster.open(false);
      this.state = 'patrol'; this.target = null; this.waypoint = null; this.grace = 9;
    },
    // la musique couvre les bruits
    hear(pos) { if (this.state !== 'chase' && !this.music) { this.state = 'search'; this.lastSeen = pos.clone(); this.timer = 4; } },
    update(dt, world, player, speed) {
      const pos = monster.root.position;
      this.grace -= dt;
      const flatPlayer = new THREE.Vector3(player.pos.x, 0, player.pos.z);
      const dist = pos.distanceTo(flatPlayer);
      const facing = new THREE.Vector3(0, 0, 1).applyQuaternion(monster.root.quaternion);
      const inView = facing.dot(flatPlayer.clone().sub(pos).normalize()) > 0.2;
      const range = (player.light ? 13 : 7) * (player.sight || 1);
      // absorbée par la musique, elle ne remarque que ce qui passe tout près
      const notices = this.state === 'lure'
        ? dist < 4 && (inView || dist < 1.6)
        : dist < range && (inView || dist < 3.5 || (player.running && dist < 10));
      const sees = this.grace <= 0 && !player.hidden && notices && canSee(world, pos, flatPlayer);
      let spotted = false;
      if (sees) {
        spotted = this.state !== 'chase';
        this.state = 'chase'; this.lastSeen = flatPlayer; this.timer = 1.5;
      } else if (this.state === 'chase') {
        this.timer -= dt;
        if (this.timer <= 0) { this.state = 'search'; this.timer = 5; }
      }
      if (this.music && this.state !== 'chase') this.state = 'lure';

      let goal, v = speed * 0.45;
      if (this.state === 'chase') { goal = sees ? flatPlayer : this.lastSeen; v = speed; }
      else if (this.state === 'lure') {
        goal = this.music; v = speed * 0.75;
        if (pos.distanceTo(goal) < 0.9) { // penchée sur la boîte
          monster.root.rotation.y = Math.atan2(goal.x - pos.x, goal.z - pos.z);
          goal = null;
        }
      }
      else if (this.state === 'search') {
        goal = this.lastSeen; v = speed * 0.65;
        if (pos.distanceTo(goal) < 0.4) { this.timer -= dt; goal = null; monster.root.rotation.y += dt * 1.6; }
        if (this.timer <= 0) { this.state = 'patrol'; this.target = null; }
      } else {
        if (!this.target || pos.distanceTo(this.target) < 0.4) {
          // le plus souvent elle rôde vers le joueur, sinon au hasard
          const near = world.open.filter(([r, c]) => world.center(r, c).distanceTo(flatPlayer) < CELL * 3);
          const list = Math.random() < 0.6 && near.length ? near : world.open;
          this.target = world.center(...list[Math.floor(Math.random() * list.length)]);
        }
        goal = this.target;
        if (this.grace > 0) goal = null;
      }

      if (goal) {
        // ligne droite si la voie est dégagée sur toute sa largeur, sinon d'une case à l'autre
        const side = new THREE.Vector3(goal.z - pos.z, 0, pos.x - goal.x).normalize().multiplyScalar(0.45);
        const clear = canSee(world, pos.clone().add(side), goal.clone().add(side)) &&
          canSee(world, pos.clone().sub(side), goal.clone().sub(side));
        if (clear) this.waypoint = goal;
        else if (!this.waypoint || pos.distanceTo(this.waypoint) < 0.2 || !canSee(world, pos, this.waypoint)) {
          const here = world.center(...world.cellOf(pos.x, pos.z));
          this.waypoint = pos.distanceTo(here) > 0.25 && !canSee(world, pos, path(world, pos, goal)) ? here : path(world, pos, goal);
        }
        const step = this.waypoint.clone().sub(pos); step.y = 0;
        const len = step.length();
        if (len > 0.05) {
          step.divideScalar(len);
          pos.addScaledVector(step, Math.min(len, v * dt));
          let turn = Math.atan2(step.x, step.z) - monster.root.rotation.y;
          turn = Math.atan2(Math.sin(turn), Math.cos(turn));
          monster.root.rotation.y += turn * Math.min(1, dt * 7);
        }
      }
      return { dist, sees, spotted };
    },
    animate(t) {
      const chase = this.state === 'chase';
      const jerk = Math.floor(t * (chase ? 11 : 3));
      monster.head.rotation.z = Math.sin(jerk * 12.9898) * (chase ? 0.28 : 0.1) + 0.12;
      monster.body.rotation.x = chase ? 0.24 : 0.05;
      monster.body.position.y = Math.abs(Math.sin(t * (chase ? 9 : 3))) * 0.035;
      monster.body.rotation.z = Math.sin(t * (chase ? 9 : 3)) * 0.035;
      monster.arms.forEach((a, i) => {
        a.rotation.x = chase ? -1.25 + Math.sin(t * 13 + i * 3) * 0.2 : Math.sin(t * 2.4 + i * 3) * 0.12;
        a.rotation.z = (i ? 1 : -1) * 0.04;
      });
    },
  };
  return brain;
}
