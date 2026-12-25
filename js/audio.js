// Bande son : musique en boucles et bruits placés dans l'espace.
const NAMES = ['amb', 'tension', 'chase', 'step0', 'step1', 'step2', 'step3', 'creak0', 'creak1', 'creak2', 'knock', 'slam',
  'girl0', 'girl1', 'girl2', 'whisper0', 'whisper1', 'scream', 'breath', 'heart', 'pickup', 'click', 'unlock', 'paper', 'growl',
  'rain', 'thunder0', 'thunder1', 'stomp', 'musicbox', 'shot'];

const files = Object.fromEntries(NAMES.map((n) => [n,
  fetch(new URL(`../assets/audio/${n}.mp3`, import.meta.url)).then((r) => r.arrayBuffer()).catch(() => null)]));
const buffers = {}, layers = {};
let ctx, master, started = false;

export const audio = {
  volume: 0.85,
  get loaded() { return Object.values(buffers).filter(Boolean).length; },
  async start() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.connect(ctx.destination);
      master = ctx.createGain(); master.gain.value = this.volume; master.connect(comp);
    }
    ctx.resume();
    if (started) return;
    started = true;
    await Promise.all(NAMES.map(async (n) => {
      const data = await files[n];
      if (data) buffers[n] = await ctx.decodeAudioData(data).catch(() => null);
    }));
    // nom, volume, durée de la boucle (0 = fichier entier)
    for (const [name, vol, loop] of [['amb', 0.5, 48], ['tension', 0, 48], ['chase', 0, 48], ['breath', 0, 0], ['rain', 0.07, 16]]) {
      if (!buffers[name]) continue;
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = buffers[name]; src.loop = true;
      const offset = loop ? 1 : 0;
      if (loop) { src.loopStart = 1; src.loopEnd = 1 + loop; }
      gain.gain.value = vol;
      src.connect(gain); gain.connect(master); src.start(0, offset);
      layers[name] = gain;
    }
  },
  setVolume(v) { this.volume = v; if (master) master.gain.value = v; },
  pause() { ctx?.suspend(); },
  resume() { ctx?.resume(); },
  layer(name, value, speed = 0.6) { layers[name]?.gain.setTargetAtTime(value, ctx.currentTime, speed); },
  play(name, { vol = 1, at = null, rate = 1 } = {}) {
    if (!ctx || !buffers[name]) return;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buffers[name]; src.playbackRate.value = rate; gain.gain.value = vol;
    src.connect(gain);
    if (at) {
      const pan = ctx.createPanner();
      pan.panningModel = 'HRTF'; pan.distanceModel = 'inverse'; pan.refDistance = 3.5; pan.rolloffFactor = 0.9;
      if (pan.positionX) { pan.positionX.value = at.x; pan.positionY.value = at.y ?? 1.5; pan.positionZ.value = at.z; }
      else pan.setPosition(at.x, at.y ?? 1.5, at.z);
      gain.connect(pan); pan.connect(master);
    } else gain.connect(master);
    src.start();
  },
  // boucle placée dans l'espace ; renvoie de quoi l'arrêter
  loop(name, { vol = 1, at }) {
    if (!ctx || !buffers[name]) return { stop() {} };
    const src = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createPanner();
    src.buffer = buffers[name]; src.loop = true; gain.gain.value = vol;
    pan.panningModel = 'HRTF'; pan.distanceModel = 'inverse'; pan.refDistance = 3.5; pan.rolloffFactor = 0.9;
    if (pan.positionX) { pan.positionX.value = at.x; pan.positionY.value = at.y ?? 0.3; pan.positionZ.value = at.z; }
    else pan.setPosition(at.x, at.y ?? 0.3, at.z);
    src.connect(gain); gain.connect(pan); pan.connect(master); src.start();
    return { stop() { gain.gain.setTargetAtTime(0, ctx.currentTime, 0.12); src.stop(ctx.currentTime + 0.6); } };
  },
  listener(pos, yaw) {
    if (!ctx) return;
    const l = ctx.listener, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (l.positionX) {
      l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z;
      l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz;
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
  },
};
