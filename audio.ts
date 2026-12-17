import { type Cue, startSpeed } from './course.ts';

// One mix per page. The three continuously running voices share a noise
// recording, but read at different offsets/rates so they don't phase together.
export class SkiAudio {
  private master: GainNode;
  private noise: AudioBuffer;
  private wind;
  private slide;
  private edge;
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
  }

  private bed(type: BiquadFilterType, rate: number, offset: number) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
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

  mute(muted: boolean) {
    this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.012);
  }

  ride(speed: number, steer: number, grade: number) {
    const t = this.ctx.currentTime;
    if (t < this.nextUpdate) return;
    this.nextUpdate = t + 1 / 40;
    const pace = Math.min(1.8, speed / startSpeed);
    const turn = Math.min(1, Math.abs(steer));
    const gust = Math.sin(t * 1.4) * 0.09 + Math.sin(t * 0.73) * 0.12 - grade * 2;
    this.wind.filter.frequency.setTargetAtTime(280 + 190 * pace + 230 * gust, t, 0.2);
    this.wind.volume.gain.setTargetAtTime(0.32 * (pace + gust), t, 0.22);
    this.slide.filter.frequency.setTargetAtTime(740 + 540 * pace + 310 * turn, t, 0.09);
    this.slide.volume.gain.setTargetAtTime(0.075 * pace, t, 0.075);
    this.slide.source.playbackRate.setTargetAtTime(0.82 * pace, t, 0.13);
    this.edge.filter.frequency.setTargetAtTime(1600 + turn * 1080, t, 0.08);
    this.edge.pan.pan.setTargetAtTime(steer * 0.45, t, 0.06);
    this.edge.volume.gain.setTargetAtTime(0.19 * turn * pace, t, 0.055);
  }

  coastToStop() {
    for (const voice of [this.slide, this.edge, this.wind]) {
      voice.volume.gain.setTargetAtTime(0, this.ctx.currentTime, 0.07);
    }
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

  play(cue: Cue, side = 0) {
    const t = this.ctx.currentTime;
    switch (cue) {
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
