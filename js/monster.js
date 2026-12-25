// Elle : la mère qui cherche toujours, devenue rôdeuse. Modèle et comportement.
import * as THREE from 'three';
import { CELL } from './world.js';

// tablier sale, coulures sombres, bas déchiré
function apronTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 384;
  const g = c.getContext('2d');
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#4b423a';
  g.beginPath(); g.moveTo(30, 0); g.lineTo(98, 0); g.lineTo(122, 340);
  for (let x = 122; x >= 6; x -= 12) g.lineTo(x, 340 + rnd() * 44);
  g.closePath(); g.fill();
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(15,8,5,${rnd() * 0.3})`; g.fillRect(rnd() * 128, rnd() * 384, 2 + rnd() * 9, 2 + rnd() * 9); }
  for (let i = 0; i < 26; i++) { // éclaboussures et coulures
    const x = 25 + rnd() * 75, y = 40 + rnd() * 200;
    g.fillStyle = `rgba(${55 + rnd() * 30},0,2,${0.45 + rnd() * 0.4})`;
    g.beginPath(); g.ellipse(x, y, 2 + rnd() * 14, 2 + rnd() * 11, rnd() * 3, 0, 7); g.fill();
    g.fillRect(x, y, 1 + rnd() * 3, 20 + rnd() * 110);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// La rôdeuse : un sac sur la tête, un tablier taché, de longues jambes.
export function createMonster() {
  const root = new THREE.Group(), body = new THREE.Group(), upper = new THREE.Group();
  root.add(body);
  upper.position.y = 1.0; upper.rotation.x = 0.16; body.add(upper); // dos voûté
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const skin = std({ color: 0x66544e, roughness: 0.55 });
  const rags = std({ color: 0x241c19, roughness: 0.95, side: THREE.DoubleSide });
  const apron = std({ map: apronTex(), roughness: 0.7, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide });
  const sack = std({ color: 0x4a3a28, roughness: 1 });
  const rope = std({ color: 0x241708, roughness: 1 });
  const blood = std({ color: 0x4a0305, roughness: 0.25, emissive: 0x1a0000 });
  const black = std({ color: 0x050303, roughness: 1 });
  const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.12, 0.08) });
  const add = (geo, mat, parent, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o;
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const limb = (parent, a, b, r1, r2, mat) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const o = add(new THREE.CylinderGeometry(r2, r1, dir.length(), 10), mat, parent);
    o.position.copy(a).addScaledVector(dir, 0.5);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
    add(new THREE.SphereGeometry(r2 * 1.15, 8, 8), mat, parent, b.x, b.y, b.z);
    return o;
  };

  // jambes articulées à la hanche et au genou
  const legs = [-1, 1].map((side) => {
    const hip = new THREE.Group(); hip.position.set(side * 0.13, 1.02, 0); body.add(hip);
    limb(hip, V(0, 0, 0), V(0, -0.5, 0.03), 0.095, 0.065, rags);
    const knee = new THREE.Group(); knee.position.set(0, -0.5, 0.03); hip.add(knee);
    limb(knee, V(0, 0, 0), V(0, -0.46, -0.04), 0.062, 0.04, skin);
    add(new THREE.BoxGeometry(0.12, 0.09, 0.28), black, knee, 0, -0.475, 0.03);
    return { hip, knee };
  });

  // torse, côtes saillantes et tablier
  limb(upper, V(0, 0, 0), V(0, 0.62, 0.02), 0.15, 0.19, rags);
  add(new THREE.SphereGeometry(0.17, 14, 10), rags, upper).scale.set(1.1, 0.8, 0.8);
  add(new THREE.PlaneGeometry(0.38, 1.05), apron, upper, 0, -0.02, 0.215).rotation.x = -0.05;
  for (const x of [-0.23, 0.23]) add(new THREE.SphereGeometry(0.1, 10, 8), rags, upper, x, 0.6, 0);

  // tête : sac de toile noué, deux yeux rouges, bouche cousue ou béante
  const head = new THREE.Group(); head.position.set(0, 0.86, 0.09); upper.add(head);
  limb(upper, V(0, 0.62, 0.02), V(0, 0.8, 0.08), 0.06, 0.05, skin);
  const bag = new THREE.SphereGeometry(0.16, 24, 18);
  const p = bag.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + Math.sin(x * 61 + y * 23) * 0.04 + Math.sin(y * 47 + z * 53) * 0.04;
    p.setXYZ(i, x * f * 0.9, y * f * 1.15, z * f * 0.88);
  }
  bag.computeVertexNormals(); add(bag, sack, head);
  add(new THREE.TorusGeometry(0.08, 0.009, 6, 20).rotateX(Math.PI / 2), rope, head, 0, -0.158, 0);
  for (const x of [-0.056, 0.056]) {
    add(new THREE.SphereGeometry(0.031, 10, 8), black, head, x, 0.03, 0.128).scale.z = 0.4;
    add(new THREE.SphereGeometry(0.011, 8, 8), eye, head, x, 0.03, 0.145);
  }
  const shut = new THREE.Group(); head.add(shut);
  add(new THREE.BoxGeometry(0.11, 0.007, 0.01), black, shut, 0, -0.065, 0.142);
  for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(0.006, 0.035, 0.01), black, shut, i * 0.022, -0.065, 0.144).rotation.z = i * 0.12;
  const gape = add(new THREE.SphereGeometry(0.05, 14, 10), black, head, 0, -0.078, 0.118);
  gape.scale.set(1, 1.35, 0.6); gape.visible = false;
  add(new THREE.BoxGeometry(0.016, 0.09, 0.008), blood, head, 0.03, -0.11, 0.14);

  // longs bras et mains griffues
  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group(); arm.position.set(side * 0.27, 0.58, 0); upper.add(arm);
    const elbow = V(side * 0.07, -0.52, 0.02), wrist = V(side * 0.08, -1.04, 0.14);
    limb(arm, V(0, 0, 0), elbow, 0.062, 0.042, rags);
    limb(arm, elbow, wrist, 0.038, 0.026, skin);
    for (let i = 0; i < 4; i++) {
      const base = V(wrist.x + (i - 1.5) * 0.022, wrist.y - 0.04, wrist.z);
      const k = V(base.x + (i - 1.5) * 0.014, base.y - 0.11, base.z + 0.02);
      limb(arm, base, k, 0.011, 0.008, skin);
      limb(arm, k, V(k.x, k.y - 0.1, k.z + 0.07), 0.008, 0.002, blood);
    }
    return arm;
  });

  const open = (on) => { shut.visible = !on; gape.visible = on; };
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
    state: 'patrol', target: null, lastSeen: null, timer: 0, grace: 9, waypoint: null, music: null, health: 2, stun: 0, fall: 0, gait: 0, pace: 0, last: null, step: false,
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
    // la musique couvre les bruits
    hear(pos) { if (this.state !== 'chase' && !this.dead && !this.music) { this.state = 'search'; this.lastSeen = pos.clone(); this.timer = 4; } },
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
