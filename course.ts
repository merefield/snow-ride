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
export const startSpeed = 55;
export const steerSpeed = 20;
export const maxFrameTime = 0.1;
export const maxTrees = 150;
export const giftCount = 8;
export const eyeHeight = 2.15;
export const flagHeight = 5.8;
export const airSteering = 0.22;
export const ringRadius = 2.8;
export const ringBonus = 15;
export const takeoffHeight = 3.6;
export const landingDuration = 0.54;
export const approachLength = 36;
export const backslopeLength = 18;
const lipHalfWidth = 9;
const jumpHalfWidth = 2 * lipHalfWidth;
export const firstLift = 350;
export const liftSpacing = 800;

/** Metres above the course datum. Long rolls, a little crossfall and raised
 * shoulders. No clock or player position here, so a fixed spot never moves. */
export function heightAt(x: number, s: number, jump?: Jump): number {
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
  return roll + crossfall + bank * drift + (jump?.rise(x, s) ?? 0);
}

export function cameraPitch(x: number, s: number) {
  // Average the grade ahead instead of pitching over every change in the snow.
  return 0.68 * Math.atan((heightAt(x, s + 24) - heightAt(x, s - 6)) / 30);
}

// The knees absorb the impact, extend a little past neutral, then settle.
// Only the viewpoint moves. The skis stay on the surface after touchdown.
export function landingDip(seconds: number, force = 1) {
  if (seconds <= 0 || seconds >= landingDuration) return 0;
  const t = seconds / landingDuration;
  return 0.6 * force * Math.sin(2 * Math.PI * t) * (1 - t) ** 2;
}

export interface Point {
  x: number;
  s: number;
}

export interface Gate extends Point {
  number: number;
  jump?: Jump;
}

export interface TrailObstacle extends Point {
  kind: 'skier' | 'groomer' | 'reindeer';
  startledAt?: number;
}

export const groomerYaw = (x: number) => (x < 0 ? -0.54 : 0.54);
const barkTimes = [1.42, 1.06, 0.18]; // Seconds before the skier passes.
const nextObstacleKind = { skier: 'groomer', groomer: 'reindeer', reindeer: 'skier' } as const;

// The route is fixed before the dog comes into view. Its lateral position
// depends only on progress down the run, never on which way the skier turns.
export class CrossingDog implements Point {
  x: number;
  barkedAt = -Infinity;
  barks = 0;
  private readonly slope: number;

  constructor(
    readonly s: number,
    readonly direction: number,
    readonly crossingX: number,
    speed: number,
  ) {
    this.slope = direction * 15 / speed;
    this.x = this.xAt(0);
  }

  xAt(distance: number) {
    return this.crossingX + this.slope * (distance - this.s);
  }
}

/** A rounded mound underneath the flags and a parabolic arc to the snow
 * beyond. The lip is level across the whole opening, with tapered shoulders. */
export class Jump {
  readonly length: number;
  readonly end: number;
  readonly ringS: number;
  readonly lip: number;
  private readonly arcHeight: number;
  collected = false;

  constructor(readonly x: number, readonly s: number, speed: number, readonly high = false) {
    // Keep the landing well inside this gate interval even on fast levels.
    this.lip = high ? 5.8 : takeoffHeight;
    this.arcHeight = high ? 7.5 : 3.75;
    this.length = high ? Math.min(114, speed * 1.8) : Math.min(88, speed * 1.32);
    this.end = s + this.length;
    this.ringS = s + this.length / 2;
  }

  rise(x: number, s: number) {
    const d = s - this.s;
    const side = Math.max(0, (Math.abs(x - this.x) - lipHalfWidth) / (jumpHalfWidth - lipHalfWidth));
    if (d <= -approachLength || d >= backslopeLength || side >= 1) return 0;
    // Match the tangent of the flight path at the lip, allowing for the
    // underlying slope. A cubic on either side blends back into the snow.
    const rise = heightAt(x, this.end) - heightAt(x, this.s) - this.lip;
    const slope = (rise + 4 * this.arcHeight) / this.length -
      (heightAt(x, this.s + 0.5) - heightAt(x, this.s - 0.5));
    const t = d < 0 ? -d / approachLength : d / backslopeLength;
    const mound = (1 - t) ** 2 * (this.lip * (1 + 2 * t) + slope * d);
    return mound * (1 - side * side * (3 - 2 * side));
  }

  altitude(x: number, s: number) {
    const t = Math.max(0, Math.min(1, (s - this.s) / this.length));
    // Aim at the landing elevation on the skier's current line. Intervening
    // terrain undulations must not bend the trajectory in mid-air.
    const start = heightAt(x, this.s) + this.lip;
    return start + t * (heightAt(x, this.end) - start) + 4 * this.arcHeight * t * (1 - t);
  }
}

export function skiHeight(x: number, s: number, jump?: Jump) {
  if (jump && s > jump.s && s < jump.end) return jump.altitude(x, s);
  return heightAt(x, s, jump);
}

// Cross the run between lifts. Position, shadow and rotor sound all use
// the same path, which freezes along with the skier when the game pauses.
export function rescueFlight({ x, s }: Point) {
  const first = firstLift + 200;
  const pass = Math.round((s - first) / (2 * liftSpacing));
  const crossing = first + 2 * liftSpacing * pass;
  const ahead = (crossing - s) * 0.75;
  if (ahead > sightDistance || ahead < -190) return;
  const direction = pass % 2 ? -1 : 1;
  const drift = 0.84 * direction;
  const lateral = (45 - ahead) * drift;
  const bank = Math.max(0, Math.abs(lateral) - 36);
  const y = heightAt(0, crossing) + 19 + bank * 0.22 + 0.8 * Math.sin(ahead * 0.044);
  const yaw = Math.atan2(0.25, 0.75 * drift);
  return { x: lateral, y, ahead, yaw, dx: lateral - x };
}

// Keep the centre clear through the opening stretch before random trees appear.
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

// Sweep in the obstacle's frame of reference so even a dog running across
// the skis between two frames can be hit. Scale the long axis for broadside animals.
function hits(p: Point, from: Point, to: Point, radius: number, depth = radius, travel = 0) {
  if (p.s < from.s - depth || p.s > to.s + depth) return false;
  const scale = radius / depth;
  const x = from.x - p.x, s = (from.s - p.s) * scale;
  const dx = to.x - from.x - travel, ds = (to.s - from.s) * scale;
  const t = Math.min(1, Math.max(0, -(x * dx + s * ds) / (dx * dx + ds * ds || 1)));
  return (x + dx * t) ** 2 + (s + ds * t) ** 2 < radius ** 2;
}

// The wide blade sticks out ahead of the tracks. Test the swept path in
// local coordinates against both shapes, including the angled blade tips.
function hitsGroomer(p: Point, from: Point, to: Point) {
  if (p.s < from.s - 5 || p.s > to.s + 5) return false;
  const cos = Math.cos(groomerYaw(p.x)), sin = Math.sin(groomerYaw(p.x));
  const x = (from.x - p.x) * cos + (from.s - p.s) * sin;
  const z = (from.x - p.x) * sin - (from.s - p.s) * cos;
  const dx = (to.x - from.x) * cos + (to.s - from.s) * sin;
  const dz = (to.x - from.x) * sin - (to.s - from.s) * cos;
  function intersects(width: number, back: number, front: number) {
    let enter = 0, leave = 1;
    for (const [start, delta, low, high] of [[x, dx, -width, width], [z, dz, back, front]]) {
      if (!delta) {
        if (start < low || start > high) return false;
        continue;
      }
      const a = (low - start) / delta, b = (high - start) / delta;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    return enter <= leave;
  }
  return intersects(2.56, -2.28, 2.75) || intersects(3.27, 2.55, 3.28);
}

export type Cue =
  | 'gift'
  | 'gate'
  | 'level'
  | 'pass'
  | 'crash'
  | 'launch'
  | 'ring'
  | 'land'
  | 'snort'
  | 'bark'
  | 'scream'
  | 'horn';
type Play = (cue: Cue, side?: number) => void;

function speedAfter(passed: number) {
  return startSpeed + Math.floor(passed / gatesPerLevel) * 2;
}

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
  obstacles: TrailObstacle[];
  dog?: CrossingDog;
  flight?: Jump;
  landedAt = -Infinity;
  landingForce = 1;
  private nextObstacle = 520;
  private nextKind: TrailObstacle['kind'];
  private nextDog = 0;
  private dogDirection: number;
  private lastJump = 0;
  private nextSnowman = 15;
  private nextGate = firstGate;
  private gateX = 0;
  private gateNumber = 0;

  constructor(private random = seededRandom()) {
    // Vary the opening without adding an extra hazard to the first few seconds.
    const side = random() < 0.5 ? -1 : 1;
    const grazing = random() < 0.5;
    this.nextKind = grazing ? 'skier' : 'reindeer';
    this.obstacles = [
      { kind: grazing ? 'reindeer' : 'skier', x: side * (4.5 + random() * 3), s: 141 },
      { kind: 'groomer', x: -side * (10 + random() * 12), s: 260 + random() * 45 },
    ];
    this.dogDirection = random() < 0.5 ? -1 : 1;
    this.addDog(445 + 55 * random(), 0, startSpeed);
    while (this.trees.length < 20) this.trees.push(this.spawn());
    while (this.gifts.length < giftCount) this.gifts.push(this.spawn());
  }

  get level() {
    return 1 + Math.floor(this.passed / gatesPerLevel);
  }
  get speed() {
    return speedAfter(this.passed);
  }
  get jump() {
    return this.flight ?? this.gates.find((gate) => gate.jump)?.jump;
  }
  // Accumulating frame deltas can leave a whole second just below an integer.
  get score() {
    return Math.floor(this.time + 1e-9) + this.bonus;
  }

  private spawn(kind?: TrailObstacle['kind']) {
    const available = (x: number, s: number) => {
      // Keep the full width of the dog's crossing clear.
      if (this.dog && Math.abs(this.dog.s - s) < (kind ? 65 : 10)) return false;
      const nearby = (p: Point) => Math.abs(p.x - x) < (kind ? 7 : 4) && Math.abs(p.s - s) < (kind ? 10 : 6);
      const blocked = this.gates.some((g) => {
        if (g.jump) {
          // Protect the run-up and every reachable landing, including the
          // extra steering available on an analogue stick.
          return s >= g.s - approachLength - 6 && s <= g.jump.end + 20 && Math.abs(g.x - x) < 22;
        }
        return Math.abs(g.x - x) < gateHalfWidth + (kind ? 7 : 3) && Math.abs(g.s - s) < (kind ? 40 : 14);
      });
      return !blocked && !this.obstacles.some((p) => Math.abs(p.x - x) < 7 && Math.abs(p.s - s) < 10) &&
        !this.trees.some(nearby) && !this.gifts.some(nearby) &&
        !(this.snowman && nearby(this.snowman));
    };
    const edge = halfWidth - (kind ? 5 : 2);
    for (let attempt = 0; attempt < 16; attempt++) {
      const s = this.player.s + spawnRange - this.random() * (kind ? 120 : spawnRange / 2);
      const line = kind ? this.gates.find((g) => g.s >= s)?.x ?? this.player.x : 0;
      const x = line + (this.random() * 2 - 1) * (kind ? 22 : edge);
      if (Math.abs(x) > edge) continue;
      if (available(x, s)) return { x, s };
    }
    // On dense levels, find a free patch instead of accepting an overlap.
    for (let s = this.player.s + spawnRange / 2;; s += 6) {
      for (let x = -edge; x <= edge; x += 4) if (available(x, s)) return { x, s };
    }
  }

  private addDog(s: number, line: number, speed: number) {
    const direction = this.dogDirection;
    // Most dogs will already have crossed the intended line by a few metres.
    const x = Math.max(-26, Math.min(26, line + direction * (3.5 + this.random() * 4.5)));
    this.dog = new CrossingDog(s, direction, x, speed);
    this.dogDirection = -direction;
    this.nextDog = s + 750 + this.random() * 500;
  }

  private addGate() {
    const number = ++this.gateNumber;
    const speed = speedAfter(number - 1);
    // Reserve time to react after landing. Never schedule consecutive jumps
    // or put a level banner in the flight path.
    const previous = this.gates.at(-1)?.jump;
    const steerable = gateSpacing - (previous?.length ?? 0) * (1 - airSteering);
    const reach = 0.65 * steerable * steerSpeed / speed;
    const jumpLimit = halfWidth - jumpHalfWidth - 1;
    const jumpDue = number - this.lastJump >= 4 || (!this.lastJump && number === 2);
    const mogul = !previous && number % gatesPerLevel !== 0 && Math.abs(this.gateX) <= jumpLimit + reach &&
      (jumpDue || this.random() < 0.38);
    const limit = mogul ? jumpLimit : halfWidth - gateHalfWidth - 2;
    const min = Math.max(-limit, this.gateX - reach);
    const max = Math.min(limit, this.gateX + reach);
    this.gateX = min + this.random() * (max - min);
    const gate: Gate = { x: this.gateX, s: this.nextGate, number };
    if (mogul) {
      gate.jump = new Jump(gate.x, gate.s, speed, this.random() < 0.18);
      this.lastJump = number;
    } else if (gate.s >= this.nextDog) {
      // Plan at gate generation time, before trees are planted here. Never
      // put a crossing in the landing zone or on the next gate's approach.
      this.addDog(gate.s + 82 + this.random() * 36, gate.x, speedAfter(number));
    }
    this.gates.push(gate);
    this.nextGate += gateSpacing;
  }

  advance(dt: number, steering: number, cue: Play) {
    if (this.failure || dt <= 0) return;
    // Split a long frame at takeoff, level changes and touchdown. Only
    // the portion actually in flight should receive reduced steering.
    const boundary = this.flight?.end ?? this.gates[0]?.s;
    const end = this.player.s + this.speed * dt;
    if (boundary !== undefined && boundary > this.player.s && boundary < end) {
      const before = (boundary - this.player.s) / this.speed;
      this.move(before, boundary, steering, cue);
      this.advance(dt - before, steering, cue);
    } else {
      this.move(dt, end, steering, cue);
    }
  }

  private move(dt: number, distance: number, steering: number, cue: Play) {
    const from = this.player;
    // Ease onto the edges as the skis clear the start flags. Holding either
    // direction from the first frame still clears the starting snowman.
    const edge = this.flight ? airSteering : Math.min(1, 0.2 + (from.s + this.speed * dt / 2) / 60);
    const to = this.player = {
      x: Math.max(-halfWidth, Math.min(halfWidth, from.x + steering * edge * steerSpeed * dt)),
      s: distance,
    };
    this.time += dt;
    if (this.nextGate <= to.s + gateLookahead) this.addGate();
    if (this.time >= this.nextSnowman) {
      this.nextSnowman += 15;
      this.snowman = this.spawn();
    }
    if (to.s >= this.nextObstacle) {
      this.obstacles.push({ ...this.spawn(this.nextKind), kind: this.nextKind });
      this.nextKind = nextObstacleKind[this.nextKind];
      this.nextObstacle += 320 + this.random() * 180;
    }

    if (this.trees.some((tree) => hits(tree, from, to, 2))) this.failure = 'You hit a tree!';
    if (this.snowman && hits(this.snowman, from, to, 1.5)) this.failure = 'You hit a snowman!';
    for (const obstacle of this.obstacles) {
      if (obstacle.kind === 'reindeer') {
        // A half-second lead lets the deer look up before it leaves a tall
        // phone screen, even on a near miss at the edge of its hearing range.
        const ahead = obstacle.s - to.s;
        if (
          obstacle.startledAt === undefined && from.s < obstacle.s &&
          ahead <= Math.min(40, this.speed * 0.55) && Math.abs(obstacle.x - to.x) < 8
        ) {
          obstacle.startledAt = this.time;
          cue('snort', Math.max(-1, Math.min(1, (obstacle.x - to.x) / 8)));
        }
        if (hits(obstacle, from, to, 2.05, 1.18)) this.failure = 'You hit a reindeer!';
        continue;
      }
      const skier = obstacle.kind === 'skier';
      const radius = skier ? 6.5 : 9;
      if (obstacle.startledAt === undefined && hits(obstacle, from, to, radius)) {
        obstacle.startledAt = this.time;
        cue(skier ? 'scream' : 'horn', Math.max(-1, Math.min(1, (obstacle.x - to.x) / radius)));
      }
      if (skier ? hits(obstacle, from, to, 1.65) : hitsGroomer(obstacle, from, to)) {
        this.failure = skier ? 'You hit a skier!' : 'You hit a snow groomer!';
      }
    }
    if (this.obstacles[0]?.s < to.s - 15) this.obstacles.shift();
    const dog = this.dog;
    if (dog) {
      dog.x = dog.xAt(from.s);
      const nextX = dog.xAt(to.s);
      if (hits(dog, from, to, 1.72, 0.98, nextX - dog.x)) this.failure = 'You hit a dog!';
      dog.x = nextX;
      const ahead = dog.s - to.s;
      if (dog.barks < barkTimes.length && ahead > 0 && ahead <= this.speed * barkTimes[dog.barks]) {
        dog.barkedAt = this.time;
        dog.barks++;
        cue('bark', Math.max(-1, Math.min(1, (dog.x - to.x) / 17)));
      }
      if (ahead < -15) this.dog = undefined;
    }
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
        } else if (gate.jump) {
          this.flight = gate.jump;
          cue('launch');
        } else cue('gate');
      }
    }
    if (this.failure) {
      cue('crash');
      return;
    }
    if (this.flight) {
      const { x, ringS, end } = this.flight;
      if (from.s < ringS && to.s >= ringS) {
        const crossing = from.x + (to.x - from.x) * (ringS - from.s) / (to.s - from.s);
        if (Math.abs(crossing - x) < ringRadius) {
          this.flight.collected = true;
          this.bonus += ringBonus;
          cue('ring');
        }
      }
      if (to.s >= end) {
        this.landingForce = this.flight.high ? 1.45 : 1;
        this.flight = undefined;
        this.landedAt = this.time;
        cue('land');
      }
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
