import {
  airSteering,
  approachLength,
  boundStride,
  bridgeHalfLength,
  bridgeHalfWidth,
  cameraPitch,
  chopDistance,
  Crossing,
  type Cue,
  eyeHeight,
  firstGate,
  firstLift,
  flagHeight,
  gateHalfWidth,
  gateSpacing,
  gatesPerLevel,
  giftCount,
  gruntDistance,
  halfWidth,
  heightAt,
  Jump,
  landingDip,
  landingDuration,
  liftSpacing,
  maxFrameTime,
  maxTrees,
  rescueFlight,
  ringBonus,
  ringRadius,
  Run,
  sightDistance,
  skiHeight,
  Snowball,
  startSpeed,
  steerSpeed,
  takeoffHeight,
} from './course.ts';
import { seededRandom } from './random.ts';
import { maxTurn } from './steering.ts';

function assert(ok: boolean, message: string) {
  if (!ok) throw new Error(message);
}

function newRun() {
  return new Run(seededRandom(19));
}

const silent = () => {};

function clearRun() {
  const run = newRun();
  run.trees = [];
  run.gifts = [];
  run.snowman = undefined;
  run.obstacles = [];
  run.crossing = undefined;
  return run;
}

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
  for (const direction of [-maxTurn, -1.25, -1, 0, 1, 1.25, maxTurn]) {
    for (const fps of [10, 60, 120]) {
      const run = newRun();
      for (let i = 0; i < fps; i++) run.advance(1 / fps, direction, silent);
      assert(!run.failure, 'crash on launch');
      assert(Math.abs(run.player.s - 50) < 1e-6, 'expected 50 metres in the first second');
      assert(Math.sign(run.player.x) === Math.sign(direction), 'wrong steering direction');
      if (direction === 0) assert(run.score === 11, 'one second and the centre gift');
    }
  }
});

Deno.test('the opening hazards vary while leaving the centre clear until the first gate is set', () => {
  const roll = seededRandom(345);
  const sides = new Set<number>();
  const kinds = new Set<string>();
  const directions = new Set<number>();
  const snowballSides = new Set<number>();
  const firstGates = new Set<boolean>();
  const reactions = new Set<boolean>();
  for (let i = 0; i < 40; i++) {
    const run = new Run(seededRandom(roll() * 0x100000000));
    const [first, groomer] = run.obstacles;
    sides.add(Math.sign(first.x));
    kinds.add(first.kind);
    directions.add(run.crossing!.direction);
    if (run.crossing?.kind === 'snowball') snowballSides.add(run.crossing.direction);
    assert(run.crossing?.kind !== 'yeti', 'early yeti');
    assert(first.x * groomer.x < 0, 'both hazards on the same side');
    for (let metre = 0; metre < gateSpacing; metre++) run.advance(1 / startSpeed, 0, silent);
    assert(!run.failure && run.player.s === gateSpacing && run.gates.length === 1, 'opening blocked');
    reactions.add(first.startledAt !== undefined);
    firstGates.add(!!run.gates[0].jump);
  }
  assert(sides.size === 2 && reactions.size === 2 && firstGates.size === 2, 'identical openings');
  assert(kinds.has('skier') && kinds.has('reindeer') && directions.size === 2, 'fixed wildlife encounters');
  assert(kinds.has('adventurer'), 'the adventurer never appears on the opening stretch');
  assert(snowballSides.size === 2, 'snowball never rolled from one side');
});

Deno.test('a slow frame cannot tunnel through a gift or obstacle', () => {
  const events: Cue[] = [];
  const run = newRun();
  const cue = (event: Cue) => events.push(event);
  const step = startSpeed * maxFrameTime;
  run.gifts[0] = { x: 0, s: step / 2 };
  run.advance(maxFrameTime, 0, cue);
  assert(run.score === 10 && run.gifts.length === giftCount, 'gift score or pool size');
  assert(run.gifts[0].s > 200, 'gift did not respawn');
  run.trees[0] = { x: 0, s: 1.5 * step };
  run.advance(maxFrameTime, 0, cue);
  run.advance(maxFrameTime, 0, cue);
  assert(run.failure === 'You hit a tree!', 'missed the tree');
  assert(events.join() === 'gift,crash' && run.player.s === 2 * step, 'run continued after collision');
  const next = newRun();
  next.snowman = { x: 0, s: step / 2 };
  next.advance(maxFrameTime, 0, silent);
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

for (const kind of ['mogul', 'high', 'bridge'] as const) {
  Deno.test(`the ${kind} jump meets the lip and landing and clears the rolling slope`, () => {
    for (const speed of [startSpeed, 64, 90]) {
      for (let s = firstGate; s < 12000; s += gateSpacing) {
        for (const x of [-30, 0, 30]) {
          const jump = new Jump(x, s, speed, kind);
          assert(jump.rise(x, s - approachLength) === 0 && jump.rise(x + 19, s) === 0, 'abrupt shoulder');
          const width = jump.bridge ? bridgeHalfWidth : gateHalfWidth;
          for (const line of [x - width, x, x + width]) {
            const lip = heightAt(line, s, jump);
            assert(lip === heightAt(line, s) + jump.lip, 'uneven lip');
            assert(lip === jump.altitude(line, s), 'discontinuity at takeoff');
            assert(
              Math.abs(heightAt(line, jump.end) - jump.altitude(line, jump.end)) < 1e-9,
              'hard step at landing',
            );
            const clearance = (at: number) => skiHeight(line, at, jump) - heightAt(line, at, jump);
            for (let d = 1; d < jump.length; d++) assert(clearance(s + d) > 0, 'airborne skier under snow');
            if (jump.bridge) {
              assert(jump.rise(line, s - bridgeHalfLength) === 0, 'step at first board');
              assert(jump.length > bridgeHalfLength && jump.length / speed < 0.5, 'wrong bridge hop length');
            } else {
              assert(clearance(jump.ringS) > (jump.high ? 2 * ringRadius : ringRadius), 'hoop too low');
            }
          }
        }
      }
    }
  });
}

function atBridge(x: number) {
  const run = clearRun();
  run.player = { x, s: 100 - bridgeHalfLength - 2 };
  run.gates = [{ x: 0, s: 100, number: 1, jump: new Jump(0, 100, startSpeed, 'bridge') }];
  return run;
}

Deno.test('the bridge counts as a gate, with a short hop, a soft landing and no hoop', () => {
  for (const fps of [10, 60, 120]) {
    const run = atBridge(0);
    const cues: Cue[] = [];
    for (let i = 0; i < fps; i++) run.advance(1 / fps, 0, (cue) => cues.push(cue));
    assert(cues.join() === 'planks,hop,land', 'incorrect crossing sounds');
    assert(!run.failure && run.passed === 1 && !run.flight && !run.bonus, 'incorrect crossing result');
    const airborne = run.landedAt - (bridgeHalfLength + 2) / startSpeed;
    assert(Math.abs(airborne - 0.46) < 1e-8 && run.landingForce < 1, 'incorrect bridge landing');
  }
});

Deno.test('a skier must reach the first plank and stay inside both bridge rails until takeoff', () => {
  for (const side of [-1, 1]) {
    const late = atBridge(side * (bridgeHalfWidth + 1));
    const cues: Cue[] = [];
    // A full frame of steering would end on the deck, having missed the entrance.
    late.advance(maxFrameTime, -side, (cue) => cues.push(cue));
    assert(late.failure === 'You missed the bridge!' && cues.join() === 'crash', 'late turn accepted');
    assert(late.player.s === 100 - bridgeHalfLength && !late.passed, 'failed to stop at the bank');
    const rail = atBridge(side * (bridgeHalfWidth - 0.1));
    cues.length = 0;
    rail.advance(0.05, 0, (cue) => cues.push(cue));
    rail.advance(maxFrameTime, side, (cue) => cues.push(cue));
    assert(
      rail.failure === 'You hit the bridge rail!' && cues.join() === 'planks,crash',
      'passed through rail',
    );
  }
});

Deno.test('a high jump extends airtime and increases only its own touchdown impact', () => {
  for (const fps of [10, 60, 120]) {
    const run = clearRun();
    const high = new Jump(0, startSpeed, startSpeed, 'high');
    const normal = new Jump(0, 3.5 * startSpeed, startSpeed);
    assert(high.lip > normal.lip && normal.lip === takeoffHeight, 'incorrect lip heights');
    assert(high.altitude(0, high.ringS) > new Jump(0, high.s, startSpeed).altitude(0, high.ringS), 'low arc');
    run.gates = [high, normal].map((jump, i) => ({ x: 0, s: jump.s, number: i + 1, jump }));
    const cues: Cue[] = [];
    const landings: number[] = [], dips: number[] = [];
    for (let frame = 0; frame < fps * 5; frame++) {
      run.advance(1 / fps, 0, (cue) => {
        cues.push(cue);
        if (cue === 'land') {
          landings.push(run.landedAt);
          dips.push(landingDip(0.1, run.landingForce));
        }
      });
    }
    assert(cues.join() === 'launch,ring,land,launch,ring,land', 'wrong jump events');
    assert(Math.abs(landings[0] - 2.8) < 1e-8, 'wrong high airtime');
    assert(Math.abs(landings[1] - (normal.s / startSpeed + 1.32)) < 1e-8, 'wrong regular airtime');
    assert(dips[0] > dips[1] && dips[1] === landingDip(0.1), 'incorrect landing impact');
    assert(run.bonus === 2 * ringBonus && !run.flight, 'extra or missed hoop');
  }
});

Deno.test('steering is restricted only between takeoff and landing, even across frame boundaries', () => {
  for (const fps of [10, 60, 120]) {
    for (const direction of [-maxTurn, -1.25, 1, maxTurn]) {
      const run = clearRun();
      const jump = new Jump(0, 100, run.speed);
      run.player.s = 99;
      run.gates = [{ x: 0, s: jump.s, number: 1, jump }];
      const cues: Cue[] = [];
      const takeoff = (jump.s - run.player.s) / run.speed;
      const duration = 1.32;
      for (let frame = 1; frame <= fps * 1.5; frame++) {
        run.advance(1 / fps, direction, (cue) => cues.push(cue));
        const t = frame / fps;
        const airborne = Math.min(duration, Math.max(0, t - takeoff));
        const expected = direction * steerSpeed * (t - airborne + airborne * airSteering);
        assert(Math.abs(run.player.x - expected) < 1e-8, 'wrong horizontal movement');
        assert(Math.abs(run.player.s - (99 + t * startSpeed)) < 1e-8, 'lost downhill speed');
      }
      assert(!run.flight && Math.abs(run.landedAt - (takeoff + duration)) < 1e-9, 'incorrect touchdown time');
      assert(cues.join() === 'launch,land' && run.bonus === 0, 'missing an optional hoop cost the run');
    }
  }
});

Deno.test('touchdown compresses once, rebounds gently and settles at every frame rate', () => {
  assert(landingDip(Infinity) === 0 && landingDip(0) === 0, 'dip before first landing');
  assert(landingDip(landingDuration) === 0 && landingDip(2) === 0, 'lingering landing motion');
  for (const fps of [10, 30, 60, 120]) {
    let deepest = 0, highest = 0;
    for (let frame = 1; frame < fps * landingDuration; frame++) {
      const age = frame / fps;
      const dip = landingDip(age);
      assert(age < landingDuration / 2 ? dip > 0 : dip <= 0, 'extra bounce');
      deepest = Math.max(deepest, dip);
      highest = Math.min(highest, dip);
    }
    assert(deepest > 0.34 && deepest < 0.38, 'unexpected compression');
    assert(highest < -0.03 && highest > -0.07, 'unexpected rebound');
  }
});

Deno.test('the hoop awards a single bonus and missing a blue gate never launches', () => {
  for (const x of [0, ringRadius - 0.1, ringRadius + 0.1, gateHalfWidth + 0.1]) {
    const run = clearRun();
    run.player = { x, s: 99 };
    run.gates = [{ x: 0, s: 100, number: 1, jump: new Jump(0, 100, run.speed) }];
    const cues: Cue[] = [];
    for (let n = 0; n < 15; n++) run.advance(0.1, 0, (cue) => cues.push(cue));
    if (x > gateHalfWidth) {
      assert(cues.join() === 'crash' && run.failure === 'Missed a gate!', 'missed gate launched a jump');
    } else {
      assert(!run.failure && run.passed === 1, 'wrong gate count');
      const collected = x < ringRadius;
      assert(cues.join() === (collected ? 'launch,ring,land' : 'launch,land'), 'incorrect jump sounds');
      assert(run.score === 1 + (collected ? ringBonus : 0), 'incorrect jump bonus');
    }
  }
});

Deno.test('a stopped skier reacts once to a near miss or collision, on the correct side', () => {
  for (const x of [-5, 5, 0, 7]) {
    const run = clearRun();
    run.obstacles.push({ kind: 'skier', x, s: 7.5 });
    const cues: Cue[] = [];
    for (let i = 0; i < 4; i++) {
      run.advance(0.1, 0, (cue, pan) => {
        cues.push(cue);
        if (cue === 'scream') assert(Math.sign(pan!) === Math.sign(x), 'scream on wrong side');
      });
    }
    if (x === 0) {
      assert(run.failure === 'You hit a skier!' && cues.join() === 'scream,crash', 'missed skier collision');
    } else {
      assert(!run.failure && cues.join() === (x === 7 ? '' : 'scream'), 'incorrect near miss');
    }
  }
});

Deno.test('a grazing reindeer lifts its head and snorts once, only on a close approach', () => {
  for (const fps of [10, 60]) {
    for (const x of [-5, 0, 5, 9]) {
      const run = clearRun();
      run.obstacles.push({ kind: 'reindeer', x, s: startSpeed });
      const deer = run.obstacles[0];
      const cues: Cue[] = [];
      for (let frame = 0; frame < fps * 1.3; frame++) {
        run.advance(1 / fps, 0, (cue, pan) => {
          cues.push(cue);
          if (cue === 'snort') assert(Math.sign(pan!) === Math.sign(x), 'snort on wrong side');
        });
      }
      if (x === 9) {
        assert(!cues.length && deer.startledAt === undefined, 'startled a distant reindeer');
      } else {
        assert(deer.startledAt! > 0.4 && deer.startledAt! < 0.7, 'no time to see the head rise');
        if (x === 0) {
          assert(run.failure === 'You hit a reindeer!' && cues.join() === 'snort,crash', 'missed reindeer');
        } else assert(!run.failure && cues.join() === 'snort', 'incorrect near miss');
      }
    }
  }
});

Deno.test('the adventurer splits one log, then grunts at a close pass on either side', () => {
  for (const fps of [10, 60, 120]) {
    for (const passed of [0, 125]) {
      for (const x of [-5, 4, 11, 14, 25]) {
        const run = clearRun();
        run.passed = passed;
        const s = run.speed * 1.13;
        run.obstacles = [{ kind: 'adventurer', x, s }];
        const adventurer = run.obstacles[0];
        const cues: Cue[] = [];
        for (let frame = 0; frame < fps * 1.5; frame++) {
          run.advance(1 / fps, 0, (cue, pan) => {
            cues.push(cue);
            assert(Math.sign(pan!) === Math.sign(x) && Math.abs(pan!) <= 1, 'incorrect sound direction');
            const ahead = s - run.player.s;
            if (cue === 'chop') {
              assert(ahead <= chopDistance && ahead > chopDistance - run.speed / fps, 'axe out of sync');
            }
            if (cue === 'grunt') {
              assert(
                adventurer.startledAt === run.time && ahead > 0 && ahead <= gruntDistance,
                'late reaction',
              );
            }
          });
        }
        const expected = x === 25 ? '' : x === 14 ? 'chop' : 'chop,grunt';
        assert(!run.failure && cues.join() === expected, 'incorrect adventurer sounds');
        assert((adventurer.startledAt !== undefined) === (Math.abs(x) < 12), 'incorrect glare');
        assert(!run.obstacles.length, 'stale adventurer');
      }
    }
  }
});

Deno.test('a fast skier can hit the adventurer, the stump or the woodpile between frames', () => {
  for (const offset of [-3.1, -2.5, 0, 2.5, 3.1]) {
    const run = clearRun();
    run.passed = 125;
    run.player.x = 8 + offset;
    run.obstacles = [{ kind: 'adventurer', x: 8, s: 45 }];
    const cues: Cue[] = [];
    for (let i = 0; i < 7; i++) run.advance(0.1, 0, (cue) => cues.push(cue));
    if (Math.abs(offset) > 3) {
      assert(!run.failure && cues.join() === 'chop,grunt', 'clear line blocked');
    } else {
      assert(run.failure === 'You hit the adventurer!' && cues.join() === 'chop,grunt,crash', 'missed hit');
    }
  }
});

Deno.test('the dog barks across the stereo field and keeps its line regardless of steering', () => {
  for (const direction of [-1, 1]) {
    for (const fps of [10, 60]) {
      const run = clearRun(), turning = clearRun();
      const dog = run.crossing = new Crossing(2 * startSpeed, direction, direction * 6, startSpeed);
      turning.crossing = new Crossing(2 * startSpeed, direction, direction * 6, startSpeed);
      const pans: number[] = [];
      for (let frame = 0; frame < fps * 2.4; frame++) {
        run.advance(1 / fps, 0, (cue, pan) => {
          if (cue === 'bark') pans.push(pan!);
        });
        turning.advance(1 / fps, -direction * 0.5, silent);
        assert(!run.failure && !turning.failure, 'crash away from crossing');
        assert(turning.crossing?.x === run.crossing?.x, 'dog followed skier');
      }
      assert(pans.length === 3 && dog.calls === 3, 'wrong bark count');
      assert(pans[0] * direction < 0 && pans[2] * direction > 0, 'barking from wrong side');
      assert(!run.crossing && !turning.crossing, 'old crossing retained');
    }
  }
});

Deno.test('a dog can hit or just clear the skis between frames in either direction', () => {
  for (const direction of [-1, 1]) {
    for (const offset of [-2.2, -1.3, 0, 1.3, 2.2]) {
      const run = clearRun();
      const step = startSpeed * maxFrameTime;
      run.crossing = new Crossing(20.5 * step, direction, offset, startSpeed);
      for (let frame = 0; frame < 22; frame++) run.advance(maxFrameTime, 0, silent);
      const expected = Math.abs(offset) < 1.5 ? 'You hit a dog!' : '';
      assert(run.failure === expected, 'incorrect moving collision at ' + offset);
    }
  }
});

Deno.test('both dogs and the woodland animals share the existing crossing slot', () => {
  const kinds = [
    [0.12, 'dog'],
    [0.3, 'stBernard'],
    [0.42, 'fox'],
    [0.56, 'hare'],
    [0.64, 'bear'],
    [0.68, 'snowball'],
  ] as const;
  for (const [roll, kind] of kinds) {
    const run = new Run(() => roll);
    const crossing = run.crossing!;
    assert(crossing.kind === kind && crossing.s >= 445 && crossing.s <= 500, 'wrong opening crossing');
    run.trees = [];
    run.gifts = [];
    run.obstacles = [];
    run.snowman = undefined;
    while (run.player.s < crossing.s + 16 && !run.failure) run.advance(maxFrameTime, 0, silent);
    assert(!run.failure && !run.crossing, kind + ' blocked a straight opening or stayed on the piste');
  }
});

Deno.test('the Saint Bernard barks more slowly and the fox yips on both sides of the skier', () => {
  for (const direction of [-1, 1]) {
    for (const [kind, voice, count] of [['stBernard', 'woof', 3], ['fox', 'yip', 2]] as const) {
      const run = clearRun();
      const animal = run.crossing = new Crossing(100, direction, direction * 6, startSpeed, kind);
      const pace = direction * (animal.xAt(startSpeed) - animal.x);
      assert(kind === 'stBernard' ? pace < 15 : pace > 15, 'wrong pace for ' + kind);
      const pans: number[] = [];
      for (let i = 0; i < 24; i++) {
        run.advance(0.1, 0, (cue, pan) => {
          assert(cue === voice, 'wrong voice for ' + kind);
          pans.push(pan! * direction);
        });
      }
      assert(pans.length === count && pans[0] < 0 && pans[count - 1] > 0, 'mistimed ' + voice);
    }
  }
});

Deno.test('bear and hare impacts follow the front paws even across slow frames', () => {
  for (const kind of ['bear', 'hare'] as const) {
    for (const direction of [-1, 1]) {
      for (const fps of [10, 60]) {
        const run = clearRun();
        const animal = run.crossing = new Crossing(100, direction, direction * 5.6, startSpeed, kind);
        const stride = boundStride[kind];
        const sounds: number[] = [];
        let huffs = 0;
        for (let i = 0; i < 2.4 * fps; i++) {
          const before = animal.x * direction;
          run.advance(1 / fps, 0, (cue, pan) => {
            if (cue === 'huff') {
              huffs++;
              return;
            }
            assert(cue === (kind === 'bear' ? 'stomp' : 'pat'), 'wrong footfall');
            const after = animal.xAt(run.player.s) * direction;
            const step = Math.floor(after / stride);
            assert(before < step * stride && step * stride <= after, 'sound between landings');
            assert(Math.sign(pan!) === Math.sign(step * direction), 'wrong side');
            sounds.push(step);
          });
        }
        assert(huffs === (kind === 'bear' ? 1 : 0), 'wrong huff count');
        assert(sounds.join() === (kind === 'bear' ? '-1,0' : '-3,-2,-1,0,1'), 'missing or repeated steps');
      }
    }
  }
});

Deno.test('each new animal has room for a near miss and can clip a ski between frames', () => {
  for (
    const [kind, name, hit, miss] of [
      ['stBernard', 'a Saint Bernard', 2.2, 2.5],
      ['fox', 'a fox', 1.3, 1.5],
      ['hare', 'a hare', 0.9, 1.1],
      ['bear', 'a bear', 2.6, 2.9],
    ] as const
  ) {
    for (const direction of [-1, 1]) {
      for (const offset of [-miss, -hit, 0, hit, miss]) {
        const run = clearRun();
        run.passed = 125;
        run.crossing = new Crossing(10.5 * run.speed * maxFrameTime, direction, offset, run.speed, kind);
        for (let frame = 0; frame < 13; frame++) run.advance(maxFrameTime, 0, silent);
        const expected = Math.abs(offset) < miss ? 'You hit ' + name + '!' : '';
        assert(run.failure === expected, 'incorrect ' + kind + ' collision at ' + offset);
      }
    }
  }
});

Deno.test('the child pushes the ball from in front of the father in either direction', () => {
  for (const direction of [-1, 1]) {
    const ball = new Snowball(1250, direction, 4 * direction, startSpeed);
    assert((ball.child.x - ball.father.x) * direction > 0, 'child behind father');
    assert((ball.startX - ball.child.x) * direction > 0, 'ball behind child');
    const x = (seconds: number) => ball.xAt(ball.s + seconds * startSpeed);
    assert(x(-1.3) === ball.startX, 'ball moved before push');
    const slow = (x(-0.95) - x(-1.05)) * direction;
    const fast = (x(-0.4) - x(-0.5)) * direction;
    assert(slow > 0 && slow < fast, 'no acceleration through the push');
    assert(Math.abs(x(0) - ball.crossingX) < 1e-9, 'wrong ball path');
  }
});

Deno.test('the ball and both people are solid, with a clear route behind the ball even between frames', () => {
  for (const direction of [-1, 1]) {
    for (const passed of [0, 20 * gatesPerLevel]) {
      for (const offset of ['father', 'child', -2.1, -1.6, 0, 1.6, 2.1] as const) {
        const run = clearRun();
        run.passed = passed;
        const ball = run.crossing = new Snowball(
          20.5 * run.speed * maxFrameTime,
          direction,
          direction * 4,
          run.speed,
        );
        run.player.x = typeof offset === 'string' ? ball[offset].x : ball.crossingX + offset;
        const cues: Cue[] = [];
        for (let i = 0; i < 25; i++) run.advance(maxFrameTime, 0, (cue) => cues.push(cue));
        if (typeof offset === 'string') {
          assert(run.failure === 'Too close to the family!', 'missed ' + offset);
        } else if (Math.abs(offset) < 1.8) {
          assert(run.failure === 'You hit a snowball!', 'missed moving ball');
        } else assert(!run.failure && !run.crossing, 'false hit or old ball retained');
        assert(cues.join() === (run.failure ? 'crash' : ''), 'wrong crossing cue');
      }
    }
  }
});

Deno.test('the yeti lumbers across from either side and roars once before the skier arrives', () => {
  for (const direction of [-1, 1]) {
    for (const fps of [10, 60]) {
      const run = clearRun();
      const yeti = run.crossing = new Crossing(2 * startSpeed, direction, direction * 4, startSpeed, 'yeti');
      const dog = new Crossing(2 * startSpeed, direction, direction * 4, startSpeed);
      const stride = (yeti.xAt(startSpeed) - yeti.x) * direction;
      assert(stride > 0 && stride < Math.abs(dog.xAt(startSpeed) - dog.x) / 2, 'wrong pace');
      const cues: Cue[] = [];
      for (let frame = 0; frame < fps * 2.4; frame++) {
        run.advance(1 / fps, 0, (cue, pan) => {
          cues.push(cue);
          if (cue === 'roar') assert(pan! * direction < 0, 'roar on wrong side');
        });
      }
      assert(cues.join() === 'roar' && yeti.calledAt >= 0.34 && yeti.calledAt < 0.46, 'mistimed roar');
      assert(!run.failure && !run.crossing, 'yeti blocked a clear line or stayed on the course');
    }
  }
});

Deno.test('the yeti can clip a ski between frames, with room for a near miss', () => {
  for (const direction of [-1, 1]) {
    for (const offset of [-2.7, -2.3, 0, 2.3, 2.7]) {
      const run = clearRun();
      run.crossing = new Crossing(20.5 * startSpeed * maxFrameTime, direction, offset, startSpeed, 'yeti');
      for (let frame = 0; frame < 22; frame++) run.advance(maxFrameTime, 0, silent);
      assert(run.failure === (Math.abs(offset) < 2.45 ? 'You hit the yeti!' : ''), 'wrong yeti collision');
    }
  }
});

Deno.test('only a five percent roll from level four can put a yeti in sight, with six levels between visits', () => {
  const levelFour = firstGate + (3 * gatesPerLevel - 1) * gateSpacing;
  const levelLength = gatesPerLevel * gateSpacing;
  for (const roll of [0.049, 0.05]) {
    const run = new Run(() => roll);
    assert(run.crossing?.kind === 'dog', 'unexpected opening yeti');
    const sightings: number[] = [];
    // Jump ahead to each gate to exercise the real schedule on both sides
    // of the probability threshold, independently of obstacle avoidance.
    for (let i = 0; i < 80; i++) {
      run.trees = [];
      run.gifts = [];
      run.obstacles = [];
      run.snowman = run.flight = undefined;
      const gate = run.gates[0];
      run.player = { x: gate?.x ?? 0, s: (gate?.s ?? firstGate - 300) - 0.1 };
      run.advance(0.02, 0, silent);
      assert(!run.failure, run.failure);
      if (run.crossing?.kind === 'yeti') {
        const visibleAt = run.crossing.s - sightDistance;
        if (sightings.at(-1) !== visibleAt) sightings.push(visibleAt);
      }
    }
    if (roll === 0.05) {
      assert(!sightings.length, 'yeti probability above five percent');
    } else {
      assert(sightings[0] >= levelFour && sightings[0] < levelFour + levelLength, 'wrong first level');
      assert(sightings.length >= 2, 'yeti never returned');
      for (let i = 1; i < sightings.length; i++) {
        assert(sightings[i] - sightings[i - 1] >= 6 * levelLength, 'yetis too close together');
      }
    }
  }
});

Deno.test('the angled groomer blade can catch a ski outside the tracks on either side', () => {
  for (const side of [-1, 1]) {
    for (const offset of [-4, 0, 4, 5]) {
      const run = clearRun();
      run.obstacles.push({ kind: 'groomer', x: side * 12, s: 12 });
      run.player.x = side * (12 + offset);
      const cues: Cue[] = [];
      for (let i = 0; i < 5; i++) run.advance(0.1, 0, (cue) => cues.push(cue));
      if (offset === 0 || offset === 4) {
        assert(cues.join() === 'horn,crash' && run.failure === 'You hit a snow groomer!', 'missed blade');
      } else assert(!run.failure && cues.join() === 'horn', 'false positive or repeated horn');
    }
  }
});

Deno.test('rescue passes alternate sides between lifts and leave long quiet stretches', () => {
  assert(!rescueFlight({ x: 0, s: 0 }), 'helicopter at the starting line');
  for (let i = 0; i < 4; i++) {
    const s = firstLift + 200 + i * 2 * liftSpacing;
    const incoming = rescueFlight({ x: -4, s: s - 160 })!;
    const overhead = rescueFlight({ x: -4, s })!;
    const outgoing = rescueFlight({ x: -4, s: s + 100 })!;
    assert(incoming.ahead > 0 && overhead.ahead === 0 && outgoing.ahead < 0, 'did not pass overhead');
    assert(incoming.dx === incoming.x + 4 && incoming.dx * outgoing.dx < 0, 'incorrect stereo path');
    assert(Math.sign(overhead.x) === (i % 2 ? -1 : 1), 'wrong flight direction');
    assert(!rescueFlight({ x: 0, s: s + liftSpacing }), 'no break between flights');
  }
});

Deno.test('reachable gates, level progression, bounded pools and a clean restart', () => {
  const run = newRun();
  const events: Cue[] = [];
  let previousX = 0, previousGate = firstGate - gateSpacing;
  let previousFlight = 0, jumps = 0, highJumps = 0;
  let crossings = 0, lastDirection = 0;
  const trailKinds = new Set<string>();
  let lastBridge = -Infinity;
  const levels = 18;
  // Isolate slalom progression from obstacle avoidance. Keep trees in the
  // simulation so their recycling and difficulty increments still run.
  for (let tick = 0; tick < 10000 && run.level <= levels; tick++) {
    const gate = run.gates[0];
    if (gate && gate.s !== previousGate) {
      assert(gate.s === previousGate + gateSpacing, 'gate spacing changed');
      assert(Math.abs(gate.x) + gateHalfWidth < halfWidth, 'gate outside course');
      const reach = (gateSpacing - previousFlight * (1 - airSteering)) * steerSpeed / run.speed;
      assert(Math.abs(gate.x - previousX) < reach, 'unreachable gate');
      if (gate.jump) {
        assert(!previousFlight && gate.number % gatesPerLevel !== 0, 'jump too close to jump or banner');
        assert(jumps > 0 || gate.number <= 2, 'no early jump');
        const props = [...run.trees, ...run.gifts, ...run.obstacles];
        if (run.snowman) props.push(run.snowman);
        if (gate.jump.bridge) {
          assert(gate.number - lastBridge >= 8, 'streams too close together');
          assert(props.every((p) => Math.abs(p.s - gate.s) >= bridgeHalfLength + 9), 'blocked stream');
          lastBridge = gate.number;
        }
        for (const p of props) {
          const clearance = gate.jump.high && 'kind' in p ? 24 : 22;
          assert(
            p.s < gate.s - approachLength || p.s > gate.jump.end + 20 || Math.abs(p.x - gate.x) >= clearance,
            'obstacle in the jump or landing area',
          );
        }
        jumps++;
        if (gate.jump.high) highJumps++;
      }
      previousFlight = gate.jump?.length ?? 0;
      previousGate = gate.s;
      previousX = gate.x;
    }
    const steer = gate ? Math.sign(gate.x - run.player.x) : 0;
    for (const tree of run.trees) {
      if (tree.s - run.player.s < 15) tree.x = -49;
    }
    if (run.snowman && run.snowman.s - run.player.s < 15) run.snowman.x = -49;
    for (const obstacle of run.obstacles) {
      if (obstacle.s > firstGate) trailKinds.add(obstacle.kind);
      if (obstacle.s - run.player.s < 15) obstacle.x = -49;
    }
    if (run.crossing && run.crossing.s - run.player.s < 15) {
      const { s, direction } = run.crossing;
      assert(!run.flight && gate.s - s > approachLength, 'moving obstacle in jump or gate');
      const props = [...run.trees, ...run.gifts];
      if (run.snowman) props.push(run.snowman);
      assert(props.every((p) => Math.abs(p.s - s) >= 10), 'obstacle on crossing route');
      assert(run.obstacles.every((p) => Math.abs(p.s - s) >= 65), 'two hazards together');
      assert(direction !== lastDirection, 'animals always enter from the same side');
      lastDirection = direction;
      crossings++;
      run.crossing = undefined;
    }
    run.advance(0.05, steer, (event) => events.push(event));
    assert(!run.failure, run.failure);
    assert(
      run.trees.length <= maxTrees && run.gates.length <= 3 && run.obstacles.length <= 2,
      'unbounded object pool',
    );
  }
  assert(run.passed === levels * gatesPerLevel && run.trees.length === maxTrees, 'progress stalled');
  assert(events.filter((e) => e === 'level').length === levels, 'incorrect level cues');
  assert(jumps > 1 && events.filter((e) => e === 'land').length === jumps, 'incomplete jumps');
  assert(highJumps > 0 && highJumps < jumps / 2, 'missing or too frequent high jumps');
  assert(Number.isFinite(lastBridge), 'no bridge crossing');
  assert(trailKinds.size === 4 && trailKinds.has('adventurer'), 'incomplete trail obstacle rotation');
  assert(crossings > 1 && crossings < run.passed / 3, 'missing or too frequent animal crossings');
  assert(run.speed === startSpeed + levels * 2, 'incorrect speed');
  const fresh = newRun();
  assert(fresh.level === 1 && fresh.score === 0 && fresh.trees.length === 20, 'stale difficulty');
  assert(!fresh.flight && !fresh.jump && fresh.landingForce === 1, 'stale jump');
  assert(
    fresh.crossing?.kind === 'dog' && fresh.crossing.calls === 0 &&
      fresh.obstacles.every((o) => o.startledAt === undefined),
    'stale warning',
  );
});
