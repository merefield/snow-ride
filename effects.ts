import { seededRandom } from './random.ts';

const tau = 2 * Math.PI;
// These voices have no significant content above 10 kHz. Use a fixed sample
// rate to keep the noise level consistent and first-gesture synthesis short.
const rate = 24000;

function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

// A short, pitched "aah!". Shape a slightly irregular glottal pulse and
// breath noise with the parallel resonances of an open vowel.
export function startledCry(ctx: BaseAudioContext) {
  const sound = ctx.createBuffer(1, Math.floor(0.82 * rate), rate);
  const samples = sound.getChannelData(0);
  const random = seededRandom(734);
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
