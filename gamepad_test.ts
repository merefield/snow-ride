import { GamepadControls } from './gamepad.ts';
import { maxTurn, touchTurn } from './steering.ts';

function pad(x = 0, pressed = false) {
  return { connected: true, axes: [x], buttons: [{ pressed }] };
}

function assert(ok: boolean, message: string) {
  if (!ok) throw new Error(message);
}

Deno.test('ordinary thumb and stick turns keep their original response', () => {
  const controls = new GamepadControls();
  const start = () => {};
  // Portrait phone, landscape phone and tablet. Positions are CSS pixels from the edge.
  for (const [width, neutral, band] of [[390, 130, 23.4], [844, 216, 48], [1366, 216, 48]]) {
    for (const side of [-1, 1]) {
      const position = (distance: number) => side < 0 ? distance : width - distance;
      for (let step = 0; step <= 20; step++) {
        const fraction = step / 20;
        const x = position(neutral + fraction * (band - neutral));
        const expected = side * fraction * 1.25;
        const touch = controls.read([pad(0.08)], start, touchTurn(x, width));
        assert(Math.abs(touch - expected) < 1e-9, 'touch response changed at ' + fraction);
        const axis = side * (0.15 + fraction * 0.85);
        if (Math.abs(axis) <= 0.9) {
          const stick = controls.read([pad(axis)], start);
          assert(Math.abs(stick - expected) < 1e-9, 'stick response changed at ' + fraction);
        }
      }
    }
  }
});

Deno.test('the outer touch strip and last tenth of stick travel reach the same stronger turn', () => {
  const controls = new GamepadControls();
  const start = () => {};
  for (const side of [-1, 1]) {
    const stick = (tilt: number) => controls.read([pad(side * tilt)], start);
    const normal = 1.25 * (0.9 - 0.15) / 0.85;
    assert(Math.abs(stick(0.9) - side * normal) < 1e-9, 'extra steering began too early');
    assert(Math.abs(stick(0.95) - side * (normal + 1.5) / 2) < 1e-9, 'abrupt stick turn');
    assert(stick(1) === side * 1.5 && stick(1.01) === stick(1), 'stick maximum');
    for (const [width, band] of [[320, 19.2], [390, 23.4], [844, 48], [1366, 48]]) {
      const touch = (distance: number) => touchTurn(side < 0 ? distance : width - distance, width);
      assert(Math.abs(touch(band) - side * 1.25) < 1e-9, 'edge transition');
      assert(Math.abs(touch(band * 0.75) - side * 1.375) < 1e-9, 'abrupt touch turn');
      for (const distance of [band / 2, 0, -20]) {
        assert(Math.abs(touch(distance) - stick(1)) < 1e-9, 'edge did not hold full lock');
      }
    }
  }
});

Deno.test('sliding across the screen eases through neutral and reverses direction', () => {
  for (const width of [320, 393, 844, 1024]) {
    let previous = -maxTurn;
    for (let x = 0; x <= width; x += 0.5) {
      const turn = touchTurn(x, width);
      assert(turn >= previous && turn - previous < 0.015, 'abrupt or reversed turn');
      if (Math.abs(x - width / 2) < width / 6) assert(turn === 0, 'centre drift');
      previous = turn;
    }
    assert(previous === maxTurn, 'right edge lost steering');
  }
});

Deno.test('A and the stick work behind an idle device and an empty slot', () => {
  const controls = new GamepadControls();
  let starts = 0;
  const start = () => starts++;
  const idle = pad(0.1);
  assert(controls.read([idle, null, pad(-1, true)], start) === -maxTurn, 'left');
  assert(controls.read([idle, null, pad(1, true)], start) === maxTurn, 'right');
  assert(starts === 1, 'holding A repeated start');
  assert(controls.read([idle, null, pad(0.15)], start) === 0, 'drift blocked keyboard or touch');
  const partial = controls.read([idle, null, pad(-0.575, true)], start);
  assert(Math.abs(partial + 0.625) < 1e-9 && starts === 2, 'analogue scaling or second press');
});

Deno.test('a fresh press or stick movement takes control from a held input', () => {
  const controls = new GamepadControls();
  let starts = 0;
  const start = () => starts++;
  const held = pad(-1, true);
  assert(controls.read([held, pad()], start) === -maxTurn, 'first pad');
  assert(controls.read([held, pad(0, true)], start) === 0, 'held stick overrode A');
  assert(starts === 2, 'held A hid a new press on another controller');
  assert(controls.read([held, pad(1)], start) === maxTurn, 'second stick');
  assert(controls.read([held, pad()], start) === 0, 'parked stick took over');
  assert(controls.read([pad(1, true), pad()], start) === maxTurn, 'switch by steering');
  assert(controls.read([pad(0, true), pad(-1)], start) === -maxTurn, 'steer without pressing A');
  assert(starts === 2, 'switching sticks started a run');
});

Deno.test('disconnects clear held controls and reused slots can start a new run', () => {
  const controls = new GamepadControls();
  let starts = 0;
  const start = () => starts++;
  const xbox = pad(1, true);
  for (const missing of [[null], [{ ...xbox, connected: false }], []]) {
    assert(controls.read([xbox], start) === maxTurn, 'reconnected pad');
    assert(controls.read(missing, start) === 0, 'ghost steering after disconnect');
  }
  assert(starts === 3, 'stale press on reused slot');
});

Deno.test('only the active controller feels a landing and rumble failures are harmless', async () => {
  const controls = new GamepadControls();
  const start = () => {};
  const pulses: number[] = [];
  function controller(id: number, pressed: boolean) {
    return {
      ...pad(0, pressed),
      vibrationActuator: {
        playEffect: () => {
          pulses.push(id);
          return Promise.reject(new Error('Vibration unavailable'));
        },
      },
    };
  }
  const pads = [controller(0, false), controller(1, true)];
  controls.read(pads, start);
  await controls.land();
  assert(pulses.join() === '1', 'wrong controller');
  assert(controls.read(pads, start, -1) === -1, 'keyboard fallback');
  await controls.land();
  pads[0].buttons[0].pressed = true;
  controls.read(pads, start);
  await controls.land();
  controls.read([], start);
  await controls.land();
  assert(pulses.join() === '1,0', 'rumble on an idle or disconnected controller');
});

Deno.test('a higher landing gives a stronger, longer controller pulse', async () => {
  const controls = new GamepadControls();
  const pulses: GamepadEffectParameters[] = [];
  const vibrationActuator = {
    playEffect: (_type: string, params: GamepadEffectParameters = {}) => {
      pulses.push(params);
      return Promise.resolve('complete' as const);
    },
  };
  controls.read([{ ...pad(0, true), vibrationActuator }], () => {});
  await controls.land();
  await controls.land(1.45);
  const [normal, high] = pulses;
  assert(high.duration! > normal.duration!, 'same duration');
  for (const motor of ['strongMagnitude', 'weakMagnitude'] as const) {
    assert(high[motor]! > normal[motor]! && high[motor]! <= 1, 'invalid rumble strength');
  }
});
