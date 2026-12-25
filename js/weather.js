// La pluie dehors : son, gouttes sur les vitres, éclairs et tonnerre.
export function createWeather({ audio, later }) {
  let world, level = 0, next = 8, age = 9;
  const weather = {
    flash: 0,
    reset(w, l) { world = w; level = l; next = 7; age = 9; this.flash = 0; },
    strike() {
      age = 0; next = 14 + Math.random() * 18;
      // plus le tonnerre tarde, plus l'orage est loin
      const delay = 0.25 + Math.random() * 1.8;
      later(delay, () => audio.play(`thunder${delay < 0.9 ? 0 : 1}`, { vol: 1.5 - delay * 0.45 }));
    },
    update(dt, pos) {
      if ((next -= dt) <= 0) this.strike();
      age += dt;
      this.flash = age < 0.09 ? 1 : age < 0.18 ? 0.1 : age < 0.3 ? 0.75 : age < 1 ? 0.75 * Math.exp(-(age - 0.3) * 7) : 0;
      world.rain.offset.y = (world.rain.offset.y + dt * 1.7) % 1;
      const d = Math.min(30, ...world.windows.map((w) => w.pos.distanceTo(pos)));
      const near = Math.max(0, Math.min(1, 1 - (d - 2) / 8));
      audio.layer('rain', (level === 2 ? 0.17 : 0.06) + near * 0.13, 0.4); // le grenier est sous le toit
    },
  };
  return weather;
}
