// Le pistolet : quelques balles, deux pour l'abattre, elle revient 35 s plus tard.
import * as THREE from 'three';
import { canSee } from './monster.js';

const AMMO = 4, RESPAWN = 35, COOLDOWN = 0.8;

export function createGun({ camera, audio, player, brain, monster, say }) {
  const group = new THREE.Group();
  // matières sans éclairage : à cette distance la lampe les rendrait blanches
  const flatMat = (color) => new THREE.MeshBasicMaterial({ color });
  const steel = flatMat(0x17151a), edge = flatMat(0x3d3036), grip = flatMat(0x120806), hand = flatMat(0x2e1a14);
  const add = (geo, mat, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.x = rx; group.add(o); return o; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  add(box(0.042, 0.045, 0.24), steel, 0, 0.004, -0.01);
  add(box(0.03, 0.006, 0.24), edge, 0, 0.029, -0.01);
  add(new THREE.CylinderGeometry(0.011, 0.011, 0.04, 10), edge, 0, 0.006, -0.14, Math.PI / 2);
  add(box(0.008, 0.012, 0.012), edge, 0, 0.038, -0.11);
  add(box(0.038, 0.11, 0.055), grip, 0, -0.07, 0.085, 0.28);
  add(new THREE.TorusGeometry(0.025, 0.004, 6, 16), steel, 0, -0.033, 0.035).rotation.y = Math.PI / 2;
  add(new THREE.CapsuleGeometry(0.038, 0.05, 6, 12), hand, 0.004, -0.085, 0.105, 0.5);
  add(new THREE.CapsuleGeometry(0.036, 0.3, 6, 12), grip, 0.04, -0.17, 0.27, 1.1);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3, 1) }));
  flash.position.set(0, 0, -0.17); flash.visible = false; group.add(flash);
  camera.add(group);

  let wait = 0, recoil = 0, world = null, respawn = 0;
  const gun = {
    ammo: AMMO,
    get respawnIn() { return respawn; },
    reset(w) { world = w; this.ammo = AMMO; wait = 0; recoil = 0; respawn = 0; },
    reload(n) { this.ammo = Math.min(AMMO + 2, this.ammo + n); },
    // renvoie true si le coup est parti
    fire(ghost) {
      if (wait > 0 || player.hidden) return false;
      wait = COOLDOWN;
      if (this.ammo <= 0) { audio.play('click', { rate: 1.6 }); say('Plus de balles.'); return false; }
      this.ammo--; recoil = 1; audio.play('shot', { vol: 1.1 });
      const p = monster.root.position, dx = p.x - player.pos.x, dz = p.z - player.pos.z;
      const along = -dx * Math.sin(player.yaw) - dz * Math.cos(player.yaw);
      const side = Math.abs(dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw));
      const height = 1.62 + Math.tan(player.pitch) * along;
      const hit = !ghost && !brain.dead && along > 0 && along < 16 && side < 0.55 && height > -0.1 && height < 2.45 && canSee(world, player.pos, p);
      if (!hit) { brain.hear(new THREE.Vector3(player.pos.x, 0, player.pos.z)); return true; }
      audio.play('growl', { vol: 1.6, rate: 1.25, at: p });
      if (brain.hurt(new THREE.Vector3(player.pos.x, 0, player.pos.z))) {
        respawn = RESPAWN; audio.play('slam', { vol: 1, rate: 0.6, at: p }); say('Elle tombe. Pas pour longtemps.');
      }
      return true;
    },
    update(dt) {
      wait -= dt;
      if (!brain.dead || (respawn -= dt) > 0) return;
      // elle se relève ailleurs, le plus loin possible
      const far = world.open.map(([r, c]) => world.center(r, c)).sort((a, b) => b.distanceTo(player.pos) - a.distanceTo(player.pos))[0];
      brain.reset(world); monster.root.position.copy(far); brain.grace = 4;
      audio.play('growl', { vol: 1.8, rate: 0.7, at: far }); say('Elle est revenue.');
    },
    render(dt, visible) {
      group.visible = visible;
      recoil = Math.max(0, recoil - dt * 4.5);
      group.position.set(0.2, -0.17 + recoil * 0.025, -0.45 + recoil * 0.07);
      group.rotation.set(recoil * 0.35, 0.06, 0);
      flash.visible = recoil > 0.75;
    },
  };
  return gun;
}
