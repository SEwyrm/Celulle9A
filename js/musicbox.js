// La boîte à musique : on la pose, elle y va.
import * as THREE from 'three';

const WIND = 2.5, PLAY = 25; // secondes pour s'éloigner, puis durée de la mélodie

export function createMusicBox({ scene, audio, brain }) {
  const group = new THREE.Group(), std = (o) => new THREE.MeshStandardMaterial(o);
  const wood = std({ color: 0x4a2a1c, roughness: 0.55 });
  const brass = std({ color: 0xb8964e, metalness: 0.7, roughness: 0.35, emissive: 0x3a2a0a });
  const add = (geo, mat, x, y, z, parent = group) => {
    const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o;
  };
  add(new THREE.BoxGeometry(0.34, 0.14, 0.24), wood, 0, 0.07, 0);
  add(new THREE.BoxGeometry(0.34, 0.03, 0.24), wood, 0, 0.24, -0.14).rotation.x = 1.3; // couvercle ouvert
  const dancer = new THREE.Group(); dancer.position.y = 0.14; group.add(dancer);
  add(new THREE.ConeGeometry(0.04, 0.07, 10), brass, 0, 0.06, 0, dancer);
  add(new THREE.SphereGeometry(0.018, 10, 8), brass, 0, 0.115, 0, dancer);
  add(new THREE.BoxGeometry(0.11, 0.008, 0.008), brass, 0, 0.085, 0, dancer);
  group.visible = false; scene.add(group);

  let time = 0, sound = null;
  const thing = { type: 'box', pos: new THREE.Vector3(), done: true };
  const box = {
    thing,
    get placed() { return group.visible; },
    get playing() { return !!sound; },
    place(pos, yaw) {
      group.position.set(pos.x, 0, pos.z); group.rotation.y = yaw; group.visible = true;
      thing.pos.set(pos.x, 0.2, pos.z); thing.done = false; time = WIND + PLAY;
      audio.play('click', { rate: 0.6, at: thing.pos });
    },
    silence() { sound?.stop(); sound = null; time = 0; brain.music = null; },
    take() { box.silence(); group.visible = false; thing.done = true; },
    // renvoie true au moment où la mélodie s'arrête
    update(dt) {
      if (time <= 0) return false;
      time -= dt;
      if (!sound && time <= PLAY && time > 0) {
        sound = audio.loop('musicbox', { vol: 1.5, at: thing.pos });
        brain.music = new THREE.Vector3(thing.pos.x, 0, thing.pos.z);
      }
      if (sound) dancer.rotation.y += dt * 2.4;
      if (time > 0) return false;
      if (brain.state === 'lure') { brain.state = 'search'; brain.lastSeen = brain.music; brain.timer = 3; }
      box.silence();
      return true;
    },
  };
  return box;
}
