// Le pistolet : quelques balles, deux pour l'abattre, elle revient 35 s plus tard.
import * as THREE from 'three';
import { canSee } from './monster.js';

const AMMO = 4, RESPAWN = 35, COOLDOWN = 0.8;

// reflets peints : [ombre, teinte, éclat]
function matcap(dark, mid, shine) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = dark; g.fillRect(0, 0, 256, 256);
  for (const [x, y, r, color] of [[128, 100, 150, mid], [92, 60, 70, shine], [190, 190, 60, '#4a1210']]) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, color); gr.addColorStop(1, `${color}00`);
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshMatcapMaterial({ matcap: t });
}

// profil dessiné de côté [z vers l'arrière, y], puis extrudé avec des arêtes adoucies
function profile(points, width, mat, hole) {
  const path = (pts, P) => { pts.forEach(([z, y], i) => P[i ? 'lineTo' : 'moveTo'](-z, y)); P.closePath(); return P; };
  const shape = path(points, new THREE.Shape());
  if (hole) shape.holes.push(path(hole, new THREE.Path()));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 3 });
  geo.translate(0, 0, -width / 2).rotateY(Math.PI / 2);
  return new THREE.Mesh(geo, mat);
}

function buildPistol(group) {
  const steel = matcap('#0c0d10', '#565b66', '#dfe4ee'), black = matcap('#050506', '#24252a', '#8a8f9a');
  const wood = matcap('#140703', '#5a2a14', '#b97a4a'), leather = matcap('#080504', '#33211a', '#8a6a55');
  const cloth = matcap('#050404', '#1d1716', '#453634');
  const put = (o, parent = group) => { parent.add(o); return o; };
  const at = (geo, mat, x, y, z, parent = group) => { const o = put(new THREE.Mesh(geo, mat), parent); o.position.set(x, y, z); return o; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const tube = (mat, r, a, b) => { // segment arrondi d'un point à un autre
    const va = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(va);
    const o = at(new THREE.CapsuleGeometry(r, dir.length(), 6, 12), mat, 0, 0, 0);
    o.position.copy(va).addScaledVector(dir, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return o;
  };

  const slide = put(new THREE.Group());
  put(profile([[-0.145, 0], [-0.145, 0.028], [-0.132, 0.042], [0.095, 0.042], [0.105, 0.03], [0.105, 0]], 0.028, steel), slide);
  for (let i = 0; i < 7; i++) at(box(0.038, 0.032, 0.004), black, 0, 0.02, 0.045 + i * 0.0075, slide); // stries
  at(box(0.038, 0.016, 0.045), black, 0.001, 0.03, -0.02, slide); // fenêtre d'éjection
  at(box(0.007, 0.012, 0.01), black, 0, 0.051, -0.128, slide); // guidon
  for (const x of [-0.009, 0.009]) at(box(0.007, 0.011, 0.012), black, x, 0.051, 0.092, slide); // hausse
  const muzzle = at(new THREE.CylinderGeometry(0.0105, 0.0105, 0.03, 16), steel, 0, 0.018, -0.15);
  muzzle.rotation.x = Math.PI / 2;
  at(new THREE.CircleGeometry(0.006, 12), black, 0, 0.018, -0.1655).rotation.y = Math.PI;

  put(profile([[-0.14, 0], [0.098, 0], [0.108, -0.014], [0.082, -0.028], [-0.14, -0.022]], 0.026, black));
  put(profile([[0.028, -0.02], [0.09, -0.02], [0.135, -0.135], [0.072, -0.147]], 0.028, black)); // crosse
  put(profile([[0.043, -0.035], [0.083, -0.033], [0.118, -0.126], [0.078, -0.133]], 0.036, wood)); // plaquettes
  for (const [y, z] of [[-0.047, 0.066], [-0.114, 0.093]]) for (const x of [-0.023, 0.023]) at(new THREE.SphereGeometry(0.005, 8, 8), steel, x, y, z);
  put(profile([[-0.032, -0.018], [0.045, -0.018], [0.045, -0.068], [-0.018, -0.068]], 0.008, black,
    [[-0.022, -0.025], [0.035, -0.025], [0.035, -0.06], [-0.012, -0.06]])); // pontet
  at(box(0.006, 0.028, 0.008), steel, 0, -0.037, 0.012).rotation.x = 0.35; // détente
  at(box(0.01, 0.022, 0.012), steel, 0, 0.024, 0.11).rotation.x = -0.6; // chien

  // main gantée : paume, trois doigts autour de la crosse, index sur la détente, pouce
  tube(leather, 0.028, [0.012, -0.05, 0.104], [0.012, -0.135, 0.142]);
  for (let i = 0; i < 3; i++) {
    const y = -0.072 - i * 0.025, z = 0.04 + i * 0.01;
    tube(leather, 0.0125, [0.028, y, z + 0.055], [0.006, y - 0.004, z]);
    tube(leather, 0.012, [0.006, y - 0.004, z], [-0.024, y - 0.006, z + 0.018]);
  }
  tube(leather, 0.0115, [0.028, -0.045, 0.085], [0.024, -0.035, 0.035]);
  tube(leather, 0.0105, [0.024, -0.035, 0.035], [0.002, -0.042, 0.012]);
  tube(leather, 0.0135, [-0.006, -0.045, 0.12], [-0.027, -0.018, 0.065]);
  tube(leather, 0.033, [0.018, -0.13, 0.15], [0.035, -0.17, 0.2]);
  tube(cloth, 0.048, [0.04, -0.18, 0.22], [0.11, -0.3, 0.42]);
  return { slide };
}

export function createGun({ camera, audio, player, brain, monster, say }) {
  const group = new THREE.Group();
  const { slide } = buildPistol(group);
  const flash = new THREE.Group();
  const fire = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.2, 0.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  flash.add(new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), fire));
  for (let i = 0; i < 5; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.012, i ? 0.07 : 0.14, 6), fire);
    const d = i ? new THREE.Vector3(Math.cos(i * 1.57), Math.sin(i * 1.57), -0.6).normalize() : new THREE.Vector3(0, 0, -1);
    cone.position.copy(d).multiplyScalar(i ? 0.035 : 0.07); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    flash.add(cone);
  }
  flash.position.set(0, 0.012, -0.17); flash.visible = false; group.add(flash);
  camera.add(group);
  const narrow = matchMedia('(pointer: coarse)').matches; // boutons à droite : arme plus au centre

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
      group.position.set(narrow ? 0.09 : 0.14, -0.125 + recoil * 0.025, -0.4 + recoil * 0.06);
      group.rotation.set(0.04 + recoil * 0.32, 0.2, 0);
      slide.position.z = recoil > 0.55 ? (recoil - 0.55) * 0.09 : 0; // la culasse recule
      flash.visible = recoil > 0.75;
    },
  };
  return gun;
}
