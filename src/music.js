/*
 * Background music, played live by the browser: a tiptoeing lounge tune for a shop with a
 * secret. Plucked bass, finger snaps and a vibraphone, in a minor key that keeps smiling.
 */
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const BEAT = 0.56;
const BAR = BEAT * 4;
// one bar each: bass note, its partner, then the chord
const CHORDS = [
  [45, 40, 60, 64, 67, 71], // Am9
  [38, 45, 60, 64, 66, 69], // D9
  [38, 45, 60, 64, 65, 69], // Dm9
  [43, 38, 59, 64, 65, 69], // G13
  [36, 43, 59, 62, 64, 67], // Cmaj9
  [41, 36, 57, 60, 64, 67], // Fmaj9
  [47, 41, 57, 62, 65, 69], // Bm7b5
  [40, 47, 56, 62, 64, 71], // E7
];
// the tune, bar by bar: [beat, note]
const TUNE = [
  [[1, 69], [1.5, 72], [2, 75], [2.5, 76]],
  [[0.5, 76], [1, 72], [2, 69]],
  [[1, 69], [1.5, 72], [2, 76], [2.5, 77]],
  [[0.5, 76], [1, 74], [2, 71]],
  [[0, 79], [1.5, 76], [2, 74], [3, 71]],
  [[0, 72], [1.5, 71], [2, 69], [3, 76]],
  [[1, 74], [1.5, 77], [2, 81], [3, 80]],
  [[0.5, 76], [1.5, 74], [2, 71], [3, 68]],
];
const INTRO = 2; // bars of bass and snaps before anything else
// how each place sounds: how bright, how much echo, how loud the tune is
const ROOMS = {
  store: [3800, 0.22, 1],
  whoami: [2600, 0.18, 0.8],
  experience: [2000, 0.25, 0.8],
  projects: [5000, 0.42, 0.85],
  education: [3000, 0.32, 0.95],
  leave: [650, 0.25, 0.6], // heard from the car park
};

// Builds the whole piece on any audio context. `write(to)` lays down the notes up to that time.
export function compose(ctx, out, random = Math.random) {
  const gain = (value, to) => {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  };
  const noise = (seconds, channels, shape) => {
    const n = Math.floor(ctx.sampleRate * seconds);
    const b = ctx.createBuffer(channels, n, ctx.sampleRate);
    for (let c = 0; c < channels; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (random() * 2 - 1) * shape(i / n);
    }
    return b;
  };
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = ROOMS.store[0];
  tone.Q.value = 0.4;
  tone.connect(out);
  const hall = ctx.createConvolver();
  hall.buffer = noise(1.8, 2, (k) => (1 - k) ** 3);
  const wet = gain(ROOMS.store[1], out);
  hall.connect(wet);
  tone.connect(hall);
  const dry = gain(1, tone);
  const tune = gain(ROOMS.store[2], dry);

  const pan = (x, to) => {
    const p = ctx.createStereoPanner();
    p.pan.value = x;
    p.connect(to);
    return p;
  };
  // a note that is struck and then rings away
  function strike(type, freq, at, level, length, to) {
    const g = gain(0, to);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.connect(g);
    o.start(at);
    o.stop(at + length + 0.02);
    o.onended = () => g.disconnect();
  }
  const vibes = pan(0.2, tune);
  const guitar = pan(-0.3, tune);
  const low = pan(0, dry);
  // vibraphone: a soft bar, its bright overtone, and the slow wobble of the motor
  const motor = ctx.createOscillator();
  motor.frequency.value = 4.6;
  const wobble = gain(1, vibes);
  motor.connect(gain(0.18, wobble.gain));
  motor.start();
  const bell = (midi, at, level) => {
    strike('sine', hz(midi), at, level, 1.9, wobble);
    strike('sine', hz(midi) * 4, at, level * 0.16, 0.35, wobble);
  };
  const pluck = (midi, at, level) => {
    strike('triangle', hz(midi), at, level, 0.6, low);
    strike('sine', hz(midi) * 2, at, level * 0.35, 0.22, low);
  };
  const chop = (midi, at, level) => strike('triangle', hz(midi), at, level, 0.28, guitar);

  const click = noise(0.09, 1, (k) => (1 - k) ** 5);
  function tap(at, freq, level, to) {
    const s = ctx.createBufferSource();
    s.buffer = click;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = freq;
    band.Q.value = 1.6;
    const g = gain(level, to);
    s.connect(band);
    band.connect(g);
    s.start(at);
    s.onended = () => g.disconnect();
  }
  const fingers = pan(-0.15, dry);
  const brush = pan(0.35, dry);

  function bar(index, start) {
    // off-beats land late, which gives it the swagger
    const when = (beat) => start + (beat % 1 ? Math.floor(beat) + 0.64 : beat) * BEAT + random() * 0.008;
    const n = Math.max(0, index - INTRO);
    const [root, partner, ...chord] = CHORDS[n % 8];
    const [next] = CHORDS[index < INTRO ? 0 : (n + 1) % 8];
    pluck(root, when(0), 0.15);
    pluck(partner, when(2), 0.12);
    if (index % 2) pluck(next + (random() < 0.5 ? 1 : -1), when(3.5), 0.09); // creeps up on the next chord
    for (const b of [1, 3]) tap(when(b), 1900, 0.2, fingers);
    for (const b of [0, 1, 1.5, 2, 3, 3.5]) tap(when(b), 6500, b % 1 ? 0.03 : 0.045, brush);
    if (index < INTRO) return;
    for (const b of n % 2 ? [1.5] : [1.5, 3]) for (const m of chord.slice(0, 3)) chop(m, when(b), 0.028);
    // tune, then a breather with a few stray sparkles, then the tune again with an echo on top
    const pass = Math.floor(n / 8) % 3;
    if (pass === 1) {
      if (random() < 0.75) {
        const from = Math.floor(random() * 2);
        [0, 1, 2].forEach((i) => bell(chord[from + i] + 12, when(2 + i * 0.5), 0.04));
      }
      return;
    }
    for (const [beat, midi] of TUNE[n % 8]) {
      bell(midi, when(beat), 0.085);
      if (pass === 2 && beat >= 2) bell(midi + 12, when(beat) + BEAT * 0.75, 0.02);
    }
  }

  let next = 0;
  const begin = ctx.currentTime + 0.1;
  return {
    write(to) {
      while (begin + next * BAR < to) bar(next, begin + next++ * BAR);
    },
    room(name) {
      const [bright, echo, loud] = ROOMS[name] ?? ROOMS.store;
      const now = ctx.currentTime;
      tone.frequency.setTargetAtTime(bright, now, 1.6);
      wet.gain.setTargetAtTime(echo, now, 1.6);
      tune.gain.setTargetAtTime(loud, now, 1.6);
    },
  };
}

const KEY = 'supermarket-music';
const VOLUME = 1.5;

export function makeMusic() {
  let on = true;
  try {
    on = localStorage.getItem(KEY) !== 'off';
  } catch {} // storage can be blocked; the music then simply starts on
  let ctx = null;
  let piece = null;
  let master = null;
  let place = 'store';
  let rest = 0;

  // Browsers only allow sound after a click, so nothing is built until the visitor walks in.
  function build() {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio({ latencyHint: 'playback' });
    const limit = ctx.createDynamicsCompressor();
    limit.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(limit);
    piece = compose(ctx, master);
    piece.room(place);
    // stay a few seconds ahead of what is being heard
    setInterval(() => ctx.state === 'running' && piece.write(ctx.currentTime + 4), 700);
  }
  function apply() {
    clearTimeout(rest);
    if (!ctx) return;
    const audible = on && !document.hidden;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(audible ? VOLUME : 0, ctx.currentTime, audible ? 1.4 : 0.12);
    if (audible) ctx.resume().then(() => piece.write(ctx.currentTime + 4), () => {});
    else rest = setTimeout(() => ctx.suspend(), 700);
  }
  document.addEventListener('visibilitychange', apply);

  let started = false;
  return {
    get on() {
      return on;
    },
    // call from a click
    start() {
      started = true;
      if (on && !ctx) build();
      apply();
    },
    toggle() {
      on = !on;
      try {
        localStorage.setItem(KEY, on ? 'on' : 'off');
      } catch {}
      if (on && started && !ctx) build();
      apply();
      return on;
    },
    moo() {
      if (!on || ctx?.state !== 'running') return;
      const at = ctx.currentTime + 0.05;
      const voice = ctx.createOscillator();
      voice.type = 'sawtooth';
      for (const [k, f] of [[0, 118], [0.35, 150], [1.1, 142], [1.7, 104]]) k ? voice.frequency.linearRampToValueAtTime(f, at + k) : voice.frequency.setValueAtTime(f, at);
      const out = ctx.createGain();
      for (const [k, v] of [[0, 0], [0.25, 0.16], [1.2, 0.13], [1.75, 0]]) k ? out.gain.linearRampToValueAtTime(v, at + k) : out.gain.setValueAtTime(v, at);
      // "mmm" opening into "ooo"
      for (const [from, to, q, level] of [[230, 430, 4, 1], [620, 860, 6, 0.45]]) {
        const mouth = ctx.createBiquadFilter();
        mouth.type = 'bandpass';
        mouth.Q.value = q;
        mouth.frequency.setValueAtTime(from, at);
        mouth.frequency.linearRampToValueAtTime(to, at + 0.6);
        const g = ctx.createGain();
        g.gain.value = level;
        voice.connect(mouth).connect(g).connect(out);
      }
      out.connect(master);
      voice.start(at);
      voice.stop(at + 1.8);
      voice.onended = () => out.disconnect();
    },
    room(name) {
      place = name;
      piece?.room(name);
    },
    get state() {
      return ctx?.state ?? 'none';
    },
  };
}
