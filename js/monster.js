// Elle : la mère qui cherche toujours, devenue rôdeuse. Modèle et comportement.
import * as THREE from 'three';
import { CELL } from './world.js';

// chair à vif : muscles, veines et plaques sombres
function fleshTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  let s = 23; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#5a1c18'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = [`rgba(20,3,3,${rnd() * 0.45})`, `rgba(140,48,36,${rnd() * 0.3})`, `rgba(165,120,100,${rnd() * 0.12})`][i % 3];
    g.beginPath(); g.ellipse(rnd() * 512, rnd() * 512, 3 + rnd() * 9, 8 + rnd() * 30, rnd() * 0.6 - 0.3, 0, 7); g.fill();
  }
  for (let i = 0; i < 60; i++) { // veines
    let x = rnd() * 512, y = rnd() * 512;
    g.strokeStyle = `rgba(20,4,14,${0.4 + rnd() * 0.4})`; g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 7; k++) g.lineTo(x += rnd() * 40 - 20, y += rnd() * 36 - 8);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// La Bête : énorme, écorchée, sans visage, une gueule pleine de crocs.
export function createMonster() {
  const root = new THREE.Group(), body = new THREE.Group(), upper = new THREE.Group();
  root.add(body);
  upper.position.y = 0.95; upper.rotation.x = 0.3; body.add(upper);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const map = fleshTex();
  const flesh = std({ map, bumpMap: map, bumpScale: 3, roughness: 0.38 });
  const hide = std({ map, bumpMap: map, bumpScale: 4, color: 0x6a5656, roughness: 0.6 });
  const bone = std({ color: 0xb9a582, roughness: 0.45 });
  const maw = std({ color: 0x120000, roughness: 0.2 });
  const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.2, 0.15) });
  const add = (geo, mat, parent, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o;
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // boule de muscle irrégulière
  const lump = (rx, ry, rz, mat, parent, x, y, z) => {
    const geo = new THREE.SphereGeometry(1, 28, 20), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i), b = p.getY(i), c = p.getZ(i);
      const f = 1 + Math.sin(a * 7 + b * 4) * 0.08 + Math.sin(b * 9 + c * 6) * 0.07;
      p.setXYZ(i, a * rx * f, b * ry * f, c * rz * f);
    }
    geo.computeVertexNormals();
    return add(geo, mat, parent, x, y, z);
  };
  const spike = (parent, from, dir, len, r, mat = bone) => {
    const o = add(new THREE.ConeGeometry(r, len, 7), mat, parent);
    dir.normalize(); o.position.copy(from).addScaledVector(dir, len / 2);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    return o;
  };
  const limb = (parent, a, b, r1, r2, mat) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const o = add(new THREE.CylinderGeometry(r2, r1, dir.length(), 12), mat, parent);
    o.position.copy(a).addScaledVector(dir, 0.5);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
    lump(r2 * 1.3, r2 * 1.3, r2 * 1.3, mat, parent, b.x, b.y, b.z);
    return o;
  };

  // jambes épaisses, pliées à l'envers
  const legs = [-1, 1].map((side) => {
    const hip = new THREE.Group(); hip.position.set(side * 0.24, 0.98, 0); body.add(hip);
    lump(0.17, 0.3, 0.2, hide, hip, 0, -0.18, 0.04);
    limb(hip, V(0, -0.1, 0), V(side * 0.03, -0.48, 0.16), 0.15, 0.09, hide);
    const knee = new THREE.Group(); knee.position.set(side * 0.03, -0.48, 0.16); hip.add(knee);
    limb(knee, V(0, 0, 0), V(0, -0.25, -0.24), 0.1, 0.06, flesh);
    limb(knee, V(0, -0.25, -0.24), V(0, -0.47, -0.1), 0.07, 0.055, flesh);
    lump(0.11, 0.06, 0.16, hide, knee, 0, -0.47, -0.04);
    for (const x of [-0.07, 0, 0.07]) spike(knee, V(x, -0.48, 0.07), V(x, -0.15, 1), 0.13, 0.025);
    return { hip, knee };
  });

  // tronc : bassin étroit, poitrail énorme, bosse hérissée
  lump(0.2, 0.22, 0.18, hide, upper, 0, 0.06, 0);
  lump(0.24, 0.3, 0.22, flesh, upper, 0, 0.28, 0.04);
  lump(0.46, 0.34, 0.32, flesh, upper, 0, 0.6, 0.02);
  lump(0.38, 0.3, 0.3, hide, upper, 0, 0.74, -0.13);
  for (let i = 0; i < 8; i++) {
    const y = 0.08 + i * 0.12, z = -0.14 - Math.sin((i / 7) * 2.7) * 0.25;
    spike(upper, V(0, y, z), V(0, 0.45, -1), 0.13 + Math.sin((i / 7) * 3.14) * 0.16, 0.04);
  }
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) // côtes à nu
    add(new THREE.TorusGeometry(0.2 + i * 0.022, 0.014, 6, 16, 1.25), bone, upper, side * 0.06, 0.28 + i * 0.095, 0.1 + i * 0.022)
      .rotation.set(Math.PI / 2, 0, side > 0 ? 0.25 : Math.PI - 1.5);

  // tête basse et allongée, mâchoire qui s'ouvre
  const head = new THREE.Group(); head.position.set(0, 0.85, 0.34); upper.add(head);
  limb(upper, V(0, 0.68, 0.06), V(0, 0.85, 0.27), 0.17, 0.11, flesh);
  lump(0.17, 0.14, 0.2, hide, head, 0, 0.04, 0);
  lump(0.12, 0.07, 0.17, flesh, head, 0, 0.0, 0.16);
  for (const x of [-0.085, 0.085]) {
    add(new THREE.SphereGeometry(0.036, 10, 8), maw, head, x, 0.065, 0.17);
    add(new THREE.SphereGeometry(0.017, 10, 8), eye, head, x, 0.065, 0.202);
  }
  for (const side of [-1, 1]) spike(head, V(side * 0.11, 0.12, -0.02), V(side * 0.7, 0.8, -0.6), 0.3, 0.045);
  add(new THREE.SphereGeometry(0.1, 14, 10), maw, head, 0, -0.06, 0.13).scale.set(1.1, 0.7, 1);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.04, 0.03); head.add(jaw);
  lump(0.12, 0.045, 0.16, flesh, jaw, 0, -0.08, 0.14);
  for (let i = 0; i < 9; i++) {
    const a = -1.2 + i * 0.3, x = Math.sin(a) * 0.1, z = Math.cos(a) * 0.12, len = 0.05 + (i % 2) * 0.03;
    spike(head, V(x, -0.035, 0.17 + z), V(x * 0.5, -1, 0.1), len, 0.014);
    spike(jaw, V(x, -0.06, 0.15 + z), V(x * 0.5, 1, 0.1), len * 0.9, 0.013);
  }

  // bras de gorille, griffes au ras du sol
  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group(); arm.position.set(side * 0.46, 0.68, 0); upper.add(arm);
    lump(0.2, 0.18, 0.19, hide, arm, 0, 0, 0);
    const elbow = V(side * 0.14, -0.48, -0.04), wrist = V(side * 0.12, -0.98, 0.14);
    limb(arm, V(0, 0, 0), elbow, 0.14, 0.085, flesh);
    limb(arm, elbow, wrist, 0.09, 0.11, hide);
    lump(0.1, 0.11, 0.09, flesh, arm, wrist.x, wrist.y - 0.06, wrist.z);
    spike(arm, elbow, V(side * 0.5, -0.1, -1), 0.2, 0.035);
    for (let i = 0; i < 4; i++) {
      const base = V(wrist.x + (i - 1.5) * 0.055, wrist.y - 0.13, wrist.z + 0.03);
      spike(arm, base, V((i - 1.5) * 0.12, -1, 0.55), 0.22, 0.027);
    }
    return arm;
  });

  const open = (on) => { jaw.rotation.x = on ? 0.85 : 0.12; };
  open(false);
  return { root, body, head, open, arms, legs };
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
    state: 'patrol', target: null, lastSeen: null, timer: 0, grace: 9, waypoint: null, health: 2, stun: 0, fall: 0, gait: 0, pace: 0, last: null, step: false,
    reset(world) {
      monster.root.position.copy(world.monsterStart);
      monster.open(false);
      this.state = 'patrol'; this.target = null; this.waypoint = null; this.grace = 9;
      this.health = 2; this.stun = 0; this.fall = 0; this.last = null;
      monster.body.rotation.set(0, 0, 0); monster.body.position.set(0, 0, 0);
    },
    get dead() { return this.state === 'dead'; },
    // touchée par une balle : true si elle tombe
    hurt(from) {
      if (this.dead) return false;
      if (--this.health <= 0) { this.state = 'dead'; this.fall = 0; this.waypoint = null; return true; }
      this.stun = 1.3; this.state = 'search'; this.lastSeen = from.clone(); this.timer = 6;
      return false;
    },
    hear(pos) { if (this.state !== 'chase' && !this.dead) { this.state = 'search'; this.lastSeen = pos.clone(); this.timer = 4; } },
    update(dt, world, player, speed) {
      const pos = monster.root.position;
      this.grace -= dt;
      const flatPlayer = new THREE.Vector3(player.pos.x, 0, player.pos.z);
      const dist = pos.distanceTo(flatPlayer);
      if (this.dead) return { dist: 99, sees: false, spotted: false };
      if (this.stun > 0) { this.stun -= dt; return { dist, sees: false, spotted: false }; }
      const facing = new THREE.Vector3(0, 0, 1).applyQuaternion(monster.root.quaternion);
      const inView = facing.dot(flatPlayer.clone().sub(pos).normalize()) > 0.2;
      const range = (player.light ? 13 : 7) * (player.sight || 1);
      const sees = this.grace <= 0 && !player.hidden && dist < range &&
        (inView || dist < 3.5 || (player.running && dist < 10)) && canSee(world, pos, flatPlayer);
      let spotted = false;
      if (sees) {
        spotted = this.state !== 'chase';
        this.state = 'chase'; this.lastSeen = flatPlayer; this.timer = 1.5;
      } else if (this.state === 'chase') {
        this.timer -= dt;
        if (this.timer <= 0) { this.state = 'search'; this.timer = 5; }
      }

      let goal, v = speed * 0.45;
      if (this.state === 'chase') { goal = sees ? flatPlayer : this.lastSeen; v = speed; }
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
    animate(t, dt = 0.016) {
      const { head, body, arms, legs } = monster, pos = monster.root.position;
      this.step = false;
      if (this.dead) { // elle s'effondre sur le dos
        this.fall = Math.min(1, this.fall + dt * 1.6);
        const k = this.fall * this.fall;
        body.rotation.set(-1.5 * k, 0, 0.12 * k); body.position.set(0, 0.16 * k, 0);
        arms.forEach((a, i) => { a.rotation.x = -0.4 * k; a.rotation.z = (i ? 1 : -1) * 0.7 * k; });
        legs.forEach((l) => { l.hip.rotation.x = 0; l.knee.rotation.x = 0; });
        this.last = null;
        return;
      }
      const moved = this.last ? Math.min(0.4, Math.hypot(pos.x - this.last.x, pos.z - this.last.z)) : 0;
      this.last = pos.clone();
      const chase = this.state === 'chase', walking = moved > 0.001;
      const before = Math.floor(this.gait / Math.PI);
      this.gait += moved * (chase ? 2.5 : 3.1);
      this.step = Math.floor(this.gait / Math.PI) !== before;
      this.pace += ((walking ? (chase ? 1 : 0.65) : 0) - this.pace) * Math.min(1, dt * 8);
      legs.forEach((l, i) => {
        const a = this.gait + i * Math.PI, drag = i ? 0.55 : 1; // elle traîne une jambe
        l.hip.rotation.x = -Math.sin(a) * 0.55 * this.pace * drag;
        l.knee.rotation.x = Math.max(0, Math.cos(a)) * 0.95 * this.pace * drag;
      });
      const jerk = Math.floor(t * (chase ? 11 : 3));
      head.rotation.z = Math.sin(jerk * 12.9898) * (chase ? 0.28 : 0.1) + 0.14;
      body.rotation.x = this.stun > 0 ? -0.22 : chase ? 0.18 : 0.03;
      body.rotation.z = Math.sin(this.gait) * 0.06 * this.pace;
      body.position.set(0, Math.abs(Math.cos(this.gait)) * 0.05 * this.pace, 0);
      arms.forEach((a, i) => {
        a.rotation.x = chase ? -1.15 + Math.sin(t * 11 + i * 3) * 0.22 : Math.sin(this.gait + i * Math.PI) * 0.3 * this.pace + Math.sin(t * 1.6 + i * 3) * 0.05 - 0.08;
        a.rotation.z = (i ? 1 : -1) * 0.04;
      });
    },
  };
  return brain;
}
