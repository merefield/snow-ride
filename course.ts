import { seededRandom } from './random.ts';

// World coordinates are lateral position x (right is positive) and distance s
// down the run. Only the renderer converts s to camera-relative negative Z.
export const halfWidth = 50;
export const gateHalfWidth = 7.5;
export const gateSpacing = 200;
const spawnRange = 400;
// Lay out gates before populating the snow around them.
const gateLookahead = spawnRange + 50;
export const firstGate = gateSpacing + gateLookahead;
export const gatesPerLevel = 5;
export const sightDistance = 265;
export const startSpeed = 50;
export const steerSpeed = 20;
export const maxFrameTime = 0.1;
export const maxTrees = 150;
export const giftCount = 8;
export const eyeHeight = 2.15;
export const flagHeight = 5.8;

/** Metres above the course datum. Long rolls, a little crossfall and raised
 * shoulders. No clock or player position here, so a fixed spot never moves. */
export function heightAt(x: number, s: number) {
  // Put the shorter crest just beyond each gate so both flags are visible
  // on approach, even when this roll meets the crest of the longer wave.
  const roll = 2.5 * Math.cos(s * 0.019 + 1.2) +
    1.18 * Math.cos((s - firstGate) * 2 * Math.PI / gateSpacing - 0.84) +
    0.34 * Math.sin(s * 0.052 + x * 0.045 - 1.2);
  const crossfall = 0.44 * Math.sin(x * 0.071 - s * 0.016) +
    0.18 * Math.cos(x * 0.13 + s * 0.024);
  const edge = Math.max(0, Math.abs(x) - (halfWidth - 3));
  const bank = edge * edge / (edge + 28) / (1 + edge / 36);
  const drift = 0.62 + 0.18 * Math.sin(s * 0.042 + x * 0.055) + 0.14 * Math.cos(s * 0.072 - x * 0.13);
  return roll + crossfall + bank * drift;
}

export function cameraPitch(x: number, s: number) {
  // Average the grade ahead instead of pitching over every change in the snow.
  return 0.68 * Math.atan((heightAt(x, s + 24) - heightAt(x, s - 6)) / 30);
}

export interface Point {
  x: number;
  s: number;
}

export interface Gate extends Point {
  number: number;
}

// Let the skier see the whole opening stretch while keeping the original
// four seconds to get comfortable before a hazard can reach the centre.
const openingTrees = [
  [-10.8, 10],
  [11, 11.5],
  [-15, 18],
  [16.8, 21],
  [-17.5, 27],
  [20, 32],
  [-26, 39],
  [29, 43],
  [-22, 51],
  [32, 62],
  [9, 78],
  [-11, 95],
  [29, 119],
  [-25, 126],
  [11, 153],
  [-14, 175],
];

const openingGifts = [[-2.65, 14], [0.8, 37], [-6.7, 74], [12, 129]];

// Test the entire path travelled in one frame. At 50+ m/s a single dropped
// frame can otherwise step straight through a gift or tree.
function hits(p: Point, from: Point, to: Point, radius: number) {
  if (p.s < from.s - radius || p.s > to.s + radius) return false;
  const dx = to.x - from.x;
  const ds = to.s - from.s;
  const t = Math.min(1, Math.max(0, ((p.x - from.x) * dx + (p.s - from.s) * ds) / (dx * dx + ds * ds || 1)));
  return (from.x + dx * t - p.x) ** 2 + (from.s + ds * t - p.s) ** 2 < radius ** 2;
}

export type Cue = 'gift' | 'gate' | 'level' | 'pass' | 'crash';

export class Run {
  player = { x: 0, s: 0 };
  time = 0;
  bonus = 0;
  passed = 0;
  failure = '';
  trees: Point[] = openingTrees.map(([x, s]) => ({ x, s }));
  gifts: Point[] = openingGifts.map(([x, s]) => ({ x, s }));
  gates: Gate[] = [];
  snowman?: Point = { x: 4.6, s: 16 };
  private nextSnowman = 15;
  private nextGate = firstGate;
  private gateX = 0;
  private gateNumber = 0;

  constructor(private random = seededRandom()) {
    while (this.trees.length < 20) this.trees.push(this.spawn());
    while (this.gifts.length < giftCount) this.gifts.push(this.spawn());
  }

  get level() {
    return 1 + Math.floor(this.passed / gatesPerLevel);
  }
  get speed() {
    return startSpeed + (this.level - 1) * 2;
  }
  // Accumulating frame deltas can leave a whole second just below an integer.
  get score() {
    return Math.floor(this.time + 1e-9) + this.bonus;
  }

  private spawn() {
    const available = (x: number, s: number) => {
      const nearby = (p: Point) => Math.abs(p.x - x) < 4 && Math.abs(p.s - s) < 6;
      return !this.gates.some((g) => Math.abs(g.x - x) < gateHalfWidth + 3 && Math.abs(g.s - s) < 14) &&
        !this.trees.some(nearby) && !this.gifts.some(nearby) &&
        !(this.snowman && nearby(this.snowman));
    };
    const edge = halfWidth - 2;
    for (let attempt = 0; attempt < 16; attempt++) {
      const x = (this.random() * 2 - 1) * edge;
      const s = this.player.s + (1 + this.random()) * spawnRange / 2;
      if (available(x, s)) return { x, s };
    }
    // On dense levels, find a free patch instead of accepting an overlap.
    for (let s = this.player.s + spawnRange / 2;; s += 6) {
      for (let x = -edge; x <= edge; x += 4) if (available(x, s)) return { x, s };
    }
  }

  private addGate() {
    // Leave time to react and steer between successive gates as speed rises.
    const reach = 0.65 * gateSpacing * steerSpeed / (this.speed + 2);
    const limit = halfWidth - gateHalfWidth - 2;
    const min = Math.max(-limit, this.gateX - reach);
    const max = Math.min(limit, this.gateX + reach);
    this.gateX = min + this.random() * (max - min);
    this.gates.push({ x: this.gateX, s: this.nextGate, number: ++this.gateNumber });
    this.nextGate += gateSpacing;
  }

  advance(dt: number, steering: number, cue: (cue: Cue, side?: number) => void) {
    if (this.failure || dt <= 0) return;
    const from = this.player;
    // Ease onto the edges as the skis clear the start flags. Holding either
    // direction from the first frame still clears the starting snowman.
    const edge = Math.min(1, 0.2 + (from.s + this.speed * dt / 2) / 60);
    const to = this.player = {
      x: Math.max(-halfWidth, Math.min(halfWidth, from.x + steering * edge * steerSpeed * dt)),
      s: from.s + this.speed * dt,
    };
    this.time += dt;
    if (this.nextGate <= to.s + gateLookahead) this.addGate();
    if (this.time >= this.nextSnowman) {
      this.nextSnowman += 15;
      this.snowman = this.spawn();
    }

    if (this.trees.some((tree) => hits(tree, from, to, 2))) this.failure = 'You hit a tree!';
    if (this.snowman && hits(this.snowman, from, to, 1.5)) this.failure = 'You hit a snowman!';
    const gate = this.gates[0];
    if (gate && gate.s <= to.s) {
      const crossing = from.x + (to.x - from.x) * (gate.s - from.s) / (to.s - from.s);
      if (Math.abs(crossing - gate.x) > gateHalfWidth) this.failure = 'Missed a gate!';
      if (!this.failure) {
        this.gates.shift();
        this.passed++;
        if (this.passed % gatesPerLevel === 0) {
          for (let i = 0; i < this.level && this.trees.length < maxTrees; i++) {
            this.trees.push(this.spawn());
          }
          cue('level');
        } else cue('gate');
      }
    }
    if (this.failure) {
      cue('crash');
      return;
    }

    // Start the passing sound a little before the closest point. Limit dense
    // clusters to one rush of air per frame.
    const nearby = this.trees.find((p) => p.s > from.s + 6 && p.s <= to.s + 6 && Math.abs(p.x - to.x) < 8);
    if (nearby) cue('pass', (nearby.x - to.x) / 8);
    for (const tree of this.trees) {
      if (tree.s < to.s - 12) Object.assign(tree, this.spawn());
    }
    for (const gift of this.gifts) {
      if (hits(gift, from, to, 1.5)) {
        this.bonus += 10;
        cue('gift');
        Object.assign(gift, this.spawn());
      } else if (gift.s < to.s - 10) Object.assign(gift, this.spawn());
    }
    if (this.snowman && this.snowman.s < to.s - 10) this.snowman = undefined;
  }
}
