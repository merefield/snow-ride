import {
  cameraPitch,
  type Cue,
  eyeHeight,
  firstGate,
  flagHeight,
  gateHalfWidth,
  gateSpacing,
  gatesPerLevel,
  giftCount,
  halfWidth,
  heightAt,
  maxTrees,
  Run,
  startSpeed,
  steerSpeed,
} from './course.ts';
import { seededRandom } from './random.ts';

function assert(ok: boolean, message: string) {
  if (!ok) throw new Error(message);
}

function newRun() {
  return new Run(seededRandom(19));
}

const silent = () => {};

Deno.test('continuous rolling surface with a gentle, bounded camera pitch', () => {
  let high = -Infinity, low = Infinity;
  for (let s = 0; s < 5000; s++) {
    for (const x of [-halfWidth, -18, 0, 18, halfWidth]) {
      const y = heightAt(x, s);
      assert(Math.abs(y - heightAt(x, s + 1)) < 0.13, 'steep forward step');
      assert(Math.abs(cameraPitch(x, s)) < 0.08, 'abrupt pitch');
      if (x === 0) {
        high = Math.max(high, y);
        low = Math.min(low, y);
      }
    }
  }
  assert(high - low > 5 && high - low < 10, 'expected broad hills along the run');
});

Deno.test('the terrain leaves the flags visible with time to turn', () => {
  const distance = 150;
  for (let s = firstGate; s < 20000; s += gateSpacing) {
    for (let x = -halfWidth; x <= halfWidth; x += 10) {
      const eye = heightAt(x, s - distance) + eyeHeight;
      for (let pole = -48; pole <= 48; pole += 12) {
        if (Math.abs(x - pole) > distance * steerSpeed / startSpeed) continue;
        const flag = heightAt(pole, s) + flagHeight - 1.5;
        for (let d = 1; d < distance; d += 2) {
          const t = d / distance;
          const ground = heightAt(x + t * (pole - x), s - distance + d);
          assert(ground < eye + t * (flag - eye), `hidden flag at ${pole}, ${s}`);
        }
      }
    }
  }
});

Deno.test('opening glide, keyboard and analogue all clear the starting area', () => {
  for (const direction of [-1.25, -1, 0, 1, 1.25]) {
    for (const fps of [10, 60, 120]) {
      const run = newRun();
      for (let i = 0; i < fps; i++) run.advance(1 / fps, direction, silent);
      assert(!run.failure, 'crash on launch');
      assert(Math.abs(run.player.s - startSpeed) < 1e-6, 'speed depends on frame rate');
      assert(Math.sign(run.player.x) === Math.sign(direction), 'wrong steering direction');
      if (direction === 0) assert(run.score === 11, 'one second and the centre gift');
    }
  }
});

Deno.test('a slow frame cannot tunnel through a gift or obstacle', () => {
  const events: Cue[] = [];
  const run = newRun();
  const cue = (event: Cue) => events.push(event);
  run.gifts[0] = { x: 0, s: 2.5 };
  run.advance(0.1, 0, cue);
  assert(run.score === 10 && run.gifts.length === giftCount, 'gift score or pool size');
  assert(run.gifts[0].s > 200, 'gift did not respawn');
  run.trees[0] = { x: 0, s: 7.5 };
  run.advance(0.1, 0, cue);
  run.advance(0.1, 0, cue);
  assert(run.failure === 'You hit a tree!', 'missed the tree');
  assert(events.join() === 'gift,crash' && run.player.s === 10, 'run continued after collision');
  const next = newRun();
  next.snowman = { x: 0, s: 2.5 };
  next.advance(0.1, 0, silent);
  assert(next.failure === 'You hit a snowman!', 'missed the snowman');
});

Deno.test('a close pass plays once on the correct side of the skier', () => {
  for (const side of [-1, 1]) {
    const run = newRun();
    run.trees[0] = { x: side * 3, s: 15 };
    const passes: number[] = [];
    for (let i = 0; i < 24; i++) {
      run.advance(1 / 60, 0, (cue, pan) => {
        if (cue === 'pass') passes.push(pan ?? 0);
      });
    }
    assert(!run.failure && passes.length === 1, 'expected one passing cue');
    assert(Math.sign(passes[0]) === side, 'passing cue on wrong side');
  }
});

Deno.test('even repeated spawn candidates leave space for the gate and other props', () => {
  // Force every random choice onto the centre of the first gate.
  const run = new Run(() => 0.5);
  run.player.s = firstGate - 305;
  run.advance(0.1, 0, silent);
  const gate = run.gates[0];
  const props = [...run.gifts, ...run.trees];
  for (const [i, p] of props.entries()) {
    assert(Math.abs(p.x - gate.x) >= gateHalfWidth + 3 || Math.abs(p.s - gate.s) >= 14, 'blocked gate');
    for (const other of props.slice(i + 1)) {
      assert(Math.abs(p.x - other.x) >= 4 || Math.abs(p.s - other.s) >= 6, 'overlapping props');
    }
  }
});

Deno.test('gate judgment uses the crossing point and not the end of the frame', () => {
  for (const sign of [-1, 1]) {
    const run = newRun();
    run.player.s = 100;
    run.player.x = gateHalfWidth + sign * 0.8;
    run.gates.push({ x: 0, s: 101, number: 1 });
    run.advance(0.1, -sign, silent);
    if (sign < 0) assert(run.passed === 1 && !run.failure, 'false miss');
    else assert(run.passed === 0 && run.failure === 'Missed a gate!', 'false pass');
  }
});

Deno.test('reachable gates, level progression, bounded pools and a clean restart', () => {
  const run = newRun();
  const events: Cue[] = [];
  let previousX = 0, previousGate = firstGate - gateSpacing;
  const levels = 18;
  // Isolate slalom progression from obstacle avoidance. Keep trees in the
  // simulation so their recycling and difficulty increments still run.
  for (let tick = 0; tick < 10000 && run.level <= levels; tick++) {
    const gate = run.gates[0];
    if (gate && gate.s !== previousGate) {
      assert(gate.s === previousGate + gateSpacing, 'gate spacing changed');
      assert(Math.abs(gate.x) + gateHalfWidth < halfWidth, 'gate outside course');
      assert(Math.abs(gate.x - previousX) < gateSpacing * steerSpeed / run.speed, 'unreachable gate');
      previousGate = gate.s;
      previousX = gate.x;
    }
    const steer = gate ? Math.sign(gate.x - run.player.x) : 0;
    for (const tree of run.trees) {
      if (tree.s - run.player.s < 15) tree.x = -49;
    }
    if (run.snowman) run.snowman.x = -49;
    run.advance(0.05, steer, (event) => events.push(event));
    assert(!run.failure, run.failure);
    assert(run.trees.length <= maxTrees && run.gates.length <= 3, 'unbounded object pool');
  }
  assert(run.passed === levels * gatesPerLevel && run.trees.length === maxTrees, 'progress stalled');
  assert(events.filter((e) => e === 'level').length === levels, 'incorrect level cues');
  assert(run.speed === startSpeed + levels * 2, 'incorrect speed');
  const fresh = newRun();
  assert(fresh.level === 1 && fresh.score === 0 && fresh.trees.length === 20, 'stale difficulty');
});
