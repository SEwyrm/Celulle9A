// Boucle de jeu, contrôles, énigmes et moments de peur.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { LEVELS, ENDING } from './story.js';
import { buildLevel, materials } from './world.js';
import { createMonster, createBrain, canSee } from './monster.js';
import { audio } from './audio.js';
import { createWeather } from './weather.js';
import { createScares } from './scares.js';
import { createMusicBox } from './musicbox.js';
import { createGun } from './gun.js';

const $ = (id) => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', touch);
const save = {
  get level() { try { return Math.min(LEVELS.length - 1, Number(localStorage.getItem('c9a-level')) || 0); } catch { return 0; } },
  set level(v) { try { localStorage.setItem('c9a-level', v); } catch { /* navigation privée */ } },
};

/* ---------- réglages ---------- */
const DIFF = {
  facile: { speed: 0.82, sight: 0.7, drain: 0.5, text: 'Elle est plus lente, voit moins loin, et la lampe dure longtemps.' },
  normal: { speed: 1, sight: 1, drain: 1, text: 'Le jeu comme il a été pensé.' },
  difficile: { speed: 1.12, sight: 1.2, drain: 1.8, text: 'Elle va vite, voit loin, et les piles comptent.' },
};
const settings = { volume: 85, light: 100, look: 100, diff: 'normal' };
try { Object.assign(settings, JSON.parse(localStorage.getItem('c9a-settings'))); } catch { /* pas de réglages enregistrés */ }
if (!DIFF[settings.diff]) settings.diff = 'normal';

/* ---------- rendu ---------- */
const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio, touch ? 1.25 : 1.5);
renderer.setPixelRatio(ratio);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.4;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('view').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 60);
camera.rotation.order = 'YXZ';
scene.add(camera);
const hemi = new THREE.HemisphereLight(0x7a3038, 0x2a0806, 1.5);
scene.add(hemi);

function cookie() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  [[0, '#fff'], [0.28, '#e8e2d6'], [0.34, '#fff4e0'], [0.45, '#a39c90'], [0.75, '#706a62'], [0.83, '#8a847a'], [1, '#000']]
    .forEach(([a, b]) => gr.addColorStop(a, b));
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
const torch = new THREE.SpotLight(0xffd9cc, 55, 24, 0.7, 0.65, 1.3);
torch.position.set(0.28, -0.24, 0.1);
torch.target.position.set(0, -0.05, -5);
torch.map = cookie();
torch.castShadow = true;
torch.shadow.mapSize.setScalar(touch ? 512 : 1024);
torch.shadow.camera.near = 0.2;
torch.shadow.camera.far = 24;
torch.shadow.bias = -0.0004;
torch.shadow.normalBias = 0.025;
camera.add(torch, torch.target);

// Nombre de lumières fixe : aucune saccade quand on ramasse un objet.
const pool = Array.from({ length: touch ? 4 : 6 }, () => { const l = new THREE.PointLight(0, 0, 8, 1.5); scene.add(l); return l; });

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: touch ? 0 : 4 }));
composer.addPass(new RenderPass(scene, camera));
if (!touch) composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.5, 0.9));
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, danger: { value: 0 }, fade: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, danger, fade; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 q = vUv - 0.5; float d = dot(q,q);
      vec2 o = q * d * (0.008 + danger * 0.03);
      vec3 c = vec3(texture2D(tDiffuse, vUv - o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + o).b);
      float l = dot(c, vec3(0.299,0.587,0.114));
      c = mix(vec3(l), c, 0.86 - danger * 0.3);
      // ombres teintées de sang, rouges plus profonds
      c *= mix(vec3(1.22, 0.7, 0.68), vec3(1.05, 0.93, 0.9), smoothstep(0.05, 0.7, l));
      c.r += 0.012 * (1.0 - l);
      c *= 1.0 - smoothstep(0.14, 0.66, d) * (0.6 + danger * 0.2);
      c.r += danger * d * 0.22;
      c += (h(vUv * 900.0 + fract(time)) - 0.5) * (0.035 + danger * 0.03);
      gl_FragColor = vec4(c * (1.0 - fade), 1.0);
    }`,
});
composer.addPass(grade);
composer.setPixelRatio(ratio);
composer.setSize(innerWidth, innerHeight);

/* ---------- état ---------- */
const player = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, hidden: null, light: true, running: false, battery: 100, stamina: 100 };
const monster = createMonster();
const brain = createBrain(monster);
scene.add(monster.root);
let world, level = 0, mode = 'menu', fuses = 0, powered = false, unlocked = false;
let clock = 0, bob = 0, stepT = 0, beatT = 0, shake = 0, flicker = 0, fade = 0, apparition = 0, adapt = 1;
let timers = {}, seen = new Set(), tasks = [];
const later = (s, fn) => tasks.push({ t: s, fn });
const weather = createWeather({ audio, later });
const scares = createScares({
  scene, audio, player, brain, say, appear,
  shake: (v) => { shake = Math.max(shake, v); },
  strike: () => weather.strike(),
});
const musicBox = createMusicBox({ scene, audio, brain });
const gun = createGun({ camera, audio, player, brain, monster, say });
const CRANK_TIME = 5; // secondes à maintenir pour relancer le courant
let crank = 0, crankT = 0, actHeld = false;

function load(i) {
  if (world) { scene.remove(world.group); world.dispose(); }
  level = i;
  const cfg = LEVELS[i];
  world = buildLevel(cfg, i + 1);
  scene.add(world.group);
  scene.background = new THREE.Color(cfg.fog);
  scene.fog = new THREE.FogExp2(cfg.fog, 0.062);
  player.pos.copy(world.start);
  player.yaw = Math.PI; player.pitch = -0.05; player.hidden = null;
  player.battery = 100; player.stamina = 100; player.light = true;
  fuses = 0; powered = false; unlocked = false; shake = 0; apparition = 0;
  timers = { girl: 9, knock: 20, creak: 5, whisper: 33 };
  seen = new Set(); tasks = [];
  musicBox.take(); world.things.push(musicBox.thing);
  crank = 0; crankT = 0;
  brain.reset(world);
  gun.reset(world);
  weather.reset(world, i);
  scares.reset(world);
  materials().flame.visible = true;
  monster.root.visible = true;
  closet(false);
  objective();
}

/* ---------- interface ---------- */
let bannerT, hintT;
function banner(title, sub) {
  $('bannerTitle').textContent = title; $('bannerSub').textContent = sub;
  $('banner').classList.add('on');
  clearTimeout(bannerT); bannerT = setTimeout(() => $('banner').classList.remove('on'), 3200);
}
function say(text) {
  $('hint').textContent = text; $('hint').classList.add('on');
  clearTimeout(hintT); hintT = setTimeout(() => $('hint').classList.remove('on'), 3600);
}
function objective() {
  const cfg = LEVELS[level];
  let t = cfg.goal;
  if (cfg.lock.type === 'fuses') t = powered ? 'Le courant est revenu. Ouvre la porte.' : fuses >= 2 ? 'Relance le courant au boîtier, près de la porte.' : `Le courant est coupé. Fusibles : ${fuses} / 2`;
  else if (unlocked) t = 'Le cadenas est ouvert. Sors.';
  $('objective').textContent = t;
}
function closet(on) { $('closet').classList.toggle('on', on); }
function screen(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id);
  document.body.classList.toggle('playing', !id);
}
function lock() {
  if (touch) return;
  try { renderer.domElement.requestPointerLock()?.catch?.(() => {}); } catch { /* refusé par le navigateur */ }
}
function unlockPointer() { if (document.pointerLockElement) document.exitPointerLock(); }
function play() {
  mode = 'play'; screen(null); audio.resume(); lock(); keys.clear(); actHeld = false;
}
function pause() {
  if (mode !== 'play') return;
  mode = 'pause'; screen('pause'); audio.pause(); unlockPointer(); keys.clear();
}
function read(text, drawing) {
  mode = 'read'; unlockPointer(); keys.clear();
  $('paper').replaceChildren(drawing || document.createTextNode(text));
  $('paper').classList.toggle('drawing', !!drawing);
  screen('note'); audio.play('paper', { vol: 0.7 });
}
let code = '';
function keypad() {
  mode = 'keypad'; code = ''; unlockPointer(); keys.clear(); showCode(); screen('keypad');
}
function showCode() { $('code').textContent = code.padEnd(4, '·').split('').join(' '); }
function press(k) {
  if (mode !== 'keypad') return;
  if (k === 'x') { play(); return; }
  if (k === '<') code = code.slice(0, -1);
  else if (code.length < 4) code += k;
  audio.play('click'); showCode();
  if (code.length < 4) return;
  if (code === LEVELS[level].lock.code) { play(); openLock(); }
  else {
    audio.play('slam', { vol: 0.35, rate: 1.4 }); brain.hear(world.exit.front);
    $('code').classList.add('bad');
    setTimeout(() => { $('code').classList.remove('bad'); code = ''; showCode(); }, 600);
  }
}
function openLock() {
  unlocked = true;
  audio.play('unlock', { at: world.exit.pos });
  world.exit.bulb.material.color.setRGB(0.1, 2.5, 0.4);
  world.exit.lamp.color = 0x47ff7a;
  objective();
}

/* ---------- actions ---------- */
const forward = () => new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
function aimed() {
  if (player.hidden) return player.hidden;
  let best = null, score = 0;
  const fw = forward();
  for (const th of world.things) {
    if (th.done || (th.type === 'panel' && unlocked) || (th.type === 'door' && LEVELS[level].lock.type !== 'none' && !unlocked)) continue;
    const to = new THREE.Vector3(th.pos.x - player.pos.x, 0, th.pos.z - player.pos.z);
    const d = to.length();
    if (d > 2.4) continue;
    const dot = to.normalize().dot(fw);
    if (dot < 0.55 || !canSee(world, player.pos, th.pos.clone().setY(0).lerp(player.pos, 0.12))) continue;
    const s = dot * 2 - d * 0.5 + 3;
    if (s > score) { score = s; best = th; }
  }
  return best;
}
function label(th) {
  if (!th) return '';
  const lockType = LEVELS[level].lock.type;
  if (player.hidden) return 'Sortir';
  return {
    wardrobe: 'Se cacher', fuse: 'Prendre le fusible', battery: 'Prendre les piles', note: 'Lire', drawing: 'Regarder le dessin',
    clock: "Regarder l'horloge", door: 'Ouvrir la porte', box: 'Reprendre la boîte',
    panel: unlocked ? '' : lockType === 'code' ? 'Taper le code' : fuses >= 2 ? (crank > 0 ? `Maintenir · courant ${Math.floor(crank * 100)} %` : 'Maintenir pour relancer le courant') : `Boîtier : il manque ${2 - fuses} fusible${fuses === 1 ? '' : 's'}`,
  }[th.type];
}
function act() {
  if (mode !== 'play') return;
  const th = aimed();
  if (!th) return;
  if (th.type === 'wardrobe') return player.hidden ? leave() : hide(th);
  if (th.type === 'fuse' || th.type === 'battery') {
    th.done = true; th.obj.visible = false; audio.play('pickup');
    if (th.type === 'battery') { player.battery = Math.min(100, player.battery + 60); gun.reload(1); say('Des piles, et une balle.'); }
    else {
      fuses++; objective();
      if (fuses === 1) later(0.7, appear);
      if (fuses === 2) { audio.play('slam', { vol: 0.9, at: world.monsterStart }); brain.hear(player.pos); }
    }
  } else if (th.type === 'box') useBox();
  else if (th.type === 'note') {
    read(th.text);
    if (!seen.has('note')) { seen.add('note'); later(0.9, () => knock(true)); }
  } else if (th.type === 'drawing') read('', th.canvas);
  else if (th.type === 'clock') {
    say("L'horloge est arrêtée.");
    audio.play('click', { rate: 0.5, at: th.pos });
    if (!seen.has('clock')) { seen.add('clock'); later(1.2, () => { audio.play('whisper1', { vol: 1.2 }); flicker = 1.6; later(0.5, appear); }); }
  } else if (th.type === 'panel') {
    if (unlocked) return;
    if (LEVELS[level].lock.type === 'code') keypad();
    else if (fuses >= 2) say('Le courant met du temps à revenir, et ça fait du bruit.');
    else { audio.play('click'); say(label(th)); }
  } else if (th.type === 'door' && unlocked) leaveLevel();
}
function hide(w) {
  player.hidden = w;
  const d = monster.root.position.distanceTo(w.front);
  // si elle t'a vu entrer de près, l'armoire ne sert à rien
  if (brain.state === 'chase' && d < 3.2 && canSee(world, monster.root.position, w.front)) { later(0.6, caught); }
  player.pos.copy(w.inside); player.yaw = w.yaw; player.pitch = 0;
  w.group.visible = false; closet(true);
  audio.play('creak2', { vol: 0.8 }); audio.layer('breath', 0.5, 0.3);
}
function leave() {
  const w = player.hidden;
  player.hidden = null; w.group.visible = true; player.pos.copy(w.front);
  closet(false); audio.play('creak0', { vol: 0.5 }); audio.layer('breath', 0, 0.3);
}
function toggleLight() {
  if (mode !== 'play' || (!player.light && player.battery <= 0)) return;
  player.light = !player.light; audio.play('click');
}
// pose la boîte devant soi, ou la reprend si elle est à portée
function useBox() {
  if (mode !== 'play' || player.hidden) return;
  if (musicBox.placed) {
    if (Math.hypot(musicBox.thing.pos.x - player.pos.x, musicBox.thing.pos.z - player.pos.z) > 2.4) { say('La boîte est restée là où tu l\'as posée.'); return; }
    musicBox.take(); audio.play('pickup');
    return;
  }
  const fw = forward(), spot = player.pos.clone().addScaledVector(fw, 0.8);
  musicBox.place(collides(spot.x, spot.z, 0.2) ? player.pos : spot, player.yaw);
  say('La clé tourne. Éloigne-toi.');
}
// le courant revient tant qu'on maintient « agir » devant le boîtier
function cranking(th, dt) {
  if (powered || fuses < 2 || th?.type !== 'panel' || !(actHeld || keys.has('KeyE'))) { crankT = 0; return; }
  crank = Math.min(1, crank + dt / CRANK_TIME);
  if ((crankT -= dt) <= 0) {
    crankT = 0.8;
    audio.play('click', { vol: 1.4, rate: 0.45, at: world.exit.pos });
    audio.play('creak1', { vol: 0.7, rate: 1.5, at: world.exit.pos });
    brain.hear(world.exit.front);
  }
  if (crank >= 1) { powered = true; openLock(); shake = 0.25; flicker = 0.8; }
}
function shoot() {
  if (mode !== 'play' || !gun.fire(apparition > 0)) return;
  shake = Math.max(shake, 0.22); flicker = 0.12;
}
function leaveLevel() {
  mode = 'transition'; audio.play('creak1'); later(1.4, () => {
    audio.play('slam', { vol: 0.8 });
    if (level + 1 < LEVELS.length) { load(level + 1); save.level = level; mode = 'play'; banner(LEVELS[level].name, LEVELS[level].goal); }
    else finish();
  });
}
function finish() {
  mode = 'end'; save.level = 0; unlockPointer(); closet(false); musicBox.silence();
  for (const n of ['tension', 'chase', 'breath']) audio.layer(n, 0);
  audio.layer('rain', 0.05, 2); // la pluie s'arrête
  scares.stop();
  $('endTitle').textContent = 'Tu es sorti.';
  $('endText').textContent = ENDING;
  $('retry').textContent = 'Recommencer';
  screen('end');
  later(2.5, () => audio.play('girl0', { vol: 0.8 }));
}

/* ---------- peurs ---------- */
function appear() {
  // elle se tient un instant au bout du couloir, puis disparaît
  if (mode !== 'play' || brain.dead || brain.state === 'chase' || brain.music || player.hidden) return;
  const fw = forward();
  let spot = null;
  for (const [r, c] of world.open) {
    const p = world.center(r, c), to = p.clone().sub(player.pos).setY(0), d = to.length();
    if (d > 4 && d < 13 && to.normalize().dot(fw) > 0.93 && canSee(world, player.pos, p)) spot = p;
  }
  if (!spot) return;
  monster.root.position.copy(spot);
  monster.root.lookAt(player.pos.x, 0, player.pos.z);
  apparition = 0.9; flicker = 0.9; brain.grace = Math.max(brain.grace, 4); brain.waypoint = null;
  audio.play('slam', { vol: 0.8, at: spot }); audio.play('whisper0', { vol: 1 });
}
function knock(loud) {
  if (!world.knocks.length) return;
  const near = [...world.knocks].sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos));
  const k = near[Math.floor(Math.random() * Math.min(3, near.length))];
  audio.play('knock', { vol: loud ? 2.2 : 1.6, at: k.pos });
  if (k.shake) {
    const o = k.shake, base = o.position.clone();
    [0, 0.42, 0.8, 1.55].forEach((at) => {
      later(at, () => o.position.set(base.x, base.y, base.z + 0.035));
      later(at + 0.07, () => o.position.copy(base));
    });
  }
  [0, 0.42, 0.8, 1.55].forEach((at) => later(at, () => { if (k.pos.distanceTo(player.pos) < 6) shake = Math.max(shake, 0.12); }));
}
function girl() {
  const a = Math.random() * Math.PI * 2;
  audio.play(`girl${Math.floor(Math.random() * 3)}`, { vol: 1.3, at: { x: player.pos.x + Math.cos(a) * 6, y: 1, z: player.pos.z + Math.sin(a) * 6 } });
}
function caught() {
  if (mode !== 'play' && mode !== 'keypad') return;
  mode = 'caught'; screen(null); unlockPointer();
  if (player.hidden) leave();
  scares.stop(); musicBox.silence();
  player.light = true; torch.visible = true;
  const fw = forward();
  monster.root.visible = true;
  monster.root.position.set(player.pos.x + fw.x * 0.95, -0.36, player.pos.z + fw.z * 0.95);
  monster.root.rotation.y = player.yaw;
  player.pitch = 0.03; fade = 0;
  monster.open(true);
  monster.legs.forEach((l) => { l.hip.rotation.x = 0; l.knee.rotation.x = 0; });
  monster.head.rotation.z = 0.22;
  monster.arms.forEach((a) => { a.rotation.x = -1.6; });
  monster.body.rotation.set(0.12, 0, 0);
  audio.play('scream', { vol: 1.3 });
  for (const n of ['tension', 'chase', 'breath']) audio.layer(n, 0, 0.1);
  shake = 1;
  later(1.25, () => {
    mode = 'end';
    $('endTitle').textContent = "Elle t'a trouvé.";
    $('endText').textContent = `Tu reprends au début : ${LEVELS[level].name.toLowerCase()}.`;
    $('retry').textContent = 'Réessayer';
    screen('end');
  });
}

/* ---------- contrôles ---------- */
const keys = new Set();
addEventListener('keydown', (e) => {
  if (mode === 'keypad') {
    const n = e.key.match(/^\d$/) ? e.key : e.code.match(/^(?:Digit|Numpad)(\d)$/)?.[1];
    if (n) press(n); else if (e.key === 'Backspace') press('<'); else if (e.key === 'Escape') press('x');
    return;
  }
  if (mode === 'read') { if (['KeyE', 'Escape', 'Enter', 'Space'].includes(e.code)) play(); return; }
  if (mode === 'pause') { if (e.code === 'Escape') play(); return; }
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyF') toggleLight();
  if (e.code === 'KeyE') act();
  if (e.code === 'KeyR') useBox();
  if (e.code === 'KeyT') shoot();
  if (e.code === 'Escape' || e.code === 'KeyP') pause();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { if (mode !== 'pause') audio.resume(); return; }
  pause(); audio.pause();
});
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'play' && !touch) pause(); });
function turn(dx, dy, k) {
  if (mode !== 'play') return;
  player.yaw -= dx * k;
  if (player.hidden) player.yaw = THREE.MathUtils.clamp(player.yaw, player.hidden.yaw - 0.55, player.hidden.yaw + 0.55);
  player.pitch = THREE.MathUtils.clamp(player.pitch - dy * k, -1.1, 1.1);
}
addEventListener('mousemove', (e) => { if (document.pointerLockElement || e.buttons === 1) turn(e.movementX, e.movementY, 0.0022 * settings.look / 100); });
addEventListener('mousedown', (e) => { if (document.pointerLockElement && e.button === 0) shoot(); });
renderer.domElement.addEventListener('click', () => { if (mode === 'play' && !document.pointerLockElement) lock(); });

const stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, looker = { id: null, x: 0, y: 0 };
const pad = $('pad'), knob = $('knob'), ring = $('ring');
pad.addEventListener('pointerdown', (e) => {
  if (e.clientX < innerWidth * 0.45 && stick.id === null) {
    Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    ring.style.left = `${e.clientX}px`; ring.style.top = `${e.clientY}px`; ring.classList.add('on'); knob.style.transform = '';
  } else if (looker.id === null) Object.assign(looker, { id: e.pointerId, x: e.clientX, y: e.clientY });
  pad.setPointerCapture(e.pointerId);
});
pad.addEventListener('pointermove', (e) => {
  if (e.pointerId === stick.id) {
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
    const d = Math.hypot(dx, dy), max = 48;
    if (d > max) { dx *= max / d; dy *= max / d; }
    stick.x = dx / max; stick.y = dy / max; knob.style.transform = `translate(${dx}px, ${dy}px)`;
  } else if (e.pointerId === looker.id) {
    turn(e.clientX - looker.x, e.clientY - looker.y, 0.0055 * settings.look / 100);
    looker.x = e.clientX; looker.y = e.clientY;
  }
});
const release = (e) => {
  if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; ring.classList.remove('on'); }
  if (e.pointerId === looker.id) looker.id = null;
};
pad.addEventListener('pointerup', release); pad.addEventListener('pointercancel', release);
let runHeld = false;
const tap = (id, fn) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); fn(); });
tap('bAct', () => { actHeld = true; act(); }); tap('bLight', toggleLight); tap('bPause', pause); tap('bBox', useBox); tap('bShoot', shoot);
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) $('bAct').addEventListener(type, () => { actHeld = false; });
tap('bRun', () => { runHeld = !runHeld; $('bRun').classList.toggle('held', runHeld); });

$('start').onclick = () => begin(0);
$('continue').onclick = () => begin(save.level);
$('resume').onclick = play;
$('restart').onclick = () => { load(level); play(); };
$('retry').onclick = () => { if ($('retry').textContent === 'Recommencer') load(0); else load(level); fade = 0; play(); banner(LEVELS[level].name, LEVELS[level].goal); };
$('closeNote').onclick = play;
function applySettings() {
  audio.setVolume(settings.volume / 100);
  player.sight = DIFF[settings.diff].sight;
  for (const id of ['volume', 'light', 'look']) $(id).value = settings[id];
  for (const b of document.querySelectorAll('[data-diff]')) b.classList.toggle('chosen', b.dataset.diff === settings.diff);
  $('diffText').textContent = DIFF[settings.diff].text;
  try { localStorage.setItem('c9a-settings', JSON.stringify(settings)); } catch { /* navigation privée */ }
}
for (const id of ['volume', 'light', 'look']) $(id).oninput = (e) => { settings[id] = Number(e.target.value); applySettings(); };
for (const b of document.querySelectorAll('[data-diff]')) b.onclick = () => { settings.diff = b.dataset.diff; applySettings(); };
$('openSettings').onclick = () => screen('settings');
$('pauseSettings').onclick = () => screen('settings');
$('closeSettings').onclick = () => screen(mode === 'pause' ? 'pause' : 'menu');
applySettings();
for (const b of document.querySelectorAll('[data-k]')) b.onclick = () => press(b.dataset.k);
function begin(i) {
  audio.start();
  if (level !== i) load(i);
  play(); banner(LEVELS[i].name, LEVELS[i].goal);
}

/* ---------- boucle ---------- */
function collides(x, z, r = 0.36) {
  for (const b of world.colliders) {
    const dx = x - Math.max(b.minX, Math.min(x, b.maxX)), dz = z - Math.max(b.minZ, Math.min(z, b.maxZ));
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

function update(dt) {
  clock += dt;
  for (const task of [...tasks]) { task.t -= dt; if (task.t <= 0) { tasks.splice(tasks.indexOf(task), 1); task.fn(); } }
  if (mode !== 'play') return;

  /* déplacement */
  let f = -stick.y, s = stick.x;
  if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
  if (keys.has('KeyD')) s += 1;
  if (keys.has('KeyA')) s -= 1;
  if (keys.has('ArrowLeft')) turn(-1.9 * dt, 0, 1);
  if (keys.has('ArrowRight')) turn(1.9 * dt, 0, 1);
  const len = Math.hypot(f, s), moving = !player.hidden && len > 0.12;
  player.running = moving && (keys.has('ShiftLeft') || keys.has('ShiftRight') || runHeld) && player.stamina > 1;
  if (moving) {
    const speed = (player.running ? 4.6 : 2.5) * dt / Math.max(1, len);
    const dx = (-Math.sin(player.yaw) * f + Math.cos(player.yaw) * s) * speed;
    const dz = (-Math.cos(player.yaw) * f - Math.sin(player.yaw) * s) * speed;
    if (!collides(player.pos.x + dx, player.pos.z)) player.pos.x += dx;
    if (!collides(player.pos.x, player.pos.z + dz)) player.pos.z += dz;
    bob += dt * (player.running ? 13 : 8);
    stepT -= dt;
    if (stepT <= 0) {
      audio.play(`step${Math.floor(Math.random() * 4)}`, { vol: player.running ? 0.55 : 0.25, rate: 0.92 + Math.random() * 0.16 });
      stepT = player.running ? 0.3 : 0.55;
      if (player.running && monster.root.position.distanceTo(player.pos) < 9) brain.hear(new THREE.Vector3(player.pos.x, 0, player.pos.z));
    }
  }
  player.stamina = THREE.MathUtils.clamp(player.stamina + (player.running ? -17 : 13) * dt, 0, 100);
  if (player.stamina <= 1) { runHeld = false; $('bRun').classList.remove('held'); }
  if (player.light) {
    player.battery = Math.max(0, player.battery - 0.5 * DIFF[settings.diff].drain * dt);
    if (player.battery <= 0) { player.light = false; say('La lampe est morte. Il faut des piles.'); }
  }

  /* elle */
  let dist;
  if (apparition > 0) {
    apparition -= dt;
    dist = monster.root.position.distanceTo(player.pos);
    if (apparition <= 0 || dist < 3) {
      // elle repart le plus loin possible
      apparition = 0; flicker = 0.4; brain.reset(world); brain.grace = 4;
      const far = world.open.map(([r, c]) => world.center(r, c)).sort((a, b) => b.distanceTo(player.pos) - a.distanceTo(player.pos));
      monster.root.position.copy(far[0]);
    }
  } else {
    const r = brain.update(dt, world, player, LEVELS[level].speed * DIFF[settings.diff].speed);
    dist = r.dist;
    brain.animate(clock, dt);
    if (brain.step) { // ses pas, lourds, qu'on entend approcher
      const at = { x: monster.root.position.x, y: 0.2, z: monster.root.position.z };
      audio.play('stomp', { at, vol: brain.state === 'chase' ? 2.2 : 1.4, rate: 0.75 + Math.random() * 0.12 });
      audio.play(`step${Math.floor(Math.random() * 4)}`, { at, vol: 1.4, rate: 0.6 });
    }
    if (r.spotted) { audio.play('growl', { vol: 1.4, at: monster.root.position }); flicker = 0.7; }
    if (!player.hidden && !brain.dead && brain.grace <= 0 && dist < 0.85 && canSee(world, monster.root.position, player.pos)) caught();
  }
  if (mode !== 'play') return;

  gun.update(dt);
  $('bShoot').textContent = `tirer ${gun.ammo}`;
  $('ammo').textContent = `Balles : ${gun.ammo}`;
  if (musicBox.update(dt)) say('La musique s\'est arrêtée.');

  /* ambiance */
  const chasing = brain.state === 'chase';
  weather.update(dt, player.pos);
  scares.update(dt, !chasing && !brain.music && !player.hidden && apparition <= 0 && dist > 6);
  const danger = THREE.MathUtils.clamp(1 - (dist - 2) / 10, 0, 1);
  audio.layer('tension', danger * 0.75);
  audio.layer('chase', chasing ? 0.8 : 0, chasing ? 0.15 : 1.2);
  beatT -= dt;
  if (danger > 0.25 && beatT <= 0) { audio.play('heart', { vol: 0.3 + danger }); beatT = 1.15 - danger * 0.7; }
  grade.uniforms.danger.value += (Math.max(danger * 0.7, chasing ? 0.9 : 0) - grade.uniforms.danger.value) * Math.min(1, dt * 3);
  if ((timers.girl -= dt) <= 0) { timers.girl = 15; if (!chasing && !brain.music && !scares.busy) girl(); }
  if ((timers.knock -= dt) <= 0) { timers.knock = 25; if (!chasing && !brain.music && !scares.busy) knock(); }
  if ((timers.creak -= dt) <= 0) {
    timers.creak = 6 + Math.random() * 7;
    audio.play(`creak${Math.floor(Math.random() * 3)}`, { vol: 0.5, at: { x: player.pos.x + Math.random() * 12 - 6, y: 3, z: player.pos.z + Math.random() * 12 - 6 } });
  }
  if ((timers.whisper -= dt) <= 0) { timers.whisper = 30 + Math.random() * 20; if (!chasing) { audio.play('whisper0', { vol: 0.8 }); flicker = 0.5; } }
  if (!seen.has('deep') && level > 0) {
    const [r] = world.cellOf(player.pos.x, player.pos.z);
    if (r >= world.rows / 2) { seen.add('deep'); flicker = 1.4; later(0.8, appear); }
  }

  cranking(aimed(), dt);
  $('bBox').textContent = musicBox.placed ? 'reprendre' : 'boîte';
  const th = aimed(), text = label(th);
  $('prompt').textContent = text ? (touch ? text : `E · ${text}`) : '';
  $('bAct').classList.toggle('ready', !!th);
  for (const [id, v] of [['battery', player.battery], ['stamina', player.stamina]]) {
    $(id).firstElementChild.style.width = `${v}%`;
    $(id).classList.toggle('quiet', v > 99 || (id === 'battery' && v > 45));
  }
}

function render(dt) {
  camera.position.set(player.pos.x, (player.hidden ? 1.55 : 1.62) + (mode === 'play' ? Math.sin(bob) * (player.running ? 0.05 : 0.022) : 0) + Math.sin(clock * 1.7) * 0.006, player.pos.z);
  shake = Math.max(0, shake - dt * (mode === 'caught' ? 0.5 : 0.9));
  camera.position.x += (Math.random() - 0.5) * shake * 0.09;
  camera.position.y += (Math.random() - 0.5) * shake * 0.09;
  camera.rotation.set(player.pitch, player.yaw, (Math.random() - 0.5) * shake * 0.05 + Math.sin(bob * 0.5) * 0.003);

  flicker = Math.max(0, flicker - dt);
  const low = player.battery < 18 && Math.random() > 0.9;
  torch.visible = true;
  gun.render(dt, !player.hidden && mode !== 'caught' && mode !== 'menu');
  // comme l'œil, la lampe s'adapte : moins forte quand on est collé à un mur
  let ahead = 0.4;
  while (ahead < 5 && !collides(player.pos.x - Math.sin(player.yaw) * ahead, player.pos.z - Math.cos(player.yaw) * ahead, 0.05)) ahead += 0.2;
  const aim = mode === 'caught' ? 0.07 : THREE.MathUtils.clamp(Math.pow(ahead / 4.5, 1.3), 0.2, 1);
  adapt += (aim - adapt) * Math.min(1, dt * (mode === 'caught' ? 30 : 6));
  torch.intensity = !player.light || player.hidden || scares.blackout ? 0 : ((flicker > 0 && Math.random() > 0.55) || low ? 4 : 42) * adapt;

  const near = world.lights.map((l) => ({ l, d: l.pos.distanceTo(camera.position) })).sort((a, b) => a.d - b.d);
  const edge = near[pool.length]?.d ?? 30;
  pool.forEach((light, i) => {
    const e = near[i];
    if (!e) { light.intensity = 0; return; }
    const { l, d } = e;
    light.position.copy(l.pos); light.color.setHex(l.color); light.distance = l.range;
    const fl = l.flicker ? 0.82 + Math.sin(clock * 13 + l.pos.x) * 0.1 + Math.sin(clock * 29 + l.pos.z) * 0.08 : 1;
    const out = flicker > 0 && Math.random() > 0.6 ? 0.15 : 1;
    const power = l.window ? (scares.blackout ? 0.35 : 1) + weather.flash * 9 : scares.blackout ? 0 : 1;
    light.intensity = l.power * power * fl * out * THREE.MathUtils.clamp((edge - d) / 2, 0, 1);
  });

  if (world.exit) {
    const open = mode === 'transition' ? -1.5 : 0;
    world.exit.pivot.rotation.y += (open - world.exit.pivot.rotation.y) * Math.min(1, dt * 2.5);
  }
  fade += ((mode === 'transition' ? 1 : 0) - fade) * Math.min(1, dt * 2.2);
  grade.uniforms.fade.value = fade;
  grade.uniforms.time.value = clock;
  audio.listener(camera.position, player.yaw);
  const bright = settings.light / 100;
  renderer.toneMappingExposure = (player.hidden ? 3 : 1.4) * bright; // l'œil s'habitue au noir de l'armoire
  hemi.intensity = (scares.blackout ? 0.12 : 1.5 * bright) + weather.flash * 5;
  materials().flame.visible = !scares.blackout;
  world.night.color.setRGB(2.1, 0.55, 0.5).multiplyScalar(1 + weather.flash * 4);
  composer.render();
}

/* la résolution baisse toute seule si l'appareil peine */
let frames = 0, spent = 0, last = performance.now();
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(raw, 0.05);
  last = now;
  update(dt); render(dt);
  if (mode === 'play' && raw < 0.5) {
    frames++; spent += raw;
    if (spent > 3) {
      if (frames / spent < 33 && ratio > 0.7) { ratio = Math.max(0.7, ratio - 0.2); renderer.setPixelRatio(ratio); composer.setPixelRatio(ratio); }
      frames = 0; spent = 0;
    }
  }
  requestAnimationFrame(frame);
}
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

materials();
await Promise.race([
  Promise.all([document.fonts.load('40px Caveat'), document.fonts.load('20px "EB Garamond"')]),
  new Promise((r) => setTimeout(r, 2500)),
]).catch(() => {});
load(0);
$('start').disabled = false;
$('start').textContent = 'Entrer';
if (save.level > 0) $('continue').hidden = false;
requestAnimationFrame(frame);

if (new URLSearchParams(location.search).has('debug')) {
  window.game = { gun, shoot, musicBox, useBox, audio, scares, weather, settings, player, brain, monster, get world() { return world; }, get mode() { return mode; }, load, act, appear, caught, press, renderer, update };
}
