const tracks = Object.fromEntries(
  ["theme", "wilds", "overlord"].map((key) => {
    const el = new Audio(files[key]);
    el.loop = true;
    el.volume = 0;
    el.preload = "auto";
    return [key, el];
  }),
);
let audio,
  noise,
  master,
  playing = false,
  mode = "wilds",
  config = {},
  quiet = false,
  paused = false,
  fade = 0;
const cooldowns = {};
let song = null;
// Effects are decoded once. Per-sound throttles keep a group of simultaneous
// hits from summing to an uncomfortable spike.
const samples = new Map();
const recordings = {
  slash: ["blades", 0.23, 0.3],
  cut: ["blades", 0.5, 0.3],
  crit: ["blades", 0.29, 0.51],
  inferno: ["cinder", 0.34, 0.67],
  crash: ["cinder", 0.32, 0.56],
  ice: ["glacier", 0.22, 0.31],
  freeze: ["glacier", 0.83, 0.63],
  thunder: ["storm", 0.43, 0.67],
  zap: ["storm", 0.11, 0.38],
  void: ["nether", 0.46, 0.64],
  magic: ["nether", 0.13, 0.46],
  roar: ["beast", 0.7, 1.5],
  bell: ["bell", 1.62, 2.3],
};
const latest = {};
function loadSamples() {
  for (let key of new Set(Object.values(recordings).map((r) => r[0]))) {
    const f = files["fx" + key];
    if (!f) continue;
    const s = atob(f.slice(f.indexOf(",") + 1)),
      b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    audio
      .decodeAudioData(b.buffer)
      .then((buf) => samples.set(key, buf))
      .catch(() => {});
  }
}
function sample(event, time) {
  const cue = recordings[event];
  if (!cue) return;
  const [key, volume, interval] = cue;
  if (!samples.has(key) || time < (latest[key] || 0)) return;
  latest[key] = time + interval;
  const src = audio.createBufferSource(),
    gain = audio.createGain();
  src.buffer = samples.get(key);
  src.playbackRate.value =
    key === "bell"
      ? 1
      : key === "beast"
        ? 0.83 + Math.random() * 0.15
        : 0.89 + Math.random() * 0.22;
  gain.gain.value = volume;
  src.connect(gain);
  gain.connect(master);
  src.start();
}
export function settings(c) {
  config = c;
  if (master) master.gain.value = quiet || c.muted ? 0 : c.sfx * 0.01;
  if (playing) mix();
}
function mix() {
  if (!playing) return;
  if (song !== mode) {
    song = mode;
    tracks[mode].currentTime = 0;
  }
  for (let [k, el] of Object.entries(tracks)) {
    const target =
      !config.muted && !quiet && k === mode
        ? config.music * 0.0059 * (paused ? 0.58 : 1)
        : 0;
    if (target > 0 && el.paused) el.play().catch(() => {});
    if (Math.abs(el.volume - target) < 0.012) el.volume = target;
    else el.volume += (target - el.volume) * 0.096;
    if (el.volume === 0 && !target && !el.paused) el.pause();
  }
}
export function startAudio() {
  if (config.muted || quiet) return;
  if (!audio) {
    try {
      audio = new AudioContext();
      loadSamples();
      noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
      let data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      master = audio.createGain();
      let limiter = audio.createDynamicsCompressor();
      limiter.threshold.value = -15;
      limiter.ratio.value = 7;
      master.connect(limiter);
      limiter.connect(audio.destination);
      master.gain.value = config.sfx * 0.01;
    } catch {
      return;
    }
  }
  if (audio.state === "suspended") audio.resume().catch(() => {});
  if (!playing) {
    playing = true;
    mix();
    fade = setInterval(mix, 45);
  }
}
export function music(key, pause = false) {
  mode = key;
  paused = pause;
  mix();
}
export function focusSound(enabled) {
  quiet = !enabled;
  settings(config);
}
export function sound(name, chapter = 0, side = 1) {
  if (!audio || config.muted || quiet || !master) return;
  const t = audio.currentTime;
  if (t < (cooldowns[name] || 0)) return;
  cooldowns[name] =
    t +
    ({
      thud: 0.18,
      hit: 0.093,
      crit: 0.12,
      ready: 0.52,
      loot: 0.16,
      crash: 0.17,
      step: 0.118,
    }[name] || 0.072);
  sample(name, t);
  if (name === "roar" || name === "bell") return;
  function voice(f, end, d, v, delay = 0, rough = false, mode = "sine") {
    const s = t + delay,
      n = rough ? audio.createBufferSource() : audio.createOscillator(),
      g = audio.createGain();
    let p;
    if (rough) {
      n.buffer = noise;
      let filter = audio.createBiquadFilter();
      filter.type = "bandpass";
      p = filter.frequency;
      filter.Q.value = 0.82;
      n.connect(filter);
      filter.connect(g);
    } else {
      n.type = mode;
      p = n.frequency;
      n.connect(g);
    }
    p.setValueAtTime(f, s);
    p.exponentialRampToValueAtTime(end, s + d);
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(v, s + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, s + d);
    g.connect(master);
    n.start(s);
    n.stop(s + d);
  }
  const metal = (f, vol) => {
    for (let k of [1, 1.413, 2.71, 4.08])
      voice(f * k, f * k * 0.92, 0.37 / k, vol / k, 0.015);
  };
  const crack = (speed, amount) => {
    voice(3000 * speed, 75, 0.25, amount, 0, true);
    voice(130 * speed, 36, 0.34, amount * 0.65);
  };
  switch (name) {
    case "ui":
      voice(1100, 240, 0.15, 0.07, 0, true);
      metal(432, 0.038);
      break;
    case "loot":
      metal(1380, 0.056);
      voice(738, 2211, 0.24, 0.049);
      break;
    case "ready":
      metal(700, 0.035);
      voice(510, 1320, 0.32, 0.046);
      break;
    case "relic":
      metal(620, 0.09);
      voice(258, 387, 1.2, 0.075);
      voice(3600, 500, 0.74, 0.135, 0, true);
      break;
    case "heal":
      voice(740, 1460, 0.6, 0.07);
      voice(1100, 2090, 0.55, 0.05, 0.06);
      break;
    case "ice":
      voice(1320, 770, 0.29, 0.05);
      voice(7600, 820, 0.33, 0.19, 0, true);
      break;
    case "zap":
      voice(4300, 190, 0.19, 0.32, 0, true);
      voice(400, 57, 0.16, 0.1);
      break;
    case "dash":
      voice(350, 3500, 0.14, 0.27, 0, true);
      voice(2300, 103, 0.32, 0.33, 0.07, true);
      break;
    case "slash":
      voice(600, 4400, 0.11, 0.22, 0, true);
      voice(2300, 160, 0.24, 0.32, 0.05, true);
      voice(244, 63, 0.17, 0.095, 0.065);
      break;
    case "magic":
      voice(160, 660, 0.32, 0.064);
      voice(3200, 177, 0.4, 0.23, 0, true);
      break;
    case "hit":
      crack(0.67 + Math.random() * 0.6, 0.16);
      break;
    case "crit":
      metal(492, 0.043);
      crack(1.4, 0.33);
      break;
    case "hurt":
      voice(208, 32, 0.25, 0.27);
      voice(1250, 90, 0.29, 0.4, 0, true);
      break;
    case "thud":
      voice(122, 36, 0.36, 0.15);
      voice(850, 160, 0.27, 0.19, 0, true);
      break;
    case "cut":
      for (let i = 0; i < 3; i++) {
        voice(407, 5600, 0.127, 0.23, i * 0.057, true);
        voice(2000, 400, 0.249, 0.32, 0.07 + i * 0.06, true);
      }
      break;
    case "inferno":
      voice(2200, 113, 1.3, 0.56, 0, true);
      voice(112, 38, 0.9, 0.21);
      break;
    case "freeze":
      for (let i = 0; i < 6; i++)
        voice(610 + i * 152, 1240 + i * 71, 0.38, 0.037, 0.045 * i);
      voice(6200, 260, 0.72, 0.23, 0, true);
      break;
    case "void":
      voice(87, 40, 0.91, 0.24, 0, false, "triangle");
      voice(1690, 74, 1, 0.35, 0, true);
      voice(497, 161, 0.84, 0.06);
      break;
    case "thunder":
      for (let i = 0; i < 5; i++)
        voice(3500 - i * 440, 60, 0.88, 0.3, i * 0.073, true);
      voice(126, 41, 0.8, 0.18);
      break;
    case "step": {
      const grain = [960, 1640, 610, 1250, 720][chapter] || 840;
      const rate = 1 + 0.046 * side + Math.random() * 0.067;
      voice(grain * rate, 131, chapter === 1 ? 0.208 : 0.123, 0.041, 0, true);
      voice(152 * rate, 71, 0.113, 0.023);
      voice(grain * 1.43 * rate, 314, 0.061, 0.012, 0.049, true);
      break;
    }
    default:
      voice(138, 30, 0.94, 0.23);
      voice(2100, 60, 0.92, 0.43, 0, true);
      voice(63, 34, 0.85, 0.19, 0.18);
  }
}
