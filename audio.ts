import {
  bridgeHalfLength,
  cameraPitch,
  type Cue,
  heightAt,
  type Jump,
  type Point,
  rescueFlight,
  type Run,
  snowballRadius,
  startSpeed,
} from './course.ts';
import {
  animalCall,
  annoyedGrunt,
  pawImpact,
  rotorLoop,
  startledCry,
  woodChop,
  yetiRoar,
} from './effects.ts';

// The whoosh follows the gap under the skis, including the slope of the
// snow or bridge. Pitch falls away on descent even at the same height.
export function flightWind(flight: Jump, { x, s }: Point) {
  const progress = Math.max(0, Math.min(1, (s - flight.s) / flight.length));
  const clearance = Math.max(0, flight.altitude(x, s) - heightAt(x, s, flight));
  // The highest jumps clear about eleven metres at the apex.
  const lift = Math.min(1, clearance / 11);
  const swell = Math.sqrt(lift);
  return {
    rush: 0.39 * swell,
    whistle: 2.4 * lift + 0.86 * swell,
    frequency: 425 + 625 * lift + 275 * (1 - progress) + 20 * Math.sin(21 * progress),
  };
}

// Ski and wind voices share a noise recording at different offsets and rates.
export class SkiAudio {
  private master: GainNode;
  private noise: AudioBuffer;
  private wind;
  private slide;
  private edge;
  private rotor;
  private rapids;
  private air?: ReturnType<SkiAudio['airflow']>;
  private rolling?: ReturnType<SkiAudio['bed']>;
  private roar?: { pan: StereoPannerNode; gain: GainNode };
  private calls;
  private nextUpdate = 0;

  constructor(private ctx: BaseAudioContext) {
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(ctx.destination);

    const rate = ctx.sampleRate;
    this.noise = ctx.createBuffer(2, rate * 5, rate);
    for (let channel = 0; channel < 2; channel++) {
      const data = this.noise.getChannelData(channel);
      // A granular envelope gives the high frequencies a snowy crunch.
      let grain = 1;
      for (let i = 0; i < data.length; i++) {
        if (Math.random() < 95 / rate) grain = 0.38 + Math.random() * 0.62;
        data[i] = (2 * Math.random() - 1) * grain;
      }
    }
    this.wind = this.bed('lowpass', 0.78, 0);
    this.slide = this.bed('bandpass', 1, 1.4);
    this.edge = this.bed('bandpass', 1.13, 3.1);
    this.edge.filter.Q.value = 1.2;
    this.rotor = this.bed('lowpass', 1, 0, rotorLoop(ctx));
    this.rotor.filter.frequency.value = 2800;
    this.rapids = this.bed('bandpass', 0.63, 2.22);
    this.rapids.filter.Q.value = 0.47;
    const bark = animalCall(ctx, 'bark');
    const snort = animalCall(ctx, 'snort');
    this.calls = {
      scream: { buffer: startledCry(ctx), level: 0.22 },
      bark: { buffer: bark, level: 0.26, rate: 1 },
      woof: { buffer: bark, level: 0.31, rate: 0.66 },
      yip: { buffer: bark, level: 0.21, rate: 1.48 },
      snort: { buffer: snort, level: 0.31 },
      huff: { buffer: snort, level: 0.38, rate: 0.56 },
      pat: { buffer: pawImpact(ctx, 'hare'), level: 0.176 },
      stomp: { buffer: pawImpact(ctx, 'bear'), level: 0.297 },
      roar: { buffer: yetiRoar(ctx), level: 0.36 },
      chop: { buffer: woodChop(ctx), level: 0.41 },
      grunt: { buffer: annoyedGrunt(ctx), level: 0.36 },
    };
  }

  private bed(type: BiquadFilterType, rate: number, offset: number, buffer = this.noise) {
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rate;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = 0.68;
    const volume = this.ctx.createGain();
    volume.gain.value = 0;
    const pan = this.ctx.createStereoPanner();
    source.connect(filter).connect(volume).connect(pan).connect(this.master);
    source.start(0, offset);
    return { source, filter, volume, pan };
  }

  // A narrow band of rushing air makes a breathy whistle. Only run these
  // two voices while the skis are off the snow.
  private airflow() {
    const rush = this.bed('bandpass', 0.87, 0.81);
    const whistle = this.bed('bandpass', 0.68, 3.57);
    whistle.filter.Q.value = 48;
    return { rush, whistle };
  }

  private stopAirflow(t: number) {
    if (!this.air) return;
    for (const voice of [this.air.rush, this.air.whistle]) {
      voice.volume.gain.setTargetAtTime(0, t, 0.014);
      voice.source.stop(t + 0.1);
    }
    this.air = undefined;
  }

  private stopRolling(t: number) {
    if (!this.rolling) return;
    this.rolling.volume.gain.setTargetAtTime(0, t, 0.045);
    this.rolling.source.stop(t + 0.3);
    this.rolling = undefined;
  }

  mute(muted: boolean) {
    if (muted) this.coastToStop();
    this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.012);
  }

  ride(run: Run, steer: number) {
    const t = this.ctx.currentTime;
    if (t < this.nextUpdate) return;
    this.nextUpdate = t + 1 / 40;
    const { speed, player, jump, flight, crossing } = run;
    const grade = cameraPitch(player.x, player.s);
    const streamAhead = jump?.bridge ? jump.s - player.s : Infinity;
    const pace = Math.min(1.8, speed / startSpeed);
    const turn = Math.min(1, Math.abs(steer));
    const gust = Math.sin(t * 1.4) * 0.09 + Math.sin(t * 0.73) * 0.12 - grade * 2;
    this.wind.filter.frequency.setTargetAtTime(280 + 190 * pace + 230 * gust, t, 0.2);
    this.wind.volume.gain.setTargetAtTime(0.32 * (pace + gust), t, 0.22);
    this.slide.filter.frequency.setTargetAtTime(740 + 540 * pace + 310 * turn, t, 0.09);
    if (flight) {
      const { rush, whistle } = this.air ??= this.airflow();
      const air = flightWind(flight, player);
      rush.filter.frequency.setTargetAtTime(air.frequency * 1.74, t, 0.047);
      rush.volume.gain.setTargetAtTime(air.rush, t, 0.044);
      whistle.filter.frequency.setTargetAtTime(air.frequency, t, 0.04);
      whistle.volume.gain.setTargetAtTime(air.whistle, t, 0.04);
      whistle.pan.pan.setTargetAtTime(-steer * 0.27, t, 0.07);
    } else this.stopAirflow(t);
    const sliding = !flight && streamAhead > bridgeHalfLength;
    this.slide.volume.gain.setTargetAtTime(sliding ? 0.075 * pace : 0, t, 0.055);
    this.slide.source.playbackRate.setTargetAtTime(0.82 * pace, t, 0.13);
    this.edge.filter.frequency.setTargetAtTime(1600 + turn * 1080, t, 0.08);
    this.edge.pan.pan.setTargetAtTime(steer * 0.45, t, 0.06);
    this.edge.volume.gain.setTargetAtTime(sliding ? 0.19 * turn * pace : 0, t, 0.055);
    const water = Math.max(0, 1 - Math.abs(streamAhead) / 78);
    this.rapids.filter.frequency.setTargetAtTime(720 + 1520 * water + 180 * Math.sin(11 * t), t, 0.07);
    this.rapids.volume.gain.setTargetAtTime((flight ? 0.38 : 0.62) * water ** 2, t, 0.085);
    if (this.roar && crossing?.kind === 'yeti') {
      const dx = crossing.x - player.x;
      const pan = dx / Math.hypot(dx, 4, 0.29 * (crossing.s - player.s));
      this.roar.pan.pan.setTargetAtTime(pan, t, 0.04);
    }
    if (crossing?.kind === 'snowball' && crossing.pushAge(player.s) > 0) {
      // The same uneven spots on the ball crunch against the snow each turn.
      const roll = this.rolling ??= this.bed('bandpass', 0.26, 1.81);
      const dx = crossing.x - player.x, ahead = crossing.s - player.s;
      const angle = Math.abs(crossing.x - crossing.startX) / snowballRadius;
      const crunch = 0.68 + 0.21 * Math.cos(3 * angle) + 0.11 * Math.sin(7 * angle);
      const near = 1 / (1 + Math.hypot(dx, ahead) / 31);
      roll.filter.frequency.setTargetAtTime(138 + 245 * crunch, t, 0.02);
      roll.volume.gain.setTargetAtTime(0.54 * near * crunch, t, 0.023);
      roll.pan.pan.setTargetAtTime(dx / Math.hypot(dx, 3.5, 0.18 * ahead), t, 0.04);
    } else this.stopRolling(t);
    const rescue = rescueFlight(player);
    if (rescue) {
      const { dx, ahead, y } = rescue;
      const distance = Math.hypot(dx, ahead, y);
      const closeness = Math.max(0, 1 - distance / 210);
      this.rotor.volume.gain.setTargetAtTime(0.69 * closeness ** 2.5, t, 0.09);
      this.rotor.pan.pan.setTargetAtTime(dx / distance, t, 0.07);
      this.rotor.source.playbackRate.setTargetAtTime(1 + 0.125 * ahead / distance, t, 0.1);
    } else if (this.rotor.volume.gain.value > 0) {
      this.rotor.volume.gain.setTargetAtTime(0, t, 0.08);
    }
  }

  coastToStop() {
    this.stopAirflow(this.ctx.currentTime);
    this.stopRolling(this.ctx.currentTime);
    for (const voice of [this.slide, this.edge, this.wind, this.rotor, this.rapids]) {
      voice.volume.gain.setTargetAtTime(0, this.ctx.currentTime, 0.07);
    }
    this.roar?.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    this.roar = undefined;
    this.nextUpdate = 0;
  }

  private envelope(peak: number, t: number, attack: number, duration: number) {
    const envelope = this.ctx.createGain();
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(peak, t + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    envelope.connect(this.master);
    return envelope;
  }

  private note(t: number, hz: number, level: number, duration: number) {
    // Slightly inharmonic overtones decay sooner than the bell's fundamental.
    for (const [partial, amplitude, decay] of [[1, 1, 1], [2.007, 0.23, 0.56], [3.98, 0.075, 0.23]]) {
      const tone = this.ctx.createOscillator();
      tone.frequency.value = hz * partial;
      const length = duration * decay;
      tone.connect(this.envelope(level * amplitude, t, 0.006, length));
      tone.start(t);
      tone.stop(t + length);
    }
  }

  private rush(t: number, from: number, to: number, peak: number, attack: number, length: number, side = 0) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + length);
    source.connect(filter);
    const volume = this.envelope(peak, t, attack, length);
    if (side) {
      const pan = this.ctx.createStereoPanner();
      pan.pan.setValueAtTime(side * 0.35, t);
      pan.pan.linearRampToValueAtTime(Math.sign(side) * 0.92, t + 0.19);
      filter.connect(pan).connect(volume);
    } else filter.connect(volume);
    source.start(t, Math.random() * 3);
    source.stop(t + length);
  }

  play(cue: Cue, side = 0, force = 1, speed = startSpeed) {
    const t = this.ctx.currentTime;
    switch (cue) {
      case 'planks':
        // Short, hollow knocks at the timber crosspieces, spaced by speed.
        for (let i = 0; i < 5; i++) {
          const at = t + i * bridgeHalfLength / (5 * speed);
          const tap = this.ctx.createOscillator();
          tap.frequency.setValueAtTime(i % 2 ? 255 : 293, at);
          tap.frequency.exponentialRampToValueAtTime(136, at + 0.065);
          tap.connect(this.envelope(i ? 0.143 : 0.19, at, 0.002, 0.125));
          tap.start(at);
          tap.stop(at + 0.125);
          this.rush(at, 2750, 460, 0.32, 0.002, 0.076);
        }
        break;
      case 'hop':
        this.rush(t, 640, 4100, 0.41, 0.06, 0.32);
        break;
      case 'launch':
        this.rush(t, 450, 5400, 0.55, 0.095, 0.71);
        this.note(t + 0.055, 587.33, 0.115, 0.48);
        this.note(t + 0.13, 880, 0.1, 0.58);
        break;
      case 'ring':
        this.note(t, 1174.66, 0.15, 0.58);
        this.note(t + 0.064, 1479.98, 0.13, 0.68);
        this.note(t + 0.118, 1760, 0.11, 0.85);
        break;
      case 'land': {
        this.stopAirflow(t);
        // The skis slap down together, then powder fans out past each ear.
        const spread = Math.sqrt(force);
        const duration = 0.39 * spread;
        const impact = this.ctx.createOscillator();
        impact.frequency.setValueAtTime(145, t);
        impact.frequency.exponentialRampToValueAtTime(67 / spread, t + 0.06);
        impact.frequency.exponentialRampToValueAtTime(48 / spread, t + 0.22 * spread);
        impact.connect(this.envelope(0.24 * force, t, 0.006, duration));
        impact.start(t);
        impact.stop(t + duration);
        this.rush(t, 4600, 580, 0.45 * spread, 0.012, 0.34 * spread);
        this.rush(t + 0.018, 2900, 610, 0.32 * spread, 0.069, 0.62 * spread, -1);
        this.rush(t + 0.027, 2700, 580, 0.32 * spread, 0.073, 0.6 * spread, 1);
        break;
      }
      case 'pat':
      case 'stomp':
      case 'roar':
      case 'bark':
      case 'woof':
      case 'yip':
      case 'huff':
      case 'snort':
      case 'chop':
      case 'grunt':
      case 'scream': {
        const call = this.calls[cue];
        const voice = this.ctx.createBufferSource();
        voice.buffer = call.buffer;
        const barking = cue === 'bark' || cue === 'woof' || cue === 'yip';
        const pitch = barking ? 0.91 + 0.2 * Math.random() : 0.95 + 0.08 * Math.random();
        voice.playbackRate.value = pitch * ('rate' in call ? call.rate : 1);
        const pan = this.ctx.createStereoPanner();
        pan.pan.value = side * (barking ? 0.84 : 0.68);
        const gain = this.ctx.createGain();
        gain.gain.value = call.level;
        if (cue === 'roar') {
          this.roar = { gain, pan };
          voice.onended = () => {
            if (this.roar?.gain === gain) this.roar = undefined;
          };
        }
        voice.connect(pan).connect(gain).connect(this.master);
        voice.start(t);
        // The small bell on the reindeer's collar swings as its head lifts.
        if (cue === 'snort') {
          this.note(t + 0.09, 1790, 0.028, 0.37);
          this.note(t + 0.19, 2048, 0.021, 0.32);
        }
        break;
      }
      case 'horn': {
        const pan = this.ctx.createStereoPanner();
        pan.pan.value = side * 0.68;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1510;
        filter.connect(pan).connect(this.master);
        for (const at of [t, t + 0.19]) {
          const volume = this.ctx.createGain();
          volume.gain.setValueAtTime(0, at);
          volume.gain.linearRampToValueAtTime(0.105, at + 0.018);
          volume.gain.setValueAtTime(0.105, at + 0.103);
          volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.26);
          volume.connect(filter);
          for (const hz of [294, 372]) {
            const horn = this.ctx.createOscillator();
            horn.type = 'sawtooth';
            horn.frequency.setValueAtTime(hz, at);
            horn.frequency.linearRampToValueAtTime(hz * 0.97, at + 0.26);
            horn.connect(volume);
            horn.start(at);
            horn.stop(at + 0.26);
          }
        }
        break;
      }
      case 'pass':
        this.rush(t, 2100, 160, 0.34 * (1 - Math.abs(side) * 0.72), 0.1, 0.57, side);
        break;
      case 'gift':
        this.note(t, 880, 0.18, 0.46);
        this.note(t + 0.078, 1318.51, 0.15, 0.67);
        this.note(t + 0.15, 1760, 0.047, 0.78);
        break;
      case 'gate':
        this.rush(t, 1600, 180, 0.48, 0.055, 0.43);
        this.note(t + 0.045, 587.33, 0.135, 0.4);
        this.note(t + 0.103, 739.99, 0.09, 0.48);
        break;
      case 'level':
        this.rush(t, 2000, 270, 0.42, 0.12, 0.7);
        [587.33, 739.99, 880, 1174.66].forEach((hz, i) => {
          this.note(t + i * 0.105, hz, 0.13, i === 3 ? 1.45 : 0.69);
        });
        this.note(t + 0.315, 293.66, 0.11, 1.1);
        break;
      case 'crash': {
        this.coastToStop();
        const thump = this.ctx.createOscillator();
        thump.frequency.setValueAtTime(117, t);
        thump.frequency.exponentialRampToValueAtTime(44, t + 0.2);
        thump.connect(this.envelope(0.26, t, 0.009, 0.62));
        thump.start(t);
        thump.stop(t + 0.62);
        this.rush(t, 2530, 365, 0.6, 0.025, 0.47);
        this.rush(t + 0.02, 2900, 230, 0.41, 0.15, 1.55);
        break;
      }
    }
  }
}
