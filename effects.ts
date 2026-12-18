import { seededRandom } from './random.ts';

const tau = 2 * Math.PI;
// These voices have no significant content above 10 kHz. Use a fixed sample
// rate to keep the noise level consistent and first-gesture synthesis short.
const rate = 24000;

function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function formant(frequency: number, width: number) {
  const r = Math.exp(-Math.PI * width / rate);
  const feedback = 2 * r * Math.cos(tau * frequency / rate);
  let a = 0, b = 0, prev = 0, older = 0;
  return (input: number) => {
    const next = (1 - r) * (input - older) + feedback * a - r * r * b;
    older = prev;
    prev = input;
    b = a;
    a = next;
    return next;
  };
}

// A landing is one point on the snow. Keep the crunch mono until it is
// panned to the paw, with a low descending thump under the heavier step.
export function pawImpact(ctx: BaseAudioContext, kind: 'bear' | 'hare') {
  const heavy = kind === 'bear';
  const sound = ctx.createBuffer(1, rate * (heavy ? 0.32 : 0.117), rate);
  const samples = sound.getChannelData(0);
  const random = seededRandom(660);
  const snow = heavy ? formant(843, 1140) : formant(2360, 1970);
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const thump = heavy ? Math.sin(tau * (49 * t + 2 * (1 - Math.exp(-46 * t)))) * Math.exp(-23 * t) : 0;
    const crunch = snow(random() * 2 - 1) * (Math.exp(-67 * t) + 0.57 * Math.exp(-97 * Math.abs(t - 0.028)));
    samples[i] = Math.tanh(thump + 1.83 * crunch) * smooth(t / 0.004);
  }
  return sound;
}

// A short attack, the hollow knock of the stump and a second crack
// as the fibres give way. Let the lower notes ring a little longer.
export function woodChop(ctx: BaseAudioContext) {
  const sound = ctx.createBuffer(1, rate * 0.31, rate);
  const samples = sound.getChannelData(0);
  const random = seededRandom(903);
  const wood = formant(822, 215), splinter = formant(3470, 1710);
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const noise = random() * 2 - 1;
    const knock = Math.sin(tau * 183 * t) * Math.exp(-t * 23) +
      0.81 * Math.sin(tau * 396 * t) * Math.exp(-t * 47);
    const snap = Math.exp(-t * 120) + 0.72 * Math.exp(-Math.abs(t - 0.032) * 135);
    const crack = wood(noise) * 3.1 * Math.exp(-t * 51) + (noise + splinter(noise)) * snap;
    samples[i] = Math.tanh(knock * 0.67 + crack) * smooth(t / 0.001);
  }
  return sound;
}

// A gruff "hmph". Open up briefly, then drop into a creaky low register
// and close the lips on a breathy, nasal tail.
export function annoyedGrunt(ctx: BaseAudioContext) {
  const sound = ctx.createBuffer(1, rate * 0.435, rate);
  const samples = sound.getChannelData(0);
  const random = seededRandom(919);
  const chest = formant(288, 124), throat = formant(560, 163);
  const mouth = formant(1190, 241), rasp = formant(2530, 482);
  let cycle = 0, jitter = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const noise = 2 * random() - 1;
    jitter = 0.93 * jitter + 0.07 * noise;
    const open = smooth(t / 0.094) * (1 - smooth((t - 0.153) / 0.08));
    const pitch = 101 + 43 * smooth(t / 0.11) - 57 * smooth((t - 0.104) / 0.092);
    cycle += (pitch + 57 * jitter + 4 * Math.sin(69 * t)) / rate;
    const p = cycle % 1;
    const pulse = p < 0.48
      ? Math.sin(Math.PI * p / 0.48)
      : p < 0.63
      ? -2 * Math.sin(Math.PI * (p - 0.48) / 0.15)
      : 0;
    const rough = pulse * (1 + 0.34 * Math.cos(Math.PI * cycle) + 0.18 * Math.sin(t * 174));
    const voice = rough * (1 - smooth((t - 0.21) / 0.086)) + noise * (0.29 + 0.53 * (1 - open));
    const tone = chest(voice) * (0.97 - 0.47 * open) + throat(voice) * open * 1.34 +
      mouth(voice) * (0.28 + 0.49 * open) + rasp(voice) * 0.24;
    const breath = noise * smooth((t - 0.25) / 0.05) * 0.09;
    const envelope = smooth(t / 0.048) * (1 - smooth((t - 0.22) / 0.215));
    samples[i] = Math.tanh(tone * 1.74 + breath) * envelope;
  }
  return sound;
}

// The yeti's low growl breaks into two overlapping pitches. Resonances in
// the throat and snarl keep the roar audible on speakers with little bass.
export function yetiRoar(ctx: BaseAudioContext) {
  const sound = ctx.createBuffer(1, 2 * rate, rate);
  const samples = sound.getChannelData(0);
  const random = seededRandom(491);
  const chest = formant(158, 105), throat = formant(395, 172);
  const snarl = formant(803, 390), air = formant(1700, 940);
  let bass = 0, growl = 0, jitter = 0, peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate, noise = 2 * random() - 1;
    jitter = 0.973 * jitter + 0.027 * noise;
    const open = smooth((t - 0.12) / 0.22) * (1 - smooth((t - 1.1) / 0.62));
    const breakup = 1 - 0.47 * Math.exp(-((t - 0.96) ** 2) / 0.009);
    const pitch = 43 + open * (49 - 15 * t + 24 * Math.sin(5.85 * t)) + 5 * Math.sin(29 * t);
    bass += tau * pitch * (1 + 2.85 * jitter) / rate;
    growl += tau * (pitch * 1.52 + 226 * jitter + 24 * Math.sin(23 * t)) / rate;
    const rasp = 0.67 + 0.23 * Math.sin(bass * 0.34) + 0.27 * Math.sin(growl - bass);
    const voice =
      (Math.max(0, Math.sin(bass)) ** 4 + 0.85 * Math.max(0, Math.cos(growl)) ** 4 + 1.58 * noise) * rasp;
    const tone = 0.114 * Math.sin(bass) + chest(voice) * 1.46 + throat(voice) * (1.93 - t * 0.7) +
      snarl(voice) * (0.28 + 0.7 * open * breakup) + air(noise) * 0.4 * rasp;
    const level = smooth(t / 0.17) * (1 - smooth((t - 1.2) / 0.69)) * (0.36 + open * 0.64) * breakup;
    const echo = i > 3500 ? samples[i - 3500] * 0.18 : 0;
    samples[i] = (Math.tanh(tone * 1.35) * level + echo) * (1 - smooth((t - 1.84) / 0.16));
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  for (let i = 0; i < samples.length; i++) samples[i] /= peak;
  return sound;
}

// A rising woof that falls away quickly as the mouth closes, or a lower
// grunt breaking into a flutter of air through the reindeer's nostrils.
export function animalCall(ctx: BaseAudioContext, call: 'bark' | 'snort') {
  const bark = call === 'bark';
  const duration = bark ? 0.25 : 0.53;
  const sound = ctx.createBuffer(1, Math.floor(duration * rate), rate);
  const samples = sound.getChannelData(0);
  const random = seededRandom(bark ? 542 : 378);
  const throat = bark ? formant(632, 260) : formant(455, 182);
  const mouth = bark ? formant(1190, 266) : formant(711, 173);
  const breath = bark ? formant(2460, 980) : formant(1422, 568);
  let cycle = 0, jitter = 0, peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const noise = 2 * random() - 1;
    jitter = jitter * 0.93 + noise * 0.07;
    const pitch = bark
      ? 207 + 161 * smooth(t / 0.038) - 210 * smooth((t - 0.044) / 0.114)
      : 141 + 60 * smooth(t / 0.084) - 86 * smooth(t / 0.31);
    cycle += pitch * (1 + jitter * 0.65) / rate;
    const pulse = Math.max(0, Math.sin(tau * cycle)) ** 3 * (1 + 0.45 * Math.cos(Math.PI * cycle));
    const flutter = bark ? 1 : 0.89 + 0.11 * Math.sin(tau * t * (32 - 9 * t));
    const voiced = bark ? 1.25 : 1.5 - 1.28 * smooth((t - 0.1) / 0.13);
    const voice = (pulse * voiced + noise * 0.57) * flutter;
    const tone = throat(voice) + mouth(voice) * 0.56 + breath(noise) * (bark ? 0.18 : 0.62) * flutter;
    const release = bark ? 0.055 : 0.081;
    const level = smooth(t / (bark ? 0.014 : 0.035)) * (1 - smooth((t - release) / (duration - release)));
    samples[i] = Math.tanh(tone * 1.48) * level;
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  for (let i = 0; i < samples.length; i++) samples[i] /= peak;
  return sound;
}

// A short, pitched "aah!". Shape a slightly irregular glottal pulse and
// breath noise with the parallel resonances of an open vowel.
export function startledCry(ctx: BaseAudioContext) {
  const sound = ctx.createBuffer(1, Math.floor(0.82 * rate), rate);
  const samples = sound.getChannelData(0);
  const random = seededRandom(734);
  const low = formant(940, 240), mid = formant(1520, 290);
  const high = formant(3040, 370), air = formant(4340, 510);
  let cycle = 0, jitter = 0, peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const noise = random() * 2 - 1;
    jitter = jitter * 0.96 + noise * 0.04;
    const pitch = 354 + 402 * smooth(t / 0.16) + 48 * Math.sin(15 * t) -
      380 * smooth((t - 0.29) / 0.46) + 18 * Math.sin(44 * t) + 7 * Math.sin(97 * t) + 78 * jitter;
    cycle += pitch / rate;
    const p = cycle % 1;
    const pulse = p < 0.43
      ? Math.sin(Math.PI * p / 0.43)
      : p < 0.62
      ? -2.1 * Math.sin(Math.PI * (p - 0.43) / 0.19)
      : 0;
    const voice = pulse * (1 + Math.sin(Math.PI * cycle) * 0.21) + noise * (0.37 + 0.6 * t);
    const vowel = low(voice) + mid(voice) * 0.56 + high(voice) * 0.45 + air(voice) * 0.34;
    const amplitude = smooth(t / 0.065) * (1 - smooth((t - 0.32) / 0.49));
    samples[i] = Math.tanh(vowel * 1.4) * amplitude;
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  for (let i = 0; i < samples.length; i++) samples[i] /= peak;
  return sound;
}

// Eleven rotor revolutions per loop. The blade pulses modulate two bands of
// air noise, over a lower engine note and a much quieter turbine whine.
export function rotorLoop(ctx: BaseAudioContext) {
  const sound = ctx.createBuffer(1, 2 * rate, rate);
  const samples = sound.getChannelData(0);
  const random = seededRandom(257);
  let bass = 0, hiss = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const rotor = tau * 5.5 * t;
    const noise = random() * 2 - 1;
    bass += (noise - bass) * (1450 / rate);
    hiss += (noise - hiss) * (7800 / rate);
    const blade = ((1 + Math.sin(3 * rotor)) / 2) ** 5 * (0.88 + 0.12 * Math.cos(rotor));
    const engine = Math.sin(12 * rotor + 0.25 * Math.sin(3 * rotor)) + 0.48 * Math.sin(21 * rotor);
    samples[i] = (0.23 + blade) * (bass * 1.3 + hiss * 0.33 + engine * 0.15) +
      0.015 * Math.sin(98 * rotor + Math.sin(rotor));
  }
  return sound;
}
