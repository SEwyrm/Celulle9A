// Les choses qui arrivent quand tout est calme.
import * as THREE from 'three';
import { canSee } from './monster.js';

function silhouette() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 192;
  const g = c.getContext('2d');
  g.filter = 'blur(1.5px)';
  g.fillStyle = '#020203';
  g.beginPath(); g.ellipse(64, 205, 46, 105, 0, 0, 7); g.fill();          // épaules
  g.beginPath(); g.ellipse(64, 72, 23, 31, 0.12, 0, 7); g.fill();         // tête
  for (let i = 0; i < 46; i++) {                                          // cheveux
    const x = 42 + Math.random() * 44;
    g.strokeStyle = '#020203'; g.lineWidth = 2 + Math.random() * 2;
    g.beginPath(); g.moveTo(64 + (x - 64) * 0.4, 45); g.quadraticCurveTo(x, 75, x + Math.random() * 10 - 5, 110 + Math.random() * 60); g.stroke();
  }
  g.fillStyle = '#9aa4b4';
  g.fillRect(55, 71, 3, 2); g.fillRect(71, 72, 3, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.38), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.visible = false;
  return m;
}

// poussière qui tombe du plafond
function dustFall() {
  const N = 90, pos = new Float32Array(N * 3), speed = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x9a8a72, size: 0.022, transparent: true, opacity: 0.85 }));
  points.visible = false; points.frustumCulled = false;
  let life = 0;
  return {
    points,
    drop(x, z) {
      for (let i = 0; i < N; i++) {
        pos.set([x + (Math.random() - 0.5) * 0.7, 3.25 + Math.random() * 0.5, z + (Math.random() - 0.5) * 0.7], i * 3);
        speed[i] = 0.5 + Math.random() * 1.1;
      }
      life = 3.5; points.visible = true;
    },
    stop() { life = 0; points.visible = false; },
    update(dt) {
      if (life <= 0) return;
      life -= dt;
      for (let i = 0; i < N; i++) pos[i * 3 + 1] -= speed[i] * dt;
      geo.attributes.position.needsUpdate = true;
      if (life <= 0) points.visible = false;
    },
  };
}

export function createScares({ scene, audio, player, brain, say, appear, shake, strike }) {
  const figure = silhouette(), dust = dustFall();
  scene.add(figure, dust.points);
  let world, wait = 0, elapsed = 0, active = null;
  const used = new Set();
  const state = { blackout: false };

  const flat = (p) => Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
  // l'endroit est-il devant le joueur, à bonne distance et sans mur au milieu ?
  const inSight = (p, min, max) => {
    const d = flat(p);
    if (d < min || d > max) return false;
    const dot = (-(p.x - player.pos.x) * Math.sin(player.yaw) - (p.z - player.pos.z) * Math.cos(player.yaw)) / d;
    return dot > 0.72 && canSee(world, player.pos, p.clone().setY(0).lerp(player.pos, 0.1));
  };

  // une porte ou une fenêtre vue de côté ne montre rien : il faut être en face
  const facing = (o) => ((player.pos.x - o.pos.x) * o.normal.x + (player.pos.z - o.pos.z) * o.normal.z) / (flat(o.pos) || 1) > 0.6;

  // Chaque peur renvoie null si la situation ne s'y prête pas, sinon sa suite (false quand c'est fini).
  const SCARES = {
    door() {
      const door = world.doors.find((d) => inSight(d.pos, 2.7, 9.5) && facing(d));
      if (!door) return null;
      audio.play('creak1', { at: door.pos, vol: 1.8 });
      let t = 0;
      return (dt) => {
        t += dt;
        const near = flat(door.pos) < 2.1;
        if (near || t > 8) { // elle claque
          door.pivot.rotation.y = 0;
          audio.play('slam', { at: door.pos, vol: 1.6 }); shake(near ? 0.3 : 0.08);
          return false;
        }
        door.pivot.rotation.y = -1.15 * THREE.MathUtils.smoothstep(t, 0, 2.6);
        return true;
      };
    },
    chair() {
      const chair = world.chair;
      if (!chair || !inSight(chair.pos, 2.7, 9.5)) return null;
      let t = 0, creak = 0;
      return (dt) => {
        t += dt;
        if (flat(chair.pos) < 2.3 || t > 9) { chair.group.rotation.x = 0; return false; } // elle s'arrête net
        chair.group.rotation.x = Math.sin(t * 2.9) * 0.13 * Math.min(1, t);
        if ((creak -= dt) <= 0) { creak = Math.PI / 2.9; audio.play('creak2', { at: chair.pos, vol: 0.9, rate: 0.8 }); }
        return true;
      };
    },
    window() {
      const w = world.windows.find((x) => inSight(x.pos, 2.7, 12) && facing(x));
      if (!w) return null;
      figure.position.copy(w.figure); figure.rotation.y = w.yaw; figure.visible = true;
      strike();
      let t = 0;
      return (dt) => {
        t += dt;
        const near = flat(w.pos) < 2.2;
        if (!near && t < 3.8) return true;
        figure.visible = false;
        if (near) { audio.play('whisper0', { at: w.pos, vol: 1.6 }); shake(0.1); }
        return false;
      };
    },
    steps() {
      const a = Math.random() * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
      const x = player.pos.x, z = player.pos.z;
      let t = 0, n = 0;
      return (dt) => {
        if ((t -= dt) > 0) return true;
        const k = (n - 5) * 0.9;
        audio.play('stomp', { at: { x: x + dx * k, y: 4.3, z: z + dz * k }, vol: 2.2, rate: 0.9 + Math.random() * 0.2 });
        if (n === 5) { dust.drop(player.pos.x - Math.sin(player.yaw) * 1.4, player.pos.z - Math.cos(player.yaw) * 1.4); shake(0.09); }
        t = n > 6 ? 0.34 : 0.62; // elle accélère
        return ++n < 12;
      };
    },
    blackout() {
      state.blackout = true;
      brain.grace = Math.max(brain.grace, 9); // personne ne t'attrape dans le noir
      audio.play('slam', { vol: 0.5, rate: 0.7 }); say('Plus de courant. Plus de lampe.');
      let t = 0, step = 0;
      return (dt) => {
        t += dt;
        if (step === 0 && t > 1.6) { step = 1; audio.layer('breath', 0.75, 0.6); }
        if (step === 1 && t > 3.4) { step = 2; audio.play('whisper1', { vol: 1.5 }); }
        if (t < 5.6) return true;
        state.blackout = false;
        audio.layer('breath', player.hidden ? 0.5 : 0, 0.15);
        audio.play('click'); appear();
        return false;
      };
    },
  };

  function start(name) {
    const run = SCARES[name]();
    if (!run) return false;
    active = run; state.last = name; used.add(name); wait = 17 + Math.random() * 12;
    return true;
  }

  Object.defineProperty(state, 'busy', { get: () => !!active });
  return Object.assign(state, {
    start,
    reset(w) {
      world = w; wait = 20; elapsed = 0; active = null; used.clear();
      state.blackout = false; figure.visible = false; dust.stop();
    },
    stop() { active = null; state.blackout = false; figure.visible = false; },
    update(dt, calm) {
      elapsed += dt;
      dust.update(dt);
      if (active) { if (!active(dt)) active = null; return; }
      if (!calm || (wait -= dt) > 0) return;
      if (!used.has('blackout') && used.size && elapsed > 55 && start('blackout')) return;
      for (const name of ['window', 'door', 'chair']) if (!used.has(name) && start(name)) return;
      if (wait < -5 && !used.has('steps')) start('steps');
      else if (wait < -14) for (const name of ['window', 'door', 'chair', 'steps']) used.delete(name);
    },
  });
}
